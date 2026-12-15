const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const apiRoutes = require('./routes/api');
const packageJson = require('./package.json');
const { createUpload } = require('./utils/upload');
const {
  timingSafeEqualString,
  createSessionStore,
  createLoginLimiter,
  getClientIp,
  isSecureRequest
} = require('./utils/auth');

const SESSION_COOKIE_NAME = 'auth_token';
const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const renderLoginPage = (errorMessage = '') => `<!DOCTYPE html>
<html lang="pl" data-bs-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Logowanie - RPi5 Media</title>
  <link rel="manifest" href="/manifest.json">
  <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192x192.png">
  <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
  <meta name="theme-color" content="#15181c">
</head>
<body class="bg-body-tertiary d-flex align-items-center justify-content-center vh-100" style="background: radial-gradient(circle at top left, #1e1b4b 0%, #0f172a 40%, #050505 100%);">
  <div class="card border-0 shadow-lg p-4" style="width: 100%; max-width: 380px; background-color: rgba(21, 23, 26, 0.8); backdrop-filter: blur(10px);">
    <div class="text-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="#0d6efd" class="mb-3" viewBox="0 0 16 16"><path d="M8 15A7 7 0 1 1 8 1a7 7 0 0 1 0 14zm0 1A8 8 0 1 0 8 0a8 8 0 0 0 0 16z"/><path d="M10.97 4.97a.235.235 0 0 0-.02.022L7.477 9.417 5.384 7.323a.75.75 0 0 0-1.06 1.06L6.97 11.03a.75.75 0 0 0 1.079-.02l3.992-4.99a.75.75 0 0 0-1.071-1.05z"/></svg>
      <h3 class="text-white fw-bold">Witaj ponownie</h3>
      <p class="text-secondary small">Zaloguj się do swojego serwera</p>
    </div>
    ${errorMessage ? `<div class="alert alert-danger py-2" role="alert">${escapeHtml(errorMessage)}</div>` : ''}
    <form action="/login" method="POST">
      <div class="mb-3">
        <label class="visually-hidden" for="usernameInput">Nazwa użytkownika</label>
        <input id="usernameInput" type="text" name="username" class="form-control bg-dark text-white border-secondary" placeholder="Nazwa użytkownika" autocomplete="username" required>
      </div>
      <div class="mb-4">
        <label class="visually-hidden" for="passwordInput">Hasło</label>
        <input id="passwordInput" type="password" name="password" class="form-control bg-dark text-white border-secondary" placeholder="Hasło" autocomplete="current-password" required>
      </div>
      <button type="submit" class="btn btn-primary w-100 fw-bold py-2">Zaloguj się</button>
    </form>
  </div>
</body>
</html>`;

const getRequestHost = (req) => {
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string' && forwardedHost.trim()) {
    return forwardedHost.split(',')[0].trim().toLowerCase();
  }
  return String(req.headers.host || '').toLowerCase();
};

const hasValidOrigin = (req) => {
  const originValue = req.headers.origin || req.headers.referer;
  if (!originValue) return true;
  try {
    const originUrl = new URL(originValue);
    return originUrl.host.toLowerCase() === getRequestHost(req);
  } catch {
    return false;
  }
};

const createApp = (options = {}) => {
  const authUser = options.authUser;
  const authPass = options.authPass;
  if (!authUser || !authPass) {
    throw new Error('Brak ADMIN_USERNAME lub ADMIN_PASSWORD. Ustaw obie zmienne środowiskowe przed uruchomieniem serwera.');
  }
  const mediaDir = options.mediaDir || path.join(__dirname, 'media');
  const publicDir = options.publicDir || path.join(__dirname, 'public');
  const sessionTtlMs = options.sessionTtlMs || DEFAULT_SESSION_TTL_MS;
  const sessionStore = createSessionStore(sessionTtlMs);
  const loginLimiter = createLoginLimiter(options.loginMaxAttempts || 5, options.loginBlockMs || 15 * 60 * 1000);
  const upload = createUpload(mediaDir, {
    maxFileSize: options.uploadMaxFileSize,
    maxFiles: options.uploadMaxFiles
  });

  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    res.set('Content-Security-Policy', [
      "default-src 'self'",
      "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "media-src 'self' blob:",
      "font-src 'self' https://cdn.jsdelivr.net data:",
      "connect-src 'self'",
      "worker-src 'self'",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'"
    ].join('; '));
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    res.set('X-Frame-Options', 'DENY');
    res.set('Cross-Origin-Opener-Policy', 'same-origin');
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb', parameterLimit: 100 }));
  app.use(cookieParser());

  const getCookieOptions = (req) => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/'
  });

  const isAuthenticated = (req) => sessionStore.verifySession(req.cookies?.[SESSION_COOKIE_NAME]);

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', version: packageJson.version });
  });

  app.get('/login', (req, res) => {
    if (isAuthenticated(req)) {
      res.redirect('/');
      return;
    }
    res.set('Cache-Control', 'no-store');
    res.send(renderLoginPage());
  });

  app.post('/login', (req, res) => {
    if (!hasValidOrigin(req)) {
      res.status(403).send(renderLoginPage('Żądanie zostało odrzucone. Odśwież stronę i spróbuj ponownie.'));
      return;
    }
    const clientIp = getClientIp(req);
    const retryAfterSeconds = loginLimiter.getRetryAfterSeconds(clientIp);
    if (retryAfterSeconds > 0) {
      res.set('Retry-After', String(retryAfterSeconds));
      res.status(429).send(renderLoginPage(`Zbyt wiele prób logowania. Spróbuj ponownie za ${Math.ceil(retryAfterSeconds / 60)} min.`));
      return;
    }
    const usernameMatches = timingSafeEqualString(req.body?.username, authUser);
    const passwordMatches = timingSafeEqualString(req.body?.password, authPass);
    if (!usernameMatches || !passwordMatches) {
      const blockSeconds = loginLimiter.recordFailure(clientIp);
      if (blockSeconds > 0) {
        res.set('Retry-After', String(blockSeconds));
        res.status(429).send(renderLoginPage(`Zbyt wiele prób logowania. Spróbuj ponownie za ${Math.ceil(blockSeconds / 60)} min.`));
        return;
      }
      res.status(401).send(renderLoginPage('Błędne dane logowania.'));
      return;
    }
    loginLimiter.resetAttempts(clientIp);
    sessionStore.cleanupSessions();
    const sessionToken = sessionStore.createSession();
    res.cookie(SESSION_COOKIE_NAME, sessionToken, { ...getCookieOptions(req), maxAge: sessionTtlMs });
    res.redirect('/');
  });

  app.post('/logout', (req, res) => {
    if (!hasValidOrigin(req)) {
      res.status(403).json({ error: 'Żądanie zostało odrzucone.' });
      return;
    }
    sessionStore.destroySession(req.cookies?.[SESSION_COOKIE_NAME]);
    res.clearCookie(SESSION_COOKIE_NAME, getCookieOptions(req));
    res.redirect('/login');
  });

  app.use((req, res, next) => {
    const publicPaths = ['/manifest.json', '/sw.js'];
    if (publicPaths.includes(req.path) || req.path.startsWith('/icons/')) {
      next();
      return;
    }
    if (isAuthenticated(req)) {
      next();
      return;
    }
    if (req.path.startsWith('/api/') || req.path.startsWith('/stream/') || req.path.startsWith('/media/')) {
      res.status(401).json({ error: 'Wymagane logowanie.' });
      return;
    }
    if (req.method === 'GET' || req.method === 'HEAD') {
      res.redirect('/login');
      return;
    }
    res.status(401).json({ error: 'Wymagane logowanie.' });
  });

  app.use((req, res, next) => {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      next();
      return;
    }
    if (!hasValidOrigin(req)) {
      res.status(403).json({ error: 'Żądanie zostało odrzucone.' });
      return;
    }
    next();
  });

  app.get('/', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.use(express.static(publicDir, {
    index: false,
    dotfiles: 'ignore',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
        res.set('Cache-Control', 'no-cache');
      } else {
        res.set('Cache-Control', 'public, max-age=86400');
      }
    }
  }));

  app.use('/media', express.static(mediaDir, {
    index: false,
    dotfiles: 'ignore',
    fallthrough: true,
    setHeaders: (res, filePath) => {
      res.set('Content-Security-Policy', 'sandbox');
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Cache-Control', 'private, max-age=3600');
      const extension = path.extname(filePath).toLowerCase();
      if (['.html', '.htm', '.svg', '.js', '.mjs', '.xml'].includes(extension)) {
        res.set('Content-Disposition', 'attachment');
      }
    }
  }));

  app.use('/', apiRoutes(mediaDir, upload));

  app.use((req, res) => {
    res.status(404).json({ error: 'Nie znaleziono.' });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Plik jest zbyt duży.' });
        return;
      }
      if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_PART_COUNT') {
        res.status(413).json({ error: 'Wybrano zbyt wiele plików.' });
        return;
      }
      res.status(400).json({ error: 'Nieprawidłowe żądanie wgrywania plików.' });
      return;
    }
    if (error.type === 'entity.too.large') {
      res.status(413).json({ error: 'Żądanie jest zbyt duże.' });
      return;
    }
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
      res.status(400).json({ error: 'Nieprawidłowy format danych.' });
      return;
    }
    if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Błąd serwera:', error);
    res.status(500).json({ error: 'Wystąpił błąd serwera.' });
  });

  return app;
};

module.exports = { createApp, renderLoginPage };

require('dotenv').config({ quiet: true });
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const cookieParser = require('cookie-parser');
const apiRoutes = require('./routes/api');

const app = express();
const serverPort = process.env.PORT || 8080;
const mediaDir = path.join(__dirname, 'media');
const authUser = process.env.ADMIN_USERNAME || 'admin';
const authPass = process.env.ADMIN_PASSWORD || 'admin';

const authToken = Buffer.from(`${authUser}:${authPass}`).toString('base64');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

const cookieAuth = (req, res, next) => {
  if (req.cookies.auth_token === authToken) {
    return next();
  }
  
  const allowedPaths = ['/login', '/manifest.json'];
  if (allowedPaths.includes(req.path) || req.path.startsWith('/icons/')) {
    return next();
  }

  res.send(`
    <!DOCTYPE html>
    <html lang="pl" data-bs-theme="dark">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Logowanie - RPi5 Media</title>
      <link rel="manifest" href="/manifest.json">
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
        <form action="/login" method="POST">
          <div class="mb-3">
            <input type="text" name="username" class="form-control bg-dark text-white border-secondary" placeholder="Nazwa użytkownika" required>
          </div>
          <div class="mb-4">
            <input type="password" name="password" class="form-control bg-dark text-white border-secondary" placeholder="Hasło" required>
          </div>
          <button type="submit" class="btn btn-primary w-100 fw-bold py-2">Zaloguj się</button>
        </form>
      </div>
    </body>
    </html>
  `);
};

app.post('/login', (req, res) => {
  if (req.body.username === authUser && req.body.password === authPass) {
    res.cookie('auth_token', authToken, { maxAge: 30 * 24 * 60 * 60 * 1000, httpOnly: true });
    res.redirect('/');
  } else {
    res.send('<script>alert("Błędne dane logowania"); window.location.href="/";</script>');
  }
});

app.use(cookieAuth);

const storageConfig = multer.diskStorage({
  destination: (req, file, cb) => {
    const typeDir = path.join(mediaDir, req.body.mediaType, req.body.albumName);
    if (!fs.existsSync(typeDir)) {
      fs.mkdirSync(typeDir, { recursive: true });
    }
    cb(null, typeDir);
  },
  filename: (req, file, cb) => {
    cb(null, file.originalname);
  }
});
const upload = multer({ storage: storageConfig });

app.use(express.static(path.join(__dirname, 'public')));
app.use('/media', express.static(mediaDir));

app.use('/', apiRoutes(mediaDir, upload));

app.listen(serverPort, '0.0.0.0', () => {
  console.log(`Server listening on port ${serverPort}`);
});
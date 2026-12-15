const crypto = require('crypto');

const hashValue = (value) => crypto.createHash('sha256').update(String(value)).digest();

const timingSafeEqualString = (leftValue, rightValue) => {
  return crypto.timingSafeEqual(hashValue(leftValue ?? ''), hashValue(rightValue ?? ''));
};

const createSessionStore = (sessionTtlMs) => {
  const sessions = new Map();
  const createSession = () => {
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashValue(token).toString('hex');
    sessions.set(tokenHash, Date.now() + sessionTtlMs);
    return token;
  };
  const verifySession = (token) => {
    if (!token || typeof token !== 'string') return false;
    const tokenHash = hashValue(token).toString('hex');
    const expiresAt = sessions.get(tokenHash);
    if (!expiresAt) return false;
    if (expiresAt <= Date.now()) {
      sessions.delete(tokenHash);
      return false;
    }
    return true;
  };
  const destroySession = (token) => {
    if (!token || typeof token !== 'string') return;
    sessions.delete(hashValue(token).toString('hex'));
  };
  const cleanupSessions = () => {
    const now = Date.now();
    for (const [tokenHash, expiresAt] of sessions) {
      if (expiresAt <= now) sessions.delete(tokenHash);
    }
  };
  return { createSession, verifySession, destroySession, cleanupSessions };
};

const createLoginLimiter = (maxAttempts, blockMs) => {
  const attempts = new Map();
  const getRetryAfterSeconds = (clientKey) => {
    const entry = attempts.get(clientKey);
    if (!entry || entry.blockedUntil <= Date.now()) return 0;
    return Math.ceil((entry.blockedUntil - Date.now()) / 1000);
  };
  const recordFailure = (clientKey) => {
    const now = Date.now();
    let entry = attempts.get(clientKey);
    if (!entry || now - entry.firstAttemptAt > blockMs) {
      entry = { count: 0, firstAttemptAt: now, blockedUntil: 0 };
    }
    entry.count += 1;
    if (entry.count >= maxAttempts) {
      entry.blockedUntil = now + blockMs;
      entry.count = 0;
      entry.firstAttemptAt = now;
    }
    attempts.set(clientKey, entry);
    if (attempts.size > 10000) {
      for (const [key, value] of attempts) {
        if (value.blockedUntil <= now && now - value.firstAttemptAt > blockMs) attempts.delete(key);
      }
    }
    return getRetryAfterSeconds(clientKey);
  };
  const resetAttempts = (clientKey) => {
    attempts.delete(clientKey);
  };
  return { getRetryAfterSeconds, recordFailure, resetAttempts };
};

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const isLoopbackRequest = (req) => LOOPBACK_ADDRESSES.has(req.socket?.remoteAddress);

const getClientIp = (req) => {
  if (isLoopbackRequest(req)) {
    const cloudflareIp = req.headers['cf-connecting-ip'];
    if (typeof cloudflareIp === 'string' && cloudflareIp.trim()) return cloudflareIp.trim();
    const forwardedFor = req.headers['x-forwarded-for'];
    if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
      return forwardedFor.split(',')[0].trim();
    }
  }
  return req.socket?.remoteAddress || req.ip || 'unknown';
};

const isSecureRequest = (req) => {
  if (req.secure) return true;
  if (!isLoopbackRequest(req)) return false;
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string') {
    return forwardedProto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
};

module.exports = {
  timingSafeEqualString,
  createSessionStore,
  createLoginLimiter,
  getClientIp,
  isLoopbackRequest,
  isSecureRequest
};

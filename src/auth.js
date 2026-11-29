import crypto from 'node:crypto';
import { db } from './db.js';
import { IS_PROD, SESSION_DAYS, BEHIND_CLOUDFLARE } from './config.js';

const COOKIE = 'kh_sess';
const SCRYPT_KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

export function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(sha256(token), userId, expires.toISOString());
  res.cookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: IS_PROD, expires, path: '/',
  });
}

export function destroySession(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
  res.clearCookie(COOKIE, { path: '/' });
}

export function loadUser(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) return null;
  return db.prepare(`
    SELECT u.id, u.username, u.name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(token), new Date().toISOString()) || null;
}

/** Delete all of a user's sessions except the one making this request. */
export function revokeOtherSessions(req, userId) {
  const current = req.cookies?.[COOKIE];
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, current ? sha256(current) : '');
}

export function purgeExpiredSessions() {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());
}

/** Minimal cookie parser so we do not need another dependency. */
export function cookieParser(req, _res, next) {
  req.cookies = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) {
      try { req.cookies[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* skip bad cookie */ }
    }
  }
  next();
}

/**
 * Portal API guard: a valid session, plus a custom header on every request.
 * Browsers will not send a custom header cross-site without a CORS preflight
 * (which we never allow), so together with SameSite=Strict this blocks CSRF.
 */
export function requireStaff(req, res, next) {
  if (req.get('X-KH-Portal') !== '1') return res.status(403).json({ ok: false, error: 'Forbidden' });
  const user = loadUser(req);
  if (!user) return res.status(401).json({ ok: false, error: 'Please sign in again.' });
  req.user = user;
  next();
}

export function requireOwner(req, res, next) {
  if (req.user?.role !== 'owner') return res.status(403).json({ ok: false, error: 'Only the owner can do that.' });
  next();
}

/** Visitor IP: Cloudflare's CF-Connecting-IP when the app sits behind Cloudflare, otherwise Express's req.ip. */
export function clientIp(req, behindCloudflare = BEHIND_CLOUDFLARE) {
  const cf = behindCloudflare ? String(req.headers['cf-connecting-ip'] || '').trim() : '';
  return /^[0-9a-fA-F:.]{2,45}$/.test(cf) ? cf : req.ip;
}

/** Small in-memory fixed-window rate limiter (one process, or the single Durable Object on Cloudflare).
    No timers: the window resets lazily (Workers also forbid timers at start-up). */
export function rateLimit({ windowMs, max, message }) {
  let hits = new Map();
  let windowStart = 0;
  return (req, res, next) => {
    const now = Date.now();
    if (now - windowStart >= windowMs) { hits = new Map(); windowStart = now; }
    const key = `${clientIp(req)}:${req.path}`;
    const n = (hits.get(key) || 0) + 1;
    hits.set(key, n);
    if (n > max) return res.status(429).json({ ok: false, error: message || 'Too many requests, please try again shortly.' });
    next();
  };
}

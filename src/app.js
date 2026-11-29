/* Express app (no listener) so tests can drive it directly. */
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { thumbSources } from './thumbs.js';
import { ROOT, UPLOAD_DIR, IS_PROD } from './config.js';
import { cookieParser } from './auth.js';
import { publicRouter, notFound } from './routes/public.js';
import { featuresRouter } from './routes/features.js';
import { shopRouter } from './routes/shop.js';
import { portalApi } from './routes/portal.js';
import { log } from './log.js';

const app = express();
app.disable('x-powered-by');
// Number of reverse proxies in front of the app (cPanel/Passenger or nginx = 1). Set TRUST_PROXY=0 if exposed directly,
// otherwise clients could spoof X-Forwarded-For and dodge the rate limits.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

export const CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: https://*.cdninstagram.com https://*.fbcdn.net",
  'frame-src https://www.google.com https://maps.google.com',
  "connect-src 'self' https://cloudflareinsights.com",
  "form-action 'self' https://www.payfast.co.za https://sandbox.payfast.co.za",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
].join('; ');

app.use((_req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

app.use(cookieParser);
// CSS/JS file names are not versioned, so keep their cache short and purge Cloudflare's cache after each deploy.
app.use(express.static(path.join(ROOT, 'public'), { maxAge: IS_PROD ? '1h' : 0 }));
// A web-sized copy that doesn't exist (yet) falls back to its original photo.
app.use('/uploads', (req, _res, next) => {
  const sources = thumbSources(req.path.slice(1));
  if (sources.length && !fs.existsSync(path.join(UPLOAD_DIR, req.path.slice(1)))) {
    const original = sources.find((n) => fs.existsSync(path.join(UPLOAD_DIR, n)));
    if (original) req.url = `/${original}`;
  }
  next();
});
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }));

// API answers are per-visitor: never let Cloudflare or a browser cache them.
app.use(['/api', '/portal/api'], (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });
app.use('/portal/api', portalApi);
app.get('/portal', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.sendFile(path.join(ROOT, 'portal', 'index.html'));
});
app.use('/portal/assets', express.static(path.join(ROOT, 'portal'), { index: false }));

app.use(publicRouter);
app.use(featuresRouter);
app.use(shopRouter);
app.use(notFound);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) log.error(`Unhandled error on ${req.method} ${req.path}`, err);
  if (req.path.startsWith('/api') || req.path.startsWith('/portal/api')) {
    return res.status(status).json({ ok: false, error: status === 500 ? 'Something went wrong. Please try again.' : 'Bad request.' });
  }
  res.status(status).send(status === 500 ? 'Something went wrong. Please try again or call us.' : 'Bad request.');
});

export default app;

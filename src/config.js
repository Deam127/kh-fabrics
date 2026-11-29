import path from 'node:path';
import { fileURLToPath } from 'node:url';

// On Cloudflare the bundle has no real file path; ROOT/DATA_DIR are then unused (assets and R2 serve files).
const HERE = String(import.meta.url || '').startsWith('file:') ? path.dirname(fileURLToPath(import.meta.url)) : '/src';
export const ROOT = path.resolve(HERE, '..');
export const DATA_DIR = process.env.KH_DATA_DIR || path.join(ROOT, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const PORT = Number(process.env.PORT) || 3000;
// Bind address. Behind a Cloudflare Tunnel use 127.0.0.1 so the app is reachable only through the tunnel.
export const HOST = process.env.HOST || '0.0.0.0';
// Set BEHIND_CLOUDFLARE=1 only when every request arrives via Cloudflare (tunnel, or firewall limited to Cloudflare IPs):
// the visitor's IP is then taken from the CF-Connecting-IP header for rate limiting.
export const BEHIND_CLOUDFLARE = process.env.BEHIND_CLOUDFLARE === '1';
export const IS_PROD = process.env.NODE_ENV === 'production';
export const SITE_URL = (process.env.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');

export const SMTP = {
  host: process.env.SMTP_HOST || '',
  port: Number(process.env.SMTP_PORT) || 587,
  user: process.env.SMTP_USER || '',
  pass: process.env.SMTP_PASS || '',
  from: process.env.SMTP_FROM || '',
};

export const SESSION_DAYS = 14;
export const INSTAGRAM_SYNC_MINUTES = 30;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

/* PayFast credentials are secrets: environment only, never stored in the database. */
export const PAYFAST = {
  merchantId: process.env.PAYFAST_MERCHANT_ID || '',
  merchantKey: process.env.PAYFAST_MERCHANT_KEY || '',
  passphrase: process.env.PAYFAST_PASSPHRASE || '',
  sandbox: process.env.PAYFAST_SANDBOX !== '0',
};

export const GOOGLE_PLACES_API_KEY = process.env.GOOGLE_PLACES_API_KEY || '';

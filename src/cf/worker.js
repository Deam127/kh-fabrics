/**
 * Cloudflare entry point: the whole site runs on Cloudflare.
 *
 *  - Static files (public/, portal/) come from Workers Static Assets before this code runs.
 *  - Photos (/uploads/*) come from the R2 bucket PHOTOS, straight from this Worker.
 *  - Everything else goes to ONE Durable Object ("Shop") that runs the unchanged Express app on its
 *    own SQLite database: the same single-process model as the Node build, so stock checks,
 *    transactions and rate limits behave exactly as tested.
 *  - A Cron Trigger syncs Instagram and tidies expired sessions.
 *  - /__admin/* (only when the ADMIN_TOKEN secret is set) imports, exports and uploads data for
 *    the move from the local build and for off-site backups (scripts/cf-push.js, scripts/cf-export.js).
 */
import { DurableObject } from 'cloudflare:workers';
import { handleAsNodeRequest } from 'cloudflare:node';
import crypto from 'node:crypto';
import { DoSqlite } from './do-sqlite.js';
import { attachDatabase } from '../db.js';
import { useFileStore, fileName, contentType } from '../storage.js';
import { useMailSender } from '../mailer.js';
import { thumbSources } from '../thumbs.js';
import { scheduledInstagramSync } from '../instagram.js';
import { purgeExpiredSessions } from '../auth.js';
import app, { CSP } from '../app.js';
import { log } from '../log.js';
import { DATA_TABLES } from './tables.js';

const APP_PORT = 8080;
const PHOTO_CACHE = 'public, max-age=2592000, immutable';


/* ------------------------------------------------------------------ adapters */
function r2Store(bucket) {
  return {
    async put(name, buf, type) {
      await bucket.put(name, buf, { httpMetadata: { contentType: type, cacheControl: PHOTO_CACHE } });
    },
    async get(name) {
      const obj = await bucket.get(name);
      return obj ? Buffer.from(await obj.arrayBuffer()) : null;
    },
    async remove(name) { await bucket.delete(name); },
  };
}

/** "K & H Fabrics <website@example.co.za>" → { name, email }; a bare address stays a string. */
export function parseAddress(value) {
  const m = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(String(value || ''));
  return m ? { name: m[1].replace(/^"|"$/g, ''), email: m[2] } : String(value || '').trim();
}

function emailSender(env) {
  const from = parseAddress(env.MAIL_FROM);
  return async ({ to, subject, text, replyTo, unsubscribe }) => {
    const message = { to, from, subject, text, ...(replyTo && { replyTo }) };
    if (unsubscribe) message.headers = { 'List-Unsubscribe': `<${unsubscribe}>` };
    try {
      await env.EMAIL.send(message);
    } catch (err) {
      if (!message.headers) throw err;
      delete message.headers; // header not on the platform's allow-list: send without it
      await env.EMAIL.send(message);
    }
  };
}

/* ---------------------------------------------------------- Durable Object */
class ImportError extends Error {}

let listening = false;

export class Shop extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    attachDatabase(new DoSqlite(ctx.storage));
    useFileStore(r2Store(env.PHOTOS));
    if (env.EMAIL && env.MAIL_FROM) useMailSender(emailSender(env));
  }

  async fetch(request) {
    if (!listening) { app.listen(APP_PORT); listening = true; }
    return handleAsNodeRequest(APP_PORT, request);
  }

  async cron() {
    purgeExpiredSessions();
    await scheduledInstagramSync();
  }

  exportData() {
    return Object.fromEntries(DATA_TABLES.map((t) => [t, this.sql.exec(`SELECT * FROM ${t} ORDER BY rowid`).toArray()]));
  }

  /** Replace every data table with the given rows (one transaction: all or nothing). */
  importData(tables, { force = false } = {}) {
    const missing = DATA_TABLES.filter((t) => !Array.isArray(tables?.[t]));
    if (missing.length) throw new ImportError(`Import refused: the file has no ${missing.join(', ')} table(s).`);
    const live = ['orders', 'enquiries', 'subscribers'].filter((t) => this.sql.exec(`SELECT 1 FROM ${t} LIMIT 1`).toArray().length);
    if (live.length && !force) {
      throw new ImportError(`Import refused: this site already has ${live.join(', ')}. Export a backup first, then re-run with --force to replace them.`);
    }
    const counts = {};
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM sessions');
      for (const t of [...DATA_TABLES].reverse()) this.sql.exec(`DELETE FROM ${t}`);
      for (const t of DATA_TABLES) {
        const cols = new Set(this.sql.exec(`SELECT * FROM ${t} LIMIT 0`).columnNames);
        let rows = tables[t];
        if (t === 'categories') rows = [...rows].sort((a, b) => (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0) || a.id - b.id);
        for (const row of rows) {
          const keys = Object.keys(row).filter((k) => cols.has(k));
          if (!keys.length) throw new ImportError(`Import refused: a ${t} row has no known columns.`);
          this.sql.exec(`INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, ...keys.map((k) => row[k]));
        }
        counts[t] = rows.length;
      }
    });
    return counts;
  }
}

/* ----------------------------------------------------------------- Worker */
const shop = (env) => env.SHOP.get(env.SHOP.idFromName('k-and-h'));

async function servePhoto(request, env, name) {
  let safe;
  try { safe = fileName(name); } catch { return new Response('Not found', { status: 404 }); }
  let obj = await env.PHOTOS.get(safe);
  for (const original of obj ? [] : thumbSources(safe)) {
    obj = await env.PHOTOS.get(original); // web-sized copy missing: fall back to the original
    if (obj) { safe = original; break; }
  }
  if (!obj) return new Response('Not found', { status: 404 });
  // A stand-in original (web copy missing) is cached briefly, so the real web copy shows once it exists.
  const cache = safe === fileName(name) ? PHOTO_CACHE : 'public, max-age=300';
  const headers = new Headers({ 'Content-Type': obj.httpMetadata?.contentType || contentType(safe), 'Cache-Control': cache, ETag: obj.httpEtag, 'X-Content-Type-Options': 'nosniff' });
  return new Response(request.method === 'HEAD' ? null : obj.body, { headers });
}

async function servePortalShell(request, env) {
  const asset = await env.ASSETS.fetch(new Request(new URL('/portal/assets/index.html', request.url)));
  const res = new Response(asset.body, asset);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex');
  res.headers.set('Content-Security-Policy', CSP);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return res;
}

function adminAuthorised(request, env) {
  if (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length < 24) return false;
  const given = Buffer.from(request.headers.get('Authorization')?.replace(/^Bearer /, '') || '');
  const want = Buffer.from(env.ADMIN_TOKEN);
  return given.length === want.length && crypto.timingSafeEqual(given, want);
}

async function admin(request, env, path) {
  if (!adminAuthorised(request, env)) return new Response('Not found', { status: 404 });
  const json = (data, status = 200) => Response.json(data, { status });
  if (path === '/__admin/export' && request.method === 'GET') return json(await shop(env).exportData());
  if (path === '/__admin/import' && request.method === 'POST') {
    try {
      return json({ ok: true, counts: await shop(env).importData(await request.json(), { force: request.headers.get('X-Force') === '1' }) });
    } catch (err) {
      if (String(err.message).startsWith('Import refused')) return json({ ok: false, error: err.message }, 409);
      throw err;
    }
  }
  const photo = /^\/__admin\/photo\/(.+)$/.exec(path);
  if (photo && request.method === 'PUT') {
    const name = fileName(decodeURIComponent(photo[1]));
    if (request.headers.get('X-Skip-Existing') === '1' && await env.PHOTOS.head(name)) return json({ ok: true, skipped: true });
    await env.PHOTOS.put(name, await request.arrayBuffer(), { httpMetadata: { contentType: contentType(name), cacheControl: PHOTO_CACHE } });
    return json({ ok: true });
  }
  return new Response('Not found', { status: 404 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith('/uploads/') && ['GET', 'HEAD'].includes(request.method)) return await servePhoto(request, env, url.pathname.slice(9));
      if (url.pathname === '/portal/' && request.method === 'GET') return Response.redirect(new URL('/portal', url), 301);
      if (url.pathname === '/portal' && request.method === 'GET') return await servePortalShell(request, env);
      if (url.pathname.startsWith('/__admin/')) return await admin(request, env, url.pathname);
      return await shop(env).fetch(request);
    } catch (err) {
      log.error(`Worker error on ${request.method} ${url.pathname}`, err);
      return new Response('Something went wrong. Please try again or call us.', { status: 500 });
    }
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(shop(env).cron());
  },
};

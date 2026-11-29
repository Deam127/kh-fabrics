/**
 * Instagram feed via the Instagram API with Instagram Login (graph.instagram.com).
 *
 * The shop pastes a long-lived access token into the portal once. From then on:
 *  - new posts are pulled every INSTAGRAM_SYNC_MINUTES and appear on the website automatically;
 *  - the token (valid 60 days) is refreshed automatically well before it expires;
 *  - staff can hide any post, or turn a post into a catalogue product in one click.
 */
import crypto from 'node:crypto';
import { db, getSettings, setSetting } from './db.js';
import { INSTAGRAM_SYNC_MINUTES, MAX_UPLOAD_BYTES } from './config.js';
import { files } from './storage.js';
import { log } from './log.js';

const GRAPH = 'https://graph.instagram.com';
const MEDIA_FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const REFRESH_WHEN_DAYS_LEFT = 20;
const FETCH_TIMEOUT_MS = 15000;

async function graphGet(pathname, params) {
  const url = new URL(pathname, GRAPH);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    throw new Error(body.error?.message || `Instagram returned HTTP ${res.status}`);
  }
  return body;
}

export function instagramStatus() {
  const s = getSettings();
  return {
    connected: Boolean(s.ig_token),
    username: s.ig_username || '',
    lastSync: s.ig_last_sync || '',
    tokenExpires: s.ig_token_expires || '',
    error: s.ig_error || '',
    postCount: db.prepare('SELECT COUNT(*) AS n FROM instagram_posts').get().n,
  };
}

/** Validate a pasted token, store it and pull the first batch of posts. */
export async function connectInstagram(rawToken) {
  const token = String(rawToken || '').trim();
  if (!/^[A-Za-z0-9_\-|.]{20,}$/.test(token)) throw new Error('That does not look like an Instagram access token.');
  const me = await graphGet('/me', { fields: 'user_id,username', access_token: token });
  setSetting('ig_token', token);
  setSetting('ig_username', me.username || '');
  setSetting('ig_error', '');
  // Tokens from the Meta dashboard are long-lived (60 days). Refresh straight away
  // so we know the real expiry date.
  await refreshTokenIfDue(true);
  await syncInstagram();
  return instagramStatus();
}

export function disconnectInstagram() {
  ['ig_token', 'ig_username', 'ig_token_expires', 'ig_error', 'ig_last_sync'].forEach((k) => setSetting(k, ''));
}

async function refreshTokenIfDue(force = false) {
  const { ig_token: token, ig_token_expires: expires } = getSettings();
  if (!token) return;
  const daysLeft = expires ? (Date.parse(expires) - Date.now()) / 864e5 : 0;
  if (!force && daysLeft > REFRESH_WHEN_DAYS_LEFT) return;
  try {
    const r = await graphGet('/refresh_access_token', { grant_type: 'ig_refresh_token', access_token: token });
    setSetting('ig_token', r.access_token);
    setSetting('ig_token_expires', new Date(Date.now() + r.expires_in * 1000).toISOString());
  } catch (err) {
    // A brand-new token cannot be refreshed for its first 24h; that is fine.
    if (!force) throw err;
    if (!expires) setSetting('ig_token_expires', new Date(Date.now() + 60 * 864e5).toISOString());
  }
}

export async function syncInstagram() {
  const { ig_token: token } = getSettings();
  if (!token) return { synced: 0 };
  try {
    // A failed refresh is not fatal: the current token is still valid for weeks, so keep syncing.
    await refreshTokenIfDue().catch((err) => log.error('Instagram token refresh failed (will retry)', err));
    const { data = [] } = await graphGet('/me/media', { fields: MEDIA_FIELDS, limit: '24', access_token: token });
    const upsert = db.prepare(`
      INSERT INTO instagram_posts (id, caption, media_type, media_url, thumbnail_url, permalink, posted_at, fetched_at)
      VALUES (@id, @caption, @media_type, @media_url, @thumbnail_url, @permalink, @timestamp, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET caption = excluded.caption, media_url = excluded.media_url,
        thumbnail_url = excluded.thumbnail_url, permalink = excluded.permalink, fetched_at = excluded.fetched_at`);
    db.transaction(() => data.forEach((p) => upsert.run({
      caption: '', thumbnail_url: null, media_url: null, ...p,
    })))();
    setSetting('ig_last_sync', new Date().toISOString());
    setSetting('ig_error', '');
    return { synced: data.length };
  } catch (err) {
    setSetting('ig_error', err.message);
    log.error('Instagram sync failed', err);
    throw err;
  }
}

/** One scheduled sync: never throws (failures are recorded in ig_error for the portal). */
export async function scheduledInstagramSync() {
  if (!getSettings().ig_token) return;
  await syncInstagram().catch(() => {});
}

/** Node only: Cloudflare runs scheduledInstagramSync from a Cron Trigger instead. */
export function startInstagramScheduler() {
  const tick = () => scheduledInstagramSync();
  setTimeout(tick, 5000).unref();
  setInterval(tick, INSTAGRAM_SYNC_MINUTES * 60 * 1000).unref();
}

export function publicInstagramPosts(limit = 8) {
  return db.prepare(`SELECT id, caption, media_type, media_url, thumbnail_url, permalink, posted_at
    FROM instagram_posts WHERE hidden = 0 ORDER BY posted_at DESC LIMIT ?`).all(limit)
    .map((p) => ({ ...p, image: p.media_type === 'VIDEO' ? p.thumbnail_url : p.media_url }))
    .filter((p) => p.image);
}

/** Download a post's picture into our uploads so the product keeps it after Instagram's CDN link expires. */
export async function savePostImage(post) {
  const src = post.media_type === 'VIDEO' ? post.thumbnail_url : post.media_url;
  if (!src) throw new Error('This post has no image to copy.');
  const url = new URL(src);
  // Only ever fetch from Instagram's own CDNs.
  if (url.protocol !== 'https:' || !/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(url.hostname)) {
    throw new Error('Unexpected image location from Instagram.');
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'error' });
  if (!res.ok) throw new Error('Could not download the Instagram image.');
  if (Number(res.headers.get('content-length') || 0) > MAX_UPLOAD_BYTES) throw new Error('Instagram image is too large.');
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_UPLOAD_BYTES) throw new Error('Instagram image is too large.');
  const ext = buf[0] === 0xff && buf[1] === 0xd8 ? '.jpg'
    : buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG' ? '.png'
      : buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP' ? '.webp' : null;
  if (!ext) throw new Error('Instagram returned something that is not an image.');
  const name = `ig-${crypto.randomBytes(8).toString('hex')}${ext}`;
  await files.put(name, buf);
  return `/uploads/${name}`;
}

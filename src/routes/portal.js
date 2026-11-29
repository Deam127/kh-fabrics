import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import { db, getSettings, setSetting, uniqueProductSlug } from '../db.js';
import { MAX_UPLOAD_BYTES, PAYFAST } from '../config.js';
import { log } from '../log.js';
import { addProductImage, syncMainImage } from '../products.js';
import { files } from '../storage.js';
import { portalExtra } from './portal-extra.js';
import {
  verifyPassword, hashPassword, createSession, destroySession, loadUser, requireStaff, requireOwner, rateLimit, revokeOtherSessions,
} from '../auth.js';
import {
  instagramStatus, connectInstagram, disconnectInstagram, syncInstagram, savePostImage,
} from '../instagram.js';

export const portalApi = express.Router();
portalApi.use(express.json({ limit: '100kb' }));

const ok = (res, data = {}) => res.json({ ok: true, ...data });
const fail = (res, status, error) => res.status(status).json({ ok: false, error });
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const toNum = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const round2 = (n) => Math.round(n * 100) / 100;
// Used when a username is unknown, so a failed login costs the same time either way.
// Made on first use: Cloudflare Workers don't allow random numbers at start-up (global scope).
let dummyHash = null;
const DUMMY_HASH = () => (dummyHash ??= hashPassword(crypto.randomBytes(16).toString('hex')));

/* ------------------------------------------------------------------ auth */
portalApi.post('/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 10, message: 'Too many sign-in attempts. Try again in 15 minutes.' }), (req, res) => {
  if (req.get('X-KH-Portal') !== '1') return fail(res, 403, 'Forbidden');
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(clip(req.body?.username, 60));
  const valid = verifyPassword(String(req.body?.password || ''), user?.password_hash || DUMMY_HASH());
  if (!user || !valid) {
    return fail(res, 401, 'Wrong username or password.');
  }
  createSession(res, user.id);
  ok(res, { user: { id: user.id, name: user.name, username: user.username, role: user.role } });
});

portalApi.post('/logout', (req, res) => { destroySession(req, res); ok(res); });

portalApi.get('/me', (req, res) => {
  const user = loadUser(req);
  return user ? ok(res, { user }) : fail(res, 401, 'Not signed in');
});

portalApi.use(requireStaff);
portalApi.use(portalExtra);

/* ------------------------------------------------------------- dashboard */
portalApi.get('/dashboard', (_req, res) => {
  const one = (sql) => db.prepare(sql).get().n;
  ok(res, {
    newEnquiries: one("SELECT COUNT(*) n FROM enquiries WHERE status = 'new'"),
    openOrders: one("SELECT COUNT(*) n FROM orders WHERE status IN ('pending','paid','ready')"),
    paidOrders: one("SELECT COUNT(*) n FROM orders WHERE status = 'paid'"),
    flaggedOrders: one("SELECT COUNT(*) n FROM orders WHERE staff_notes LIKE '⚠%' AND status != 'completed'"),
    restockReady: one(`SELECT COUNT(*) n FROM subscribers s JOIN products p ON p.id = s.product_id
      WHERE s.kind = 'restock' AND s.notified_at IS NULL AND s.unsubscribed_at IS NULL AND p.qty > 0`),
    subscribers: one("SELECT COUNT(*) n FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL"),
    ordersEnabled: getSettings().orders_enabled === '1',
    openEnquiries: one("SELECT COUNT(*) n FROM enquiries WHERE status IN ('new','in_progress','quoted')"),
    products: one('SELECT COUNT(*) n FROM products WHERE is_active = 1'),
    lowStock: one('SELECT COUNT(*) n FROM products WHERE is_active = 1 AND reorder_level > 0 AND qty <= reorder_level'),
    stockValueCents: db.prepare('SELECT COALESCE(SUM(MAX(qty,0) * COALESCE(price_cents,0)),0) n FROM products WHERE is_active = 1').get().n,
    recentEnquiries: db.prepare(`SELECT e.id, e.type, e.name, e.status, e.created_at, p.name AS product_name
      FROM enquiries e LEFT JOIN products p ON p.id = e.product_id ORDER BY e.created_at DESC LIMIT 6`).all(),
    lowStockItems: db.prepare(`SELECT id, name, qty, unit, reorder_level FROM products
      WHERE is_active = 1 AND reorder_level > 0 AND qty <= reorder_level ORDER BY qty - reorder_level LIMIT 8`).all(),
    instagram: instagramStatus(),
  });
});

/* ------------------------------------------------------------ categories */
portalApi.get('/categories', (_req, res) => ok(res, {
  categories: db.prepare(`SELECT c.*, d.name AS parent_name,
      (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS count
    FROM categories c LEFT JOIN categories d ON d.id = c.parent_id
    ORDER BY COALESCE(d.sort, c.sort), c.parent_id IS NOT NULL, c.sort, c.name`).all(),
}));

/* -------------------------------------------------------------- products */
const PRODUCT_FIELDS = ['category_id', 'name', 'sku', 'description', 'composition', 'colour', 'width_cm', 'unit',
  'price_cents', 'reorder_level', 'is_active', 'is_featured'];
const UNITS = ['metre', 'each', 'roll', 'set', 'pack'];

function validateProduct(body) {
  const v = {
    category_id: toNum(body.category_id),
    name: clip(body.name, 120),
    sku: clip(body.sku, 40) || null,
    description: clip(body.description, 5000),
    composition: clip(body.composition, 120),
    colour: clip(body.colour, 60),
    width_cm: toNum(body.width_cm),
    unit: UNITS.includes(body.unit) ? body.unit : 'metre',
    price_cents: toNum(body.price) == null ? null : Math.round(Number(body.price) * 100),
    reorder_level: toNum(body.reorder_level) ?? 0,
    is_active: body.is_active ? 1 : 0,
    is_featured: body.is_featured ? 1 : 0,
  };
  if (!v.name) return { error: 'Product name is required.' };
  if (v.price_cents != null && v.price_cents < 0) return { error: 'Price cannot be negative.' };
  if (v.reorder_level < 0) return { error: 'Reorder level cannot be negative.' };
  if (v.category_id != null && !db.prepare('SELECT 1 FROM categories WHERE id = ?').get(v.category_id)) return { error: 'Unknown category.' };
  return { value: v };
}

portalApi.get('/products', (req, res) => {
  const where = ['1=1'];
  const params = {};
  if (req.query.q) { where.push('(p.name LIKE @q OR p.sku LIKE @q OR p.colour LIKE @q)'); params.q = `%${clip(req.query.q, 60)}%`; }
  if (req.query.category) { where.push('p.category_id = @cat'); params.cat = Number(req.query.category); }
  if (req.query.filter === 'low') where.push('p.is_active = 1 AND p.reorder_level > 0 AND p.qty <= p.reorder_level');
  if (req.query.filter === 'hidden') where.push('p.is_active = 0');
  const products = db.prepare(`SELECT p.*, c.name AS category_name FROM products p
    LEFT JOIN categories c ON c.id = p.category_id WHERE ${where.join(' AND ')} ORDER BY p.name LIMIT 1000`).all(params);
  ok(res, { products });
});

portalApi.get('/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return fail(res, 404, 'Product not found.');
  const movements = db.prepare(`SELECT m.*, u.name AS user_name FROM stock_movements m
    LEFT JOIN users u ON u.id = m.user_id WHERE m.product_id = ? ORDER BY m.id DESC LIMIT 50`).all(product.id);
  const images = db.prepare('SELECT id, url, label, sort, flat_url, flat_cm FROM product_images WHERE product_id = ? ORDER BY sort, id').all(product.id);
  ok(res, { product, movements, images });
});

portalApi.post('/products/:id/images', async (req, res) => {
  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(req.params.id);
  if (!product) return fail(res, 404, 'Product not found.');
  const url = String(req.body?.url || '');
  if (!/^\/uploads\/[A-Za-z0-9][\w-]*\.(jpe?g|png|webp)$/i.test(url)) return fail(res, 400, 'Upload the image first.');
  const bytes = await files.get(url);
  if (!bytes) return fail(res, 400, 'Upload the image first.');
  await addProductImage(product.id, url, clip(req.body.label, 60), bytes);
  ok(res);
});

const UPLOAD_URL = /^\/uploads\/[A-Za-z0-9][\w-]*\.(jpe?g|png|webp)$/i;
const MIN_FLAT_CM = 5;
const MAX_FLAT_CM = 1000;

portalApi.patch('/products/:id/images/:imageId', async (req, res) => {
  const img = db.prepare('SELECT * FROM product_images WHERE id = ? AND product_id = ?').get(req.params.imageId, req.params.id);
  if (!img) return fail(res, 404, 'Image not found.');
  // Full-width sample: a flat photo (an /uploads/ image, or '' to remove) and the width it shows, in cm.
  const flatUrl = req.body?.flat_url;
  if (flatUrl !== undefined && flatUrl !== '' && (!UPLOAD_URL.test(String(flatUrl)) || !(await files.get(String(flatUrl))))) {
    return fail(res, 400, 'Upload the flat photo first.');
  }
  const flatCm = req.body?.flat_cm === undefined || req.body.flat_cm === '' || req.body.flat_cm === null ? undefined : toNum(req.body.flat_cm);
  if (flatCm !== undefined && (flatCm == null || flatCm < MIN_FLAT_CM || flatCm > MAX_FLAT_CM)) {
    return fail(res, 400, `How wide the flat photo is must be between ${MIN_FLAT_CM} and ${MAX_FLAT_CM} cm.`);
  }
  db.transaction(() => {
    if (req.body?.label !== undefined) db.prepare('UPDATE product_images SET label = ? WHERE id = ?').run(clip(req.body.label, 60), img.id);
    if (flatUrl !== undefined) db.prepare('UPDATE product_images SET flat_url = ? WHERE id = ?').run(flatUrl || null, img.id);
    if (flatCm !== undefined) db.prepare('UPDATE product_images SET flat_cm = ? WHERE id = ?').run(round2(flatCm), img.id);
    if (req.body?.flat_cm === '' || req.body?.flat_cm === null) db.prepare('UPDATE product_images SET flat_cm = NULL WHERE id = ?').run(img.id);
    if (req.body?.main) {
      db.prepare('UPDATE product_images SET sort = sort + 1 WHERE product_id = ?').run(img.product_id);
      db.prepare('UPDATE product_images SET sort = 0 WHERE id = ?').run(img.id);
    }
    syncMainImage(img.product_id);
  })();
  ok(res);
});

portalApi.delete('/products/:id/images/:imageId', (req, res) => {
  const info = db.prepare('DELETE FROM product_images WHERE id = ? AND product_id = ?').run(req.params.imageId, req.params.id);
  if (!info.changes) return fail(res, 404, 'Image not found.');
  syncMainImage(Number(req.params.id));
  ok(res);
});

portalApi.post('/products', (req, res) => {
  const { error, value } = validateProduct(req.body || {});
  if (error) return fail(res, 400, error);
  const openingQty = Math.max(0, toNum(req.body.qty) ?? 0);
  const id = db.transaction(() => {
    const info = db.prepare(`INSERT INTO products (${PRODUCT_FIELDS.join(', ')}, slug, qty, instagram_id)
      VALUES (${PRODUCT_FIELDS.map((f) => `@${f}`).join(', ')}, @slug, @qty, @instagram_id)`)
      .run({ ...value, slug: uniqueProductSlug(value.name), qty: openingQty, instagram_id: clip(req.body.instagram_id, 40) || null });
    if (openingQty) {
      db.prepare(`INSERT INTO stock_movements (product_id, change, balance_after, reason, note, user_id)
        VALUES (?, ?, ?, 'opening', 'Opening stock', ?)`).run(info.lastInsertRowid, openingQty, openingQty, req.user.id);
    }
    return info.lastInsertRowid;
  })();
  ok(res, { id });
});

portalApi.put('/products/:id', (req, res) => {
  const existing = db.prepare('SELECT id, name, slug FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return fail(res, 404, 'Product not found.');
  const { error, value } = validateProduct(req.body || {});
  if (error) return fail(res, 400, error);
  const slug = value.name === existing.name ? existing.slug : uniqueProductSlug(value.name, existing.id);
  db.prepare(`UPDATE products SET ${PRODUCT_FIELDS.map((f) => `${f} = @${f}`).join(', ')}, slug = @slug,
    updated_at = datetime('now') WHERE id = @id`).run({ ...value, slug, id: existing.id });
  ok(res);
});

portalApi.delete('/products/:id', requireOwner, (req, res) => {
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  return info.changes ? ok(res) : fail(res, 404, 'Product not found.');
});

/** Stock movement: receive (+), sale (-), or adjust (set a counted balance). */
portalApi.post('/products/:id/stock', (req, res) => {
  const reason = ['receive', 'sale', 'adjust'].includes(req.body?.reason) ? req.body.reason : null;
  const amount = toNum(req.body?.amount);
  if (!reason || amount == null || amount < 0) return fail(res, 400, 'Choose a movement type and enter a valid quantity.');
  const result = db.transaction(() => {
    const p = db.prepare('SELECT id, qty FROM products WHERE id = ?').get(req.params.id);
    if (!p) return { status: 404, error: 'Product not found.' };
    const balance = round2(reason === 'adjust' ? amount : p.qty + (reason === 'receive' ? amount : -amount));
    if (balance < 0) return { status: 400, error: `Only ${round2(p.qty)} on hand. Use “Stock count” if the shelf has more than the system shows.` };
    const change = round2(balance - p.qty);
    db.prepare("UPDATE products SET qty = ?, updated_at = datetime('now') WHERE id = ?").run(balance, p.id);
    db.prepare(`INSERT INTO stock_movements (product_id, change, balance_after, reason, note, user_id)
      VALUES (?, ?, ?, ?, ?, ?)`).run(p.id, change, balance, reason, clip(req.body.note, 200), req.user.id);
    return { qty: balance };
  })();
  if (result.error) return fail(res, result.status, result.error);
  ok(res, { qty: result.qty });
});

portalApi.get('/stock.csv', (_req, res) => {
  const rows = db.prepare(`SELECT p.sku, p.name, c.name AS category, p.colour, p.unit, p.qty, p.reorder_level,
    p.price_cents, p.is_active FROM products p LEFT JOIN categories c ON c.id = p.category_id ORDER BY c.sort, p.name`).all();
  const cell = (v) => {
    const s = String(v ?? '');
    // Prefix formula-looking values so Excel never executes them.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [['Code', 'Name', 'Category', 'Colour', 'Unit', 'On hand', 'Reorder at', 'Price (R)', 'On website'].join(',')];
  rows.forEach((r) => lines.push([r.sku, r.name, r.category, r.colour, r.unit, r.qty, r.reorder_level,
    r.price_cents == null ? '' : (r.price_cents / 100).toFixed(2), r.is_active ? 'Yes' : 'No'].map(cell).join(',')));
  res.setHeader('Content-Disposition', `attachment; filename="kh-stock-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.type('text/csv').send(`﻿${lines.join('\r\n')}`);
});

/* --------------------------------------------------------------- uploads */
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const upload = multer({
  storage: multer.memoryStorage(), // then saved via the file store (disk under Node, R2 on Cloudflare)
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, Boolean(IMAGE_TYPES[file.mimetype])),
});

/** Check the file really starts with a JPEG/PNG/WebP signature, not just a claimed MIME type. */
function looksLikeImage(buf) {
  return buf.length > 12 && ( (buf[0] === 0xff && buf[1] === 0xd8)
    || buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    || (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP'));
}

portalApi.post('/upload', (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) return fail(res, 400, err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 8 MB).' : 'Upload failed.');
    if (!req.file) return fail(res, 400, 'Please choose a JPG, PNG or WebP image.');
    if (!looksLikeImage(req.file.buffer)) return fail(res, 400, 'That file is not a valid image.');
    const name = `p-${crypto.randomBytes(10).toString('hex')}${IMAGE_TYPES[req.file.mimetype]}`;
    try {
      await files.put(name, req.file.buffer);
    } catch (e) {
      log.error('Saving upload failed', e);
      return fail(res, 500, 'Could not save the image. Please try again.');
    }
    ok(res, { url: `/uploads/${name}` });
  });
});

/* ------------------------------------------------------------- enquiries */
const STATUSES = ['new', 'in_progress', 'quoted', 'won', 'closed'];

portalApi.get('/enquiries', (req, res) => {
  const status = STATUSES.includes(req.query.status) ? req.query.status : null;
  const open = req.query.status === 'open';
  const where = status ? 'WHERE e.status = @status' : open ? "WHERE e.status IN ('new','in_progress','quoted')" : '';
  const enquiries = db.prepare(`SELECT e.*, p.name AS product_name, p.slug AS product_slug FROM enquiries e
    LEFT JOIN products p ON p.id = e.product_id ${where} ORDER BY e.created_at DESC LIMIT 500`).all(status ? { status } : {});
  ok(res, { enquiries: enquiries.map((x) => ({ ...x, details: JSON.parse(x.details || '{}') })) });
});

portalApi.get('/enquiries/:id', (req, res) => {
  const e = db.prepare(`SELECT e.*, p.name AS product_name, p.slug AS product_slug FROM enquiries e
    LEFT JOIN products p ON p.id = e.product_id WHERE e.id = ?`).get(req.params.id);
  if (!e) return fail(res, 404, 'Enquiry not found.');
  ok(res, { enquiry: { ...e, details: JSON.parse(e.details || '{}') } });
});

portalApi.patch('/enquiries/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(req.params.id);
  if (!existing) return fail(res, 404, 'Enquiry not found.');
  const status = req.body?.status === undefined ? existing.status : req.body.status;
  if (!STATUSES.includes(status)) return fail(res, 400, 'Unknown status.');
  const notes = req.body?.staff_notes === undefined ? existing.staff_notes : clip(req.body.staff_notes, 4000);
  db.prepare("UPDATE enquiries SET status = ?, staff_notes = ?, updated_at = datetime('now') WHERE id = ?").run(status, notes, existing.id);
  ok(res);
});

portalApi.delete('/enquiries/:id', requireOwner, (req, res) => {
  const info = db.prepare('DELETE FROM enquiries WHERE id = ?').run(req.params.id);
  return info.changes ? ok(res) : fail(res, 404, 'Enquiry not found.');
});

/* ------------------------------------------------------------- instagram */
portalApi.get('/instagram', (_req, res) => ok(res, {
  status: instagramStatus(),
  posts: db.prepare('SELECT * FROM instagram_posts ORDER BY posted_at DESC LIMIT 60').all(),
}));

portalApi.post('/instagram/connect', requireOwner, async (req, res) => {
  try { ok(res, { status: await connectInstagram(req.body?.token) }); } catch (err) { fail(res, 400, err.message); }
});
portalApi.post('/instagram/disconnect', requireOwner, (_req, res) => { disconnectInstagram(); ok(res); });
portalApi.post('/instagram/sync', async (_req, res) => {
  try { ok(res, await syncInstagram()); } catch (err) { fail(res, 502, err.message); }
});
portalApi.patch('/instagram/:id', (req, res) => {
  const info = db.prepare('UPDATE instagram_posts SET hidden = ? WHERE id = ?').run(req.body?.hidden ? 1 : 0, req.params.id);
  return info.changes ? ok(res) : fail(res, 404, 'Post not found.');
});

/** Turn an Instagram post into a hidden draft product, ready to price and publish. */
portalApi.post('/instagram/:id/to-product', async (req, res) => {
  const post = db.prepare('SELECT * FROM instagram_posts WHERE id = ?').get(req.params.id);
  if (!post) return fail(res, 404, 'Post not found.');
  try {
    const image = await savePostImage(post);
    const caption = post.caption.replace(/#\w+/g, '').trim();
    const name = clip(caption.split('\n')[0], 80) || 'New arrival';
    const info = db.prepare(`INSERT INTO products (name, slug, description, image, is_active, instagram_id)
      VALUES (?, ?, ?, ?, 0, ?)`).run(name, uniqueProductSlug(name), clip(caption, 5000), image, post.id);
    try {
      await addProductImage(info.lastInsertRowid, image);
    } catch (err) {
      db.prepare('DELETE FROM products WHERE id = ?').run(info.lastInsertRowid); // no half-made drafts on retry
      throw err;
    }
    ok(res, { id: info.lastInsertRowid });
  } catch (err) { fail(res, 502, err.message); }
});

/* -------------------------------------------------------------- settings */
const EDITABLE_SETTINGS = ['business_name', 'tagline', 'address_line1', 'address_line2', 'phone', 'mobile', 'whatsapp',
  'email', 'facebook_url', 'instagram_handle', 'hours', 'notify_email', 'show_prices', 'announcement',
  'orders_enabled', 'delivery_cents', 'free_delivery_over_cents', 'delivery_note', 'eft_details', 'google_review_url', 'google_place_id', 'cf_beacon_token'];

portalApi.get('/settings', (_req, res) => {
  const s = getSettings();
  ok(res, { settings: Object.fromEntries(EDITABLE_SETTINGS.map((k) => [k, s[k] ?? ''])), payfastConfigured: Boolean(PAYFAST.merchantId), payfastSandbox: PAYFAST.sandbox });
});

portalApi.put('/settings', requireOwner, (req, res) => {
  const body = req.body || {};
  if (body.hours !== undefined) {
    try {
      const h = JSON.parse(body.hours);
      const valid = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].every((d) => h[d] === null
        || (Array.isArray(h[d]) && h[d].length === 2 && h[d].every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t))));
      if (!valid) return fail(res, 400, 'Trading hours must be HH:MM times.');
    } catch { return fail(res, 400, 'Trading hours are not valid.'); }
  }
  if (body.whatsapp !== undefined && !/^\d{10,15}$/.test(body.whatsapp)) return fail(res, 400, 'WhatsApp number must be digits only, e.g. 27631305289.');
  for (const k of ['delivery_cents', 'free_delivery_over_cents']) {
    if (body[k] !== undefined && body[k] !== '' && !/^\d{1,8}$/.test(String(body[k]))) return fail(res, 400, 'Delivery amounts must be whole cents, or blank.');
  }
  if (body.orders_enabled !== undefined && !['0', '1'].includes(String(body.orders_enabled))) return fail(res, 400, 'Invalid ordering switch.');
  if (body.google_review_url && !/^https:\/\/(g\.page|www\.google\.|maps\.app\.goo\.gl|search\.google\.com)/.test(body.google_review_url)) {
    return fail(res, 400, 'Google review link must be a Google URL.');
  }
  if (body.instagram_handle !== undefined && !/^[\w.]{1,30}$/.test(body.instagram_handle)) return fail(res, 400, 'Instagram handle looks wrong.');
  if (body.cf_beacon_token && !/^[a-f0-9]{32}$/.test(body.cf_beacon_token)) return fail(res, 400, 'The Cloudflare Web Analytics token is the 32-character code from the snippet.');
  if (body.facebook_url && !/^https:\/\/(www\.|web\.)?facebook\.com\//.test(body.facebook_url)) return fail(res, 400, 'Facebook link must start with https://www.facebook.com/');
  db.transaction(() => EDITABLE_SETTINGS.forEach((k) => {
    if (body[k] !== undefined) setSetting(k, clip(body[k], ['hours', 'eft_details'].includes(k) ? 600 : 300));
  }))();
  ok(res);
});

/* ----------------------------------------------------------------- users */
portalApi.get('/users', requireOwner, (_req, res) => ok(res, { users: db.prepare('SELECT id, username, name, role, created_at FROM users ORDER BY name').all() }));

portalApi.post('/users', requireOwner, (req, res) => {
  const username = clip(req.body?.username, 60).toLowerCase();
  const name = clip(req.body?.name, 80);
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'owner' ? 'owner' : 'staff';
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) return fail(res, 400, 'Username: 3+ letters/numbers, no spaces.');
  if (!name) return fail(res, 400, 'Name is required.');
  if (password.length < 10) return fail(res, 400, 'Password must be at least 10 characters.');
  try {
    db.prepare('INSERT INTO users (username, name, password_hash, role) VALUES (?, ?, ?, ?)').run(username, name, hashPassword(password), role);
    ok(res);
  } catch { fail(res, 400, 'That username is already taken.'); }
});

portalApi.delete('/users/:id', requireOwner, (req, res) => {
  if (Number(req.params.id) === req.user.id) return fail(res, 400, 'You cannot remove yourself.');
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  ok(res);
});

portalApi.post('/password', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(String(req.body?.current || ''), user.password_hash)) return fail(res, 400, 'Current password is wrong.');
  const next = String(req.body?.next || '');
  if (next.length < 10) return fail(res, 400, 'New password must be at least 10 characters.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), user.id);
  // Sign out every other device that was using the old password.
  revokeOtherSessions(req, user.id);
  ok(res);
});

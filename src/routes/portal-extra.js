/* Portal API for orders, makers, alerts and reviews. Mounted after the staff guard. */
import express from 'express';
import { db, getSettings } from '../db.js';
import { SITE_URL, PAYFAST } from '../config.js';
import { requireOwner } from '../auth.js';
import { clip } from '../enquiries.js';
import { getOrder, setOrderStatus } from '../orders.js';
import { sendMail, sendOrderEmails, emailEnabled } from '../mailer.js';
import { unsubscribeUrl } from '../views/community.js';
import { syncGoogleReviews, googleSyncAvailable } from '../reviews.js';

export const portalExtra = express.Router();
const ok = (res, data = {}) => res.json({ ok: true, ...data });
const fail = (res, status, error) => res.status(status).json({ ok: false, error });
const waNumber = (n) => String(n || '').replace(/\D/g, '').replace(/^0/, '27');

/* ------------------------------------------------------------------ orders */
const ORDER_STATUSES = ['pending', 'paid', 'ready', 'completed', 'cancelled'];

portalExtra.get('/orders', (req, res) => {
  const status = ORDER_STATUSES.includes(req.query.status) ? req.query.status : null;
  const open = req.query.status === 'open';
  const where = status ? 'WHERE status = @status' : open ? "WHERE status IN ('pending','paid','ready')" : '';
  ok(res, {
    orders: db.prepare(`SELECT id, reference, customer_name, phone, fulfilment, status, payment_method, total_cents, created_at,
      staff_notes LIKE '⚠%' AS flagged
      FROM orders ${where} ORDER BY created_at DESC LIMIT 500`).all(status ? { status } : {}),
    payfast: Boolean(PAYFAST.merchantId), sandbox: PAYFAST.sandbox,
  });
});

portalExtra.get('/orders/:id', (req, res) => {
  const order = getOrder(Number(req.params.id));
  return order ? ok(res, { order }) : fail(res, 404, 'Order not found.');
});

portalExtra.patch('/orders/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!getOrder(id)) return fail(res, 404, 'Order not found.');
  if (req.body?.staff_notes !== undefined) {
    db.prepare("UPDATE orders SET staff_notes = ?, updated_at = datetime('now') WHERE id = ?").run(clip(req.body.staff_notes, 4000), id);
  }
  if (req.body?.status) {
    if (!ORDER_STATUSES.includes(req.body.status)) return fail(res, 400, 'Unknown status.');
    const r = setOrderStatus(id, req.body.status, req.user.id);
    if (r.error) return fail(res, 400, r.error);
    const order = getOrder(id);
    if (['paid', 'ready'].includes(req.body.status)) sendOrderEmails(order, req.body.status);
  }
  ok(res, { order: getOrder(id) });
});

/* ------------------------------------------------------------------ makers */
const MAKER_FIELDS = ['name', 'business', 'services', 'area', 'phone', 'whatsapp', 'email', 'instagram', 'about'];

function makerBody(body) {
  const v = Object.fromEntries(MAKER_FIELDS.map((k) => [k, clip(body[k], k === 'about' ? 600 : 120)]));
  v.instagram = v.instagram.replace(/[^\w.]/g, '');
  v.image = /^\/uploads\/[\w.-]+$/.test(body.image || '') ? body.image : null;
  v.is_published = body.is_published ? 1 : 0;
  v.sort = Number(body.sort) || 0;
  return v.name ? { value: v } : { error: 'Name is required.' };
}

portalExtra.get('/makers', (_req, res) => ok(res, { makers: db.prepare('SELECT * FROM makers ORDER BY is_published DESC, sort, name').all() }));

portalExtra.post('/makers', (req, res) => {
  const { error, value } = makerBody(req.body || {});
  if (error) return fail(res, 400, error);
  const cols = Object.keys(value);
  const info = db.prepare(`INSERT INTO makers (${cols.join(',')}) VALUES (${cols.map((c) => `@${c}`).join(',')})`).run(value);
  ok(res, { id: info.lastInsertRowid });
});

portalExtra.put('/makers/:id', (req, res) => {
  const { error, value } = makerBody(req.body || {});
  if (error) return fail(res, 400, error);
  const info = db.prepare(`UPDATE makers SET ${Object.keys(value).map((c) => `${c} = @${c}`).join(', ')} WHERE id = @id`).run({ ...value, id: Number(req.params.id) });
  return info.changes ? ok(res) : fail(res, 404, 'Maker not found.');
});

portalExtra.delete('/makers/:id', requireOwner, (req, res) => {
  db.prepare('DELETE FROM makers WHERE id = ?').run(req.params.id);
  ok(res);
});

/** Turn a "join the directory" enquiry into an unpublished maker listing. */
portalExtra.post('/makers/from-enquiry/:id', (req, res) => {
  const e = db.prepare("SELECT * FROM enquiries WHERE id = ? AND type = 'maker'").get(req.params.id);
  if (!e) return fail(res, 404, 'Application not found.');
  if (e.status === 'won') return fail(res, 400, 'This application has already been added to the directory.');
  const d = JSON.parse(e.details || '{}');
  const info = db.prepare(`INSERT INTO makers (name, business, services, area, phone, whatsapp, email, instagram, about)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(e.name, d.business || '', d.services || '', d.area || '', e.phone, e.phone, e.email,
    (d.instagram || '').replace(/[^\w.]/g, ''), clip(e.message, 600));
  db.prepare("UPDATE enquiries SET status = 'won', updated_at = datetime('now') WHERE id = ?").run(e.id);
  ok(res, { id: info.lastInsertRowid });
});

/* ------------------------------------------------------------------ alerts */
/* ------------------------------------------------- what customers search for */
const SEARCH_REPORT_DAYS = 90;
portalExtra.get('/searches', (_req, res) => {
  const since = `-${SEARCH_REPORT_DAYS} days`;
  ok(res, {
    days: SEARCH_REPORT_DAYS,
    missed: db.prepare(`SELECT term, searches, last_at FROM search_log WHERE results = 0 AND last_at >= datetime('now', ?)
      ORDER BY searches DESC, last_at DESC LIMIT 25`).all(since),
    top: db.prepare(`SELECT term, searches, results FROM search_log WHERE last_at >= datetime('now', ?)
      ORDER BY searches DESC LIMIT 15`).all(since),
  });
});
portalExtra.delete('/searches', requireOwner, (_req, res) => { db.prepare('DELETE FROM search_log').run(); ok(res); });

portalExtra.get('/alerts', (_req, res) => {
  const one = (sql) => db.prepare(sql).get().n;
  const restock = db.prepare(`SELECT p.id, p.name, p.slug, p.qty, p.unit, COUNT(*) AS waiting FROM subscribers s JOIN products p ON p.id = s.product_id
    WHERE s.kind = 'restock' AND s.notified_at IS NULL AND s.unsubscribed_at IS NULL GROUP BY p.id ORDER BY (p.qty > 0) DESC, waiting DESC`).all();
  const since = getSettings().last_news_at || '1970-01-01';
  const fresh = db.prepare("SELECT id, name, slug, image FROM products WHERE is_active = 1 AND created_at > ? ORDER BY created_at DESC LIMIT 30").all(since);
  ok(res, {
    newsSubscribers: one("SELECT COUNT(*) n FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL"),
    emailSubscribers: one("SELECT COUNT(*) n FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL AND email != '' AND confirmed_at IS NOT NULL"),
    whatsappSubscribers: one("SELECT COUNT(*) n FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL AND whatsapp != ''"),
    restock, fresh, lastNewsAt: getSettings().last_news_at || '', emailEnabled: emailEnabled(),
  });
});

const MAX_SEND = 500;
// Statements are prepared on use: on Cloudflare the database only exists once the Durable Object starts.
const claim = { run: (id) => db.prepare("UPDATE subscribers SET notified_at = datetime('now') WHERE id = ? AND notified_at IS NULL").run(id) };
const unclaim = { run: (id) => db.prepare('UPDATE subscribers SET notified_at = NULL WHERE id = ?').run(id) };

/**
 * Tell everyone waiting for a product that it is back. Each subscriber is claimed before sending,
 * so a double click can't message anyone twice; a failed email is un-claimed so it can be retried.
 * Emails go only to confirmed addresses; WhatsApp numbers come back as links for staff to send.
 */
portalExtra.post('/alerts/restock/:productId', async (req, res) => {
  const p = db.prepare('SELECT id, name, slug, qty FROM products WHERE id = ?').get(req.params.productId);
  if (!p) return fail(res, 404, 'Product not found.');
  if (p.qty <= 0) return fail(res, 400, 'This fabric is still out of stock — record the delivery first.');
  const subs = db.prepare(`SELECT * FROM subscribers WHERE kind = 'restock' AND product_id = ? AND notified_at IS NULL AND unsubscribed_at IS NULL
    LIMIT ${MAX_SEND}`).all(p.id);
  const url = `${SITE_URL}/catalogue/${p.slug}`;
  const message = `Hi! Good news from K & H Fabrics: ${p.name} is back in stock. ${url}`;
  let emailed = 0;
  const whatsapp = [];
  for (const s of subs) {
    if (!claim.run(s.id).changes) continue; // someone else is already sending to this person
    let delivered = false;
    if (s.email && s.confirmed_at) {
      delivered = await sendMail({ to: s.email, subject: `${p.name} is back in stock at K & H Fabrics`, unsubscribe: unsubscribeUrl(s.token),
        text: `Good news: ${p.name} is back in stock.

${url}

Pop in or reply to reserve some.

Unsubscribe: ${unsubscribeUrl(s.token)}` });
      if (delivered) emailed += 1;
    }
    if (s.whatsapp) { whatsapp.push(`https://wa.me/${waNumber(s.whatsapp)}?text=${encodeURIComponent(message)}`); delivered = true; }
    if (!delivered) unclaim.run(s.id);
  }
  ok(res, { emailed, whatsapp, waiting: subs.length - emailed - whatsapp.length });
});

const NEWS_COOLDOWN_MINUTES = 10;

/** New-arrivals bulletin: emails confirmed news subscribers (with unsubscribe links) and returns WhatsApp text to share. */
portalExtra.post('/alerts/news', requireOwner, async (req, res) => {
  const ids = (Array.isArray(req.body?.product_ids) ? req.body.product_ids : []).map(Number).filter(Number.isInteger).slice(0, 12);
  const products = ids.length ? db.prepare(`SELECT name, slug FROM products WHERE is_active = 1 AND id IN (${ids.map(() => '?').join(',')})`).all(...ids) : [];
  const intro = clip(req.body?.intro, 600) || 'New fabric has just landed at K & H Fabrics!';
  if (!products.length) return fail(res, 400, 'Choose at least one product to feature.');
  const list = products.map((p) => `• ${p.name} — ${SITE_URL}/catalogue/${p.slug}`).join('\n');
  let emailed = 0;
  if (req.body?.send_email) {
    const last = getSettings().last_news_at;
    if (last && Date.parse(`${last.replace(' ', 'T')}Z`) > Date.now() - NEWS_COOLDOWN_MINUTES * 60000) {
      return fail(res, 429, 'An update was emailed a few minutes ago — wait a little before sending another.');
    }
    // Record the send before mailing so a double click can't send it twice.
    db.prepare("INSERT INTO settings (key, value) VALUES ('last_news_at', datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
    const subs = db.prepare(`SELECT email, token FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL AND email != ''
      AND confirmed_at IS NOT NULL LIMIT ${MAX_SEND}`).all();
    for (const s of subs) {
      if (await sendMail({ to: s.email, subject: 'Just landed at K & H Fabrics', unsubscribe: unsubscribeUrl(s.token),
        text: `${intro}

${list}

See everything new: ${SITE_URL}/new

Unsubscribe: ${unsubscribeUrl(s.token)}` })) emailed += 1;
    }
  }
  const numbers = db.prepare("SELECT whatsapp FROM subscribers WHERE kind = 'news' AND unsubscribed_at IS NULL AND whatsapp != ''").all().map((r) => r.whatsapp);
  ok(res, { emailed, whatsappText: `${intro}

${list}

${SITE_URL}/new`, whatsappNumbers: numbers });
});

portalExtra.get('/subscribers.csv', requireOwner, (_req, res) => {
  const rows = db.prepare(`SELECT s.kind, s.email, s.whatsapp, s.interests, p.name AS product, s.consent_at, s.notified_at, s.unsubscribed_at
    FROM subscribers s LEFT JOIN products p ON p.id = s.product_id ORDER BY s.created_at DESC`).all();
  const cell = (v) => { const s = String(v ?? ''); const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const lines = [['Type', 'Email', 'WhatsApp', 'Interests', 'Product', 'Consent', 'Notified', 'Unsubscribed'].join(',')]
    .concat(rows.map((r) => [r.kind, r.email, r.whatsapp, r.interests, r.product, r.consent_at, r.notified_at, r.unsubscribed_at].map(cell).join(',')));
  res.setHeader('Content-Disposition', 'attachment; filename="kh-subscribers.csv"');
  res.type('text/csv').send(`﻿${lines.join('\r\n')}`);
});

/* ----------------------------------------------------------------- reviews */
portalExtra.get('/reviews', (_req, res) => ok(res, {
  reviews: db.prepare('SELECT * FROM reviews ORDER BY reviewed_on DESC, id DESC').all(),
  googleSync: googleSyncAvailable(),
}));

portalExtra.post('/reviews', (req, res) => {
  const b = req.body || {};
  const rating = Math.round(Number(b.rating));
  const v = { author: clip(b.author, 80), body: clip(b.body, 2000), rating, source: ['google', 'facebook', 'in-store'].includes(b.source) ? b.source : 'google',
    url: /^https:\/\//.test(b.source_url || '') ? clip(b.source_url, 300) : '', date: /^\d{4}-\d{2}-\d{2}$/.test(b.reviewed_on || '') ? b.reviewed_on : '' };
  if (!v.author || !v.body || !(rating >= 1 && rating <= 5)) return fail(res, 400, 'Author, review text and a 1–5 rating are required.');
  db.prepare('INSERT INTO reviews (author, rating, body, source, source_url, reviewed_on) VALUES (@author, @rating, @body, @source, @url, @date)').run(v);
  ok(res);
});

portalExtra.patch('/reviews/:id', (req, res) => {
  db.prepare('UPDATE reviews SET is_published = ? WHERE id = ?').run(req.body?.is_published ? 1 : 0, req.params.id);
  ok(res);
});

portalExtra.delete('/reviews/:id', requireOwner, (req, res) => {
  db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id);
  ok(res);
});

portalExtra.post('/reviews/sync-google', requireOwner, async (_req, res) => {
  try { ok(res, await syncGoogleReviews()); } catch (err) { fail(res, 400, err.message); }
});

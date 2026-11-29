/* Routes for the tools, community and occasion pages, plus the alerts API. */
import express from 'express';
import { thumb } from '../thumbs.js';
import crypto from 'node:crypto';
import { db, getSettings } from '../db.js';
import { rateLimit } from '../auth.js';
import { SITE_URL } from '../config.js';
import { sendMail, emailEnabled } from '../mailer.js';
import { publicInstagramPosts } from '../instagram.js';
import { occasionBySlug } from '../occasions.js';
import { EMAIL_RE, clip } from '../enquiries.js';
import {
  PRODUCT_SELECT, categoryTree, productsInCategories, newArrivals, fabricPhotos, NEW_ARRIVAL_DAYS,
} from '../queries.js';
import * as community from '../views/community.js';
import { occasionCovers } from './public.js';
import * as tools from '../views/tools.js';

export const featuresRouter = express.Router();

featuresRouter.get('/new', (_req, res) => {
  res.send(community.newArrivalsPage({
    settings: getSettings(), products: newArrivals(48), posts: publicInstagramPosts(8), departments: categoryTree(), days: NEW_ARRIVAL_DAYS,
  }));
});

featuresRouter.get('/occasions', (_req, res) => {
  res.send(community.occasionsIndex({ settings: getSettings(), occasions: occasionCovers() }));
});

featuresRouter.get('/occasions/:slug', (req, res, next) => {
  const occasion = occasionBySlug(req.params.slug);
  if (!occasion) return next();
  const cover = occasionCovers().find((o) => o.slug === occasion.slug)?.cover || '';
  res.send(community.occasionPage({ settings: getSettings(), occasion, products: productsInCategories(occasion.categories, 12), cover }));
});

featuresRouter.get('/makers', (req, res) => {
  const makers = db.prepare('SELECT * FROM makers WHERE is_published = 1 ORDER BY sort, name').all();
  res.send(community.makersPage({ settings: getSettings(), makers, service: clip(req.query.service, 40) }));
});

featuresRouter.get('/tools', (_req, res) => res.send(tools.toolsHub({ settings: getSettings() })));

featuresRouter.get('/calculator', (req, res) => {
  const fabrics = db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1 AND p.unit = 'metre' ORDER BY d.sort, p.name`).all();
  const query = {
    mode: clip(req.query.mode, 10), track: Number(req.query.track) || '', drop: Number(req.query.drop) || '',
  };
  res.send(tools.calculatorPage({ settings: getSettings(), fabrics, query }));
});

featuresRouter.get('/visualiser', (req, res) => {
  const fabrics = fabricPhotos();
  const slug = String(req.query.fabric || '');
  const design = String(req.query.design || '');
  // Open on the colourway the customer was looking at, if they came from a product page.
  const initial = slug ? (fabrics.find((f) => f.slug === slug && design && f.label === design) || fabrics.find((f) => f.slug === slug)) : null;
  res.send(tools.visualiserPage({ settings: getSettings(), fabrics, initial }));
});

featuresRouter.get('/swatches', (_req, res) => res.send(tools.swatchesPage({ settings: getSettings() })));

/* ---------------- fabric board (favourites live in the browser; ?items= is a shared, read-only board) ---------------- */
const MAX_SHARED_BOARD = 40;
featuresRouter.get('/board', (req, res) => {
  const wanted = String(req.query.items || '').split('|').filter(Boolean).slice(0, MAX_SHARED_BOARD)
    .map((part) => { const [slug, design = ''] = part.split('~'); return { slug: clip(slug, 90), design: clip(design, 60) }; });
  const find = db.prepare('SELECT id, slug, name, image, unit, price_cents FROM products WHERE slug = ? AND is_active = 1');
  const settings = getSettings();
  // A design name is only shown if the product really has it (a crafted link can't put other words on the page).
  const hasDesign = db.prepare("SELECT 1 FROM product_images WHERE product_id = ? AND label = ? AND label != ''");
  const shared = wanted.map((w) => ({ w, p: find.get(w.slug) })).filter(({ p }) => p).map(({ w, p }) => ({
    id: p.id, slug: p.slug, name: p.name, image: thumb(p.image) || '', unit: p.unit,
    price: settings.show_prices === '1' ? p.price_cents : null, design: w.design && hasDesign.get(p.id, w.design) ? w.design : '',
  }));
  res.setHeader('X-Robots-Tag', 'noindex');
  res.send(tools.boardPage({ settings, shared }));
});

/* ---------------- alerts: new arrivals and back-in-stock (opt-in) ---------------- */
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

export function validateSubscription(body) {
  const kind = body.kind === 'restock' ? 'restock' : 'news';
  const email = clip(body.email, 160).toLowerCase();
  const whatsapp = clip(body.whatsapp, 20).replace(/[^\d+]/g, '');
  if (!email && !whatsapp) return { error: 'Please give an email address or WhatsApp number.' };
  if (email && !EMAIL_RE.test(email)) return { error: 'That email address doesn’t look right.' };
  if (whatsapp && !/^\+?\d{9,15}$/.test(whatsapp)) return { error: 'That WhatsApp number doesn’t look right.' };
  if (body.consent !== true) return { error: 'Please tick the box to agree to us contacting you.' };
  const deptSlugs = new Set(db.prepare('SELECT slug FROM categories WHERE parent_id IS NULL').all().map((r) => r.slug));
  const interests = asList(body.interests).filter((s) => deptSlugs.has(s)).join(',');
  let productId = null;
  if (kind === 'restock') {
    productId = Number(body.product_id);
    if (!db.prepare('SELECT 1 FROM products WHERE id = ? AND is_active = 1').get(productId)) return { error: 'That fabric is no longer listed.' };
  }
  return { value: { kind, email, whatsapp: whatsapp.replace(/^0/, '27'), interests, product_id: productId, name: clip(body.name, 80) } };
}

/** Email addresses must be confirmed (double opt-in) before they receive anything. */
function sendConfirmation(sub) {
  if (!sub.email || !emailEnabled()) return;
  sendMail({
    to: sub.email, subject: 'Please confirm your K & H Fabrics alerts',
    text: `Hi! Someone (hopefully you) asked K & H Fabrics to email ${sub.kind === 'restock' ? 'when a fabric is back in stock' : 'when new fabric arrives'}.

Confirm here: ${SITE_URL}/confirm/${sub.token}

If this wasn't you, ignore this email and you won't hear from us.`,
  });
}

featuresRouter.post('/api/subscribe', express.json({ limit: '10kb' }),
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }),
  (req, res) => {
    if (req.body?.website) return res.json({ ok: true });
    const { error, value } = validateSubscription(req.body || {});
    if (error) return res.status(400).json({ ok: false, error });
    const existing = db.prepare(`SELECT id FROM subscribers WHERE kind = @kind AND unsubscribed_at IS NULL AND notified_at IS NULL
      AND product_id IS @product_id AND ((@email != '' AND email = @email) OR (@whatsapp != '' AND whatsapp = @whatsapp))`).get(value);
    if (!existing) {
      const sub = { ...value, token: crypto.randomBytes(18).toString('base64url') };
      db.prepare(`INSERT INTO subscribers (name, email, whatsapp, kind, product_id, interests, token, consent_at)
        VALUES (@name, @email, @whatsapp, @kind, @product_id, @interests, @token, datetime('now'))`).run(sub);
      sendConfirmation(sub);
    }
    const checkEmail = value.email && emailEnabled() ? ' Please check your email to confirm.' : '';
    res.json({ ok: true, message: `${value.kind === 'restock' ? 'Done! We’ll let you know when it’s back.' : 'You’re on the list.'}${checkEmail}` });
  });

featuresRouter.get('/confirm/:token', (req, res) => {
  const sub = db.prepare('SELECT token, confirmed_at FROM subscribers WHERE token = ? AND unsubscribed_at IS NULL').get(req.params.token);
  res.send(community.confirmPage({ settings: getSettings(), token: sub && !sub.confirmed_at ? sub.token : null, already: Boolean(sub?.confirmed_at) }));
});

featuresRouter.post('/confirm/:token', express.urlencoded({ extended: false, limit: '1kb' }), (req, res) => {
  db.prepare("UPDATE subscribers SET confirmed_at = datetime('now') WHERE token = ? AND unsubscribed_at IS NULL AND confirmed_at IS NULL").run(req.params.token);
  res.send(community.confirmPage({ settings: getSettings(), token: null, already: true }));
});

featuresRouter.get('/unsubscribe/:token', (req, res) => {
  const sub = db.prepare('SELECT id, unsubscribed_at FROM subscribers WHERE token = ?').get(req.params.token);
  res.send(community.unsubscribeConfirm({ settings: getSettings(), token: sub && !sub.unsubscribed_at ? req.params.token : null }));
});

/** Unsubscribing stops ALL alerts to that email / number, not just this one list. */
featuresRouter.post('/unsubscribe/:token', express.urlencoded({ extended: false, limit: '1kb' }), (req, res) => {
  const sub = db.prepare('SELECT email, whatsapp FROM subscribers WHERE token = ? AND unsubscribed_at IS NULL').get(req.params.token);
  if (sub) {
    db.prepare(`UPDATE subscribers SET unsubscribed_at = datetime('now') WHERE unsubscribed_at IS NULL
      AND (token = @token OR (@email != '' AND email = @email) OR (@whatsapp != '' AND whatsapp = @whatsapp))`)
      .run({ token: req.params.token, email: sub.email, whatsapp: sub.whatsapp });
  }
  res.send(community.unsubscribePage({ settings: getSettings(), done: Boolean(sub) }));
});

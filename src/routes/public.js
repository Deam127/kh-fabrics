import express from 'express';
import { db, getSettings } from '../db.js';
import { tokenize, searchFilter, correct, vocabulary as searchVocabulary } from '../search.js';
import { SITE_URL } from '../config.js';
import { rateLimit, clientIp } from '../auth.js';
import { publicInstagramPosts } from '../instagram.js';
import { validateEnquiry, saveEnquiry } from '../enquiries.js';
import * as pages from '../views/pages.js';
import { homePage } from '../views/home.js';
import { OCCASIONS } from '../occasions.js';
import {
  PRODUCT_SELECT, categoryTree, colourCounts, colourFilter, productsInCategories, newArrivals, boltImages, fabricPhotos, publishedReviews,
} from '../queries.js';

export const publicRouter = express.Router();

const NEUTRAL = new Set(['white', 'grey', 'black', 'cream']);

/** Colourful curtain/upholstery/dress photos first, so the teaser shows off the effect. */
function vizTeaserPhotos(photos) {
  const usable = photos.filter((p) => ['curtaining', 'upholstery', 'dress-fabrics', 'bridal-occasion'].includes(p.dept_slug));
  const colourful = (p) => (p.colour_families || '').split(',').some((f) => f && !NEUTRAL.has(f));
  return [...usable.filter(colourful), ...usable.filter((p) => !colourful(p))].slice(0, 8);
}

/** One cover photo per occasion, avoiding repeats where possible. */
export function occasionCovers() {
  const used = new Set();
  return OCCASIONS.map((o) => {
    const pick = productsInCategories(o.categories, 6).find((p) => p.image && !used.has(p.image));
    if (pick) used.add(pick.image);
    return { ...o, cover: pick?.image };
  });
}

publicRouter.get('/', (_req, res) => {
  const settings = getSettings();
  const arrivals = newArrivals(12);
  const featured = arrivals.length >= 4 ? arrivals : db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1
    ORDER BY p.is_featured DESC, (p.image IS NULL), p.created_at DESC LIMIT 12`).all();
  const tree = categoryTree();
  const photos = fabricPhotos();
  res.send(homePage({
    settings,
    bolts: boltImages(7),
    tapeWords: ['Bridal lace', 'Velvet', 'Jacquard', 'Printed viscose', 'Tulle', 'Shweshwe', 'Blockout', 'Sheers', 'Buttons', 'Zips', 'Threads', 'Trims'],
    departments: tree,
    colours: colourCounts(),
    arrivals: featured,
    viz: vizTeaserPhotos(photos),
    occasions: occasionCovers(),
    reviews: publishedReviews(6),
    posts: publicInstagramPosts(8),
  }));
});

const PAGE_SIZE = 24;
const MAX_RESULTS = 300;
const SORTS = {
  best: 'p.is_featured DESC, (p.image IS NULL), p.name',
  newest: 'p.created_at DESC, p.id DESC',
  'price-asc': '(p.price_cents IS NULL), p.price_cents ASC, p.name',
  'price-desc': '(p.price_cents IS NULL), p.price_cents DESC, p.name',
  name: 'p.name COLLATE NOCASE',
};
const PRICE_BANDS = {
  under100: { sql: 'p.price_cents < 10000' },
  '100to200': { sql: 'p.price_cents BETWEEN 10000 AND 20000' },
  over200: { sql: 'p.price_cents > 20000' },
};
const MAX_LOGGED_TERMS = 2000;
const BOT_UA = /bot|crawl|spider|slurp|preview|monitor/i;

const LOG_WINDOW_MS = 10 * 60 * 1000;
const LOG_MAX_PER_VISITOR = 30;
let logWindow = { start: 0, counts: new Map() };

/** Count what people search for (not bots), so the shop can see demand, especially for things not listed.
    Each visitor counts at most LOG_MAX_PER_VISITOR searches per 10 minutes, so nobody can flood the report. */
function logSearch(q, results, req) {
  if (BOT_UA.test(req.get('user-agent') || '')) return;
  const term = q.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60);
  if (term.length < 2) return;
  const now = Date.now();
  if (now - logWindow.start > LOG_WINDOW_MS) logWindow = { start: now, counts: new Map() };
  const ip = clientIp(req);
  const n = (logWindow.counts.get(ip) || 0) + 1;
  logWindow.counts.set(ip, n);
  if (n > LOG_MAX_PER_VISITOR) return;
  const isNew = !db.prepare('SELECT 1 FROM search_log WHERE term = ?').get(term);
  db.prepare(`INSERT INTO search_log (term, searches, results) VALUES (?, 1, ?)
    ON CONFLICT(term) DO UPDATE SET searches = searches + 1, results = excluded.results, last_at = datetime('now')`).run(term, results);
  // Keep the table bounded: when a new term pushes it over the cap, drop the least-searched, oldest ones.
  if (isNew && db.prepare('SELECT COUNT(*) AS n FROM search_log').get().n > MAX_LOGGED_TERMS) {
    db.prepare(`DELETE FROM search_log WHERE term IN (SELECT term FROM search_log ORDER BY searches ASC, last_at ASC LIMIT ?)`).run(Math.ceil(MAX_LOGGED_TERMS / 10));
  }
}

publicRouter.get('/catalogue', (req, res) => {
  const active = String(req.query.category || '').slice(0, 80);
  const q = String(req.query.q || '').trim().slice(0, 80);
  const colour = String(req.query.colour ?? '').slice(0, 20);
  const settings = getSettings();
  // Object.hasOwn: "?sort=constructor" must not reach the SQL as an inherited property.
  const sort = typeof req.query.sort === 'string' && Object.hasOwn(SORTS, req.query.sort) ? req.query.sort : 'best';
  const inStock = req.query.stock === '1';
  const price = settings.show_prices === '1' && typeof req.query.price === 'string' && Object.hasOwn(PRICE_BANDS, req.query.price) ? req.query.price : '';
  const where = ['p.is_active = 1'];
  let params = {};
  if (active) { where.push('(c.slug = @active OR d.slug = @active)'); params.active = active; }
  if (inStock) where.push('p.qty > 0');
  if (price) where.push(PRICE_BANDS[price].sql);
  const cf = colourFilter(colour);
  if (cf) { where.push(cf.sql); params = { ...params, ...cf.params }; }
  const run = (search) => db.prepare(`${PRODUCT_SELECT} WHERE ${[...where, search.where].join(' AND ')}
    ORDER BY ${sort === 'best' ? `(${search.score}) DESC, ` : ''}${SORTS[sort]} LIMIT ${MAX_RESULTS}`).all({ ...params, ...search.params });

  // Search: every word first, then any word, then a typo-corrected retry. searchNote tells the customer which.
  let tokens = q ? tokenize(q) : [];
  let products = run(searchFilter(tokens, 'all'));
  let searchNote = '';
  if (q && !products.length && tokens.length > 1) {
    products = run(searchFilter(tokens, 'any'));
    if (products.length) searchNote = 'Nothing matched every word, so these are the closest matches.';
  }
  if (q && !products.length && tokens.length) {
    const vocab = searchVocabulary();
    const fixed = tokens.map((t) => correct(t, vocab) || t);
    if (fixed.join(' ') !== tokens.join(' ')) {
      tokens = fixed;
      products = run(searchFilter(tokens, 'all'));
      if (products.length) searchNote = `Showing results for “${fixed.join(' ')}”.`;
    }
  }
  if (cf) {
    // Show the colourway that matched, not necessarily the main photo.
    const match = db.prepare(`SELECT url FROM product_images WHERE product_id = ?
      AND (',' || colour_families || ',') LIKE ? ORDER BY sort LIMIT 1`);
    products = products.map((p) => ({ ...p, image: match.get(p.id, `%,${colour},%`)?.url || p.image }));
  }
  // Only plain searches count: a filter or sort would make "0 results" look like missing stock, and paging would double-count.
  const plainSearch = !active && !cf && !inStock && !price && sort === 'best' && !req.query.show && !req.query.partial;
  if (q && plainSearch) logSearch(q, products.length, req);

  // "Load more": the first `show` items are rendered; ?partial=1&from=N returns just the next page of cards.
  const total = products.length;
  const show = Math.min(MAX_RESULTS, Math.max(PAGE_SIZE, Math.floor(Number(req.query.show) || PAGE_SIZE)));
  if (req.query.partial === '1') {
    const from = Math.max(0, Math.floor(Number(req.query.from) || 0));
    res.setHeader('X-Has-More', String(show < total));
    return res.send(pages.catalogueCards(products.slice(from, show), settings));
  }
  res.send(pages.cataloguePage({
    settings, tree: categoryTree(), products: products.slice(0, show), active, q, total, show,
    colours: colourCounts(), colour: cf ? colour : '', colourMode: req.query.colour !== undefined, searchNote,
    sort, inStock, price, query: req.query,
  }));
});

/* "You'll also need": for each kind of fabric, the subcategories that usually go with it. */
const COMPLEMENTS = {
  'dress-fabrics': ['threads', 'zips', 'interfacing', 'linings'],
  'bridal-occasion': ['threads', 'zips', 'linings', 'beads-embellishments'],
  upholstery: ['foam-batting', 'threads', 'trims'],
  curtaining: ['curtain-linings', 'tapes-hooks', 'tracks-rods', 'tie-backs'],
  'bedding-towels': ['threads', 'elastics'],
};
const MAX_COMPLEMENTS = 4;

/** One best product (featured, in stock, with a photo) from each matching subcategory. */
function complementsFor(product) {
  if (product.unit !== 'metre') return [];
  const pick = db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1 AND c.slug = ? AND p.id != ?
    ORDER BY p.is_featured DESC, (p.qty > 0) DESC, (p.image IS NULL), p.id LIMIT 1`);
  return (COMPLEMENTS[product.dept_slug] || [])
    .filter((slug) => slug !== product.category_slug)
    .map((slug) => pick.get(slug, product.id))
    .filter(Boolean)
    .slice(0, MAX_COMPLEMENTS);
}

publicRouter.get('/catalogue/:slug', (req, res, next) => {
  const product = db.prepare(`${PRODUCT_SELECT} WHERE p.slug = ? AND p.is_active = 1`).get(req.params.slug);
  if (!product) return next();
  const images = db.prepare('SELECT url, label, colour_hex, colour_families, flat_url, flat_cm FROM product_images WHERE product_id = ? ORDER BY sort, id').all(product.id);
  const related = db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1 AND d.slug = ? AND p.id != ?
    ORDER BY p.is_featured DESC, (p.image IS NULL), RANDOM() LIMIT 4`).all(product.dept_slug, product.id);
  res.send(pages.productPage({ settings: getSettings(), product, images, related, complements: complementsFor(product), departments: categoryTree() }));
});

publicRouter.get('/curtains-and-blinds', (_req, res) => res.send(pages.curtainsPage({ settings: getSettings() })));
publicRouter.get('/about', (_req, res) => res.send(pages.aboutPage({ settings: getSettings(), posts: publicInstagramPosts(4) })));
publicRouter.get('/contact', (_req, res) => res.send(pages.contactPage({ settings: getSettings() })));
publicRouter.get('/privacy', (_req, res) => res.send(pages.privacyPage({ settings: getSettings() })));

/* ---- Old WordPress URLs → new pages, so Google links and bookmarks keep working ---- */
const LEGACY_CATEGORY = { fabric: 'dress-fabrics', dress: 'dress-fabrics', bridal: 'bridal-occasion', 'bridal-lace': 'bridal-lace',
  upholstery: 'upholstery', 'capets-rugs': 'carpets-rugs', bedding: 'bedding-towels', towels: 'bedding-towels',
  blinds: 'blinds', 'curtain-accessories': 'curtain-accessories', haberdashery: 'haberdashery' };
publicRouter.get(['/shop', '/shop/*splat'], (_req, res) => res.redirect(301, '/catalogue'));
publicRouter.get('/our-store', (_req, res) => res.redirect(301, '/about'));
publicRouter.get('/elements/pages/contact', (_req, res) => res.redirect(301, '/contact'));
publicRouter.get('/product-category/:cat', (req, res) => {
  const slug = LEGACY_CATEGORY[req.params.cat];
  res.redirect(301, slug ? `/catalogue?category=${slug}` : '/catalogue');
});
publicRouter.get('/product/:slug', (req, res) => {
  // Old listings were duplicated ("trs-jacquard-3"); send them to a search for the fabric name.
  const exists = db.prepare('SELECT slug FROM products WHERE slug = ? AND is_active = 1').get(req.params.slug);
  if (exists) return res.redirect(301, `/catalogue/${exists.slug}`);
  const words = req.params.slug.replace(/-\d+$/, '').replace(/-/g, ' ').slice(0, 60);
  res.redirect(301, `/catalogue?q=${encodeURIComponent(words)}`);
});

publicRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(`User-agent: *\nDisallow: /portal\nDisallow: /api/\nSitemap: ${SITE_URL}/sitemap.xml\n`);
});

publicRouter.get('/sitemap.xml', (_req, res) => {
  const fixed = ['/', '/catalogue', '/new', '/occasions', ...OCCASIONS.map((o) => `/occasions/${o.slug}`), '/curtains-and-blinds', '/tools', '/calculator', '/visualiser', '/makers', '/about', '/contact'];
  const cats = db.prepare('SELECT slug FROM categories').all().map((c) => `/catalogue?category=${c.slug}`);
  const prods = db.prepare('SELECT slug, updated_at FROM products WHERE is_active = 1').all();
  const urls = [
    ...fixed.map((u) => `<url><loc>${SITE_URL}${u}</loc></url>`),
    ...cats.map((u) => `<url><loc>${SITE_URL}${u.replace('&', '&amp;')}</loc></url>`),
    ...prods.map((p) => `<url><loc>${SITE_URL}/catalogue/${p.slug}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`),
  ];
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
});

/* ---- Enquiries API ---- */
publicRouter.post('/api/enquiries', express.json({ limit: '20kb' }),
  rateLimit({ windowMs: 15 * 60 * 1000, max: 8, message: 'Thanks! We’ve had a few messages from you already — please call or WhatsApp us.' }),
  (req, res) => {
    // Honeypot: real people never fill the hidden "website" field.
    if (req.body?.website) return res.json({ ok: true });
    const { error, value } = validateEnquiry(req.body || {});
    if (error) return res.status(400).json({ ok: false, error });
    try {
      saveEnquiry(value);
    } catch (err) {
      if (err.status === 400) return res.status(400).json({ ok: false, error: err.message });
      throw err;
    }
    res.json({ ok: true });
  });

export function notFound(_req, res) {
  res.status(404).send(pages.notFoundPage({ settings: getSettings() }));
}

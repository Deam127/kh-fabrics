/**
 * One-off import of the products and photos published on the old WordPress site
 * (public WooCommerce Store API). Duplicate listings — e.g. seven separate
 * "Trs jacquard" entries — become ONE product with a gallery of designs.
 *
 *   npm run import:legacy
 *
 * Prices and stock were never published on the old site, so imported items show
 * "Price on request" / "Ask about availability" until staff fill them in.
 * Safe to re-run: products that already exist (by name) are skipped.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import '../src/db-node.js';
import { db, uniqueProductSlug } from '../src/db.js';
import { UPLOAD_DIR } from '../src/config.js';
import { addProductImage } from '../src/products.js';

const OLD_SITE = 'https://www.kandhfabrics.co.za';
const UA = { 'User-Agent': 'KH-Fabrics-site-migration/1.0' };

/** Old listing name (lower-cased) → new product. */
const MAP = {
  'bridal lace': { name: 'Bridal Lace', cat: 'bridal-lace', composition: '', desc: 'Corded, beaded and embroidered bridal laces. Our range changes often — ask us what is on the shelf this week, or come in to see the full collection.' },
  'trs jacquard': { name: 'TRS Jacquard', cat: 'jacquards-brocades', composition: 'Polyester / rayon / spandex', desc: 'A structured jacquard with a little stretch — ideal for tailored dresses, skirts, two-pieces and traditional wear. Available in a range of designs and colours.' },
  'trs jacquard 0': 'trs jacquard',
  'trs jaquared': 'trs jacquard',
  'brushed tie die': { name: 'Brushed Tie-Dye', cat: 'prints-viscose', composition: 'Polyester, brushed finish', desc: 'Peach-skin soft brushed fabric with a bold tie-dye print. Great for loungewear, dresses and tops.' },
  'barbie print': { name: 'Barbie Print', cat: 'prints-viscose', composition: '', desc: 'Fun, bright print fabric — a favourite for children’s dresses and party outfits.' },
  'stretch cotton print': { name: 'Stretch Cotton Print', cat: 'stretch-knits', composition: 'Cotton / elastane', desc: 'Comfortable printed stretch cotton for fitted dresses, skirts and trousers.' },
  'rainbow soft tulle': { name: 'Rainbow Soft Tulle', cat: 'tulle-netting', composition: 'Nylon', desc: 'Ultra-soft tulle that doesn’t scratch, in a rainbow of colours — perfect for tutus, petticoats, veils and décor.' },
  'velvet upholstery': { name: 'Upholstery Velvet', cat: 'velvets', composition: 'Polyester velvet', desc: 'Rich, hard-wearing upholstery velvet for couches, headboards, ottomans and scatter cushions. Available in many colours.' },
  'printed viscose': { name: 'Printed Viscose', cat: 'prints-viscose', composition: 'Viscose', desc: 'Light, breathable and fluid printed viscose — made for summer dresses, blouses and kaftans. New prints arrive regularly.' },
  'bon bon': { name: 'Bon Bon', cat: 'prints-viscose', composition: '', desc: 'Soft printed dress fabric with a playful design.' },
  'rayon poplin': { name: 'Rayon Poplin', cat: 'cottons-poplin', composition: 'Rayon', desc: 'Soft, easy-to-sew poplin with a lovely drape — a great choice for shirts, dresses and first projects.' },
  'dty brushed': { name: 'DTY Brushed Knit', cat: 'stretch-knits', composition: 'Polyester / spandex', desc: 'Buttery-soft four-way stretch knit for leggings, tops, dresses and loungewear.' },
  carpet: { name: 'Area Rugs', cat: 'carpets-rugs', composition: '', desc: 'Rugs for lounges, bedrooms and passages. Visit us to see the current range and sizes.' },
  fabric: { name: 'Dress Fabric Selection', cat: 'dress-fabrics', composition: '', desc: 'A small taste of the dress fabrics on our shelves. Pop in to see the full range.' },
};

const resolve = (key) => (typeof MAP[key] === 'string' ? resolve(MAP[key]) : MAP[key]);
const imgSrcs = (htmlText) => [...String(htmlText).matchAll(/<img[^>]+src="([^"]+)"/g)].map((m) => m[1].replace(/\\\//g, '/'));

function isImage(buf) {
  return (buf[0] === 0xff && buf[1] === 0xd8) || (buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG')
    || (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP');
}

async function download(url) {
  const u = new URL(url.replace(/^http:/, 'https:'));
  if (u.hostname !== 'kandhfabrics.co.za' && !u.hostname.endsWith('.kandhfabrics.co.za')) throw new Error(`Refusing non-K&H image host: ${u.hostname}`);
  // Prefer the full-size original over a WordPress "-300x300" thumbnail.
  u.pathname = u.pathname.replace(/-\d+x\d+(\.\w+)$/, '$1');
  const res = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${u}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (!isImage(buf)) throw new Error(`Not an image: ${u}`);
  const ext = buf[0] === 0xff ? '.jpg' : buf[0] === 0x89 ? '.png' : '.webp';
  const name = `legacy-${crypto.createHash('sha1').update(u.pathname).digest('hex').slice(0, 12)}${ext}`;
  const dest = path.join(UPLOAD_DIR, name);
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
  return `/uploads/${name}`;
}

const res = await fetch(`${OLD_SITE}/wp-json/wc/store/v1/products?per_page=100`, { headers: UA, signal: AbortSignal.timeout(30000) });
if (!res.ok) throw new Error(`Could not read the old catalogue: HTTP ${res.status}`);
const listings = await res.json();

// Group listings by their new product.
const groups = new Map();
for (const item of listings) {
  const key = item.name.toLowerCase().replace(/&amp;/g, '&').trim();
  const target = resolve(key);
  if (!target) { process.stdout.write(`  skip (unmapped): ${item.name}\n`); continue; }
  const urls = [...(item.images || []).map((i) => i.src), ...imgSrcs(item.description)];
  const g = groups.get(target.name) || { ...target, urls: [] };
  urls.forEach((u) => { if (!g.urls.includes(u)) g.urls.push(u); });
  groups.set(target.name, g);
}

const catId = db.prepare('SELECT id FROM categories WHERE slug = ?');
const exists = db.prepare('SELECT 1 FROM products WHERE name = ?');
const insProduct = db.prepare(`INSERT INTO products (category_id, name, slug, description, composition, unit, image, is_active, is_featured)
  VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`);

let created = 0;
for (const g of groups.values()) {
  if (exists.get(g.name)) { process.stdout.write(`  exists: ${g.name}\n`); continue; }
  const images = [];
  for (const u of g.urls) {
    try { images.push(await download(u)); } catch (err) { process.stdout.write(`  image failed: ${err.message}\n`); }
  }
  const unit = g.cat === 'carpets-rugs' ? 'each' : 'metre';
  const featured = images.length >= 3 ? 1 : 0;
  db.transaction(() => {
    const { lastInsertRowid: id } = insProduct.run(catId.get(g.cat)?.id ?? null, g.name, uniqueProductSlug(g.name),
      g.desc, g.composition, unit, images[0] || null, featured);
    images.forEach((url, i) => addProductImage(id, url, images.length > 1 ? `Design ${i + 1}` : ''));
  })();
  created += 1;
  process.stdout.write(`  + ${g.name} (${images.length} photo${images.length === 1 ? '' : 's'})\n`);
}
process.stdout.write(`Imported ${created} products from ${listings.length} old listings.\n`);

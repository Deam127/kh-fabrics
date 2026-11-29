/**
 * Bulk-load the shop's catalogue spreadsheet (docs/catalogue-template.csv layout).
 *
 *   npm run import:csv -- path/to/catalogue.csv [path/to/photos-folder]
 *
 * - Department/Subcategory must match the names on the website (case-insensitive).
 * - "Photos" lists file names in the photos folder, separated by ";". The first is the main photo.
 * - A row whose Name already exists UPDATES that product (prices, stock count, details); photos are appended.
 * - Stock changes are written to the stock ledger as a "stock count" so history stays honest.
 * Prints a line per row and a summary; rows with problems are skipped, never half-written.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import '../src/db-node.js';
import { db, uniqueProductSlug } from '../src/db.js';
import { UPLOAD_DIR } from '../src/config.js';
import { addProductImage } from '../src/products.js';

const [csvPath, photoDir] = process.argv.slice(2);
if (!csvPath) {
  process.stderr.write('Usage: npm run import:csv -- catalogue.csv [photos-folder]\n');
  process.exit(1);
}

/** RFC-4180-ish CSV parser (quoted fields, doubled quotes, CRLF). Strips an Excel BOM. */
function parseCsv(text) {
  const rows = [];
  let row = []; let field = ''; let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i += 1; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const UNITS = ['metre', 'each', 'roll', 'set', 'pack'];
/** "R 1 299,50", "1,299.50" and "1299.5" all mean 1299.5. Blank means "not set". */
function num(v) {
  let s = String(v).replace(/[R\s]/gi, '');
  if (s === '') return null;
  s = s.includes('.') ? s.replace(/,/g, '') : s.replace(',', '.');
  return Number(s);
}
const cats = db.prepare('SELECT c.id, c.name, d.name AS dept FROM categories c LEFT JOIN categories d ON d.id = c.parent_id').all();

function findCategory(dept, sub) {
  const lc = (s) => String(s || '').trim().toLowerCase();
  if (sub) return cats.find((c) => lc(c.name) === lc(sub) && lc(c.dept) === lc(dept)) || cats.find((c) => lc(c.name) === lc(sub));
  return cats.find((c) => !c.dept && lc(c.name) === lc(dept));
}

function copyPhoto(file) {
  if (!photoDir) throw new Error('photos listed but no photos folder given');
  const src = path.resolve(photoDir, path.basename(file.trim()));
  if (!fs.existsSync(src)) throw new Error(`photo not found: ${file}`);
  const buf = fs.readFileSync(src);
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const png = buf[0] === 0x89 && buf.toString('ascii', 1, 4) === 'PNG';
  const webp = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
  if (!jpg && !png && !webp) throw new Error(`not a JPG/PNG/WebP image: ${file}`);
  const name = `cat-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 14)}${jpg ? '.jpg' : png ? '.png' : '.webp'}`;
  const dest = path.join(UPLOAD_DIR, name);
  if (!fs.existsSync(dest)) fs.writeFileSync(dest, buf);
  return `/uploads/${name}`;
}

const [header, ...rows] = parseCsv(fs.readFileSync(csvPath, 'utf8'));
const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
const get = (r, name) => (r[col[name]] ?? '').trim();

const findProduct = db.prepare('SELECT * FROM products WHERE name = ? COLLATE NOCASE');
const insert = db.prepare(`INSERT INTO products (category_id, name, slug, sku, colour, composition, width_cm, unit, price_cents, qty, reorder_level, is_active, description)
  VALUES (@category_id, @name, @slug, @sku, @colour, @composition, @width_cm, @unit, @price_cents, @qty, @reorder_level, @is_active, @description)`);
const update = db.prepare(`UPDATE products SET category_id=@category_id, sku=@sku, colour=@colour, composition=@composition, width_cm=@width_cm,
  unit=@unit, price_cents=@price_cents, qty=@qty, reorder_level=@reorder_level, is_active=@is_active,
  description=CASE WHEN @description = '' THEN description ELSE @description END, updated_at=datetime('now') WHERE id=@id`);
const ledger = db.prepare('INSERT INTO stock_movements (product_id, change, balance_after, reason, note) VALUES (?, ?, ?, ?, ?)');
const hasImage = db.prepare('SELECT 1 FROM product_images WHERE product_id = ? AND url = ?');

const tally = { created: 0, updated: 0, skipped: 0 };
for (const [i, r] of rows.entries()) {
  const line = i + 2;
  const name = get(r, 'name');
  try {
    if (!name) throw new Error('missing Name');
    const cat = findCategory(get(r, 'department'), get(r, 'subcategory'));
    if (!cat) throw new Error(`unknown department/subcategory "${get(r, 'department')} / ${get(r, 'subcategory')}"`);
    const unit = get(r, 'sold by').toLowerCase() || 'metre';
    if (!UNITS.includes(unit)) throw new Error(`"Sold by" must be one of ${UNITS.join(', ')}`);
    const price = num(get(r, 'price (r)'));
    const qty = num(get(r, 'qty on hand')) ?? 0;
    const reorder = num(get(r, 'reorder at')) ?? 0;
    if ([price, qty, reorder].some((v) => v != null && (Number.isNaN(v) || v < 0))) throw new Error('price/qty/reorder must be positive numbers');
    const photos = get(r, 'photos').split(';').map((s) => s.trim()).filter(Boolean).map(copyPhoto);
    const data = {
      category_id: cat.id, name, sku: get(r, 'code') || null, colour: get(r, 'colours').replace(/;\s*/g, ', '),
      composition: get(r, 'composition'), width_cm: num(get(r, 'width (cm)')), unit,
      price_cents: price == null ? null : Math.round(price * 100), qty, reorder_level: reorder,
      is_active: /^n/i.test(get(r, 'show on website')) ? 0 : 1, description: get(r, 'description'),
    };
    const id = db.transaction(() => {
      const existing = findProduct.get(name);
      let id;
      if (existing) {
        id = existing.id;
        update.run({ ...data, id });
        if (existing.qty !== qty) ledger.run(id, qty - existing.qty, qty, 'adjust', 'Spreadsheet import');
        tally.updated += 1;
      } else {
        id = insert.run({ ...data, slug: uniqueProductSlug(name) }).lastInsertRowid;
        if (qty) ledger.run(id, qty, qty, 'opening', 'Spreadsheet import');
        tally.created += 1;
      }
      return id;
    })();
    // Photo work (colours, web-sized copies) is async, so it runs after the row is saved.
    for (const url of photos) if (!hasImage.get(id, url)) await addProductImage(id, url);
    process.stdout.write(`  ✓ row ${line}: ${name}\n`);
  } catch (err) {
    tally.skipped += 1;
    process.stdout.write(`  ✗ row ${line}: ${name || '(no name)'} — ${err.message}\n`);
  }
}
process.stdout.write(`Done: ${tally.created} created, ${tally.updated} updated, ${tally.skipped} skipped.\n`);

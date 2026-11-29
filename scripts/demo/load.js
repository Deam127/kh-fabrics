/**
 * Replace the catalogue with the 100-item demo (scripts/demo/catalogue.js) and its generated photos.
 *
 *   npm run demo:load -- --yes
 *
 * First backs up the database (data/backups/pre-demo-*.sqlite) and moves existing photos to
 * data/backups/pre-demo-uploads-*, so nothing is lost. Then it clears products, photos, stock history,
 * enquiries, orders, subscribers, reviews, makers and Instagram posts. Staff logins and settings are kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import '../../src/db-node.js';
import { db, uniqueProductSlug, setSetting } from '../../src/db.js';
import { DATA_DIR, UPLOAD_DIR } from '../../src/config.js';
import { addProductImage } from '../../src/products.js';
import { renderFabric, renderScene } from './render.js';
import { DEMO_PRODUCTS } from './catalogue.js';
import { addFlatSamples } from './samples.js';

const DEMO_NOTICE = 'Demo catalogue: products, photos and prices are samples while our full range is being loaded.';
const PURGE_TABLES = ['order_items', 'orders', 'stock_movements', 'enquiries', 'instagram_posts', 'subscribers', 'reviews', 'makers', 'product_images', 'products'];
const out = (s) => process.stdout.write(`${s}\n`);

if (!process.argv.includes('--yes')) {
  out('This replaces the whole catalogue (and clears enquiries, orders and alerts) with demo data.');
  out('A backup is made first. Run again with --yes to go ahead:  npm run demo:load -- --yes');
  process.exit(1);
}

async function backup() {
  const dir = path.join(DATA_DIR, 'backups');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  fs.mkdirSync(dir, { recursive: true });
  await db.backup(path.join(dir, `pre-demo-${stamp}.sqlite`));
  const files = fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR) : [];
  if (files.length) {
    const moved = path.join(dir, `pre-demo-uploads-${stamp}`);
    fs.mkdirSync(moved, { recursive: true });
    for (const f of files) fs.renameSync(path.join(UPLOAD_DIR, f), path.join(moved, f));
  }
  out(`Backed up database and ${files.length} photo file(s) to ${dir}`);
}

function purge() {
  db.transaction(() => {
    for (const t of PURGE_TABLES) db.prepare(`DELETE FROM ${t}`).run();
    const hasSeq = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").get();
    if (hasSeq) db.prepare(`DELETE FROM sqlite_sequence WHERE name IN (${PURGE_TABLES.map(() => '?').join(',')})`).run(...PURGE_TABLES);
  })();
}

async function savePhoto(image, seed) {
  const buf = image.fabric
    ? await renderFabric({ ...image.fabric, seed })
    : await renderScene(image.scene, image.opts, seed);
  const name = `demo-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 14)}.jpg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return { url: `/uploads/${name}`, buf };
}

const categoryId = (() => {
  const rows = db.prepare('SELECT id, slug FROM categories').all();
  const map = new Map(rows.map((c) => [c.slug, c.id]));
  return (slug) => { if (!map.has(slug)) throw new Error(`Unknown category "${slug}"`); return map.get(slug); };
})();

const insert = db.prepare(`INSERT INTO products (category_id, name, slug, sku, description, composition, colour, width_cm, unit,
  price_cents, qty, reorder_level, is_featured, created_at, updated_at)
  VALUES (@category_id, @name, @slug, @sku, @description, @composition, @colour, @width_cm, @unit,
  @price_cents, @qty, @reorder_level, @is_featured, datetime('now', @age), datetime('now', @age))`);
const ledger = db.prepare("INSERT INTO stock_movements (product_id, change, balance_after, reason, note) VALUES (?, ?, ?, 'opening', 'Demo catalogue')");

async function load() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  let photos = 0; let seed = 1000;
  for (const [i, p] of DEMO_PRODUCTS.entries()) {
    const id = insert.run({
      category_id: categoryId(p.sub), name: p.name, slug: uniqueProductSlug(p.name),
      sku: `DEMO-${String(i + 1).padStart(3, '0')}`, description: p.desc, composition: p.comp,
      colour: p.images.map((img) => img.label).join(', '), width_cm: p.width, unit: p.unit,
      price_cents: p.price == null ? null : Math.round(p.price * 100), qty: p.qty, reorder_level: p.reorder,
      is_featured: p.featured ? 1 : 0, age: `-${p.days} days`,
    }).lastInsertRowid;
    if (p.qty) ledger.run(id, p.qty, p.qty);
    for (const image of p.images) {
      seed += 1;
      const { url, buf } = await savePhoto(image, seed);
      await addProductImage(id, url, image.label, buf);
      photos += 1;
    }
    out(`  ${String(i + 1).padStart(3)} ${p.name} (${p.images.length} photo${p.images.length > 1 ? 's' : ''})`);
  }
  return photos;
}

try {
  await backup();
  purge();
  const photos = await load();
  const samples = await addFlatSamples(() => {});
  out(`Added ${samples} full-width samples for the patterned fabrics.`);
  setSetting('announcement', DEMO_NOTICE);
  out(`Done: ${DEMO_PRODUCTS.length} demo products, ${photos} photos. A demo notice is showing on the site (Portal → Settings → Announcement to change it).`);
} catch (err) {
  process.stderr.write(`Demo load failed: ${err.message}\n`);
  process.exitCode = 1;
} finally {
  db.close();
}

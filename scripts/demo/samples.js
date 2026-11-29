/**
 * Add true-scale "full width" flat samples to the demo's patterned fabrics (one per colourway).
 *   npm run demo:samples
 * Safe to run again: it replaces the samples. Runs automatically at the end of demo:load.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import '../../src/db-node.js';
import { db } from '../../src/db.js';
import { UPLOAD_DIR } from '../../src/config.js';
import { renderFlatSample, isPatterned } from './render.js';
import { DEMO_PRODUCTS } from './catalogue.js';

const seedOf = (text) => crypto.createHash('sha1').update(text).digest().readUInt32BE(0);

export async function addFlatSamples(log = (s) => process.stdout.write(`${s}\n`)) {
  const product = db.prepare("SELECT id FROM products WHERE name = ? AND sku LIKE 'DEMO-%'");
  const image = db.prepare('SELECT id FROM product_images WHERE product_id = ? AND label = ?');
  const save = db.prepare('UPDATE product_images SET flat_url = ?, flat_cm = ? WHERE id = ?');
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  let count = 0;
  for (const p of DEMO_PRODUCTS) {
    if (p.unit !== 'metre' || !p.width) continue;
    const row = product.get(p.name);
    if (!row) continue;
    for (const img of p.images) {
      if (!img.fabric || !isPatterned(img.fabric)) continue;
      const target = image.get(row.id, img.label);
      if (!target) continue;
      const { buf } = await renderFlatSample(img.fabric, p.width, 100, seedOf(`${p.name}/${img.label}`));
      const name = `flat-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 14)}.jpg`;
      fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
      save.run(`/uploads/${name}`, p.width, target.id);
      count += 1;
    }
    log(`  ${p.name}`);
  }
  return count;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  addFlatSamples()
    .then((n) => process.stdout.write(`Added ${n} full-width samples.\n`))
    .catch((err) => { process.stderr.write(`Samples failed: ${err.message}\n`); process.exitCode = 1; })
    .finally(() => db.close());
}

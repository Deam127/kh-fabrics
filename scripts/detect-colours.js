/**
 * Detect colours (and make web-sized copies) for product photos not yet analysed.
 *   npm run colours          (only new photos)
 *   npm run colours -- --all (re-analyse everything)
 */
import '../src/db-node.js';
import { db } from '../src/db.js';
import { analyseUpload } from '../src/colours.js';
import { makeThumb } from '../src/thumbs.js';

const all = process.argv.includes('--all');
const rows = db.prepare(`SELECT i.id, i.url, p.name FROM product_images i JOIN products p ON p.id = i.product_id
  ${all ? '' : 'WHERE i.colour_hex IS NULL'}`).all();
const save = db.prepare('UPDATE product_images SET colour_hex = ?, colour_families = ? WHERE id = ?');
for (const r of rows) {
  makeThumb(r.url);
  const res = analyseUpload(r.url);
  if (!res) { process.stdout.write(`  - ${r.name}: skipped (format)\n`); continue; }
  save.run(res.hex, res.families.join(','), r.id);
  process.stdout.write(`  ${r.name}: ${res.hex} ${res.families.join(', ')}\n`);
}
process.stdout.write(`Analysed ${rows.length} photos.\n`);

/* Shared product-photo operations so the portal, importers and Instagram all behave the same. */
import { db } from './db.js';
import { analysePixels } from './colours.js';
import { decodeImage } from './image.js';
import { makeThumb } from './thumbs.js';
import { files } from './storage.js';

/** The first photo (lowest sort) is always the product's main image. */
export function syncMainImage(productId) {
  const first = db.prepare('SELECT url FROM product_images WHERE product_id = ? ORDER BY sort, id LIMIT 1').get(productId);
  db.prepare("UPDATE products SET image = ?, updated_at = datetime('now') WHERE id = ?").run(first?.url ?? null, productId);
}

/** Append a photo to a product's gallery, tagging its colours and making its web-sized copy.
    Pass the bytes if you have them, to save reading the file back. Returns the new image id. */
export async function addProductImage(productId, url, label = '', buf = null) {
  const source = buf || await files.get(url);
  const pixels = decodeImage(source); // decoded once for both jobs (memory matters on Cloudflare)
  const colours = analysePixels(pixels);
  if (pixels) await makeThumb(url, null, pixels);
  const sort = db.prepare('SELECT COALESCE(MAX(sort), -1) + 1 AS n FROM product_images WHERE product_id = ?').get(productId).n;
  const info = db.prepare(`INSERT INTO product_images (product_id, url, label, sort, colour_hex, colour_families)
    VALUES (?, ?, ?, ?, ?, ?)`).run(productId, url, label, sort, colours?.hex ?? null, colours?.families.join(',') ?? '');
  syncMainImage(productId);
  return info.lastInsertRowid;
}

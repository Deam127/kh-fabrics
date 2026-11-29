/* Read-side catalogue queries shared by the public pages. */
import { db } from './db.js';
import { FAMILIES, FAMILY_KEYS } from './colours.js';

export const PRODUCT_SELECT = `SELECT p.*, c.name AS category_name, c.slug AS category_slug, c.pattern,
    d.name AS dept_name, d.slug AS dept_slug,
    (SELECT COUNT(*) FROM product_images i WHERE i.product_id = p.id) AS image_count
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN categories d ON d.id = COALESCE(c.parent_id, c.id)`;

export const NEW_ARRIVAL_DAYS = 45;

/** All categories as a tree: departments with `children`, live product counts and a cover photo. */
export function categoryTree() {
  const rows = db.prepare(`SELECT c.*,
      (SELECT COUNT(*) FROM products p JOIN categories pc ON pc.id = p.category_id
        WHERE p.is_active = 1 AND (pc.id = c.id OR pc.parent_id = c.id)) AS count,
      (SELECT p.image FROM products p JOIN categories pc ON pc.id = p.category_id
        WHERE p.is_active = 1 AND p.image IS NOT NULL AND (pc.id = c.id OR pc.parent_id = c.id)
        ORDER BY p.is_featured DESC, p.id LIMIT 1) AS cover
    FROM categories c ORDER BY c.sort, c.name`).all();
  return rows.filter((r) => r.parent_id == null).map((d) => ({ ...d, children: rows.filter((r) => r.parent_id === d.id) }));
}

/** Colour families present in live products' photos, with product counts, in palette order. */
export function colourCounts() {
  const rows = db.prepare(`SELECT DISTINCT i.product_id, i.colour_families FROM product_images i
    JOIN products p ON p.id = i.product_id WHERE p.is_active = 1 AND i.colour_families != ''`).all();
  const sets = {};
  rows.forEach((r) => r.colour_families.split(',').forEach((f) => { (sets[f] ||= new Set()).add(r.product_id); }));
  return FAMILIES.filter(([k]) => sets[k]).map(([key, label, hex]) => ({ key, label, hex, count: sets[key].size }));
}

/** SQL fragment + params selecting products that have a photo in a colour family. */
export function colourFilter(family) {
  if (!FAMILY_KEYS.includes(family)) return null;
  return {
    sql: `EXISTS (SELECT 1 FROM product_images ci WHERE ci.product_id = p.id
      AND (',' || ci.colour_families || ',') LIKE @colourLike)`,
    params: { colourLike: `%,${family},%` },
  };
}

export function productsInCategories(slugs, limit = 8) {
  if (!slugs.length) return [];
  const marks = slugs.map((_, i) => `@s${i}`).join(',');
  const params = Object.fromEntries(slugs.map((s, i) => [`s${i}`, s]));
  return db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1 AND (c.slug IN (${marks}) OR d.slug IN (${marks}))
    ORDER BY p.is_featured DESC, (p.image IS NULL), p.created_at DESC LIMIT ${Number(limit)}`).all(params);
}

export function newArrivals(limit = 24) {
  return db.prepare(`${PRODUCT_SELECT} WHERE p.is_active = 1 AND p.created_at >= datetime('now', @since)
    ORDER BY p.created_at DESC, (p.image IS NULL) LIMIT ${Number(limit)}`).all({ since: `-${NEW_ARRIVAL_DAYS} days` });
}

/** Distinct photos for the hero bolts: the main photo of each product first, then gallery extras. */
export function boltImages(max = 7) {
  const rows = db.prepare(`SELECT i.url AS image, p.name, p.slug, COALESCE(c.name, '') AS category, i.sort
    FROM product_images i JOIN products p ON p.id = i.product_id LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.is_active = 1 ORDER BY i.sort, p.is_featured DESC, p.id`).all();
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (out.length >= max) break;
    if (r.sort === 0 && seen.has(r.slug)) continue;
    seen.add(r.slug);
    out.push(r);
  }
  return out;
}

/** Every photo with its product, for the visualiser and calculator. */
export function fabricPhotos() {
  return db.prepare(`SELECT i.url, i.label, i.colour_families, p.name, p.slug, d.slug AS dept_slug FROM product_images i
    JOIN products p ON p.id = i.product_id LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories d ON d.id = COALESCE(c.parent_id, c.id)
    WHERE p.is_active = 1 AND p.unit = 'metre'
      AND COALESCE(d.slug, '') NOT IN ('haberdashery', 'curtain-accessories', 'carpets-rugs', 'blinds')
    ORDER BY p.is_featured DESC, p.id, i.sort`).all(); // only fabrics make sense on curtains, sofas and dresses
}

export function publishedReviews(limit = 6) {
  return db.prepare('SELECT * FROM reviews WHERE is_published = 1 ORDER BY reviewed_on DESC, id DESC LIMIT ?').all(limit);
}

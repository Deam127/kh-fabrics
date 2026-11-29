/* Runtime-agnostic database access. The app always talks to `db` with the better-sqlite3 API
   (prepare → get/all/run, exec, transaction, pragma). The driver behind it is attached at start-up:
   src/db-node.js (better-sqlite3 file) under Node, src/cf/do-sqlite.js inside the Cloudflare Durable Object. */
import { CATALOGUE } from './catalogue-structure.js';
import { MIGRATIONS } from './schema.js';

let driver = null;
function use() {
  if (!driver) throw new Error('Database not attached yet (import src/db-node.js first, or start the Durable Object).');
  return driver;
}

export const db = {
  prepare: (sql) => use().prepare(sql),
  exec: (sql) => use().exec(sql),
  transaction: (fn) => (...args) => use().transaction(fn)(...args),
  pragma: (...args) => use().pragma(...args),
  backup: (...args) => use().backup(...args),
  close: () => use().close(),
};

/** Attach a driver, then bring the schema up to date and seed categories/settings. Idempotent per driver. */
export function attachDatabase(d) {
  if (driver === d) return;
  driver = d;
  db.pragma('foreign_keys = ON');
  // Run any migrations newer than the database's recorded version.
  const applied = db.pragma('user_version', { simple: true });
  MIGRATIONS.slice(applied).forEach((sql, i) => {
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${applied + i + 1}`);
    })();
  });
  seed();
}

const DEFAULT_SETTINGS = {
  business_name: 'K & H Fabrics',
  tagline: "East London's home of fabric, haberdashery and made-to-measure curtains",
  address_line1: 'Shop 3A, Beacon Bay Crossing',
  address_line2: 'Beacon Bay, East London, 5205',
  phone: '043 748 2783',
  mobile: '063 130 5289',
  whatsapp: '27631305289',
  email: 'kandhfabrics@telkomsa.net',
  facebook_url: 'https://www.facebook.com/kandhfabrics/',
  instagram_handle: 'kandhfabrics',
  hours: JSON.stringify({
    mon: ['08:30', '17:00'], tue: ['08:30', '17:00'], wed: ['08:30', '17:00'],
    thu: ['08:30', '17:00'], fri: ['08:30', '17:00'], sat: ['08:30', '14:00'], sun: null,
  }),
  notify_email: '',
  show_prices: '1',
  orders_enabled: '0',
  announcement: '',
  delivery_cents: '',
  delivery_note: 'Courier to your door anywhere in South Africa, usually 2–4 working days.',
  free_delivery_over_cents: '',
  eft_details: '',
  google_review_url: '',
  google_place_id: '',
  cf_beacon_token: '',
};

function seed() {
  db.transaction(() => {
    const catCount = db.prepare('SELECT COUNT(*) AS n FROM categories').get().n;
    if (catCount === 0) {
      const ins = db.prepare(`INSERT INTO categories (parent_id, name, slug, blurb, range_note, pattern, sort)
        VALUES (?, ?, ?, ?, ?, ?, ?)`);
      CATALOGUE.forEach((dept, i) => {
        const { lastInsertRowid: parentId } = ins.run(null, dept.name, dept.slug, dept.blurb, dept.range || '', dept.pattern, i + 1);
        dept.children.forEach(([name, slug, blurb], j) => ins.run(parentId, name, slug, blurb, '', dept.pattern, j + 1));
      });
    }
    const insSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
    Object.entries(DEFAULT_SETTINGS).forEach(([k, v]) => insSetting.run(k, v));
  })();
}

export function getSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value));
}

export function slugify(text) {
  return String(text).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';
}

export function uniqueProductSlug(name, excludeId = 0) {
  const base = slugify(name);
  const taken = db.prepare('SELECT 1 FROM products WHERE slug = ? AND id != ?');
  let slug = base;
  for (let i = 2; taken.get(slug, excludeId); i += 1) slug = `${base}-${i}`;
  return slug;
}

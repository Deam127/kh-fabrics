/**
 * Database schema as numbered migrations. db.js runs any migration newer than
 * PRAGMA user_version, so a live database is upgraded in place on deploy.
 * NEVER edit a migration that has shipped; add a new one.
 */
export const MIGRATIONS = [
  /* 1 — initial schema (site, portal, Instagram, catalogue, enquiries, phase-2 orders) */
  `
CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('owner','staff')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  parent_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  blurb TEXT NOT NULL DEFAULT '',
  range_note TEXT NOT NULL DEFAULT '',
  pattern TEXT NOT NULL DEFAULT 'weave',
  sort INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT,
  description TEXT NOT NULL DEFAULT '',
  composition TEXT NOT NULL DEFAULT '',
  colour TEXT NOT NULL DEFAULT '',
  width_cm INTEGER,
  unit TEXT NOT NULL DEFAULT 'metre' CHECK (unit IN ('metre','each','roll','set','pack')),
  price_cents INTEGER,
  qty REAL NOT NULL DEFAULT 0,
  reorder_level REAL NOT NULL DEFAULT 0,
  image TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_featured INTEGER NOT NULL DEFAULT 0,
  instagram_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_products_category ON products(category_id);
CREATE TABLE product_images (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  colour_hex TEXT,
  colour_families TEXT NOT NULL DEFAULT ''
);
CREATE INDEX ix_images_product ON product_images(product_id, sort);
CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  change REAL NOT NULL,
  balance_after REAL NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('receive','sale','adjust','order','opening')),
  note TEXT NOT NULL DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_moves_product ON stock_movements(product_id, created_at);
CREATE TABLE enquiries (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('general','product','curtains','swatch','maker')),
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  details TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','quoted','won','closed')),
  staff_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_enquiries_status ON enquiries(status, created_at);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE instagram_posts (
  id TEXT PRIMARY KEY,
  caption TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL,
  media_url TEXT,
  thumbnail_url TEXT,
  permalink TEXT NOT NULL,
  posted_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* Seamstress & maker directory */
CREATE TABLE makers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  business TEXT NOT NULL DEFAULT '',
  services TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  instagram TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  image TEXT,
  is_published INTEGER NOT NULL DEFAULT 0,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* New-arrival and back-in-stock alerts (opt-in, POPIA consent recorded) */
CREATE TABLE subscribers (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('news','restock')),
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  interests TEXT NOT NULL DEFAULT '',
  token TEXT NOT NULL UNIQUE,
  consent_at TEXT NOT NULL,
  notified_at TEXT,
  unsubscribed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_subscribers_product ON subscribers(product_id, notified_at);

/* Genuine customer reviews, entered by staff or pulled from Google */
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'google',
  source_url TEXT NOT NULL DEFAULT '',
  reviewed_on TEXT NOT NULL DEFAULT '',
  external_id TEXT UNIQUE,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

/* Online orders */
CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  token TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  fulfilment TEXT NOT NULL DEFAULT 'collect' CHECK (fulfilment IN ('collect','deliver')),
  address TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','ready','completed','cancelled')),
  payment_method TEXT NOT NULL DEFAULT 'eft' CHECK (payment_method IN ('payfast','eft','store')),
  payment_ref TEXT NOT NULL DEFAULT '',
  subtotal_cents INTEGER NOT NULL,
  delivery_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  staff_notes TEXT NOT NULL DEFAULT '',
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX ix_orders_status ON orders(status, created_at);
CREATE TABLE order_items (
  id INTEGER PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  design TEXT NOT NULL DEFAULT '',
  qty REAL NOT NULL,
  unit TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  line_cents INTEGER NOT NULL
);
`,

  /* 2 — double opt-in for email alerts */
  `ALTER TABLE subscribers ADD COLUMN confirmed_at TEXT;`,
  // 3: what customers search for (to spot stock they want that isn't listed)
  `CREATE TABLE search_log (
    term TEXT PRIMARY KEY,
    searches INTEGER NOT NULL DEFAULT 0,
    results INTEGER NOT NULL DEFAULT 0,
    last_at TEXT NOT NULL DEFAULT (datetime('now'))
  );`,
  // 4: a flat, evenly lit photo per colourway and how many cm across it shows, for the true-scale "full width" sample
  `ALTER TABLE product_images ADD COLUMN flat_url TEXT;
  ALTER TABLE product_images ADD COLUMN flat_cm REAL;`,
];

/* The UX round: catalogue sort/filters/load-more, the search log, shared boards,
   "You'll also need" suggestions and the portal search report. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-ux-'));
process.env.KH_DATA_DIR = dir;
await import('../src/db-node.js');
const { default: app } = await import('../src/app.js');
const { db } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');

let server; let base;
const cat = (slug) => db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug).id;
const addProduct = (slug, name, { price = null, qty = 0, unit = 'metre', category = 'prints-viscose', days = 1 } = {}) => db.prepare(
  `INSERT INTO products (category_id, name, slug, price_cents, qty, unit, image, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', ?))`,
).run(cat(category), name, slug, price, qty, unit, `/uploads/${slug}.jpg`, `-${days} days`).lastInsertRowid;

before(async () => {
  const cheap = addProduct('cheap-print', 'Cheap Print', { price: 5000, qty: 10, days: 1 });
  db.prepare("INSERT INTO product_images (product_id, url, label) VALUES (?, '/uploads/cheap-print.jpg', 'Blue')").run(cheap);
  addProduct('mid-print', 'Mid Print', { price: 15000, qty: 0, days: 5 });
  addProduct('dear-print', 'Dear Print', { price: 30000, qty: 3, days: 9 });
  for (let i = 0; i < 30; i += 1) addProduct(`filler-${i}`, `Filler ${i}`, { price: 9000 + i, qty: 1, category: 'linings', days: 20 });
  addProduct('good-thread', 'Good Thread', { price: 2000, qty: 100, unit: 'each', category: 'threads' });
  addProduct('good-zip', 'Good Zip', { price: 1200, qty: 100, unit: 'each', category: 'zips' });
  db.prepare("INSERT INTO users (username, name, password_hash, role) VALUES ('ux', 'UX Owner', ?, 'owner')").run(hashPassword('ux-test-password-1'));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Product-card headings only (the "in store" panel has h3s too).
const names = (html) => [...html.matchAll(/class="eyebrow">[^<]*<\/span>\s*<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);

test('catalogue sorts by price and newest, and filters to in-stock and price bands', async () => {
  const get = async (qs) => names(await (await fetch(`${base}/catalogue?category=prints-viscose&${qs}`)).text());
  assert.deepEqual(await get('sort=price-asc'), ['Cheap Print', 'Mid Print', 'Dear Print']);
  assert.deepEqual(await get('sort=price-desc'), ['Dear Print', 'Mid Print', 'Cheap Print']);
  assert.deepEqual(await get('sort=newest'), ['Cheap Print', 'Mid Print', 'Dear Print']);
  assert.deepEqual(await get('stock=1&sort=price-asc'), ['Cheap Print', 'Dear Print']);
  assert.deepEqual(await get('price=over200'), ['Dear Print']);
  // Unknown or repeated values fall back to the default order (featured, then name) instead of failing.
  assert.deepEqual(await get('price=bogus&sort=bogus'), ['Cheap Print', 'Dear Print', 'Mid Print']);
  assert.deepEqual(await get('sort=newest&sort=name'), ['Cheap Print', 'Dear Print', 'Mid Print']);
});

test('catalogue shows 24 at a time and "show more" returns just the next cards', async () => {
  const page = await (await fetch(`${base}/catalogue?category=linings`)).text();
  assert.equal((page.match(/class="card-wrap"/g) || []).length, 24);
  assert.match(page, /data-load-more/);
  const more = await fetch(`${base}/catalogue?category=linings&partial=1&from=24&show=48`);
  assert.equal(more.headers.get('x-has-more'), 'false');
  const frag = await more.text();
  assert.equal((frag.match(/class="card-wrap"/g) || []).length, 6);
  assert.doesNotMatch(frag, /<html/);
});

test('searches are logged for the shop, bots are not, and the report needs a login', async () => {
  await fetch(`${base}/catalogue?q=${encodeURIComponent('Lycra  ')}`);
  await fetch(`${base}/catalogue?q=lycra`);
  await fetch(`${base}/catalogue?q=print`);
  await fetch(`${base}/catalogue?q=crawlerword`, { headers: { 'User-Agent': 'Googlebot/2.1' } });
  const rows = Object.fromEntries(db.prepare('SELECT term, searches, results FROM search_log').all().map((r) => [r.term, r]));
  assert.deepEqual(rows.lycra, { term: 'lycra', searches: 2, results: 0 });
  assert.ok(rows.print.results >= 3);
  assert.equal(rows.crawlerword, undefined);

  assert.equal((await fetch(`${base}/portal/api/searches`, { headers: { 'X-KH-Portal': '1' } })).status, 401);
  const login = await fetch(`${base}/portal/api/login`, { method: 'POST', headers: { 'X-KH-Portal': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ux', password: 'ux-test-password-1' }) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const report = await (await fetch(`${base}/portal/api/searches`, { headers: { 'X-KH-Portal': '1', cookie } })).json();
  assert.equal(report.missed[0].term, 'lycra');
});

test('a shared board link shows only real, active products, read-only and not indexed', async () => {
  const res = await fetch(`${base}/board?items=${encodeURIComponent('cheap-print~Blue|nope|dear-print~Visit evil.example')}`);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  const shared = JSON.parse((await res.text()).match(/id="board-shared">([^<]*)</)[1]);
  // a real design name is kept; made-up text in the link is dropped
  assert.deepEqual(shared.map((s) => [s.slug, s.design]), [['cheap-print', 'Blue'], ['dear-print', '']]);
});

test('fabric pages suggest what goes with them; haberdashery pages do not', async () => {
  const fabric = await (await fetch(`${base}/catalogue/cheap-print`)).text();
  assert.match(fabric, /You’ll also need/);
  assert.match(fabric, /href="\/catalogue\/good-thread"/);
  assert.match(fabric, /href="\/catalogue\/good-zip"/);
  assert.match(fabric, /data-sticky-buy/);
  const thread = await (await fetch(`${base}/catalogue/good-thread`)).text();
  assert.doesNotMatch(thread, /You’ll also need/);
  assert.doesNotMatch(thread, /data-need-note/);
});

test('review fixes: odd query values, filtered empty searches, and the search log only counts plain searches', async () => {
  for (const qs of ['sort=constructor', 'price=constructor', 'sort=__proto__&price=toString', 'sort[]=name']) {
    assert.equal((await fetch(`${base}/catalogue?${qs}`)).status, 200, qs);
  }
  const empty = await (await fetch(`${base}/catalogue?q=print&price=under100&stock=1&category=linings`)).text();
  assert.match(empty, /Nothing matches “print” with those filters/);

  const before = db.prepare("SELECT searches FROM search_log WHERE term = 'dear'").get()?.searches || 0;
  await fetch(`${base}/catalogue?q=dear&stock=1`);
  await fetch(`${base}/catalogue?q=dear&sort=price-asc`);
  await fetch(`${base}/catalogue?q=dear&show=48`);
  assert.equal(db.prepare("SELECT searches FROM search_log WHERE term = 'dear'").get()?.searches || 0, before);

  // a long, synonym-heavy search binds no parameters (Cloudflare limits them) and still works
  const { searchFilter, tokenize } = await import('../src/search.js');
  const long = searchFilter(tokenize('traditional african wedding matric curtain uniform'), 'any');
  assert.deepEqual(long.params, {});
  assert.equal((await fetch(`${base}/catalogue?q=${encodeURIComponent('traditional african wedding matric curtain uniform')}`)).status, 200);
});

test('full-width sample: shown for a fabric with a flat photo and a width, and the portal validates the photo and its cm', async () => {
  const id = db.prepare("SELECT id FROM products WHERE slug = 'cheap-print'").get().id;
  db.prepare('UPDATE products SET width_cm = 150 WHERE id = ?').run(id);
  const img = db.prepare("SELECT id FROM product_images WHERE product_id = ? AND label = 'Blue'").get(id).id;
  let page = await (await fetch(`${base}/catalogue/cheap-print`)).text();
  assert.doesNotMatch(page, /data-fullwidth/); // no flat photo yet

  const login = await fetch(`${base}/portal/api/login`, { method: 'POST', headers: { 'X-KH-Portal': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'ux', password: 'ux-test-password-1' }) });
  const headers = { 'X-KH-Portal': '1', 'Content-Type': 'application/json', cookie: login.headers.get('set-cookie').split(';')[0] };
  const patch = (body) => fetch(`${base}/portal/api/products/${id}/images/${img}`, { method: 'PATCH', headers, body: JSON.stringify(body) });
  assert.equal((await patch({ flat_url: 'https://evil.example/x.jpg' })).status, 400);
  assert.equal((await patch({ flat_url: '/uploads/../x.jpg' })).status, 400);
  assert.equal((await patch({ flat_url: '/uploads/flat-a.jpg', flat_cm: 2 })).status, 400);
  assert.equal((await patch({ flat_url: '/uploads/flat-a.jpg', flat_cm: 'abc' })).status, 400);
  assert.equal((await patch({ flat_url: '/uploads/flat-missing.jpg', flat_cm: 50 })).status, 400); // must really exist
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'uploads', 'flat-a.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  assert.equal((await patch({ flat_url: '/uploads/flat-a.jpg', flat_cm: 50 })).status, 200);

  page = await (await fetch(`${base}/catalogue/cheap-print`)).text();
  assert.match(page, /data-fullwidth data-width="150"/);
  assert.ok(page.includes('"src":"/uploads/flat-a.jpg","cm":50'));
  assert.match(page, /See 1 m at full width/);

  assert.equal((await patch({ flat_url: '', flat_cm: '' })).status, 200); // remove
  assert.equal(db.prepare('SELECT flat_url, flat_cm FROM product_images WHERE id = ?').get(img).flat_url, null);
  page = await (await fetch(`${base}/catalogue/cheap-print`)).text();
  assert.doesNotMatch(page, /data-fullwidth/);
});

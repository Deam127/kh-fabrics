import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-feat-'));
process.env.KH_DATA_DIR = dir;

await import('../src/db-node.js');
const { default: app } = await import('../src/app.js');
const { db, setSetting } = await import('../src/db.js');
const orders = await import('../src/orders.js');
const { classify } = await import('../src/colours.js');

let server; let base;
const json = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const PF = { merchantId: '10000100', merchantKey: '46f0cd694581a', passphrase: 'test-pass', sandbox: true };
let velvetId; let zipId;

before(async () => {
  const cat = db.prepare("SELECT id FROM categories WHERE slug = 'velvets'").get().id;
  velvetId = db.prepare(`INSERT INTO products (category_id, name, slug, unit, price_cents, qty, reorder_level) VALUES (?, 'Test Velvet', 'test-velvet', 'metre', 20000, 10, 2)`).run(cat).lastInsertRowid;
  db.prepare("INSERT INTO product_images (product_id, url, label, sort) VALUES (?, '/uploads/x.jpg', 'Emerald', 0)").run(velvetId);
  zipId = db.prepare(`INSERT INTO products (name, slug, unit, price_cents, qty) VALUES ('Test Zip', 'test-zip', 'each', 1200, 5)`).run().lastInsertRowid;
  setSetting('orders_enabled', '1');
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('colour classification maps pixels to sensible families', () => {
  assert.equal(classify(20, 20, 22), 'black');
  assert.equal(classify(245, 243, 238), 'white');
  assert.equal(classify(200, 30, 30), 'red');
  assert.equal(classify(20, 40, 90), 'navy');
  assert.equal(classify(40, 140, 70), 'green');
});

test('cart pricing always uses database prices and rounds fabric to 0.5 m', () => {
  const r = orders.priceCart([{ product_id: velvetId, qty: 2.3, design: 'Emerald', price_cents: 1 }, { product_id: zipId, qty: 2 }]);
  assert.equal(r.lines[0].qty, 2.5);
  assert.equal(r.lines[0].line_cents, 50000);
  assert.equal(r.lines[0].design, 'Emerald');
  assert.equal(r.subtotal, 50000 + 2400);
  const over = orders.priceCart([{ product_id: zipId, qty: 99 }]);
  assert.equal(over.lines[0].qty, 5);
  assert.equal(over.problems.length, 1);
});

test('checkout validates the customer and refuses delivery when it is not offered', () => {
  const items = [{ product_id: zipId, qty: 1 }];
  assert.match(orders.createOrder({ items, name: 'A', email: 'bad', phone: '0821234567', accept_terms: true, payment_method: 'store' }).error, /email/);
  assert.match(orders.createOrder({ items, name: 'A', email: 'a@b.co', phone: '0821234567', payment_method: 'store' }).error, /terms/);
  setSetting('delivery_cents', '');
  setSetting('eft_details', 'Bank X');
  const r = orders.createOrder({ items, name: 'A', email: 'a@b.co', phone: '0821234567', accept_terms: true, payment_method: 'eft', fulfilment: 'deliver', address: '1 Long Street, Beacon Bay, 5205' });
  assert.match(r.error, /Delivery isn’t available/);
});

test('paying an order deducts stock once; cancelling a paid order restores it', () => {
  const { order } = orders.createOrder({ items: [{ product_id: velvetId, qty: 3 }], name: 'Pat Buyer', email: 'p@b.co', phone: '0821234567', accept_terms: true, payment_method: 'eft' });
  assert.equal(order.status, 'pending');
  assert.equal(order.total_cents, 60000);
  assert.equal(orders.markPaid(order.id, 'EFT'), true);
  assert.equal(orders.markPaid(order.id, 'EFT again'), false); // idempotent
  assert.equal(db.prepare('SELECT qty FROM products WHERE id = ?').get(velvetId).qty, 7);
  assert.deepEqual(orders.setOrderStatus(order.id, 'cancelled'), { ok: true });
  assert.equal(db.prepare('SELECT qty FROM products WHERE id = ?').get(velvetId).qty, 10);
  assert.ok(orders.setOrderStatus(order.id, 'paid').error);
});

test('PayFast form is signed, and only a valid, correctly-priced ITN marks an order paid', async () => {
  const { order } = orders.createOrder({ items: [{ product_id: zipId, qty: 2 }], name: 'Sam Card', email: 's@c.co', phone: '0821234567', accept_terms: true, payment_method: 'store' });
  const form = orders.payfastForm(order, 'https://example.test', PF);
  const fields = Object.fromEntries(form.fields);
  assert.equal(fields.amount, '24.00');
  assert.equal(fields.signature, orders.pfSignature(form.fields.filter(([k]) => k !== 'signature'), PF.passphrase));

  const itn = (amount, tamper = false) => {
    const pairs = [['m_payment_id', order.reference], ['pf_payment_id', '123'], ['payment_status', 'COMPLETE'], ['amount_gross', amount], ['merchant_id', PF.merchantId]];
    const sig = orders.pfSignature(pairs, PF.passphrase);
    return [...pairs, ['signature', tamper ? `${sig.slice(0, -1)}${sig.endsWith('0') ? '1' : '0'}` : sig]];
  };
  const yes = async () => true;
  assert.equal((await orders.handlePayfastItn(itn('24.00', true), { validate: yes, pf: PF })).reason, 'bad signature');
  assert.equal((await orders.handlePayfastItn(itn('1.00'), { validate: yes, pf: PF })).reason, 'amount mismatch');
  assert.equal((await orders.handlePayfastItn(itn('24.00'), { validate: async () => false, pf: PF })).reason, 'not validated');
  const ok = await orders.handlePayfastItn(itn('24.00'), { validate: yes, pf: PF });
  assert.equal(ok.changed, true);
  assert.equal(orders.getOrder(order.id).status, 'paid');
});

test('swatch requests resolve product names server-side and cap at five', async () => {
  const r = await json('/api/enquiries', { type: 'swatch', name: 'Lee', phone: '0821234567', delivery: 'collect',
    swatches: [{ product_id: velvetId, design: 'Emerald', name: '<script>evil</script>' }] });
  assert.equal(r.status, 200);
  const e = db.prepare("SELECT details FROM enquiries WHERE type = 'swatch' ORDER BY id DESC").get();
  assert.equal(JSON.parse(e.details).swatches, 'Test Velvet (Emerald)');
  const six = Array.from({ length: 6 }, () => ({ product_id: velvetId }));
  assert.equal((await json('/api/enquiries', { type: 'swatch', name: 'Lee', phone: '0821234567', swatches: six })).status, 400);
});

test('alert sign-ups need consent, and duplicates are not stored twice', async () => {
  assert.equal((await json('/api/subscribe', { kind: 'news', email: 'fan@x.co' })).status, 400);
  assert.equal((await json('/api/subscribe', { kind: 'news', email: 'fan@x.co', consent: true })).status, 200);
  assert.equal((await json('/api/subscribe', { kind: 'news', email: 'fan@x.co', consent: true })).status, 200);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM subscribers WHERE email = 'fan@x.co'").get().n, 1);
  const token = db.prepare("SELECT token FROM subscribers WHERE email = 'fan@x.co'").get().token;
  const page = await fetch(`${base}/unsubscribe/${token}`); // GET only shows a button
  assert.equal(page.status, 200);
  assert.equal(db.prepare('SELECT unsubscribed_at FROM subscribers WHERE token = ?').get(token).unsubscribed_at, null);
  await fetch(`${base}/unsubscribe/${token}`, { method: 'POST' });
  assert.ok(db.prepare('SELECT unsubscribed_at FROM subscribers WHERE token = ?').get(token).unsubscribed_at);
});

test('new feature pages render', async () => {
  for (const p of ['/new', '/occasions', '/occasions/matric-dance', '/makers', '/tools', '/calculator?track=200&drop=220', '/visualiser',
    '/swatches', '/cart', '/terms', '/catalogue?colour=red', '/catalogue?colour=', '/catalogue/test-velvet']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  const html = await (await fetch(`${base}/catalogue/test-velvet`)).text();
  assert.match(html, /"@type":"Product"/);
  assert.match(html, /data-add-cart/);
});

const freshProduct = (slug) => db.prepare(`INSERT INTO products (name, slug, unit, price_cents, qty) VALUES (?, ?, 'each', 1200, 5)`).run(slug, slug).lastInsertRowid;

test('review fixes: stock is shared across designs of one product', () => {
  const id = freshProduct('edge-a');
  const r = orders.priceCart([{ product_id: id, qty: 4 }, { product_id: id, qty: 4, design: 'x' }]);
  assert.equal(r.lines.reduce((t, l) => t + l.qty, 0), 5);
  assert.ok(r.problems.length);
});

test('review fixes: overselling and late payments are flagged, never silent', async () => {
  // Oversold: two pending orders for the last 5 zips, both paid.
  const id = freshProduct('edge-b');
  const mk = () => orders.createOrder({ items: [{ product_id: id, qty: 4 }], name: 'Kim', email: 'k@k.co', phone: '0821234567', accept_terms: true, payment_method: 'store' }).order;
  const a = mk(); const b = mk();
  orders.markPaid(a.id); const second = orders.markPaidDetailed(b.id);
  assert.equal(second.shortages.length, 1);
  assert.match(orders.getOrder(b.id).staff_notes, /^⚠ SHORT STOCK/);

  // Payment arrives after staff cancelled the order.
  db.prepare('UPDATE products SET qty = 50 WHERE id = ?').run(id);
  const c = mk();
  orders.setOrderStatus(c.id, 'cancelled');
  const pairs = [['m_payment_id', c.reference], ['pf_payment_id', '9'], ['payment_status', 'COMPLETE'], ['amount_gross', '48.00'], ['merchant_id', PF.merchantId]];
  const signed = [...pairs, ['signature', orders.pfSignature(pairs, PF.passphrase)]];
  const late = await orders.handlePayfastItn(signed, { validate: async () => true, pf: PF });
  assert.equal(late.needsAttention, true);
  assert.match(orders.getOrder(c.id).staff_notes, /Refund or reinstate/);

  // PayFast validation unreachable: flagged for a manual check.
  const d = mk();
  const pairsD = [['m_payment_id', d.reference], ['payment_status', 'COMPLETE'], ['amount_gross', '48.00'], ['merchant_id', PF.merchantId]];
  const down = await orders.handlePayfastItn([...pairsD, ['signature', orders.pfSignature(pairsD, PF.passphrase)]],
    { validate: async () => { throw new Error('timeout'); }, pf: PF });
  assert.equal(down.needsAttention, true);
  assert.equal(orders.getOrder(d.id).status, 'pending');
  assert.match(orders.getOrder(d.id).staff_notes, /couldn't confirm/);
});

test('review fixes: consent must be literally true, and unsubscribing stops every alert for that person', async () => {
  assert.equal((await json('/api/subscribe', { kind: 'news', email: 'two@x.co', consent: 'false' })).status, 400);
  await json('/api/subscribe', { kind: 'news', email: 'two@x.co', consent: true });
  await json('/api/subscribe', { kind: 'restock', product_id: velvetId, email: 'two@x.co', consent: true });
  const token = db.prepare("SELECT token FROM subscribers WHERE email = 'two@x.co' AND kind = 'news'").get().token;
  await fetch(`${base}/unsubscribe/${token}`, { method: 'POST' });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM subscribers WHERE email = 'two@x.co' AND unsubscribed_at IS NULL").get().n, 0);
});

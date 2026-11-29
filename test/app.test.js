import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated data directory per run — never touches the real database.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-test-'));
process.env.KH_DATA_DIR = dir;

await import('../src/db-node.js');
const { default: app } = await import('../src/app.js');
const { db } = await import('../src/db.js');
const { hashPassword } = await import('../src/auth.js');
const { html, raw } = await import('../src/views/helpers.js');
const { validateEnquiry } = await import('../src/enquiries.js');

let server; let base; let cookie = '';
const PORTAL = { 'X-KH-Portal': '1', 'Content-Type': 'application/json' };

before(async () => {
  db.prepare("INSERT INTO users (username, name, password_hash, role) VALUES ('tester', 'Test Owner', ?, 'owner')")
    .run(hashPassword('correct-horse-battery'));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const call = (p, opts = {}) => fetch(base + p, { ...opts, headers: { ...(opts.headers || {}), ...(cookie && { cookie }) } });

test('html template escapes interpolations but keeps nested fragments', () => {
  const inner = html`<b>${'<script>'}</b>`;
  assert.equal(String(html`<p>${inner}${'"x"'}</p>`), '<p><b>&lt;script&gt;</b>&quot;x&quot;</p>');
  assert.equal(String(html`${raw('<i>ok</i>')}`), '<i>ok</i>');
});

test('enquiry validation requires a name and a way to reply', () => {
  assert.match(validateEnquiry({ type: 'general', message: 'hi' }).error, /name/);
  assert.match(validateEnquiry({ name: 'A', message: 'hi' }).error, /phone number or email/);
  assert.match(validateEnquiry({ name: 'A', email: 'nope', message: 'hi' }).error, /email/);
  const ok = validateEnquiry({ type: 'curtains', name: 'A', phone: '082 555 0101', width_cm: '240', evil: 'x' });
  assert.deepEqual(ok.value.details, { width_cm: '240' });
});

test('public pages render and old WordPress URLs redirect', async () => {
  for (const p of ['/', '/catalogue', '/catalogue?category=haberdashery', '/curtains-and-blinds', '/about', '/contact', '/sitemap.xml']) {
    assert.equal((await call(p)).status, 200, p);
  }
  const r = await call('/product/trs-jacquard-3', { redirect: 'manual' });
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), '/catalogue?q=trs%20jacquard');
  assert.equal((await call('/nope')).status, 404);
});

test('honeypot submissions are accepted silently but not stored', async () => {
  const before = db.prepare('SELECT COUNT(*) n FROM enquiries').get().n;
  const r = await call('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Bot', email: 'b@b.co', message: 'spam', website: 'http://spam' }) });
  assert.equal(r.status, 200);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM enquiries').get().n, before);
});

test('portal API refuses requests without the portal header or a session', async () => {
  assert.equal((await call('/portal/api/dashboard')).status, 403);
  assert.equal((await call('/portal/api/dashboard', { headers: PORTAL })).status, 401);
  const bad = await call('/portal/api/login', { method: 'POST', headers: PORTAL, body: JSON.stringify({ username: 'tester', password: 'wrong' }) });
  assert.equal(bad.status, 401);
});

test('signed-in staff can create a product and move stock through the ledger', async () => {
  const login = await call('/portal/api/login', { method: 'POST', headers: PORTAL,
    body: JSON.stringify({ username: 'tester', password: 'correct-horse-battery' }) });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];

  const created = await (await call('/portal/api/products', { method: 'POST', headers: PORTAL,
    body: JSON.stringify({ name: 'Test Zip', unit: 'each', price: '12.50', qty: '10', reorder_level: '5', is_active: true }) })).json();
  assert.ok(created.ok);

  const move = (reason, amount) => call(`/portal/api/products/${created.id}/stock`, { method: 'POST', headers: PORTAL, body: JSON.stringify({ reason, amount }) }).then((r) => r.json());
  assert.equal((await move('sale', 7)).qty, 3);
  assert.equal((await move('receive', 20)).qty, 23);
  assert.equal((await move('adjust', 18)).qty, 18);

  const { movements, product } = await (await call(`/portal/api/products/${created.id}`, { headers: PORTAL })).json();
  assert.equal(product.price_cents, 1250);
  assert.deepEqual(movements.map((m) => m.change), [-5, 20, -7, 10]);

  const page = await call('/catalogue/test-zip');
  assert.match(await page.text(), /R 12[,.]50/);
});

test('stock cannot go negative, and password change signs out other devices', async () => {
  const { id } = await (await call('/portal/api/products', { method: 'POST', headers: PORTAL,
    body: JSON.stringify({ name: 'Edge Elastic', unit: 'metre', qty: '3', is_active: true }) })).json();
  const over = await call(`/portal/api/products/${id}/stock`, { method: 'POST', headers: PORTAL, body: JSON.stringify({ reason: 'sale', amount: 5 }) });
  assert.equal(over.status, 400);
  const inf = await call(`/portal/api/products/${id}/stock`, { method: 'POST', headers: PORTAL, body: JSON.stringify({ reason: 'receive', amount: '1e999' }) });
  assert.equal(inf.status, 400);

  // Second "device"
  const other = await fetch(`${base}/portal/api/login`, { method: 'POST', headers: PORTAL,
    body: JSON.stringify({ username: 'tester', password: 'correct-horse-battery' }) });
  const otherCookie = other.headers.get('set-cookie').split(';')[0];
  const pw = await call('/portal/api/password', { method: 'POST', headers: PORTAL,
    body: JSON.stringify({ current: 'correct-horse-battery', next: 'another-long-secret' }) });
  assert.equal(pw.status, 200);
  assert.equal((await fetch(`${base}/portal/api/dashboard`, { headers: { ...PORTAL, cookie: otherCookie } })).status, 401);
  assert.equal((await call('/portal/api/dashboard', { headers: PORTAL })).status, 200);
});

test('malformed JSON is a 400, not a server error', async () => {
  const r = await call('/api/enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' });
  assert.equal(r.status, 400);
});

test('clientIp uses CF-Connecting-IP only when behind Cloudflare, and ignores junk', async () => {
  const { clientIp } = await import('../src/auth.js');
  const req = (h) => ({ ip: '10.0.0.1', headers: h });
  assert.equal(clientIp(req({ 'cf-connecting-ip': '41.13.5.9' }), true), '41.13.5.9');
  assert.equal(clientIp(req({ 'cf-connecting-ip': '2c0f:f4c0::1' }), true), '2c0f:f4c0::1');
  assert.equal(clientIp(req({ 'cf-connecting-ip': '41.13.5.9' }), false), '10.0.0.1');
  assert.equal(clientIp(req({ 'cf-connecting-ip': '<script>' }), true), '10.0.0.1');
  assert.equal(clientIp(req({}), true), '10.0.0.1');
});

test('API answers are marked no-store so Cloudflare never caches them', async () => {
  const r = await call('/portal/api/me', { headers: PORTAL });
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

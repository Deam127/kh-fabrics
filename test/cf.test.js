/* The Cloudflare database driver (src/cf/do-sqlite.js), exercised end to end: a stand-in for a
   Durable Object's ctx.storage built on an in-memory SQLite that mimics its rules
   (positional "?" only, PRAGMA user_version blocked), then real pages and portal calls on top. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-cf-'));
process.env.KH_DATA_DIR = dir;

/** Minimal ctx.storage look-alike. */
function fakeStorage() {
  const mem = new Database(':memory:');
  const cursor = (rows) => ({
    toArray: () => rows,
    one: () => { if (rows.length !== 1) throw new Error('Expected exactly one row'); return rows[0]; },
  });
  return {
    sql: {
      exec(sql, ...binds) {
        if (/pragma\s+user_version/i.test(sql)) throw new Error('not authorized: SQLITE_AUTH');
        if (/[@$]\w/.test(sql.replace(/'[^']*'/g, ''))) throw new Error('named parameters are not supported');
        if (!binds.length && sql.trim().replace(/;\s*$/, '').includes(';')) { mem.exec(sql); return cursor([]); }
        const stmt = mem.prepare(sql);
        return cursor(stmt.reader ? stmt.all(...binds) : (stmt.run(...binds), []));
      },
    },
    transactionSync: (fn) => mem.transaction(fn)(),
  };
}

const { DoSqlite, compileSql, bindArgs } = await import('../src/cf/do-sqlite.js');
const { attachDatabase, db, getSettings } = await import('../src/db.js');
attachDatabase(new DoSqlite(fakeStorage()));
const { default: app } = await import('../src/app.js');
const { hashPassword } = await import('../src/auth.js');

let server; let base;
before(async () => {
  db.prepare("INSERT INTO users (username, name, password_hash, role) VALUES ('cf', 'CF Owner', ?, 'owner')").run(hashPassword('cloudflare-pass-1'));
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('named parameters compile to positional slots, ignoring quoted text', () => {
  const { sql, slots } = compileSql("SELECT * FROM t WHERE a = @a AND b = ? AND c = ':not' AND d = $d -- @no\n AND e = :e");
  assert.equal(sql, "SELECT * FROM t WHERE a = ? AND b = ? AND c = ':not' AND d = ? -- @no\n AND e = ?");
  assert.deepEqual(slots, ['a', null, 'd', 'e']);
  assert.deepEqual(bindArgs(slots, [{ a: 1, d: true, e: undefined }, 'B']), [1, 'B', 1, null]);
  assert.throws(() => bindArgs(['x'], [{}]), /Missing named parameter/);
});

test('migrations and seed run on the Durable Object driver (version kept in a meta table)', () => {
  assert.ok(db.pragma('user_version', { simple: true }) >= 2);
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM categories').get().n > 40);
  assert.equal(getSettings().business_name, 'K & H Fabrics');
});

test('run() reports changes and lastInsertRowid; transactions roll back on error', () => {
  const info = db.prepare("INSERT INTO products (name, slug) VALUES (@name, @slug)").run({ name: 'CF Test', slug: 'cf-test' });
  assert.equal(info.changes, 1);
  assert.ok(info.lastInsertRowid > 0);
  assert.throws(() => db.transaction(() => {
    db.prepare("UPDATE products SET name = 'changed' WHERE id = ?").run(info.lastInsertRowid);
    throw new Error('boom');
  })());
  assert.equal(db.prepare('SELECT name FROM products WHERE id = ?').get(info.lastInsertRowid).name, 'CF Test');
});

test('the website and portal work on top of it', async () => {
  for (const p of ['/', '/catalogue', '/catalogue/cf-test', '/calculator', '/new']) {
    assert.equal((await fetch(base + p)).status, 200, p);
  }
  const login = await fetch(`${base}/portal/api/login`, {
    method: 'POST', headers: { 'X-KH-Portal': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'cf', password: 'cloudflare-pass-1' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const dash = await fetch(`${base}/portal/api/dashboard`, { headers: { 'X-KH-Portal': '1', cookie } });
  assert.equal(dash.status, 200);
  assert.equal((await dash.json()).ok, true);
});

test('oversized images are skipped before decoding (Durable Object memory guard)', async () => {
  const { decodeImage } = await import('../src/image.js');
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(8000, 16); png.writeUInt32BE(6000, 20); // 48 MP header
  assert.equal(decodeImage(png), null);
  assert.equal(decodeImage(Buffer.from('not an image at all, just text')), null);
});

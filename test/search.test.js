/* Catalogue search: word handling, typo correction and the SQL it builds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh-search-'));
process.env.KH_DATA_DIR = dir;
await import('../src/db-node.js');
const { db } = await import('../src/db.js');
const { tokenize, stem, correct, searchFilter } = await import('../src/search.js');
const { PRODUCT_SELECT } = await import('../src/queries.js');

test('words are split, stop words dropped and plurals singularised', () => {
  assert.deepEqual(tokenize('Curtains for my LOUNGE'), ['curtain', 'lounge']);
  assert.deepEqual(tokenize('wedding dresses'), ['wedding', 'dress']);
  assert.equal(stem('glass'), 'glass');
  assert.equal(stem('zips'), 'zip');
});

test('typos are corrected against catalogue words, real words are left alone', () => {
  const vocab = new Set(['shweshwe', 'velvet', 'lace', 'chiffon']);
  assert.equal(correct('shweshwee', vocab), 'shweshwe');
  assert.equal(correct('velvat', vocab), 'velvet');
  assert.equal(correct('velvet', vocab), null);
  assert.equal(correct('zzzzzzzz', vocab), null);
});

test('every word must match, colour words use photo colours, and word starts only', () => {
  const cat = db.prepare("SELECT id FROM categories WHERE slug = 'velvets'").get().id;
  const sheer = db.prepare("SELECT id FROM categories WHERE slug = 'sheers-voiles'").get().id;
  const add = (name, desc, families, category = cat) => {
    const id = db.prepare('INSERT INTO products (category_id, name, slug, description) VALUES (?, ?, ?, ?)').run(category, name, name.toLowerCase().replace(/\W+/g, '-'), desc).lastInsertRowid;
    db.prepare('INSERT INTO product_images (product_id, url, colour_families) VALUES (?, ?, ?)').run(id, `/uploads/${id}.jpg`, families);
  };
  add('Plush Velvet', 'Soft pile', 'green');
  add('Crushed Velvet', 'Shimmer', 'grey');
  add('Embroidered Organza', 'Sheer', 'white', sheer);
  const run = (q, mode = 'all') => {
    const s = searchFilter(tokenize(q), mode);
    return db.prepare(`${PRODUCT_SELECT} WHERE ${s.where} ORDER BY (${s.score}) DESC, p.name`).all(s.params).map((p) => p.name);
  };
  assert.deepEqual(run('green velvet'), ['Plush Velvet']);
  assert.deepEqual(run('velvets'), ['Crushed Velvet', 'Plush Velvet']);
  assert.deepEqual(run('red'), []); // must not match "embroideRED"
  assert.ok(run('green organza', 'any').length === 2);
  assert.equal(searchFilter([]).score, 'NULL'); // never a bare number in ORDER BY
});

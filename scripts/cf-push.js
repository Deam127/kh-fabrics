/**
 * Copy the local site (data/kh.sqlite + data/uploads) up to the Cloudflare site, REPLACING its data.
 *
 *   KH_ADMIN_TOKEN=... npm run cf:push -- https://www.kandhfabrics.co.za --yes
 *   options:  --json backup.json   restore from a cf:export file instead of the local database
 *             --photos-only | --data-only
 *             --force        allowed to replace a site that already has orders, enquiries or subscribers
 *
 * The site must have the same ADMIN_TOKEN secret set (wrangler secret put ADMIN_TOKEN); delete it afterwards.
 */
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { DATA_DIR, UPLOAD_DIR } from '../src/config.js';
import { DATA_TABLES } from '../src/cf/tables.js';

const args = process.argv.slice(2);
const site = (args.find((a) => /^https?:\/\//.test(a)) || '').replace(/\/$/, '');
const token = process.env.KH_ADMIN_TOKEN || '';
const flag = (f) => args.includes(f);
const jsonFile = flag('--json') ? args[args.indexOf('--json') + 1] : null;
const out = (s) => process.stdout.write(`${s}\n`);
const CONCURRENCY = 6;

if (!site || !token || !flag('--yes')) {
  out('Usage: KH_ADMIN_TOKEN=<token> npm run cf:push -- <site-url> --yes [--json file] [--photos-only | --data-only]');
  out('This REPLACES the products, enquiries, orders, settings and staff logins on that site.');
  process.exit(1);
}
const auth = { Authorization: `Bearer ${token}` };

async function pushData() {
  let tables;
  if (jsonFile) tables = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
  else {
    const local = new Database(path.join(DATA_DIR, 'kh.sqlite'), { readonly: true });
    tables = Object.fromEntries(DATA_TABLES.map((t) => [t, local.prepare(`SELECT * FROM ${t}`).all()]));
    local.close();
  }
  const headers = { ...auth, 'Content-Type': 'application/json', ...(flag('--force') && { 'X-Force': '1' }) };
  const res = await fetch(`${site}/__admin/import`, { method: 'POST', headers, body: JSON.stringify(tables) });
  if (!res.ok) throw new Error(`Import failed: HTTP ${res.status} ${await res.text()}`);
  const { counts } = await res.json();
  out(`Data imported: ${Object.entries(counts).filter(([, n]) => n).map(([t, n]) => `${t} ${n}`).join(', ')}`);
}

async function pushPhotos() {
  const names = fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR).filter((n) => /^[\w.-]+\.(jpe?g|png|webp)$/i.test(n)) : [];
  let done = 0; let skipped = 0; let failed = 0;
  const queue = [...names];
  async function worker() {
    for (let name = queue.shift(); name; name = queue.shift()) {
      try {
        const res = await fetch(`${site}/__admin/photo/${encodeURIComponent(name)}`, {
          method: 'PUT', headers: { ...auth, 'X-Skip-Existing': '1' }, body: fs.readFileSync(path.join(UPLOAD_DIR, name)),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if ((await res.json()).skipped) skipped += 1; else done += 1;
      } catch (err) {
        failed += 1; out(`  photo failed: ${name} (${err.message})`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  out(`Photos: ${done} uploaded, ${skipped} already there, ${failed} failed (of ${names.length}).`);
  if (failed) process.exitCode = 1;
}

try {
  if (!flag('--photos-only')) await pushData();
  if (!flag('--data-only') && !jsonFile) await pushPhotos();
} catch (err) {
  out(err.message);
  process.exitCode = 1;
}

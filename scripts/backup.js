/* Nightly backup: a consistent copy of the SQLite database plus any new photos.
   Usage: npm run backup -- [target-folder]   (default: <data>/backups). Keeps the last 14 database copies. */
import fs from 'node:fs';
import path from 'node:path';
import '../src/db-node.js';
import { db } from '../src/db.js';
import { DATA_DIR, UPLOAD_DIR } from '../src/config.js';

const KEEP = 14;
const target = path.resolve(process.argv[2] || path.join(DATA_DIR, 'backups'));
const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

async function main() {
  fs.mkdirSync(path.join(target, 'uploads'), { recursive: true });
  const file = path.join(target, `kh-${stamp}.sqlite`);
  await db.backup(file); // online backup: safe while the site is running

  let copied = 0;
  for (const name of fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR) : []) {
    const to = path.join(target, 'uploads', name);
    if (!fs.existsSync(to)) { fs.copyFileSync(path.join(UPLOAD_DIR, name), to); copied += 1; }
  }

  const old = fs.readdirSync(target).filter((n) => /^kh-\d+\.sqlite$/.test(n)).sort().slice(0, -KEEP);
  for (const n of old) fs.rmSync(path.join(target, n));
  process.stdout.write(`Backup ${file} written; ${copied} new photo(s) copied; ${old.length} old copy(ies) removed.\n`);
}

main().catch((err) => { process.stderr.write(`Backup failed: ${err.message}\n`); process.exitCode = 1; }).finally(() => db.close());

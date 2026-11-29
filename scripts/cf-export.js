/**
 * Download a backup of the Cloudflare site's data (everything except photos, which stay safe in R2).
 *   KH_ADMIN_TOKEN=... npm run cf:export -- https://www.kandhfabrics.co.za [backup-folder]
 * Restore with: npm run cf:push -- <site-url> --json <file> --yes
 */
import fs from 'node:fs';
import path from 'node:path';

const [site = '', folder = 'cf-backups'] = process.argv.slice(2);
const token = process.env.KH_ADMIN_TOKEN || '';
if (!/^https?:\/\//.test(site) || !token) {
  process.stdout.write('Usage: KH_ADMIN_TOKEN=<token> npm run cf:export -- <site-url> [folder]\n');
  process.exit(1);
}
const res = await fetch(`${site.replace(/\/$/, '')}/__admin/export`, { headers: { Authorization: `Bearer ${token}` } });
if (!res.ok) { process.stdout.write(`Export failed: HTTP ${res.status}\n`); process.exit(1); }
const data = await res.json();
fs.mkdirSync(folder, { recursive: true });
const file = path.join(folder, `kh-cloud-${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.json`);
fs.writeFileSync(file, JSON.stringify(data));
process.stdout.write(`Saved ${file} (${Object.entries(data).map(([t, rows]) => `${t} ${rows.length}`).join(', ')})\n`);

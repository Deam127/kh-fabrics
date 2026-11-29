/* Assemble the static files Cloudflare serves directly: public/ at the site root and portal/ under
   /portal/assets/ (the same URLs the Node build uses). Run automatically by wrangler (see wrangler.jsonc). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
fs.cpSync(path.join(ROOT, 'portal'), path.join(DIST, 'portal', 'assets'), { recursive: true });
// Short browser cache for CSS/JS (file names aren't versioned); Cloudflare revalidates by ETag.
fs.writeFileSync(path.join(DIST, '_headers'), '/css/*\n  Cache-Control: public, max-age=3600\n/js/*\n  Cache-Control: public, max-age=3600\n/portal/assets/*\n  Cache-Control: no-cache\n  X-Robots-Tag: noindex\n');
process.stdout.write('Static assets ready in dist/\n');

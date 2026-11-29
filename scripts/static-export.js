/**
 * Static, browsable preview of the website for GitHub Pages (or any static host), made by crawling the
 * running site. Search, filters, forms and the staff portal need the real server, so the preview says so.
 *
 *   npm start                                   (in another terminal)
 *   npm run export:static -- http://localhost:3000 .preview /kh-fabrics
 *
 * The last argument is the path the site will live under (GitHub project pages are served at /<repo>/).
 */
import fs from 'node:fs';
import path from 'node:path';

const [origin = 'http://localhost:3000', outDir = '.preview', basePath = ''] = process.argv.slice(2);
const BASE = basePath.replace(/\/$/, '');
const OUT = path.resolve(outDir);
const SEEDS = ['/', '/catalogue', '/new', '/occasions', '/curtains-and-blinds', '/tools', '/calculator', '/visualiser',
  '/swatches', '/board', '/makers', '/about', '/contact', '/privacy', '/terms'];
// Not pages: the server-only areas, and anything with a file extension (stylesheets, scripts, photos, sitemap).
const SKIP = /^\/(portal|api|cart|order|confirm|unsubscribe|uploads|css|js|img)(\/|$)|\.[a-z0-9]{2,5}$/i;
const CLIENT_SIDE_QUERY = new Set(['/visualiser', '/calculator', '/board']); // their scripts read ?params themselves
const MAX_PAGES = 400;
const out = (s) => process.stdout.write(`${s}\n`);

const PREVIEW_BANNER = `<div class="preview-flag" role="note">Preview of the new K &amp; H Fabrics website. Demo products and prices. Search, filters and forms work on the live site.</div>
<style>.preview-flag{position:fixed;left:12px;bottom:12px;z-index:90;max-width:330px;padding:.55rem .8rem;border-radius:10px;background:#0f2350;color:#fff;font:500 12px/1.35 Manrope,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)}@media(max-width:760px){.preview-flag{display:none}}</style>`;
// Forms post to /api/...; on a static host answer them with a friendly message instead of a 404.
const PREVIEW_SCRIPT = `<script>(function(){var f=window.fetch;window.fetch=function(u,o){var s=String(u);if(s.indexOf('/api/')!==-1){return Promise.resolve(new Response(JSON.stringify({ok:false,error:'This is a preview: forms will work on the live website.'}),{status:200,headers:{'Content-Type':'application/json'}}));}return f.apply(this,arguments);};})();</script>`;

/**
 * Where a site URL lives in the export.
 *  - /catalogue?category=x → /catalogue/c/x/ ; /catalogue?colour=y → /catalogue/colour/y/ (category+colour → colour page)
 *  - other catalogue queries (search, sort) → /catalogue/
 *  - /visualiser?… /calculator?… /board?… keep their query (handled in the browser)
 * Returns { fetch, file, href } or null for URLs that are not exported.
 */
function locate(raw) {
  const u = new URL(raw, origin);
  if (u.origin !== new URL(origin).origin || SKIP.test(u.pathname)) return null;
  let p = u.pathname.replace(/\/$/, '') || '/';
  if (p === '/catalogue') {
    const colour = u.searchParams.get('colour');
    const category = u.searchParams.get('category');
    if (colour && /^[a-z]+$/.test(colour)) p = `/catalogue/colour/${colour}`;
    else if (category && /^[a-z0-9-]+$/.test(category) && !u.searchParams.get('q')) p = `/catalogue/c/${category}`;
  }
  const query = CLIENT_SIDE_QUERY.has(p) ? u.search : '';
  const fetchUrl = p.startsWith('/catalogue/c/') ? `/catalogue?category=${p.slice(13)}&show=300`
    : p.startsWith('/catalogue/colour/') ? `/catalogue?colour=${p.slice(18)}&show=300`
      : p === '/catalogue' ? '/catalogue?show=300' : p;
  return { fetch: fetchUrl, file: path.join(OUT, p === '/' ? 'index.html' : `${p.slice(1)}/index.html`), href: `${BASE}${p === '/' ? '/' : `${p}/`}${query}${u.hash}`, key: p };
}

/** Rewrite links and asset paths in a page for the export's layout and base path. */
function rewrite(htmlText) {
  return htmlText
    .replace(/(href|action)="(\/(?!\/)[^"]*)"/g, (m, attr, url) => {
      const decoded = url.replace(/&amp;/g, '&');
      if (/^\/(css|js|img|portal\/assets)\//.test(decoded)) return `${attr}="${BASE}${url}"`;
      if (/^\/uploads\//.test(decoded)) return `${attr}="${BASE}${url}"`;
      const loc = locate(decoded);
      return loc ? `${attr}="${loc.href.replace(/&/g, '&amp;')}"` : `${attr}="${BASE}/"`;
    })
    .replace(/(src|data-src|data-full|content)="(\/(?:uploads|css|js|img)\/[^"]*)"/g, (m, attr, url) => `${attr}="${BASE}${url}"`)
    .replace(/(&quot;|")\/uploads\//g, `$1${BASE}/uploads/`) // JSON in attributes and <script type="application/json">
    .replace('<head>', '<head>\n<meta name="robots" content="noindex">')
    .replace('</body>', `${PREVIEW_BANNER}\n</body>`)
    .replace(/<script src="([^"]*\/js\/site\.js)"/, `${PREVIEW_SCRIPT}\n<script src="$1"`);
}

/** Root-relative paths inside the site's own scripts (links they build) get the base path too. */
function rewriteScript(js) {
  return js.replace(/(['"`])\/(catalogue|board|swatches|visualiser|calculator|new|contact|cart|curtains-and-blinds|uploads)\b/g, `$1${BASE}/$2`);
}

/** Plain recursive copy (fs.cpSync can fail on Windows when antivirus holds a file open). */
function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name); const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dest); else fs.writeFileSync(dest, fs.readFileSync(src));
  }
}

async function get(url) {
  const res = await fetch(origin + url, { headers: { 'User-Agent': 'kh-static-export' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  const queue = SEEDS.map(locate);
  const done = new Set();
  const uploads = new Set();
  while (queue.length && done.size < MAX_PAGES) {
    const loc = queue.shift();
    if (!loc || done.has(loc.key)) continue;
    done.add(loc.key);
    const htmlText = await (await get(loc.fetch)).text();
    for (const m of htmlText.matchAll(/\/uploads\/[\w.-]+/g)) uploads.add(m[0]);
    for (const m of htmlText.matchAll(/href="(\/(?!\/)[^"#]*)/g)) {
      const next = locate(m[1].replace(/&amp;/g, '&'));
      if (next && !done.has(next.key)) queue.push(next);
    }
    fs.mkdirSync(path.dirname(loc.file), { recursive: true });
    fs.writeFileSync(loc.file, rewrite(htmlText));
  }
  // Static assets: the public folder, with the scripts' own links rebased.
  copyDir('public', OUT);
  for (const f of fs.readdirSync(path.join(OUT, 'js'))) {
    const p = path.join(OUT, 'js', f);
    fs.writeFileSync(p, rewriteScript(fs.readFileSync(p, 'utf8')));
  }
  // Photos referenced by the pages (web-sized copies and originals).
  fs.mkdirSync(path.join(OUT, 'uploads'), { recursive: true });
  let photos = 0;
  for (const u of uploads) {
    try {
      fs.writeFileSync(path.join(OUT, u.slice(1)), Buffer.from(await (await get(u)).arrayBuffer()));
      photos += 1;
    } catch { /* a missing web copy falls back on the live site; skip it here */ }
  }
  fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // serve files as-is on GitHub Pages
  fs.writeFileSync(path.join(OUT, '404.html'), fs.readFileSync(path.join(OUT, 'index.html')));
  out(`Exported ${done.size} pages and ${photos} photos to ${OUT} (base path "${BASE || '/'}").`);
}

main().catch((err) => { out(`Export failed: ${err.message}`); process.exitCode = 1; });

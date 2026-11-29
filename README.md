# K & H Fabrics — website, shop, Instagram feed & staff portal

Replacement for the 2021 WordPress site at kandhfabrics.co.za.

## What's in it

**Public website** (server-rendered, fast, SEO-friendly)
- **Signature home page**
  - full-height "wall of fabric bolts" built from real product photos
  - a measuring-tape ribbon
  - photo-led department grid
  - thread-spool colour picker
  - a swipeable "swatch book" of new arrivals
  - a stitched made-to-measure section with a quick estimate
  - a live room-visualiser teaser
  - occasions, reviews, Instagram, seamstress directory and new-stock sign-up
- **Catalogue**
  - departments → subcategories → products, each with a gallery of designs
  - full Haberdashery department
  - search that counts every word, understands plurals and shop words, uses photo colours and corrects typos (`src/search.js`)
  - sort (newest, price), "in stock now" and price filters, 24 at a time with "Show more"
- **Product pages**
  - the chosen colourway follows the customer into the enquiry, WhatsApp, swatch and visualiser
  - "You'll also need" suggestions (thread, zip, lining, tape…)
  - a sticky Enquire / WhatsApp bar on phones
  - the calculator's estimate offered as the quantity
  - **See the full width**: for patterned fabric, one metre across the real roll width, drawn to scale from a flat photo, with cm rulers, a 50 cm close-up and an A4 page for scale (staff add the flat photo and its width per colourway in the portal; `npm run demo:samples` makes them for the demo)
- **My fabric board** (`/board`): heart any fabric, then send the list on WhatsApp, share a link with a seamstress, or turn it into a swatch request
- **Shop by colour**: colours are read automatically from every product photo (`src/colours.js`).
- **Fabric calculator** (`/calculator`): curtains (fullness, widths, pattern repeat, 280 cm railroading, lining) and dressmaking or upholstery projects. It gives a price range and sends the estimate as a quote request.
- **Room visualiser** (`/visualiser`): any fabric photo on curtains, a sofa or a dress form, with adjustable pattern scale and wall colour, and filters for department and colour.
- **Swatch requests** (`/swatches`): up to five, collect or post.
- **Occasion hubs** (`/occasions/...`): Matric Dance, Weddings, Traditional Wear and Home Makeover, with FAQ markup for search engines.
- **Find a seamstress** (`/makers`): a directory of local makers, with a "join" form.
- **Just Landed** (`/new`), plus opt-in **new-stock** and **back-in-stock** alerts with POPIA consent and unsubscribe links.
- **Reviews**: genuine reviews only, entered by staff or imported from Google.
- **Online ordering**: cart, checkout, collect or deliver, and payment by PayFast, EFT or in store. Switched **off** by default.
- **Other**
  - Curtains & blinds quote form, about, contact, privacy (POPIA) and draft terms of sale.
  - "Open now" in SA time, WhatsApp button.
  - schema.org data (Store, Product, Breadcrumb, FAQ) and a sitemap.
  - 301 redirects from the old WordPress URLs.

**Staff portal** (`/portal`)
- **Dashboard**, including what customers searched for and didn't find
- **Enquiries**: quotes, swatch requests, maker applications
- **Online orders**: mark paid, ready, completed or cancelled; stock moves automatically
- **Stock & catalogue**: photo galleries with colour tagging, stock ledger, CSV export, quick +/− on phones
- **Customer alerts**: restock notifications, new-arrivals bulletin by email plus WhatsApp text
- **Makers directory**, **Reviews**, **Instagram**
- **Settings**: shop details, hours, banner, ordering, delivery, EFT, Google, Cloudflare Web Analytics, staff logins

## Stack

Node ≥ 20, Express 5, SQLite (better-sqlite3), multer, nodemailer, and jpeg-js/pngjs for colour detection. There is no front-end build step. All data lives in `data/` (database and uploads). The schema is versioned in `src/schema.js` and migrates automatically on start-up.

## Run locally

```powershell
npm install
npm run create-user -- owner "Owner Name" owner
npm run import:legacy
npm start
```

`npm run import:legacy` is optional: it pulls the old site's products and photos and tags their colours. The site runs on http://localhost:3000 and the portal on http://localhost:3000/portal.

Create your own staff login with `npm run create-user` (it asks for a password). **Delete `data/` before deploying** and create real users.

## Loading the real catalogue

1. Send K&H `docs/CATALOGUE-REQUEST.md` and `docs/catalogue-template.csv`.
2. Import what comes back:

```powershell
npm run import:csv -- path\to\catalogue.csv path\to\photos
```

3. If photos were added another way, run `npm run colours` to tag them.

## Tests

```powershell
npm test
```

42 tests cover:
- escaping, validation, auth/CSRF and the stock ledger
- calculator maths and colour classification
- cart pricing (server prices only)
- order and stock flows, and PayFast signing plus payment-notification checks (bad signature, wrong amount, not validated)
- swatch requests, alert consent (double opt-in for email), unsubscribe-from-everything, and page rendering
- the review fixes: shared stock across designs, oversold and late PayFast payments flagged on the order
- the Cloudflare database driver (named parameters, migrations, transactions) with the whole site running on it
- catalogue search: every word counts, plurals, colour words, typo correction
- sorting, filters, "show more", the search log, shared boards and "You'll also need"

## Configuration (environment variables)

| Variable | Purpose |
|---|---|
| `PORT`, `NODE_ENV=production`, `SITE_URL` | Server basics. `SITE_URL` is used in emails, the sitemap and PayFast return links |
| `KH_DATA_DIR` | Database and uploads folder (default `./data`). **Back it up daily.** |
| `TRUST_PROXY` | Reverse proxies in front of the app (default 1; use 0 if exposed directly). Node build only |
| `HOST` | Bind address (default `0.0.0.0`; use `127.0.0.1` behind a tunnel) |
| `BEHIND_CLOUDFLARE` | `1` to rate-limit on Cloudflare's `CF-Connecting-IP` (only when all traffic comes through Cloudflare) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email for enquiries, orders and alerts (Node build; Cloudflare uses the EMAIL binding and `MAIL_FROM`) |
| `ADMIN_TOKEN` | Cloudflare only: enables `/__admin/` import/export while moving data. Delete it afterwards |
| `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY`, `PAYFAST_PASSPHRASE` | Card / Instant EFT payments |
| `PAYFAST_SANDBOX` | Test mode by default. Set to `0` only for live payments |
| `GOOGLE_PLACES_API_KEY` | Optional: import Google reviews |

## Going live with online ordering

1. Capture prices and stock for the products you want to sell.
2. Set up the PayFast keys (sandbox first) and SMTP.
3. Have the shop approve `/terms`.
4. Switch ordering on in **Portal → Settings**.
5. Place a sandbox order end to end.
6. Set `PAYFAST_SANDBOX=0`.

PayFast must be able to reach `SITE_URL/api/payfast/notify` over HTTPS.

## Hosting: fully on Cloudflare

The live site runs entirely on Cloudflare, with no server.
- **Static Assets:** CSS, JS and the portal screens.
- **Worker:** serves photos from **R2** and hands everything else on.
- **Durable Object:** runs the unchanged Express app on its own SQLite database (`src/cf/`).
- **Email Service binding:** sends the emails.
- **Cron Trigger:** syncs Instagram.

**[docs/DEPLOY.md](docs/DEPLOY.md)** has the step-by-step guide, costs, cut-over and backups. The main commands:

| Command | Does |
|---|---|
| `npm run cf:dev` | Run the Cloudflare build locally (http://127.0.0.1:8787) |
| `npm run cf:deploy` | Deploy to Cloudflare |
| `npm run cf:push -- <url> --yes` | Copy the local database and photos up (replaces the site's data) |
| `npm run cf:export -- <url>` | Download a backup of the live data |

`npm start` still runs the same app on Node with a local SQLite file, which is used for development, the importers and the tests.

## Demo catalogue

`npm run demo:load -- --yes` replaces the local catalogue with 100 sample products and 205 generated photos (`scripts/demo/`).
- It backs up the current data first.
- Every item has a `DEMO-` code, and a demo notice shows on the site.
- Push the result to Cloudflare with `cf:push`.
- Replace it with the shop's real list (`import:csv`) before launch.

## Security notes

- Logins and sessions:
  - scrypt password hashes
  - HttpOnly, SameSite=Strict session cookies (only a hash is stored)
  - `X-KH-Portal` header required on portal calls (blocks CSRF)
  - other sessions revoked when a password changes
- Forms:
  - rate limits and honeypots on public forms
  - swatch and cart contents are re-checked against the database
  - prices always come from the server
- Payments:
  - PayFast credentials live only in environment variables
  - payment notifications are signature-checked, amount-checked, validated with PayFast, and applied only once
- Uploads and exports:
  - uploads are checked by file signature
  - CSV exports neutralise spreadsheet formulas
- Strict Content-Security-Policy with no inline scripts. Owner-only actions: deletes, settings, users, Instagram, bulletins, exports.

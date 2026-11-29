# Going live: fully on Cloudflare

The whole site runs on Cloudflare. There's no server to rent, patch or back up by hand.

```
Visitor ──► Cloudflare
             ├─ Static Assets ........ CSS, JavaScript, images, portal screens (served at the edge)
             ├─ Worker ............... photos from R2, then hands everything else to ↓
             └─ Durable Object "Shop"  the website + portal (Express) on its own SQLite database
                    ├─ R2 bucket ..... product photos
                    ├─ Email Service . enquiry, order and alert emails
                    └─ Cron (30 min) . Instagram sync, session clean-up
```

Every page and portal action runs in **one** Durable Object, the same single-process model the shop was built and tested on. That keeps stock checks, payments and order numbers consistent. For a fabric shop's traffic this is far more capacity than it will need.

## What it costs

| Item | Plan needed | Cost |
|---|---|---|
| Domain DNS, SSL, CDN, firewall | Free | R0 |
| Worker, Static Assets, Durable Object (SQLite), Cron | Free plan limits are plenty for this site | R0 |
| R2 photos | Free up to 10 GB (this site uses about 60 MB) | R0 |
| Email **to the shop's own verified address** (new enquiries and orders) | Free | R0 |
| Email **to customers** (order confirmations, new-stock and back-in-stock alerts) | **Workers Paid**: USD 5/month, includes 3 000 emails | about R95/month |

On the Free plan the site works fully. Customers just don't get emails: orders are still recorded and shown in the portal, and alerts still record sign-ups.

Check Cloudflare's current pricing pages before committing.

## 1. One-time Cloudflare setup

1. **Create an account and add the domain.**
   - Go to [dash.cloudflare.com](https://dash.cloudflare.com), choose *Add a domain*, enter `kandhfabrics.co.za`, and pick the Free plan.
   - Cloudflare imports the existing DNS records. Check that the **mail (MX) records** came across.
   - At the `.co.za` registrar, switch the nameservers to Cloudflare's. The old WordPress site keeps working until the cut-over in step 4.
2. **Install the tools on the computer you'll deploy from.**
   - In the project folder, run `npm install`. This includes `wrangler`, Cloudflare's command-line tool.
   - Then run `npx wrangler login` and approve the sign-in in the browser.
3. **Create the photo bucket:** `npx wrangler r2 bucket create kh-fabrics-photos`
4. **Set up email.**
   - Go to *Email → Email Service* (or *Email Routing* on older dashboards) and onboard `kandhfabrics.co.za` for sending. Cloudflare adds the DNS records it needs (SPF and DKIM).
   - Add and verify the shop's address (the one in *Portal → Settings → Notify email*) as a destination.
   - The site sends from `website@kandhfabrics.co.za`. To change it, edit `MAIL_FROM` in `wrangler.jsonc`.
   - To email customers, upgrade to **Workers Paid** (see costs above).
5. **Check `wrangler.jsonc`.**
   - `SITE_URL` should be `https://www.kandhfabrics.co.za`.
   - `PAYFAST_SANDBOX` stays `"1"` (test mode) until a live PayFast test order has gone through.

## 2. Secrets (never in files)

```powershell
npx wrangler secret put ADMIN_TOKEN            # a long random string, only needed while moving data (step 3)
npx wrangler secret put PAYFAST_MERCHANT_ID    # when online payments are switched on
npx wrangler secret put PAYFAST_MERCHANT_KEY
npx wrangler secret put PAYFAST_PASSPHRASE
npx wrangler secret put GOOGLE_PLACES_API_KEY  # optional, for importing Google reviews
```

To make an admin token: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`

## 3. Deploy and load the catalogue

```powershell
npm run cf:deploy
```

The first deploy prints a `kh-fabrics.<account>.workers.dev` address. The site is live there, empty except for the departments.

Next, copy up the catalogue that you prepared locally: the demo, or later the real one imported with `npm run import:csv`. Include the staff logins.

```powershell
$env:KH_ADMIN_TOKEN = "<the ADMIN_TOKEN you set>"
npm run cf:push -- https://kh-fabrics.<account>.workers.dev --yes
```

This **replaces** the site's data with your local copy and uploads every photo. It's safe to run again: photos already uploaded are skipped. Everyone has to sign in again afterwards.

Once the live site has taken orders, enquiries or sign-ups, `cf:push` refuses to overwrite them unless you add `--force`. Run `cf:export` first.

Now sign in at `/portal` on the workers.dev address and check:
- *Settings*: shop details, hours, notify email.
- *Settings → Announcement*: remove the demo notice once the real catalogue is in.
- Send a test enquiry from `/contact` and confirm it arrives.

## 4. Cut-over to www.kandhfabrics.co.za

1. In the dashboard, go to *Workers & Pages → kh-fabrics → Settings → Domains & Routes → Add → Custom domain*. Add `www.kandhfabrics.co.za`, and then `kandhfabrics.co.za` too.
   - Cloudflare replaces the old WordPress DNS records for those names and issues the certificates.
2. Add a *Redirect Rule* from `kandhfabrics.co.za/*` to `https://www.kandhfabrics.co.za/$1` (status 301).
3. In *SSL/TLS → Edge Certificates*, turn on **Always Use HTTPS**.
4. Check that old links redirect: `/shop/`, `/product/...` and `/product-category/...` should all land on the new pages.
5. In Google Search Console, submit `https://www.kandhfabrics.co.za/sitemap.xml`.
6. **Remove the admin token** until you next need it: `npx wrangler secret delete ADMIN_TOKEN`. While it's unset, the `/__admin/` addresses don't exist.

## 5. Security settings

- **Rate limiting rule** (*Security → WAF*; the Free plan includes one rule): if the path starts with `/api/` or `/portal/api/login` and the method is `POST`, allow 20 requests per 10 seconds per IP. The app has its own limits as well.
- **Do NOT switch on Bot Fight Mode.** It would block PayFast's payment notifications to `/api/payfast/notify`, and orders would never be marked paid.
- **Optional extra lock on the portal:** *Zero Trust → Access → Applications → Self-hosted*, domain `www.kandhfabrics.co.za`, path `portal`, allowing only staff email addresses. Staff then get a one-time code by email before the portal login. It's free for up to 50 users.

## 6. Backups

- **Photos** in R2 are stored redundantly by Cloudflare.
- **The database** lives inside the Durable Object, which Cloudflare also replicates. It also keeps 30 days of point-in-time recovery.
- For an off-site copy you control, run this weekly or before big changes:

```powershell
npx wrangler secret put ADMIN_TOKEN     # if you removed it
$env:KH_ADMIN_TOKEN = "<token>"
npm run cf:export -- https://www.kandhfabrics.co.za
```

That saves `cf-backups/kh-cloud-<date>.json`. To restore it:

```powershell
npm run cf:push -- https://www.kandhfabrics.co.za --json cf-backups\kh-cloud-<date>.json --yes
```

## 7. Updating the site later

```powershell
npm test
npm run cf:deploy
```

Deploys take effect in seconds, and the data and photos are untouched. Database changes in `src/schema.js` are applied automatically the next time the site starts.

## Trying it locally first

```powershell
copy .dev.vars.example .dev.vars        # then set your own ADMIN_TOKEN in it
npm run cf:dev                          # the Cloudflare runtime on http://127.0.0.1:8787
$env:KH_ADMIN_TOKEN = "<token from .dev.vars>"
npm run cf:push -- http://127.0.0.1:8787 --yes
```

Locally, emails are written to files under `.wrangler/tmp/email` instead of being sent. To trigger the Instagram sync by hand, run `curl http://127.0.0.1:8787/cdn-cgi/local/scheduled`.

The plain Node build (`npm start`) still works too, for development and for running the tests.

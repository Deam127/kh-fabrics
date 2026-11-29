import { html, swatchVars } from './helpers.js';
import { thumb } from '../thumbs.js';
import { layout, icon } from './layout.js';
import { productCard, instagramGrid, enquiryForm } from './components.js';
import { SITE_URL } from '../config.js';

const showPrices = (s) => s.show_prices === '1';

/** Opt-in form for new-arrival news or back-in-stock alerts (POPIA: explicit consent). */
export function alertsForm({ kind = 'news', product = null, compact = false, departments = [] }) {
  return html`<form class="alerts-form ${compact ? 'compact' : ''}" data-subscribe novalidate>
    <input type="hidden" name="kind" value="${kind}">
    ${product ? html`<input type="hidden" name="product_id" value="${product.id}">` : ''}
    <div class="hp" aria-hidden="true"><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
    <div class="grid-2">
      <label>Email<input name="email" type="email" maxlength="160" autocomplete="email" placeholder="you@example.com"></label>
      <label>or WhatsApp number<input name="whatsapp" type="tel" maxlength="20" autocomplete="tel" placeholder="082 123 4567"></label>
    </div>
    ${departments.length ? html`<fieldset class="interests"><legend>Interested in (optional)</legend>
      ${departments.map((d) => html`<label class="chip-check"><input type="checkbox" name="interests" value="${d.slug}"><span>${d.name}</span></label>`)}</fieldset>` : ''}
    <label class="consent"><input type="checkbox" name="consent" required> I agree to K &amp; H Fabrics contacting me about ${kind === 'restock' ? 'this item' : 'new stock'}. I can unsubscribe at any time.</label>
    <button class="btn ${compact ? '' : 'btn-lg'}" type="submit">${kind === 'restock' ? 'Notify me' : 'Keep me posted'}</button>
    <p class="form-status" role="status" aria-live="polite"></p>
  </form>`;
}

export function newArrivalsPage({ settings, products, posts, departments, days }) {
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Just landed</p>
  <h1>New on the shelves.</h1>
  <p class="lede">Fabric added in the last ${days} days. Popular prints sell out fast, so ask us to put some aside.</p>
</div></section>
<section class="section section-tight"><div class="wrap">
  ${products.length ? html`<div class="card-grid">${products.map((p) => productCard(p, showPrices(settings)))}</div>`
    : html`<div class="empty"><h3>Fresh stock is on its way</h3><p>Follow us on Instagram or sign up below to see it first.</p></div>`}
</div></section>
${posts.length ? html`<section class="section ig-section"><div class="wrap">
  <div class="section-head"><div><p class="eyebrow">${icon('insta')} Latest on Instagram</p><h2>Straight from the shop floor</h2></div></div>
  ${instagramGrid(posts, settings.instagram_handle)}</div></section>` : ''}
<section class="section band"><div class="wrap narrow">
  <p class="eyebrow">New-stock alerts</p><h2>Be first to know when new fabric lands</h2>
  ${alertsForm({ kind: 'news', departments })}
</div></section>`;
  return layout({ settings, title: 'Just Landed — New Fabrics', path: '/new', body,
    description: 'The newest fabrics at K & H Fabrics, Beacon Bay. Sign up to hear when new stock lands.' });
}

export function occasionsIndex({ settings, occasions }) {
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Occasions</p>
  <h1>Fabric for life’s big moments.</h1>
  <p class="lede">Matric dances, weddings, traditional ceremonies and home makeovers. Ideas, fabric guides and tips for each.</p>
</div></section>
<section class="section"><div class="wrap occ-grid occ-grid-lg">${occasions.map((o) => html`<a class="occ-card" href="/occasions/${o.slug}">
  ${o.cover ? html`<img src="${thumb(o.cover)}" alt="" loading="lazy">` : html`<div class="swatch pat-${o.pattern}" style="${swatchVars(o.slug)}"></div>`}
  <div class="occ-body"><small>${o.season}</small><h3>${o.name}</h3><p>${o.tagline}</p></div></a>`)}</div></section>`;
  return layout({ settings, title: 'Occasions', path: '/occasions', body });
}

export function occasionPage({ settings, occasion: o, products, cover = '' }) {
  const faqSchema = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: o.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const body = html`
<section class="page-head occ-head${cover ? ' has-cover' : ''}">${cover ? html`<div class="occ-cover" aria-hidden="true"><img src="${thumb(cover)}" alt="" fetchpriority="high"></div>` : ''}<div class="wrap">
  <nav class="crumbs crumbs-light"><a href="/occasions">Occasions</a> / <span>${o.name}</span></nav>
  <p class="eyebrow eyebrow-light">${o.season}</p>
  <h1>${o.name}</h1>
  <p class="lede">${o.tagline}</p>
</div></section>
<section class="section section-tight"><div class="wrap occ-intro">
  <p class="lede-dark">${o.intro}</p>
  <div class="row-btns"><a class="btn" href="https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi K & H, I'm looking for fabric for a ${o.name.toLowerCase()} outfit…`)}" target="_blank" rel="noopener">${icon('wa')} Ask us on WhatsApp</a>
    <a class="btn btn-outline" href="/calculator?mode=project">How much do I need?</a></div>
</div></section>
<section class="section section-tight"><div class="wrap">
  <div class="tips">${o.tips.map(([t, d], i) => html`<article><span>${String(i + 1).padStart(2, '0')}</span><h3>${t}</h3><p>${d}</p></article>`)}</div>
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head"><div><p class="eyebrow">Fabrics for ${o.name.toLowerCase()}</p><h2>From our shelves</h2></div>
    <a class="link-arrow" href="/catalogue">Full catalogue →</a></div>
  ${products.length ? html`<div class="card-grid">${products.map((p) => productCard(p, showPrices(settings)))}</div>`
    : html`<div class="empty"><h3>Ask us what’s in this week</h3><p>Our range for ${o.name.toLowerCase()} changes constantly. <a href="https://wa.me/${settings.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a> and we’ll send photos.</p></div>`}
</div></section>
<section class="section band"><div class="wrap narrow">
  <h2>Questions</h2>
  <div class="faq">${o.faq.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div>
  <p class="muted" style="margin-top:2rem">Need it made up? <a href="/makers">Find a local seamstress →</a></p>
</div></section>`;
  return layout({ settings, title: `${o.name} Fabrics in East London`, path: `/occasions/${o.slug}`, body, schema: [faqSchema],
    description: `${o.name} fabrics at K & H Fabrics, Beacon Bay, East London. ${o.tagline}` });
}

const MAKER_SERVICES = ['Dressmaking', 'Bridal & evening wear', 'Alterations', 'Traditional wear', 'Curtains & blinds', 'Upholstery', 'Children’s wear'];

export function makersPage({ settings, makers, service }) {
  const shown = service ? makers.filter((m) => m.services.toLowerCase().includes(service.toLowerCase())) : makers;
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Find a seamstress</p>
  <h1>Local makers who can bring your fabric to life.</h1>
  <p class="lede">Dressmakers, curtain makers and upholsterers in and around East London who shop with us. Contact them directly to discuss your project.</p>
</div></section>
<section class="section section-tight"><div class="wrap">
  <div class="chips chips-dark"><a class="chip ${!service ? 'on' : ''}" href="/makers">All</a>${MAKER_SERVICES.map((s) => html`<a class="chip ${service === s ? 'on' : ''}" href="/makers?service=${encodeURIComponent(s)}">${s}</a>`)}</div>
  ${shown.length ? html`<div class="makers">${shown.map((m) => makerCard(m))}</div>`
    : html`<div class="empty"><h3>${makers.length ? 'No makers for that service yet' : 'Our directory is just getting started'}</h3>
      <p>Ask us in store for a recommendation, or if you’re a maker yourself, join below.</p></div>`}
  <p class="muted small" style="margin-top:1.5rem">Makers are independent businesses. K &amp; H Fabrics lists them as a service to customers and is not responsible for their work, prices or timelines.</p>
</div></section>
<section class="section band" id="join"><div class="wrap narrow">
  ${enquiryForm({ type: 'maker', heading: 'Join the directory', intro: 'Are you a dressmaker, curtain maker or upholsterer who buys from K & H? Tell us about your work. We’ll be in touch before anything is published.' })}
</div></section>`;
  return layout({ settings, title: 'Find a Seamstress in East London', path: '/makers', body,
    description: 'Find local dressmakers, curtain makers and upholsterers in East London through K & H Fabrics.' });
}

function makerCard(m) {
  const wa = (m.whatsapp || '').replace(/\D/g, '').replace(/^0/, '27');
  return html`<article class="maker">
    <div class="maker-photo">${m.image ? html`<img src="${m.image}" alt="" loading="lazy">` : html`<span>${m.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>`}</div>
    <div class="maker-body">
      <h3>${m.business || m.name}</h3>${m.business ? html`<p class="muted small">${m.name}</p>` : ''}
      <p class="maker-tags">${m.services.split(',').map((s) => s.trim()).filter(Boolean).map((s) => html`<span>${s}</span>`)}</p>
      ${m.area ? html`<p class="small">${icon('pin')} ${m.area}</p>` : ''}
      ${m.about ? html`<p>${m.about}</p>` : ''}
      <div class="row-btns">
        ${wa ? html`<a class="btn btn-sm" href="https://wa.me/${wa}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a>` : ''}
        ${m.phone ? html`<a class="btn btn-sm btn-outline" href="tel:${m.phone.replace(/[^\d+]/g, '')}">Call</a>` : ''}
        ${m.instagram ? html`<a class="btn btn-sm btn-outline" href="https://www.instagram.com/${m.instagram.replace(/^@/, '')}/" target="_blank" rel="noopener">Instagram</a>` : ''}
      </div>
    </div></article>`;
}

export function unsubscribePage({ settings, done }) {
  const body = html`<section class="section"><div class="wrap narrow center">
    <h1>${done ? 'You’re unsubscribed' : 'Link not found'}</h1>
    <p>${done ? 'You won’t receive any more alerts from us. Sorry to see you go!' : 'This unsubscribe link is invalid or has already been used.'}</p>
    <p><a class="btn" href="/">Back to the website</a></p></div></section>`;
  return layout({ settings, title: 'Unsubscribe', path: '/unsubscribe', body });
}

/** GET shows a button; the POST does the work, so email link-scanners can't unsubscribe people by accident. */
export function unsubscribeConfirm({ settings, token }) {
  const body = html`<section class="section"><div class="wrap narrow center">
    ${token ? html`<h1>Unsubscribe from K &amp; H alerts?</h1><p>You’ll stop receiving new-stock and back-in-stock messages.</p>
      <form method="post" action="/unsubscribe/${token}"><button class="btn btn-lg" type="submit">Yes, unsubscribe me</button></form>`
    : html`<h1>Link not found</h1><p>This unsubscribe link is invalid or has already been used.</p><p><a class="btn" href="/">Back to the website</a></p>`}
  </div></section>`;
  return layout({ settings, title: 'Unsubscribe', path: '/unsubscribe', body });
}

export function confirmPage({ settings, token, already }) {
  const body = html`<section class="section"><div class="wrap narrow center">
    ${token ? html`<h1>Confirm your alerts</h1><p>Tap below to confirm you’d like emails from K &amp; H Fabrics.</p>
      <form method="post" action="/confirm/${token}"><button class="btn btn-lg" type="submit">Yes, confirm</button></form>`
    : html`<h1>${already ? 'You’re confirmed. Thank you!' : 'Link not found'}</h1>
      <p>${already ? 'We’ll be in touch when there’s news.' : 'This link is invalid or has expired.'}</p><p><a class="btn" href="/">Back to the website</a></p>`}
  </div></section>`;
  return layout({ settings, title: 'Confirm alerts', path: '/confirm', body });
}

export const unsubscribeUrl = (token) => `${SITE_URL}/unsubscribe/${token}`;

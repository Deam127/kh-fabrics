import { html, raw, rand, UNIT_LABEL, stockLabel, swatchVars, truncate } from './helpers.js';
import { thumb } from '../thumbs.js';
import { icon } from './layout.js';

/** A product photo, or a woven swatch with pinked edges when there is no photo yet. */
export function swatch(p, pattern = 'weave', cls = '') {
  if (p.image) {
    return html`<div class="swatch has-img ${cls}"><img src="${thumb(p.image)}" alt="${p.name}" loading="lazy" decoding="async"></div>`;
  }
  return html`<div class="swatch pat-${pattern} ${cls}" style="${swatchVars(p.slug || p.name)}" role="img" aria-label="${p.name}">
    <span class="swatch-label">${p.colour || ''}</span></div>`;
}

/** What the fabric board stores for a product (cards and product pages). */
export function favData(p) {
  return JSON.stringify({ id: p.id, slug: p.slug, name: p.name, image: thumb(p.image) || '', unit: p.unit, price: p.price_cents });
}

export function productCard(p, showPrices) {
  const st = stockLabel(p);
  return html`<div class="card-wrap"><a class="card" href="/catalogue/${p.slug}">
    <div class="card-media">${swatch(p, p.pattern)}
      ${p.image_count > 1 ? html`<span class="card-badge">${p.image_count} designs</span>` : ''}</div>
    <div class="card-body">
      <span class="eyebrow">${p.category_name || 'Fabric'}</span>
      <h3>${p.name}</h3>
      <div class="card-meta">
        ${showPrices && p.price_cents != null ? html`<span class="price">${rand(p.price_cents)} <small>${UNIT_LABEL[p.unit]}</small></span>` : html`<span class="price muted">Price on request</span>`}
        <span class="stock stock-${st.key}">${st.text}</span>
      </div>
    </div>
  </a><button type="button" class="fav-btn" data-fav="${favData(p)}" aria-pressed="false" aria-label="Save ${p.name} to my board">${raw(HEART)}</button></div>`;
}
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.6 4.5c2 0 3.4 1.1 4.1 2.3h2.6c.7-1.2 2.1-2.3 4.1-2.3 3.6 0 5.7 3.9 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';

export function categoryTile(c) {
  const art = c.cover
    ? html`<div class="swatch has-img" aria-hidden="true"><img src="${thumb(c.cover)}" alt="" loading="lazy" decoding="async"></div>`
    : html`<div class="swatch pat-${c.pattern}" style="${swatchVars(c.slug)}" aria-hidden="true"></div>`;
  const subs = (c.children || []).slice(0, 4).map((s) => s.name).join(' · ');
  return html`<a class="cat-tile" href="/catalogue?category=${c.slug}">
    ${art}
    <div class="cat-tile-body">
      <h3>${c.name}</h3>
      <p>${c.blurb}</p>
      ${subs ? html`<p class="cat-subs">${subs}</p>` : ''}
      <span class="link-arrow">Explore →</span>
    </div>
  </a>`;
}

/** Product photo gallery with clickable thumbnails (enhanced by site.js). */
export function gallery(p, images) {
  if (!images.length) return swatch(p, p.pattern, 'swatch-xl');
  return html`<div class="gallery" data-gallery>
    <div class="gallery-main swatch has-img swatch-xl">
      <a href="${images[0].url}" target="_blank" rel="noopener" data-full title="Open the full-size photo"><img src="${thumb(images[0].url)}" alt="${p.name}${images[0].label ? ` — ${images[0].label}` : ''}" decoding="async" fetchpriority="high"></a>
      ${images.length > 1 ? html`<span class="gallery-count">${images.length} designs</span>` : ''}
    </div>
    ${images.length > 1 ? html`<div class="gallery-thumbs" role="group" aria-label="Designs">${images.map((im, i) => html`
      <button type="button" class="${i === 0 ? 'on' : ''}" aria-pressed="${i === 0 ? 'true' : 'false'}" data-src="${thumb(im.url)}" data-full="${im.url}" data-label="${im.label}" aria-label="Show ${im.label || `photo ${i + 1}`}">
        <img src="${thumb(im.url)}" alt="" loading="lazy" decoding="async"></button>`)}</div>` : ''}
  </div>`;
}

export function instagramGrid(posts, handle) {
  const url = `https://www.instagram.com/${handle}/`;
  if (!posts.length) {
    return html`<div class="ig-empty">
      <div class="ig-empty-swatches">${[1, 2, 3, 4].map((n) => html`<div class="swatch pat-${['lace', 'print', 'velvet', 'stripe'][n - 1]}" style="${swatchVars(`ig${n}`)}"></div>`)}</div>
      <p>New stock lands every week — see it first on Instagram.</p>
      <a class="btn" href="${url}" target="_blank" rel="noopener">${icon('insta')} Follow @${handle}</a>
    </div>`;
  }
  return html`<div class="ig-grid">${posts.map((p) => html`
    <a class="ig-post" href="${p.permalink}" target="_blank" rel="noopener">
      <img src="${p.image}" alt="${truncate(p.caption, 120) || 'Instagram post'}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
      ${p.media_type === 'VIDEO' ? html`<span class="ig-badge" aria-label="Video">▶</span>` : ''}
      ${p.media_type === 'CAROUSEL_ALBUM' ? html`<span class="ig-badge" aria-label="Album">❐</span>` : ''}
      <span class="ig-caption">${truncate(p.caption, 110)}</span>
    </a>`)}
  </div>`;
}

/** Shared enquiry form. type = general | product | curtains */
export function enquiryForm({ type = 'general', product = null, heading = 'Send us a message', intro = '' }) {
  return html`<form class="enquiry-form" data-enquiry novalidate>
    <input type="hidden" name="type" value="${type}">
    ${product ? html`<input type="hidden" name="product_id" value="${product.id}">` : ''}
    <div class="hp" aria-hidden="true"><label>Leave this empty <input name="website" tabindex="-1" autocomplete="off"></label></div>
    ${heading ? html`<h2 class="form-h">${heading}</h2>` : ''}
    ${intro ? html`<p class="muted">${intro}</p>` : ''}
    <div class="grid-2">
      <label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
      <label>Phone / WhatsApp<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label>
    </div>
    <label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
    ${type === 'product' ? html`<input type="hidden" name="design" data-current-design>
      <p class="design-picked" data-design-note hidden>Design: <strong data-design-name></strong></p>
      <label>How much do you need?<input name="quantity" maxlength="60" placeholder="e.g. 4 metres"></label>` : ''}
    ${type === 'curtains' ? curtainFields() : ''}
    ${type === 'maker' ? makerFields() : ''}
    <label>${type === 'curtains' ? 'Anything else we should know?' : type === 'maker' ? 'Tell us about your work' : 'Message'}<textarea name="message" rows="4" maxlength="4000" ${type === 'general' ? raw('required') : ''}
      placeholder="${type === 'product' ? `I'm interested in ${product?.name || 'this fabric'}…` : ''}"></textarea></label>
    <p class="form-note">We’ll get back to you as soon as we can. WhatsApp is usually quickest.</p>
    <button class="btn btn-lg" type="submit">${({ curtains: 'Send quote request', maker: 'Apply to join' })[type] || 'Send enquiry'}</button>
    <p class="form-status" role="status" aria-live="polite"></p>
  </form>`;
}

function makerFields() {
  const services = ['Dressmaking', 'Bridal & evening wear', 'Alterations', 'Traditional wear', 'Curtains & blinds', 'Upholstery', 'Children’s wear'];
  return html`<fieldset class="curtain-fields">
    <legend>About your work</legend>
    <div class="grid-2">
      <label>Business name (optional)<input name="business" maxlength="80"></label>
      <label>Area you work in<input name="area" maxlength="80" placeholder="e.g. Beacon Bay, Mdantsane"></label>
    </div>
    <fieldset class="interests"><legend>Services</legend>
      ${services.map((s) => html`<label class="chip-check"><input type="checkbox" name="services" value="${s}"><span>${s}</span></label>`)}</fieldset>
    <label>Instagram (optional)<input name="instagram" maxlength="40" placeholder="@yourhandle"></label>
  </fieldset>`;
}

function curtainFields() {
  return html`<fieldset class="curtain-fields">
    <legend>About your windows</legend>
    <div class="grid-2">
      <label>Product
        <select name="product_type">
          <option>Curtains</option><option>Sheers</option><option>Curtains + sheers</option>
          <option>Roller blinds</option><option>Venetian blinds</option><option>Vertical blinds</option><option>Not sure yet</option>
        </select></label>
      <label>Room<input name="room" maxlength="80" placeholder="e.g. Lounge, main bedroom"></label>
    </div>
    <div class="grid-3">
      <label>Number of windows<input name="windows" type="number" min="1" max="50" value="1"></label>
      <label>Approx. width (cm)<input name="width_cm" type="number" min="10" max="2000"></label>
      <label>Approx. drop (cm)<input name="drop_cm" type="number" min="10" max="800"></label>
    </div>
    <div class="grid-2">
      <label>Lining
        <select name="lining"><option>Not sure</option><option>Unlined</option><option>Standard lining</option><option>Blockout</option><option>Thermal</option></select></label>
      <label>Would you like us to measure?
        <select name="measure_visit"><option>Yes, please book a visit</option><option>No, I'll measure myself</option></select></label>
    </div>
    <label>Suburb<input name="suburb" maxlength="80" placeholder="e.g. Nahoon, Gonubie, Vincent"></label>
  </fieldset>`;
}

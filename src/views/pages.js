import { html, raw, rand, UNIT_LABEL, stockLabel, truncate, swatchVars } from './helpers.js';
import { thumb } from '../thumbs.js';
import { SITE_URL } from '../config.js';
import { FAMILIES } from '../colours.js';
import { alertsForm } from './community.js';
import { layout, icon } from './layout.js';
import { productCard, categoryTile, instagramGrid, enquiryForm, gallery, favData } from './components.js';

const showPrices = (s) => s.show_prices === '1';
const jsonBlock = (data) => raw(JSON.stringify(data).replace(/</g, '\\u003c')); // safe inside <script type="application/json">
const mapSrc = 'https://www.google.com/maps?q=Beacon+Bay+Crossing,+Bonza+Bay+Rd,+Beacon+Bay,+East+London&output=embed';

function visitSection(settings) {
  return html`<section class="section visit">
  <div class="wrap visit-grid">
    <div class="visit-copy">
      <p class="eyebrow">Come and feel the fabric</p>
      <h2>Visit us at Beacon Bay Crossing</h2>
      <p class="lede-dark">${settings.address_line1}<br>${settings.address_line2}</p>
      <p class="open-status open-status-lg" data-hours="${settings.hours}">${icon('clock')} <span>Trading hours</span></p>
      <div class="visit-actions">
        <a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('K & H Fabrics Beacon Bay Crossing')}" target="_blank" rel="noopener">Get directions</a>
        <a class="btn btn-outline" href="tel:${settings.phone.replace(/\s/g, '')}">${icon('phone')} Call ${settings.phone}</a>
      </div>
    </div>
    <div class="map"><iframe title="Map to K &amp; H Fabrics" src="${mapSrc}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
  </div>
</section>`;
}

/** Find the active department and (optional) subcategory for a slug. */
function locate(tree, slug) {
  for (const d of tree) {
    if (d.slug === slug) return { dept: d, sub: null };
    const sub = d.children.find((c) => c.slug === slug);
    if (sub) return { dept: d, sub };
  }
  return { dept: null, sub: null };
}

function catalogueNav(tree, dept, sub) {
  return html`<nav aria-label="Departments">
    <a href="/catalogue" class="${!dept ? 'on' : ''}">All departments</a>
    ${tree.map((d) => html`<a href="/catalogue?category=${d.slug}" class="${d === dept && !sub ? 'on' : ''}">${d.name}<span>${d.count || ''}</span></a>
      ${d === dept && d.children.length ? html`<div class="subnav">${d.children.map((c) => html`
        <a href="/catalogue?category=${c.slug}" class="${c === sub ? 'on' : ''}">${c.name}${c.count ? html`<span>${c.count}</span>` : ''}</a>`)}</div>` : ''}`)}
  </nav>`;
}

/** Shown when a department/subcategory has few or no captured items: what we carry, and how to ask. */
function rangePanel(settings, dept, sub) {
  const cats = sub ? [sub] : dept.children;
  const note = dept.range_note || 'We carry far more in store than we can list online. Ask us — chances are we have it, or can get it.';
  return html`<div class="range">
    <div class="range-head"><h3>${sub ? `${sub.name} in store` : `What you’ll find in ${dept.name}`}</h3><p>${note}</p></div>
    ${cats.length ? html`<div class="range-grid">${cats.map((c) => html`
      <a class="range-item" href="/catalogue?category=${c.slug}">
        <div class="swatch pat-${dept.pattern}" style="${swatchVars(c.slug)}" aria-hidden="true"></div>
        <div><strong>${c.name}</strong><span>${c.blurb}</span></div></a>`)}</div>` : ''}
    <div class="range-cta">
      <a class="btn" href="https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi, do you have ${sub ? sub.name.toLowerCase() : dept.name.toLowerCase()} in stock? I'm looking for…`)}" target="_blank" rel="noopener">${icon('wa')} Ask on WhatsApp</a>
      <a class="btn btn-outline" href="/contact">Send an enquiry</a>
    </div>
  </div>`;
}

function colourBar(colours, colour, active, q) {
  if (!colours.length) return '';
  const href = (k) => `/catalogue?${new URLSearchParams({ ...(active && { category: active }), ...(q && { q }), colour: k })}`;
  return html`<div class="colour-bar" role="group" aria-label="Filter by colour"><span>Colour</span>
    <a href="${href('')}" class="cdot cdot-all ${!colour ? 'on' : ''}" title="All colours" aria-label="All colours"></a>
    ${colours.map((c) => html`<a href="${href(c.key)}" class="cdot ${c.key === colour ? 'on' : ''}" style="--c:${c.hex}" data-multi="${c.key === 'multi' ? '1' : '0'}" title="${c.label} (${c.count})" aria-label="${c.label}"></a>`)}
  </div>`;
}

function productSchema(settings, p, images) {
  const product = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description || undefined,
    image: images.map((i) => SITE_URL + i.url).slice(0, 6), sku: p.sku || undefined, category: p.category_name || undefined,
    brand: { '@type': 'Brand', name: settings.business_name },
  };
  if (settings.show_prices === '1' && p.price_cents != null) {
    product.offers = {
      '@type': 'Offer', priceCurrency: 'ZAR', price: (p.price_cents / 100).toFixed(2), url: `${SITE_URL}/catalogue/${p.slug}`,
      availability: p.qty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/LimitedAvailability',
    };
  }
  const crumbs = [['Catalogue', '/catalogue'], [p.dept_name, `/catalogue?category=${p.dept_slug}`], [p.name, `/catalogue/${p.slug}`]].filter(([n]) => n);
  return [product, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + url })),
  }];
}

/** Add-to-cart (when ordering is on), enquiry buttons and the swatch / visualiser / calculator links. */
function buyBox(settings, p, images) {
  const canOrder = settings.orders_enabled === '1' && settings.show_prices === '1' && p.price_cents != null && p.qty > 0;
  const step = p.unit === 'metre' ? 0.5 : 1;
  const designs = images.filter((i) => i.label);
  const swatchData = JSON.stringify({ id: p.id, slug: p.slug, name: p.name, image: thumb(p.image) || '' });
  const cartData = JSON.stringify({ id: p.id, slug: p.slug, name: p.name, image: thumb(p.image) || '', unit: p.unit, price: p.price_cents });
  const waText = encodeURIComponent(`Hi, I'm interested in ${p.name}${p.sku ? ` (${p.sku})` : ''}`);
  return html`<div class="buy-box">
    ${canOrder ? html`<form class="add-cart" data-add-cart="${cartData}">
      ${designs.length > 1 ? html`<label>Design<select name="design">${designs.map((d) => html`<option>${d.label}</option>`)}</select></label>` : ''}
      <label>${p.unit === 'metre' ? 'Metres' : 'Quantity'}<input name="qty" type="number" min="${step}" max="${p.qty}" step="${step}" value="1"></label>
      <button class="btn btn-lg btn-gold" type="submit">Add to cart</button>
    </form>` : ''}
    ${p.unit === 'metre' ? html`<p class="need-note" data-need-note hidden></p>` : ''}
    <div class="product-actions">
      ${canOrder ? '' : html`<a class="btn btn-lg" href="#enquire">Enquire about this</a>`}
      <a class="btn btn-lg btn-outline" href="https://wa.me/${settings.whatsapp}?text=${waText}" data-wa-product="${settings.whatsapp}" data-wa-text="${`Hi, I'm interested in ${p.name}${p.sku ? ` (${p.sku})` : ''}`}" target="_blank" rel="noopener">${icon('wa')} WhatsApp</a>
    </div>
    <div class="product-links">
      ${p.unit === 'metre' ? html`<button type="button" class="link-btn" data-swatch="${swatchData}">${icon('swatch')} Request a swatch</button>` : ''}
      ${p.unit === 'metre' && p.width_cm > 0 && images.some((i) => i.flat_url && i.flat_cm > 0) ? html`<a class="link-btn" href="#full-width">See 1 m at full width ↓</a>` : ''}
      ${p.image && p.unit === 'metre' ? html`<a class="link-btn" href="/visualiser?fabric=${p.slug}" data-viz-from-product>See it in a room →</a>` : ''}
      ${p.unit === 'metre' ? html`<a class="link-btn" href="/calculator?fabric=${p.slug}${p.dept_slug === 'curtaining' ? '' : '&mode=project'}">How much do I need? →</a>` : ''}
      <button type="button" class="link-btn" data-fav="${favData(p)}" aria-pressed="false">${icon('heart')} <span data-fav-label>Save to my board</span></button>
    </div>
  </div>`;
}

/** Phones: price and the two main actions stay on screen while scrolling (shown once the buy box scrolls away). */
function stickyBar(settings, p) {
  return html`<div class="sticky-buy" data-sticky-buy hidden>
    <div class="sticky-buy-info"><strong>${p.name}</strong>
      <span>${showPrices(settings) && p.price_cents != null ? html`${rand(p.price_cents)} <small>${UNIT_LABEL[p.unit]}</small>` : 'Price on request'}</span></div>
    <a class="btn btn-sm" href="#enquire">Enquire</a>
    <a class="btn btn-sm btn-wa" href="https://wa.me/${settings.whatsapp}" data-wa-product="${settings.whatsapp}" data-wa-text="${`Hi, I'm interested in ${p.name}${p.sku ? ` (${p.sku})` : ''}`}" target="_blank" rel="noopener" aria-label="WhatsApp us about ${p.name}">${icon('wa')}</a>
  </div>`;
}

/**
 * "See the full width": one metre of the fabric across its real roll width, drawn to scale in the browser
 * from each colourway's flat photo (flat_url, showing flat_cm across), with centimetre rulers.
 */
function fullWidthSample(p, images) {
  const samples = images.filter((i) => i.flat_url && i.flat_cm > 0).map((i) => ({ label: i.label || '', src: i.flat_url, cm: i.flat_cm }));
  if (p.unit !== 'metre' || !(p.width_cm > 0) || !samples.length) return '';
  return html`<section class="section section-tight fullwidth" id="full-width" data-fullwidth data-width="${p.width_cm}">
  <div class="wrap">
    <div class="section-head section-head-sm"><div><p class="eyebrow">See the full width</p>
      <h2>1 metre of ${p.name}, all ${p.width_cm} cm wide</h2></div>
      <p class="muted small fw-note">Drawn to scale from a flat photo, so you can see how the pattern repeats across the roll. Rulers are in centimetres.</p></div>
    <script type="application/json" data-fw-samples>${jsonBlock(samples)}</script>
    <div class="fw-tools">
      ${samples.length > 1 ? html`<div class="fw-designs" role="group" aria-label="Colourway">${samples.map((s, i) => html`<button type="button" class="chip ${i === 0 ? 'on' : ''}" data-fw-design="${i}">${s.label || `Design ${i + 1}`}</button>`)}</div>` : ''}
      <div class="fw-modes" role="group" aria-label="View">
        <button type="button" class="chip on" data-fw-mode="full">Full metre</button>
        <button type="button" class="chip" data-fw-mode="close">50 cm close-up</button>
      </div>
      <label class="fw-a4"><input type="checkbox" data-fw-a4> Show an A4 page for scale</label>
    </div>
    <div class="fw-stage" data-fw-stage>
      <div class="fw-corner" aria-hidden="true">cm</div>
      <svg class="fw-ruler fw-ruler-top" data-fw-top aria-hidden="true"></svg>
      <svg class="fw-ruler fw-ruler-left" data-fw-left aria-hidden="true"></svg>
      <canvas data-fw-canvas role="img" aria-label="${p.name}: one metre at full width, to scale"></canvas>
    </div>
    <p class="fw-caption" data-fw-caption>${p.width_cm} cm wide (the full roll width) × 100 cm long</p>
  </div>
</section>`;
}

/** "You'll also need": the haberdashery and extras that go with this fabric. */
function completeTheLook(settings, p, items) {
  return html`<section class="section section-tight kit"><div class="wrap">
    <div class="section-head section-head-sm"><div><p class="eyebrow">Complete the project</p><h2>You’ll also need</h2></div>
      <p class="muted small">We’ll match thread and zip colours to your fabric in store, or tell us the design when you enquire.</p></div>
    <div class="kit-grid">${items.map((k) => html`<a class="kit-item" href="/catalogue/${k.slug}">
      <span class="kit-img">${k.image ? html`<img src="${thumb(k.image)}" alt="" loading="lazy" decoding="async">` : ''}</span>
      <span class="kit-text"><small>${k.category_name}</small><strong>${k.name}</strong>
        <span>${showPrices(settings) && k.price_cents != null ? html`${rand(k.price_cents)} <small>${UNIT_LABEL[k.unit]}</small>` : 'Price on request'}</span></span>
    </a>`)}</div>
  </div></section>`;
}

function colourDots(images) {
  const fams = [...new Set(images.flatMap((i) => (i.colour_families || '').split(',').filter(Boolean)))];
  const known = FAMILIES.filter(([k]) => fams.includes(k));
  if (!known.length) return '';
  return html`<div class="colour-bar colour-bar-sm"><span>Colours</span>${known.map(([k, label, hex]) => html`<a class="cdot" href="/catalogue?colour=${k}" style="--c:${hex}" data-multi="${k === 'multi' ? '1' : '0'}" title="More ${label.toLowerCase()} fabrics" aria-label="${label}"></a>`)}</div>`;
}

const SORT_OPTIONS = [['best', 'Best match'], ['newest', 'Newest first'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['name', 'Name A–Z']];
const PRICE_OPTIONS = [['', 'Any price'], ['under100', 'Under R100'], ['100to200', 'R100–R200'], ['over200', 'Over R200']];
const CATALOGUE_KEYS = ['category', 'q', 'colour', 'sort', 'stock', 'price'];

/** /catalogue URL keeping the current filters, with some values changed. */
function catalogueUrl(query, changes = {}) {
  const params = new URLSearchParams();
  for (const k of [...CATALOGUE_KEYS, 'show']) {
    const v = k in changes ? changes[k] : query[k];
    if (v !== undefined && v !== null && v !== '' && !(k === 'sort' && v === 'best')) params.set(k, String(v));
  }
  const s = params.toString();
  return `/catalogue${s ? `?${s}` : ''}`;
}

/** Sort, in-stock and price filters. Submits on change (button shown without JavaScript). */
function catalogueTools({ settings, query, sort, inStock, price }) {
  return html`<form class="cat-tools" method="get" action="/catalogue" data-cat-tools>
    ${['category', 'q', 'colour'].filter((k) => query[k] !== undefined && query[k] !== '').map((k) => html`<input type="hidden" name="${k}" value="${query[k]}">`)}
    <label class="cat-sort">Sort <select name="sort">${SORT_OPTIONS.map(([k, l]) => html`<option value="${k}" ${k === sort ? raw('selected') : ''}>${l}</option>`)}</select></label>
    <label class="cat-check"><input type="checkbox" name="stock" value="1" ${inStock ? raw('checked') : ''}> In stock now</label>
    ${showPrices(settings) ? html`<div class="cat-price" role="radiogroup" aria-label="Price per metre or item">${PRICE_OPTIONS.map(([k, l]) => html`
      <label class="chip-radio"><input type="radio" name="price" value="${k}" ${k === price ? raw('checked') : ''}><span>${l}</span></label>`)}</div>` : ''}
    <noscript><button class="btn btn-sm" type="submit">Apply</button></noscript>
  </form>`;
}

/** Just the product cards (the "Show more" button fetches these). */
export function catalogueCards(products, settings) {
  return String(html`${products.map((p) => productCard(p, showPrices(settings)))}`);
}

export function cataloguePage({ settings, tree, products, active, q, total, show = products.length, colours = [], colour = '', colourMode = false, searchNote = '',
  sort = 'best', inStock = false, price = '', query = {} }) {
  const filtering = inStock || price || sort !== 'best';
  const { dept, sub } = locate(tree, active);
  const fam = FAMILIES.find(([k]) => k === colour);
  const heading = sub ? sub.name : dept ? dept.name : fam ? `${fam[1]} fabrics` : colourMode ? 'Shop by colour' : 'The K & H catalogue';
  const blurb = sub ? sub.blurb : dept ? dept.blurb
    : 'Dress and bridal fabrics, upholstery, curtaining, haberdashery and homeware. Stock moves fast — if you don’t see it, ask us.';
  const showRange = dept && !q && (products.length < 6 || dept.slug === 'haberdashery' || dept.slug === 'blinds');
  const body = html`
<section class="page-head">
  <div class="wrap">
    <nav class="crumbs crumbs-light" aria-label="Breadcrumb"><a href="/catalogue">Catalogue</a>${dept ? html` / <a href="/catalogue?category=${dept.slug}">${dept.name}</a>` : ''}${sub ? html` / <span>${sub.name}</span>` : ''}</nav>
    <h1>${heading}</h1>
    <p class="lede">${blurb}</p>
    ${dept && !sub && dept.children.length ? html`<div class="chips">${dept.children.map((c) => html`<a class="chip" href="/catalogue?category=${c.slug}">${c.name}</a>`)}</div>` : ''}
  </div>
</section>
<section class="section section-tight">
  <div class="wrap catalogue">
    <aside class="filters">
      <form method="get" action="/catalogue" class="search" role="search">
        ${active ? html`<input type="hidden" name="category" value="${active}">` : ''}
        <input name="q" value="${q}" placeholder="Search fabrics…" aria-label="Search fabrics">
        <button class="btn btn-sm" type="submit">Search</button>
      </form>
      ${catalogueNav(tree, dept, sub)}
      <div class="filter-help">
        <h4>Can’t find it?</h4>
        <p>Send us a photo on WhatsApp and we’ll match it.</p>
        <a class="btn btn-sm btn-outline" href="https://wa.me/${settings.whatsapp}" target="_blank" rel="noopener">${icon('wa')} WhatsApp us</a>
      </div>
    </aside>
    <div>
      ${colourBar(colours, colour, active, q)}
      ${catalogueTools({ settings, query, sort, inStock, price })}
      ${!dept && !q && !colour && !colourMode && !filtering ? html`<div class="cat-grid cat-grid-wide">${tree.map(categoryTile)}</div>
        <div class="section-head section-head-sm"><div><p class="eyebrow">Featured</p><h2>From our shelves</h2></div></div>` : ''}
      ${products.length ? html`<p class="result-count">${total} ${total === 1 ? 'item' : 'items'}${q ? html` matching “${q}”` : ''}</p>
        ${searchNote ? html`<p class="search-note">${searchNote}</p>` : ''}
        <h2 class="sr-only">Products</h2>
        <div class="card-grid card-grid-3" id="results" data-results>${products.map((p) => productCard(p, showPrices(settings)))}</div>
        ${show < total ? html`<div class="load-more"><a class="btn btn-outline" data-load-more data-shown="${show}" data-total="${total}"
          href="${catalogueUrl(query, { show: show + 24 })}#results">Show more <span data-left>(${total - show} more)</span></a></div>` : ''}` : ''}
      ${!products.length && filtering ? html`<div class="empty"><h3>Nothing matches${q ? html` “${q}”` : ''} with those filters</h3><p><a href="${catalogueUrl(query, { stock: '', price: '', sort: '' })}">Clear the filters</a> to see everything${q ? ' that matches your search' : ''}.</p></div>` : ''}
      ${!products.length && !filtering && (q || !dept || colour) ? html`<div class="empty"><h3>Nothing listed yet${q ? html` for “${q}”` : ''}</h3><p>We may well have it in store — <a href="https://wa.me/${settings.whatsapp}" target="_blank" rel="noopener">WhatsApp us</a> or <a href="/contact">send an enquiry</a>.</p></div>` : ''}
      ${showRange ? rangePanel(settings, dept, sub) : ''}
    </div>
  </div>
</section>`;
  return layout({ settings, title: heading, path: '/catalogue', body,
    description: dept ? `${heading} at K & H Fabrics, Beacon Bay, East London. ${blurb}` : undefined });
}

export function productPage({ settings, product: p, images, related, complements = [] }) {
  const tracked = p.reorder_level > 0;
  const st = stockLabel(p);
  const specs = [
    ['Composition', p.composition], ['Colour', p.colour], ['Width', p.width_cm ? `${p.width_cm} cm` : ''], ['Code', p.sku],
  ].filter(([, v]) => v);
  const body = html`
<section class="section section-tight">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb"><a href="/catalogue">Catalogue</a> /
      ${p.dept_slug && p.dept_slug !== p.category_slug ? html`<a href="/catalogue?category=${p.dept_slug}">${p.dept_name}</a> / ` : ''}
      ${p.category_slug ? html`<a href="/catalogue?category=${p.category_slug}">${p.category_name}</a> / ` : ''}<span>${p.name}</span></nav>
    <div class="product">
      <div class="product-media">${gallery(p, images)}</div>
      <div class="product-info">
        <p class="eyebrow">${p.category_name || 'Fabric'}</p>
        <h1>${p.name}</h1>
        <div class="product-price">
          ${showPrices(settings) && p.price_cents != null ? html`<span class="price price-lg">${rand(p.price_cents)}</span> <small>${UNIT_LABEL[p.unit]}</small>` : html`<span class="price muted">Price on request</span>`}
          <span class="stock stock-${st.key}">${st.text}</span>
        </div>
        ${p.description ? html`<div class="prose">${p.description.split(/\n{2,}/).map((para) => html`<p>${para}</p>`)}</div>` : ''}
        ${specs.length ? html`<dl class="specs">${specs.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>` : ''}
        ${colourDots(images)}
        ${buyBox(settings, p, images)}
        ${tracked && p.qty <= 0 ? html`<details class="restock"><summary>Sold out? Get a message when it’s back</summary>${alertsForm({ kind: 'restock', product: p, compact: true })}</details>` : ''}
        <p class="muted small">Colours on screen can vary. Pop in to see and feel it, or ask us for a photo in daylight.</p>
      </div>
    </div>
  </div>
</section>
${stickyBar(settings, p)}
${fullWidthSample(p, images)}
${complements.length ? completeTheLook(settings, p, complements) : ''}
<section class="section band" id="enquire">
  <div class="wrap narrow">${enquiryForm({ type: 'product', product: p, heading: `Ask about ${p.name}`, intro: 'Tell us how much you need and we’ll confirm availability and price.' })}</div>
</section>
${related.length ? html`<section class="section"><div class="wrap">
  <div class="section-head"><div><p class="eyebrow">You may also like</p><h2>More from ${p.dept_name || p.category_name}</h2></div></div>
  <div class="card-grid">${related.map((r) => productCard(r, showPrices(settings)))}</div>
</div></section>` : ''}`;
  return layout({ settings, title: p.name, path: `/catalogue/${p.slug}`, body, image: p.image, schema: productSchema(settings, p, images),
    description: truncate(p.description || `${p.name} — ${p.category_name || 'fabric'} at K & H Fabrics, Beacon Bay, East London.`, 160) });
}

export function curtainsPage({ settings }) {
  const body = html`
<section class="page-head page-head-split">
  <div class="wrap">
    <p class="eyebrow eyebrow-light">Made to measure</p>
    <h1>Curtains &amp; blinds, tailored to every window.</h1>
    <p class="lede">From a single bedroom window to a whole house, we help you choose the right fabric, measure properly and make curtains that hang beautifully for years.</p>
    <a class="btn btn-lg btn-gold" href="#quote">Request a quote</a> <a class="btn btn-lg btn-ghost" href="/calculator">Estimate the fabric</a>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="feature-grid">
      <article><h3>Curtains</h3><p>Pencil pleat, eyelet, pinch pleat and tab-top — lined, unlined, blockout or thermal.</p></article>
      <article><h3>Sheers &amp; voiles</h3><p>Soft filtered light and privacy, in plains, textures and embroidered designs.</p></article>
      <article><h3>Blinds</h3><p>Roller, venetian and vertical blinds for kitchens, offices and bathrooms.</p></article>
      <article><h3>Tracks &amp; accessories</h3><p>Rods, rails, tape, hooks, tie-backs and everything to finish the job.</p></article>
    </div>
  </div>
</section>
<section class="section band">
  <div class="wrap mtm">
    <div class="mtm-copy">
      <p class="eyebrow">How it works</p>
      <h2>Four easy steps from idea to hanging.</h2>
      <p>Not sure where to start? Bring a photo of the room and your rough measurements — we’ll take it from there.</p>
    </div>
    <ol class="steps">
      <li><span>01</span><h3>Quote</h3><p>Send the form below or visit the shop.</p></li>
      <li><span>02</span><h3>Measure</h3><p>We confirm exact sizes on site or with you.</p></li>
      <li><span>03</span><h3>Make</h3><p>Your curtains are cut and stitched to size.</p></li>
      <li><span>04</span><h3>Collect or fit</h3><p>Ready to hang, with fitting advice included.</p></li>
    </ol>
  </div>
</section>
<section class="section" id="quote">
  <div class="wrap quote-grid">
    <div class="quote-aside">
      <p class="eyebrow">Get a quote</p>
      <h2>Tell us about your windows</h2>
      <p>Rough sizes are perfect — we always confirm before anything is cut.</p>
      <div class="tip">
        <h4>Quick measuring tip</h4>
        <p><strong>Width:</strong> measure the track or rod, not the window.<br><strong>Drop:</strong> from the top of the track to where you want the curtain to end — sill, below sill or floor.</p>
      </div>
    </div>
    ${enquiryForm({ type: 'curtains', heading: '', intro: '' })}
  </div>
</section>`;
  return layout({ settings, title: 'Made-to-Measure Curtains & Blinds in East London', path: '/curtains-and-blinds', body,
    description: 'Made-to-measure curtains, sheers and blinds in East London. Quotes, measuring help and a wide range of curtain fabrics at K & H Fabrics, Beacon Bay.' });
}

export function aboutPage({ settings, posts }) {
  const body = html`
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow eyebrow-light">Our store</p>
    <h1>East London’s fabric house.</h1>
    <p class="lede">K &amp; H Fabrics is a family-run textile, haberdashery and soft-furnishing store in Beacon Bay. Sewists, designers, dressmakers, decorators and first-timers all come to us for the same reason: a wide range, honest advice, and people who love fabric.</p>
  </div>
</section>
<section class="section">
  <div class="wrap about-grid">
    <div class="prose">
      <h2>What you’ll find</h2>
      <p>Walk in and you’ll find rolls of dress fabrics — jacquards, viscose, poplin, stretch cottons and seasonal prints — next to bridal lace, tulle and satin for the big day. Upholsterers find velvets and heavy weaves; decorators find curtaining, sheers and blinds; and our haberdashery wall covers the threads, zips, trims and notions that finish a project.</p>
      <h2>Made to measure</h2>
      <p>We tailor-make curtains and blinds to suit every taste and budget, and we’ll help with measuring, linings and tracks so the result looks professional.</p>
      <h2>Come and say hello</h2>
      <p>There’s no substitute for feeling a fabric in your hand. Pop into Shop 3A at Beacon Bay Crossing — we’ll help you find exactly what you need.</p>
    </div>
    <div class="about-stack">
      <div class="stat"><strong>9</strong><span>departments under one roof</span></div>
      <div class="stat"><strong>6 days</strong><span>a week, Monday to Saturday</span></div>
      <div class="stat"><strong>1 stop</strong><span>for fabric, notions and made-to-measure</span></div>
    </div>
  </div>
</section>
${posts.length ? html`<section class="section ig-section"><div class="wrap">
  <div class="section-head"><div><p class="eyebrow">${icon('insta')} @${settings.instagram_handle}</p><h2>Life in the shop</h2></div></div>
  ${instagramGrid(posts, settings.instagram_handle)}
</div></section>` : ''}
${visitSection(settings)}`;
  return layout({ settings, title: 'About Our Store', path: '/about', body });
}

export function contactPage({ settings }) {
  const body = html`
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow eyebrow-light">Contact</p>
    <h1>We’d love to help.</h1>
    <p class="lede">Questions about stock, a quote, or an order? Send a message, call, or WhatsApp us — whatever’s easiest.</p>
  </div>
</section>
<section class="section">
  <div class="wrap contact-grid">
    ${enquiryForm({ type: 'general', heading: 'Send us a message' })}
    <aside class="contact-cards">
      <a class="contact-card" href="https://wa.me/${settings.whatsapp}" target="_blank" rel="noopener">${icon('wa')}<div><strong>WhatsApp</strong><span>${settings.mobile}</span></div></a>
      <a class="contact-card" href="tel:${settings.phone.replace(/\s/g, '')}">${icon('phone')}<div><strong>Call the shop</strong><span>${settings.phone}</span></div></a>
      <a class="contact-card" href="mailto:${settings.email}">${icon('mail')}<div><strong>Email</strong><span>${settings.email}</span></div></a>
      <div class="contact-card">${icon('pin')}<div><strong>Visit</strong><span>${settings.address_line1}<br>${settings.address_line2}</span></div></div>
      <div class="contact-card">${icon('clock')}<div><strong>Today</strong><span class="open-status" data-hours="${settings.hours}"><span>Trading hours</span></span></div></div>
    </aside>
  </div>
</section>
<section class="map-wide"><iframe title="Map to K &amp; H Fabrics" src="${mapSrc}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></section>`;
  return layout({ settings, title: 'Contact Us', path: '/contact', body });
}

export function privacyPage({ settings }) {
  const body = html`<section class="section"><div class="wrap narrow prose">
  <h1>Privacy notice</h1>
  <p>K &amp; H Fabrics respects your privacy and processes personal information in line with the Protection of Personal Information Act (POPIA).</p>
  <h2>What we collect</h2>
  <p>When you send an enquiry or quote request we collect the details you give us: your name, phone number, email address, and what you tell us about your project.</p>
  <h2>Why</h2>
  <p>Only to answer your enquiry, prepare a quote, and follow up on it. We do not sell or share your details, and we don’t send marketing unless you ask us to.</p>
  <h2>How long</h2>
  <p>Enquiries are kept for as long as needed to serve you, and no longer than two years after our last contact.</p>
  <h2>Your rights</h2>
  <p>You may ask to see, correct or delete your information at any time: <a href="mailto:${settings.email}">${settings.email}</a> or ${settings.phone}.</p>
  <h2>Instagram</h2>
  <p>Our Instagram gallery shows images from our own public Instagram account. Clicking a post takes you to Instagram, whose own privacy policy applies.</p>
</div></section>`;
  return layout({ settings, title: 'Privacy', path: '/privacy', body });
}

export function notFoundPage({ settings }) {
  const body = html`<section class="section"><div class="wrap narrow center">
  <p class="eyebrow">404</p><h1>That page has been folded away.</h1>
  <p>It may have moved when we redesigned the site.</p>
  <p><a class="btn" href="/catalogue">Browse the catalogue</a> <a class="btn btn-outline" href="/">Home</a></p>
</div></section>`;
  return layout({ settings, title: 'Page not found', path: '/404', body });
}



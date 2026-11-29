import { html, swatchVars, truncate } from './helpers.js';
import { thumb } from '../thumbs.js';
import { layout, icon } from './layout.js';
import { productCard, instagramGrid } from './components.js';
import { loungeScene } from './scenes.js';
import { alertsForm } from './community.js';

const showPrices = (s) => s.show_prices === '1';

/** Full-height hero: a wall of fabric bolts that open out on hover. */
function boltsHero(settings, bolts) {
  return html`<section class="bolts-hero">
  <div class="bolts" data-bolts aria-label="Fabrics on our shelves">
    ${bolts.map((b, i) => html`<a class="bolt ${i === 0 ? 'open' : ''}" href="/catalogue/${b.slug}" style="--i:${i}">
      <img src="${thumb(b.image)}" alt="${b.name}" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async">
      <span class="bolt-label"><small>${b.category}</small>${b.name}</span></a>`)}
  </div>
  <div class="bolts-copy">
    <p class="eyebrow eyebrow-light">Beacon Bay · East London</p>
    <h1>Fabric for every <em>occasion</em>.<br>Curtains made for <em>your</em> home.</h1>
    <p class="lede">Dress and bridal fabrics, upholstery, haberdashery, and made-to-measure curtains and blinds, all under one roof at Beacon Bay Crossing.</p>
    <div class="hero-actions">
      <a class="btn btn-lg btn-gold" href="/catalogue">Explore the catalogue</a>
      <a class="btn btn-lg btn-ghost" href="/calculator">How much fabric do I need?</a>
    </div>
    <p class="open-status open-status-hero" data-hours="${settings.hours}">${icon('clock')} <span>Trading hours</span></p>
  </div>
</section>`;
}

function tapeRibbon(words) {
  const run = html`${words.map((w) => html`<span>${w}</span><i aria-hidden="true">✂</i>`)}`;
  return html`<div class="tape" aria-hidden="true"><div class="tape-track">${run}${run}</div></div>`;
}

function departmentsBento(depts) {
  return html`<section class="section">
  <div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Shop by department</p><h2>Nine departments. One fabric house.</h2></div>
      <a class="link-arrow" href="/catalogue">Full catalogue →</a></div>
    <div class="bento">${depts.map((d, i) => html`<a class="bento-tile ${i < 2 ? 'bento-big' : ''}" href="/catalogue?category=${d.slug}">
      ${d.cover ? html`<img src="${thumb(d.cover)}" alt="" loading="lazy" decoding="async">`
    : html`<div class="swatch pat-${d.pattern}" style="${swatchVars(d.slug)}"></div>`}
      <div class="bento-body"><h3>${d.name}</h3>
        <p>${d.children.slice(0, 4).map((c) => c.name).join(' · ') || d.blurb}</p>
        <span class="link-arrow">Explore →</span></div></a>`)}
    </div>
  </div>
</section>`;
}

function colourSpools(colours) {
  if (!colours.length) return '';
  return html`<section class="section section-tight spools-section">
  <div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Shop by colour</p><h2>Start with the colour in your head.</h2></div></div>
    <div class="spools">${colours.map((c) => html`<a class="spool" href="/catalogue?colour=${c.key}" style="--c:${c.hex || '#888'}" data-multi="${c.key === 'multi' ? '1' : '0'}">
      <span class="spool-reel" aria-hidden="true"></span><strong>${c.label}</strong><small>${c.count} ${c.count === 1 ? 'fabric' : 'fabrics'}</small></a>`)}
    </div>
  </div>
</section>`;
}

function swatchBook(settings, products) {
  if (!products.length) return '';
  return html`<section class="section book-section">
  <div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Just landed</p><h2>The swatch book</h2></div>
      <div class="row-btns"><button class="round-btn" data-scroll="-1" aria-label="Previous">←</button><button class="round-btn" data-scroll="1" aria-label="Next">→</button>
      <a class="link-arrow" href="/new">All new arrivals →</a></div></div>
  </div>
  <div class="book" data-book>${products.map((p) => productCard(p, showPrices(settings)))}</div>
</section>`;
}

function madeToMeasure() {
  return html`<section class="section mtm-dark">
  <svg class="stitch-line" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 C200 10 350 110 600 60 S1000 10 1200 60"/></svg>
  <div class="wrap mtm">
    <div class="mtm-copy">
      <p class="eyebrow">Made to measure</p>
      <h2>Curtains &amp; blinds, cut for your windows, not off a shelf.</h2>
      <p>Choose from curtain fabrics and sheers in store. We help you measure, make and finish properly with linings, tapes and tracks.</p>
      <form class="mini-calc" action="/calculator" method="get">
        <p class="mini-calc-title">Quick estimate</p>
        <label>Track width (cm)<input name="track" type="number" min="20" max="2000" placeholder="200" required></label>
        <label>Drop (cm)<input name="drop" type="number" min="20" max="800" placeholder="220" required></label>
        <button class="btn btn-gold" type="submit">Calculate →</button>
      </form>
    </div>
    <ol class="steps steps-stitched">
      <li><span>01</span><h3>Choose</h3><p>Browse fabrics in store, or try them in our room visualiser.</p></li>
      <li><span>02</span><h3>Measure</h3><p>We confirm exact sizes with you before anything is cut.</p></li>
      <li><span>03</span><h3>Make</h3><p>Cut and stitched to your exact width and drop.</p></li>
      <li><span>04</span><h3>Hang</h3><p>Tracks, rods and fitting advice to finish beautifully.</p></li>
    </ol>
  </div>
</section>`;
}

function visualiserTeaser(viz) {
  if (!viz.length) return '';
  return html`<section class="section viz-teaser">
  <div class="wrap viz-teaser-grid">
    <div class="viz-teaser-art" data-viz-cycle="${JSON.stringify(viz.map((v) => thumb(v.url)))}">${loungeScene({ id: 'home', image: thumb(viz[0].url), target: 'curtains' })}</div>
    <div>
      <p class="eyebrow">Room visualiser</p>
      <h2>See it in your room before you buy.</h2>
      <p class="lede-dark">Pick any fabric and see it as curtains, on a sofa, or as a dress. Change the wall colour and the pattern scale. It’s the quickest way to choose.</p>
      <a class="btn btn-lg" href="/visualiser">Try the visualiser</a>
    </div>
  </div>
</section>`;
}

function occasionsRow(occasions) {
  return html`<section class="section band">
  <div class="wrap">
    <div class="section-head"><div><p class="eyebrow">Occasions</p><h2>Dressing for something special?</h2></div><a class="link-arrow" href="/occasions">All occasions →</a></div>
    <div class="occ-grid">${occasions.map((o) => html`<a class="occ-card" href="/occasions/${o.slug}">
      ${o.cover ? html`<img src="${thumb(o.cover)}" alt="" loading="lazy" decoding="async">` : html`<div class="swatch pat-${o.pattern}" style="${swatchVars(o.slug)}"></div>`}
      <div class="occ-body"><small>${o.season}</small><h3>${o.name}</h3><p>${o.tagline}</p></div></a>`)}
    </div>
  </div>
</section>`;
}

export function reviewsSection(settings, reviews) {
  if (!reviews.length) {
    return settings.google_review_url ? html`<section class="section section-tight"><div class="wrap center">
      <p class="eyebrow">Reviews</p><h2>Shopped with us?</h2><p class="lede-dark">A quick Google review helps other sewists find us.</p>
      <a class="btn" href="${settings.google_review_url}" target="_blank" rel="noopener">${icon('star')} Review us on Google</a></div></section>` : '';
  }
  const rating = Number(settings.google_rating);
  return html`<section class="section reviews-section">
  <div class="wrap">
    <div class="section-head"><div><p class="eyebrow">What customers say</p><h2>${rating ? html`Rated ${rating.toFixed(1)} on Google` : 'Kind words'}</h2>
      ${rating && settings.google_rating_count ? html`<p class="muted">${settings.google_rating_count} Google reviews</p>` : ''}</div>
      ${settings.google_review_url ? html`<a class="link-arrow" href="${settings.google_review_url}" target="_blank" rel="noopener">Leave a review →</a>` : ''}</div>
    <div class="reviews">${reviews.map((r) => html`<figure class="review">
      <div class="stars" aria-label="${r.rating} out of 5">${'★'.repeat(r.rating)}<span>${'★'.repeat(5 - r.rating)}</span></div>
      <blockquote>${truncate(r.body, 320)}</blockquote>
      <figcaption><strong>${r.author}</strong>${r.reviewed_on ? html` · ${r.reviewed_on}` : ''}${r.source === 'google' ? html` · <span class="muted">Google</span>` : ''}</figcaption></figure>`)}
    </div>
  </div>
</section>`;
}

function communityRow(settings) {
  return html`<section class="section">
  <div class="wrap duo">
    <div class="duo-card duo-makers">
      <p class="eyebrow">Can’t sew? No problem.</p>
      <h2>Find a seamstress</h2>
      <p>Bought the perfect fabric but need someone to make it up? Our directory lists local dressmakers, curtain makers and upholsterers who shop with us.</p>
      <div class="row-btns"><a class="btn" href="/makers">Browse makers</a><a class="btn btn-outline" href="/makers#join">I’m a maker. List me</a></div>
    </div>
    <div class="duo-card">
      <p class="eyebrow">Be first to know</p>
      <h2>New stock, straight to you</h2>
      <p>New fabric arrives often and the best pieces go fast. Get a short note when new stock lands.</p>
      ${alertsForm({ kind: 'news', compact: true, settings })}
    </div>
  </div>
</section>`;
}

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
    <div class="map"><iframe title="Map to K &amp; H Fabrics" src="https://www.google.com/maps?q=Beacon+Bay+Crossing,+Beacon+Bay,+East+London&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>
  </div>
</section>`;
}

export function homePage(d) {
  const { settings } = d;
  const body = html`
${boltsHero(settings, d.bolts)}
${tapeRibbon(d.tapeWords)}
${departmentsBento(d.departments)}
${colourSpools(d.colours)}
${swatchBook(settings, d.arrivals)}
${madeToMeasure()}
${visualiserTeaser(d.viz)}
${occasionsRow(d.occasions)}
${reviewsSection(settings, d.reviews)}
${d.posts.length ? html`<section class="section ig-section"><div class="wrap">
  <div class="section-head"><div><p class="eyebrow">${icon('insta')} @${settings.instagram_handle}</p><h2>Fresh from the shop floor</h2></div>
    <a class="link-arrow" href="https://www.instagram.com/${settings.instagram_handle}/" target="_blank" rel="noopener">Follow on Instagram →</a></div>
  ${instagramGrid(d.posts, settings.instagram_handle)}
</div></section>` : igFollowBand(settings)}
${communityRow(settings)}
${visitSection(settings)}`;
  return layout({ settings, path: '/', body, image: d.bolts[0]?.image });
}

/** Until the Instagram feed is connected: a slim invitation instead of an empty gallery. */
function igFollowBand(settings) {
  return html`<section class="ig-band"><div class="wrap ig-band-in">
    <span class="ig-band-icon">${icon('insta')}</span>
    <p><strong>New stock lands every week.</strong> See it first on Instagram, @${settings.instagram_handle}.</p>
    <a class="btn btn-sm" href="https://www.instagram.com/${settings.instagram_handle}/" target="_blank" rel="noopener">Follow us</a>
  </div></section>`;
}

export { visitSection };

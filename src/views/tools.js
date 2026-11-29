import { html, raw, swatchVars } from './helpers.js';
import { thumb } from '../thumbs.js';
import { FAMILIES } from '../colours.js';

/** JSON for a <script type="application/json"> block: raw text, with '<' escaped so it can't close the tag. */
const jsonBlock = (data) => raw(JSON.stringify(data).replace(/</g, '\\u003c'));
import { layout, icon } from './layout.js';
import { loungeScene, dressScene } from './scenes.js';
import { CURTAIN_STYLES, PROJECTS } from '../../public/js/calc-core.js';

export function toolsHub({ settings }) {
  const tools = [
    ['/calculator', 'Fabric calculator', 'Work out how many metres you need for curtains, dresses, cushions or a couch, with a price estimate.', 'stripe'],
    ['/visualiser', 'Room visualiser', 'See any of our fabrics as curtains, on a sofa or as a dress before you buy.', 'velvet'],
    ['/catalogue?colour=', 'Shop by colour', 'Pick a colour and see every fabric that matches. Colours are read straight from our photos.', 'dots'],
    ['/swatches', 'Swatch requests', 'Not sure? Choose up to five swatches to collect in store or have posted to you.', 'lace'],
    ['/makers', 'Find a seamstress', 'Local dressmakers, curtain makers and upholsterers who can make it up for you.', 'print'],
    ['/new', 'New-stock alerts', 'Get a note when new fabric lands, or when a sold-out favourite is back.', 'weave'],
  ];
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Tools</p><h1>Plan your project with confidence.</h1>
  <p class="lede">Free tools to help you choose the right fabric and buy the right amount.</p>
</div></section>
<section class="section"><div class="wrap tools-grid">${tools.map(([href, name, blurb, pat]) => html`<a class="tool-card" href="${href}">
  <div class="swatch pat-${pat}" style="${swatchVars(name)}"></div><div><h3>${name}</h3><p>${blurb}</p><span class="link-arrow">Open →</span></div></a>`)}</div></section>`;
  return layout({ settings, title: 'Sewing & Curtain Tools', path: '/tools', body });
}

export function calculatorPage({ settings, fabrics, query }) {
  const data = fabrics.map((f) => ({ id: f.id, name: f.name, width: f.width_cm, price: settings.show_prices === '1' ? f.price_cents : null, dept: f.dept_slug, slug: f.slug }));
  const mode = query.mode === 'project' ? 'project' : 'curtains';
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Fabric calculator</p><h1>How much fabric do I need?</h1>
  <p class="lede">A quick, honest estimate in metres, with a price where we have one. We always double-check before we cut.</p>
</div></section>
<section class="section section-tight"><div class="wrap calc" data-calc data-mode="${mode}">
  <script type="application/json" id="calc-fabrics">${jsonBlock(data)}</script>
  <div class="tabs-pill" role="tablist">
    <button type="button" role="tab" data-tab="curtains" aria-selected="${mode === 'curtains'}">Curtains</button>
    <button type="button" role="tab" data-tab="project" aria-selected="${mode === 'project'}">Dressmaking &amp; upholstery</button>
  </div>
  <div class="calc-grid">
    <form class="calc-form panel-card" data-form="curtains" ${mode === 'curtains' ? '' : 'hidden'}>
      <div class="grid-2">
        <label>Track / rod width (cm)<input name="track" type="number" min="20" max="2000" value="${query.track || ''}" placeholder="e.g. 200" required></label>
        <label>Drop (cm)<input name="drop" type="number" min="20" max="800" value="${query.drop || ''}" placeholder="e.g. 220" required></label>
      </div>
      <div class="grid-3">
        <label>Style<select name="style">${Object.entries(CURTAIN_STYLES).map(([k, s]) => html`<option value="${k}">${s.label}</option>`)}</select></label>
        <label>Panels<select name="panels"><option value="2">Pair</option><option value="1">Single</option></select></label>
        <label>Windows<input name="windows" type="number" min="1" max="30" value="1"></label>
      </div>
      <div class="grid-2">
        <label>Fabric<select name="fabric" data-fabric-select="curtaining"></select></label>
        <label>Fabric width<select name="width"><option value="150">150 cm (standard)</option><option value="140">140 cm</option><option value="280">280 cm (extra-wide)</option><option value="300">300 cm (sheer)</option></select></label>
      </div>
      <label>Pattern repeat (cm) <span class="hint">0 for plains</span><input name="repeat" type="number" min="0" max="200" value="0"></label>
      <label class="check-line"><input type="checkbox" name="lining" checked> Include lining</label>
    </form>
    <form class="calc-form panel-card" data-form="project" ${mode === 'project' ? '' : 'hidden'}>
      <label>What are you making?<select name="project">${Object.entries(PROJECTS).map(([k, p]) => html`<option value="${k}">${p.label}</option>`)}</select></label>
      <div class="grid-3">
        <label>How many?<input name="quantity" type="number" min="1" max="50" value="1"></label>
        <label>Size<select name="size"><option value="s">Small</option><option value="m" selected>Medium</option><option value="l">Large</option><option value="xl">XL</option></select></label>
        <label>Fabric width<select name="width"><option value="150">150 cm</option><option value="112">112–115 cm</option><option value="140">140 cm</option><option value="280">280 cm</option></select></label>
      </div>
      <label>Fabric<select name="fabric" data-fabric-select="all"></select></label>
      <label class="check-line"><input type="checkbox" name="patterned"> Large print or one-way pattern (adds 10%)</label>
    </form>
    <aside class="calc-result" aria-live="polite">
      <p class="eyebrow">Your estimate</p>
      <div class="calc-big"><span data-out="metres">–</span><small>metres</small></div>
      <p class="calc-price" data-out="price"></p>
      <ul class="calc-breakdown" data-out="breakdown"></ul>
      <div class="calc-actions">
        <button class="btn btn-lg btn-gold" type="button" data-send>Send me a quote</button>
        <a class="btn btn-gold" data-use-fabric href="/catalogue" hidden>Use this amount →</a>
        <a class="btn btn-outline" data-viz href="/visualiser">See it in a room</a>
      </div>
      <p class="muted small">Estimates use standard allowances for hems, headings and seams. Large repeats, unusual windows and heavy fabrics can change this. We always confirm.</p>
    </aside>
  </div>
  <div class="calc-send" data-send-panel hidden>
    <form class="enquiry-form" data-enquiry data-calc-enquiry novalidate>
      <input type="hidden" name="type" value="curtains">
      <div class="hp" aria-hidden="true"><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
      <h3>Send this estimate to us</h3>
      <p class="muted" data-summary></p>
      <div class="grid-2"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
        <label>Phone / WhatsApp<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label></div>
      <label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
      <label>Anything else?<textarea name="message" rows="3" maxlength="2000"></textarea></label>
      <button class="btn btn-lg" type="submit">Send</button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>
  </div>
</div></section>`;
  return layout({ settings, title: 'Fabric & Curtain Calculator', path: '/calculator', body, scripts: ['/js/calculator.js'],
    description: 'Free curtain and fabric calculator: how many metres for curtains, dresses, cushions or a couch, from K & H Fabrics, East London.' });
}

const VIZ_DEPTS = [['', 'All'], ['dress-fabrics', 'Dress'], ['bridal-occasion', 'Bridal'], ['upholstery', 'Upholstery'], ['curtaining', 'Curtaining'], ['bedding-towels', 'Bedding']];

/** Department chips and colour dots that narrow the fabric picker (only options that have fabrics). */
function vizFilters(fabrics) {
  const depts = VIZ_DEPTS.filter(([k]) => !k || fabrics.some((f) => f.dept_slug === k));
  const fams = FAMILIES.filter(([k]) => k !== 'multi' && fabrics.some((f) => (f.colour_families || '').split(',').includes(k)));
  return html`<div class="viz-filter" data-viz-filter>
    <div class="viz-chips">${depts.map(([k, l]) => html`<button type="button" data-dept-btn="${k}" class="chip ${!k ? 'on' : ''}">${l}</button>`)}</div>
    <div class="viz-dots"><button type="button" data-colour-btn="" class="cdot cdot-all on" aria-label="All colours" title="All colours"></button>${fams.map(([k, l, hex]) => html`<button type="button" data-colour-btn="${k}" class="cdot" style="--c:${hex}" aria-label="${l}" title="${l}"></button>`)}</div>
  </div>`;
}

export function visualiserPage({ settings, fabrics, initial }) {
  const first = initial || fabrics[0];
  const data = fabrics.map((f) => ({ image: thumb(f.url), name: f.name, design: f.label, slug: f.slug, dept: f.dept_slug }));
  const image = thumb(first?.url) || '';
  const body = html`
<section class="section section-tight viz-page"><div class="wrap">
  <div class="viz-head"><div><p class="eyebrow">Room visualiser</p><h1>See it before you buy.</h1></div>
    <div class="tabs-pill" role="tablist">
      <button type="button" data-scene-btn="curtains" aria-selected="true">Curtains</button>
      <button type="button" data-scene-btn="sofa" aria-selected="false">Sofa</button>
      <button type="button" data-scene-btn="dress" aria-selected="false">Dress</button>
    </div></div>
  <div class="viz" data-viz>
    <script type="application/json" id="viz-fabrics">${jsonBlock(data)}</script>
    <div class="viz-stage">
      <div data-stage="lounge">${loungeScene({ id: 'viz', image, target: 'curtains' })}</div>
      <div data-stage="dress" hidden>${dressScene({ id: 'vizd', image })}</div>
      <div class="viz-caption"><strong data-viz-name>${first?.name || ''}</strong> <span data-viz-design>${first?.label || ''}</span>
        <a class="link-arrow" data-viz-link href="/catalogue/${first?.slug || ''}">View fabric →</a></div>
    </div>
    <aside class="viz-panel">
      <label>Pattern scale<input type="range" min="50" max="400" value="160" data-scale></label>
      <div><p class="viz-label">Wall colour</p><div class="walls">${['#ebe4d8', '#f6f3ee', '#d9e2dc', '#e7d6cf', '#cfd8e3', '#3b4252'].map((c, i) => html`<button type="button" style="--w:${c}" data-wall="${c}" aria-label="Wall colour ${i + 1}" class="${i === 0 ? 'on' : ''}"></button>`)}</div></div>
      <p class="viz-label">Choose a fabric</p>
      ${fabrics.length ? vizFilters(fabrics) : ''}
      <div class="viz-fabrics" data-viz-list>${fabrics.map((f, i) => html`<button type="button" data-fab="${i}" data-dept="${f.dept_slug || ''}" data-colours=",${f.colour_families || ''}," class="${f === first ? 'on' : ''}" aria-label="${f.name} ${f.label}" title="${f.name}${f.label ? ` · ${f.label}` : ''}"><img src="${thumb(f.url)}" alt="" loading="lazy"></button>`)}</div>
      <p class="muted small" data-viz-none hidden>No fabrics match. Try another colour.</p>
      ${!fabrics.length ? html`<p class="muted">Fabric photos will appear here once they’re added in the portal.</p>` : ''}
    </aside>
  </div>
  <p class="muted small">Illustration only. Colours and scale on screen are approximate. Ask for a swatch to see the real thing.</p>
</div></section>`;
  return layout({ settings, title: 'Room Visualiser — See Fabric as Curtains or a Sofa', path: '/visualiser', body, scripts: ['/js/visualiser.js'] });
}

export function swatchesPage({ settings }) {
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">Swatch requests</p><h1>Feel it before you buy.</h1>
  <p class="lede">Choose up to five fabrics. Collect your swatches in store, or we can post them to you. Add swatches from any fabric page using “Request a swatch”.</p>
</div></section>
<section class="section section-tight"><div class="wrap swatch-page" data-swatch-page>
  <div>
    <h2>Your swatch list</h2>
    <ul class="swatch-list" data-swatch-list><li class="muted">Loading…</li></ul>
    <a class="btn btn-outline" href="/catalogue">Browse fabrics</a>
  </div>
  <form class="enquiry-form" data-swatch-form novalidate>
    <div class="hp" aria-hidden="true"><label>Leave empty<input name="website" tabindex="-1" autocomplete="off"></label></div>
    <h3>Your details</h3>
    <div class="grid-2"><label>Your name<input name="name" required maxlength="120" autocomplete="name"></label>
      <label>Phone / WhatsApp<input name="phone" type="tel" maxlength="40" autocomplete="tel"></label></div>
    <label>Email<input name="email" type="email" maxlength="160" autocomplete="email"></label>
    <fieldset class="radio-row"><legend>How would you like them?</legend>
      <label><input type="radio" name="delivery" value="collect" checked> Collect in store</label>
      <label><input type="radio" name="delivery" value="post"> Post to me</label></fieldset>
    <label data-address hidden>Postal address<textarea name="address" rows="3" maxlength="300" autocomplete="street-address"></textarea></label>
    <label>Notes<textarea name="message" rows="2" maxlength="1000" placeholder="e.g. for a matric dance dress, need to match a navy suit"></textarea></label>
    <button class="btn btn-lg" type="submit">Request swatches</button>
    <p class="form-status" role="status" aria-live="polite"></p>
  </form>
</div></section>`;
  return layout({ settings, title: 'Swatch Requests', path: '/swatches', body });
}

/** "My fabric board": favourites kept in the browser, or a board someone shared by link (read-only). */
export function boardPage({ settings, shared }) {
  const body = html`
<section class="page-head"><div class="wrap">
  <p class="eyebrow eyebrow-light">My fabric board</p><h1>Fabrics you love, in one place.</h1>
  <p class="lede">Tap the heart on any fabric to save it here. Send the list to us on WhatsApp, share it with your seamstress, or turn it into a swatch request.</p>
</div></section>
<section class="section section-tight"><div class="wrap board-page" data-board-page data-whatsapp="${settings.whatsapp}">
  <script type="application/json" id="board-shared">${jsonBlock(shared)}</script>
  <p class="notice" data-board-shared-note hidden>Someone shared this board with you. <button type="button" class="btn btn-sm" data-board-save hidden>Save to my board</button></p>
  <div class="board-actions" data-board-actions hidden>
    <button type="button" class="btn btn-wa-solid" data-board-wa>${icon('wa')} Send to K &amp; H on WhatsApp</button>
    <button type="button" class="btn btn-outline" data-board-share>Share this board</button>
    <button type="button" class="btn btn-outline" data-board-swatches>${icon('swatch')} Request swatches</button>
  </div>
  <ul class="board-list" data-board-list></ul>
  <div class="empty" data-board-empty hidden><h3>Your board is empty</h3><p>Tap the ♥ on any fabric to save it here.</p><a class="btn" href="/catalogue">Browse fabrics</a></div>
</div></section>`;
  return layout({ settings, title: 'My Fabric Board', path: '/board', body });
}

export { icon };

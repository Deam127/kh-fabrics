/* Room visualiser: swap fabric, scene, pattern scale and wall colour on the SVG scenes. */
const root = document.querySelector('[data-viz]');
const fabrics = JSON.parse(document.getElementById('viz-fabrics').textContent || '[]');
const stages = { lounge: root.querySelector('[data-stage=lounge]'), dress: root.querySelector('[data-stage=dress]') };
const caption = { name: root.querySelector('[data-viz-name]'), design: root.querySelector('[data-viz-design]'), link: root.querySelector('[data-viz-link]') };
const lounge = stages.lounge.querySelector('svg');
const idOf = (svg) => svg.dataset.sceneId;
let target = 'curtains';

function applyFabric(i) {
  const f = fabrics[i];
  if (!f) return;
  root.querySelectorAll('[data-fabric-img]').forEach((img) => img.setAttribute('href', f.image));
  root.querySelectorAll('[data-fab]').forEach((b) => b.classList.toggle('on', Number(b.dataset.fab) === i));
  caption.name.textContent = f.name;
  caption.design.textContent = f.design || '';
  caption.link.href = `/kh-fabrics/catalogue/${encodeURIComponent(f.slug)}`;
}

/** Lounge: fabric goes on either the curtains or the sofa; cushions always coordinate. */
function setTarget(t) {
  target = t;
  root.closest('.viz-page').querySelectorAll('[data-scene-btn]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sceneBtn === t)));
  stages.lounge.hidden = t === 'dress';
  stages.dress.hidden = t !== 'dress';
  if (t === 'dress') return;
  const fab = `url(#fab-${idOf(lounge)})`;
  const plain = { curtains: '#f3efe8', sofa: '#d9d1c4' };
  ['curtains', 'sofa'].forEach((part) => {
    lounge.querySelectorAll(`[data-fabric="${part}"] > :not([fill^="url(#folds"]):not([fill^="url(#shade"]):not(line)`).forEach((el) => {
      el.setAttribute('fill', part === t ? fab : plain[part]);
    });
  });
}

root.closest('.viz-page').querySelectorAll('[data-scene-btn]').forEach((b) => b.addEventListener('click', () => setTarget(b.dataset.sceneBtn)));
root.querySelectorAll('[data-fab]').forEach((b) => b.addEventListener('click', () => applyFabric(Number(b.dataset.fab))));

root.querySelector('[data-scale]').addEventListener('input', (e) => {
  const s = e.target.value;
  root.querySelectorAll('pattern').forEach((p) => {
    p.setAttribute('width', s); p.setAttribute('height', s);
    p.querySelector('image').setAttribute('width', s); p.querySelector('image').setAttribute('height', s);
  });
});

root.querySelectorAll('button[data-wall]').forEach((b) => b.addEventListener('click', () => {
  root.querySelectorAll('button[data-wall]').forEach((x) => x.classList.toggle('on', x === b));
  root.querySelectorAll('rect[data-wall]').forEach((r) => r.setAttribute('fill', b.dataset.wall));
}));

// Start with the fabric from the URL (?fabric=slug) if it is a dress/bridal fabric, show it as a dress.
const params = new URLSearchParams(location.search);
const bySlug = (f) => f.slug === params.get('fabric');
// Prefer the exact colourway chosen on the product page (?design=…), else the fabric's first photo.
const exact = fabrics.findIndex((f) => bySlug(f) && params.get('design') && f.design === params.get('design'));
const start = Math.max(0, exact >= 0 ? exact : fabrics.findIndex(bySlug));
applyFabric(start);
if (['dress-fabrics', 'bridal-occasion'].includes(fabrics[start]?.dept) && params.get('fabric')) setTarget('dress');

// Narrow the fabric picker by department and colour.
const filter = root.querySelector('[data-viz-filter]');
if (filter) {
  const state = { dept: '', colour: '' };
  const none = root.querySelector('[data-viz-none]');
  const apply = () => {
    let shown = 0;
    root.querySelectorAll('[data-fab]').forEach((b) => {
      const ok = (!state.dept || b.dataset.dept === state.dept) && (!state.colour || b.dataset.colours.includes(`,${state.colour},`));
      b.hidden = !ok;
      if (ok) shown += 1;
    });
    none.hidden = shown > 0;
  };
  filter.addEventListener('click', (e) => {
    const d = e.target.closest('[data-dept-btn]');
    const c = e.target.closest('[data-colour-btn]');
    if (d) { state.dept = d.dataset.deptBtn; filter.querySelectorAll('[data-dept-btn]').forEach((x) => x.classList.toggle('on', x === d)); }
    if (c) { state.colour = c.dataset.colourBtn; filter.querySelectorAll('[data-colour-btn]').forEach((x) => x.classList.toggle('on', x === c)); }
    if (d || c) apply();
  });
}

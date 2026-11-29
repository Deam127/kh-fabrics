import { curtainEstimate, projectEstimate, priceRange, CURTAIN_STYLES } from './calc-core.js';

const root = document.querySelector('[data-calc]');
const fabrics = JSON.parse(document.getElementById('calc-fabrics').textContent || '[]');
const rand = (c) => `R ${(c / 100).toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;
const out = (k) => root.querySelector(`[data-out="${k}"]`);
const forms = { curtains: root.querySelector('[data-form=curtains]'), project: root.querySelector('[data-form=project]') };
const sendPanel = root.querySelector('[data-send-panel]');
const enquiry = root.querySelector('[data-calc-enquiry]');
let mode = root.dataset.mode;
let last = null;

// Fabric pickers: curtaining first for curtains, everything for projects.
root.querySelectorAll('[data-fabric-select]').forEach((sel) => {
  const list = sel.dataset.fabricSelect === 'curtaining'
    ? [...fabrics.filter((f) => f.dept === 'curtaining'), ...fabrics.filter((f) => f.dept !== 'curtaining')]
    : fabrics;
  sel.innerHTML = '<option value="">Not chosen yet</option>'
    + list.map((f) => `<option value="${f.id}">${f.name.replace(/[<&]/g, '')}${f.price ? ` — ${rand(f.price)}/m` : ''}</option>`).join('');
  sel.addEventListener('change', () => {
    const f = fabrics.find((x) => String(x.id) === sel.value);
    const widthSel = sel.form.width;
    if (f?.width && [...widthSel.options].some((o) => o.value === String(f.width))) widthSel.value = String(f.width);
  });
});

// Arriving from a fabric page (?fabric=slug): pre-select it in both pickers.
const fromFabric = fabrics.find((f) => f.slug === new URLSearchParams(location.search).get('fabric'));
if (fromFabric) {
  root.querySelectorAll('[data-fabric-select]').forEach((sel) => { sel.value = String(fromFabric.id); sel.dispatchEvent(new Event('change')); });
}

function setMode(m) {
  mode = m;
  root.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === m)));
  Object.entries(forms).forEach(([k, f]) => { f.hidden = k !== m; });
  calculate();
}
root.querySelectorAll('[data-tab]').forEach((t) => t.addEventListener('click', () => setMode(t.dataset.tab)));

function calculate() {
  const f = forms[mode];
  const fabric = fabrics.find((x) => String(x.id) === f.fabric.value);
  const list = out('breakdown');
  try {
    if (mode === 'curtains') {
      const r = curtainEstimate({
        trackCm: f.track.value, dropCm: f.drop.value, windows: f.windows.value, style: f.style.value,
        panels: f.panels.value, fabricWidthCm: f.width.value, repeatCm: f.repeat.value,
      });
      const lining = f.lining.checked;
      last = { r, fabric, lining };
      out('metres').textContent = r.metres.toFixed(1);
      list.innerHTML = [
        `${CURTAIN_STYLES[f.style.value].label}: ${r.fullness}× fullness`,
        r.railroad ? 'Extra-wide fabric: no joins needed' : `${r.widths} width${r.widths > 1 ? 's' : ''} per window × ${r.cutLengthCm} cm cut drop`,
        r.windows > 1 ? `${r.windows} windows` : '',
        lining ? `Plus about ${r.liningMetres.toFixed(1)} m of lining` : '',
      ].filter(Boolean).map((t) => `<li>${t}</li>`).join('');
    } else {
      const r = projectEstimate({
        project: f.project.value, quantity: f.quantity.value, size: f.size.value, fabricWidthCm: f.width.value, patterned: f.patterned.checked,
      });
      last = { r, fabric };
      out('metres').textContent = r.metres.toFixed(1);
      list.innerHTML = `<li>${r.quantity} × ${r.label}</li><li>Based on ${f.width.value} cm wide fabric</li>`;
    }
    const range = fabric?.price ? priceRange(last.r.metres, fabric.price) : null;
    out('price').textContent = range ? `About ${rand(range.low)} – ${rand(range.high)} for ${fabric.name}` : fabric ? 'Price on request for this fabric' : '';
    root.querySelector('[data-viz]').href = fabric ? `/kh-fabrics/visualiser?fabric=${encodeURIComponent(fabric.slug)}` : '/kh-fabrics/visualiser';
    // Hand the estimate to the fabric's page (and remember it for any fabric opened later this session).
    try { sessionStorage.setItem('kh_need', JSON.stringify({ metres: last.r.metres, at: Date.now() })); } catch { /* private mode */ }
    const use = root.querySelector('[data-use-fabric]');
    use.hidden = false;
    use.href = fabric ? `/kh-fabrics/catalogue/${encodeURIComponent(fabric.slug)}?need=${last.r.metres}#enquire` : `/kh-fabrics/catalogue?category=${mode === 'curtains' ? 'curtaining' : 'dress-fabrics'}`;
    use.textContent = fabric ? `Use ${last.r.metres} m of ${fabric.name} →` : 'Choose a fabric for this →';
  } catch {
    last = null;
    root.querySelector('[data-use-fabric]').hidden = true;
    out('metres').textContent = '–';
    out('price').textContent = '';
    list.innerHTML = `<li>${mode === 'curtains' ? 'Enter your track width and drop.' : 'Choose what you are making.'}</li>`;
  }
}

Object.values(forms).forEach((f) => { f.addEventListener('input', calculate); f.addEventListener('change', calculate); f.addEventListener('submit', (e) => e.preventDefault()); });

root.querySelector('[data-send]').addEventListener('click', () => {
  if (!last) { calculate(); if (!last) return; }
  const f = forms[mode];
  const { r, fabric } = last;
  const details = mode === 'curtains'
    ? { product_type: 'Curtains (calculator)', windows: String(r.windows), width_cm: f.track.value, drop_cm: f.drop.value,
      style: CURTAIN_STYLES[f.style.value].label, lining: last.lining ? 'Yes' : 'No', fabric_width: `${f.width.value} cm`,
      estimate_metres: `${r.metres} m`, estimate_lining: last.lining ? `${r.liningMetres} m` : '' }
    : { product_type: 'Project (calculator)', project: `${r.quantity} × ${r.label}`, fabric_width: `${f.width.value} cm`, estimate_metres: `${r.metres} m` };
  if (fabric) details.fabric = fabric.name;
  const price = out('price').textContent;
  if (price.startsWith('About')) details.estimate_price = price;
  enquiry.calcDetails = details;
  sendPanel.querySelector('[data-summary]').textContent = `Estimate: ${r.metres} m${fabric ? ` of ${fabric.name}` : ''}. We’ll confirm quantities and price.`;
  sendPanel.hidden = false;
  sendPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  enquiry.name.focus({ preventScroll: true });
});

calculate();

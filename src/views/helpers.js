const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape for HTML text and attribute values. */
export const e = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

const RAW = Symbol('raw');
/** Mark a string as trusted HTML. Use only for markup we built ourselves. */
export const raw = (s) => ({ [RAW]: true, s: String(s ?? ''), toString() { return this.s; } });

function toStr(v) {
  if (v === false || v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(toStr).join('');
  if (v[RAW]) return v.s;
  return e(v);
}

/**
 * Tagged template: every interpolation is HTML-escaped unless it is itself
 * the result of html`` or raw(). Returns a trusted fragment; String(x) gives the markup.
 */
export function html(strings, ...values) {
  return raw(strings.reduce((out, s, i) => out + toStr(values[i - 1]) + s));
}

export const rand = (cents) => (cents == null ? '' : `R ${(cents / 100).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);

export const UNIT_LABEL = { metre: 'per metre', each: 'each', roll: 'per roll', set: 'per set', pack: 'per pack' };

export function stockLabel(p) {
  if (p.qty <= 0) return { key: 'out', text: 'Ask about availability' };
  if (p.reorder_level > 0 && p.qty <= p.reorder_level) return { key: 'low', text: 'Limited stock' };
  return { key: 'in', text: 'In stock' };
}

/** Deterministic swatch styling for products that do not have a photo yet. */
const PALETTE = [
  ['#1b3a8a', '#e8ecf8'], ['#7a2e3b', '#f6e9ea'], ['#2f5d50', '#e6f0ec'], ['#b08d57', '#f7f0e4'],
  ['#3d3a63', '#ecebf5'], ['#9c4f2e', '#f7ebe4'], ['#24414f', '#e5eef2'], ['#6b5b4b', '#f1ece6'],
];
export function swatchVars(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const [ink, ground] = PALETTE[h % PALETTE.length];
  return `--ink:${ink};--ground:${ground}`;
}

export function truncate(text, n) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}

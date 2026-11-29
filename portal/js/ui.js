/* Shared portal helpers: escaping templates, API calls, toasts, formatting. */
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const RAW = Symbol('raw');
export const raw = (s) => ({ [RAW]: true, s: String(s ?? ''), toString() { return this.s; } });
const str = (v) => {
  if (v === false || v === null || v === undefined) return '';
  if (Array.isArray(v)) return v.map(str).join('');
  if (v[RAW]) return v.s;
  return String(v).replace(/[&<>"']/g, (c) => ESC[c]);
};
/** Escaping template: interpolations are escaped unless they come from h`` or raw(). */
export const h = (strings, ...vals) => raw(strings.reduce((o, s, i) => o + str(vals[i - 1]) + s));

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = { 'X-KH-Portal': '1' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/portal/api${path}`, {
    method, headers, credentials: 'same-origin', body: form || (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({ ok: false, error: 'Unexpected server response.' }));
  if (res.status === 401 && path !== '/login' && path !== '/me') {
    window.dispatchEvent(new CustomEvent('kh:signed-out'));
  }
  if (!res.ok || !data.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  return data;
}

let toastTimer;
export function toast(msg, bad = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `show${bad ? ' bad' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 3200);
}

/** Run an async action, disabling the button and toasting any error. */
export async function busy(button, fn) {
  if (button) button.disabled = true;
  try { return await fn(); } catch (err) { toast(err.message, true); return undefined; } finally { if (button) button.disabled = false; }
}

export const rand = (cents) => (cents == null ? '—' : `R ${(cents / 100).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export const qtyFmt = (n) => Number(n).toLocaleString('en-ZA', { maximumFractionDigits: 2 });
export const UNIT_SHORT = { metre: 'm', each: 'ea', roll: 'roll', set: 'set', pack: 'pk' };

export function when(sqlDate) {
  if (!sqlDate) return '';
  const d = new Date(sqlDate.includes('T') ? sqlDate : `${sqlDate.replace(' ', 'T')}Z`);
  const mins = Math.round((Date.now() - d) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} h ago`;
  if (mins < 10080) return `${Math.round(mins / 1440)} d ago`;
  return d.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const STATUS_LABEL = { new: 'New', in_progress: 'In progress', quoted: 'Quoted', won: 'Won', closed: 'Closed' };
export const TYPE_LABEL = { general: 'General', product: 'Product', curtains: 'Curtain quote', swatch: 'Swatch request', maker: 'Maker application' };

export const formData = (form) => Object.fromEntries(new FormData(form));

export function confirmDialog(message, okLabel = 'Delete') {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.innerHTML = String(h`<p style="margin-top:0">${message}</p>
      <div class="row" style="justify-content:flex-end"><button class="btn btn-light" value="no">Cancel</button><button class="btn btn-danger" value="yes">${okLabel}</button></div>`);
    dlg.addEventListener('click', (e) => {
      if (e.target.value) { dlg.close(); resolve(e.target.value === 'yes'); dlg.remove(); }
    });
    dlg.addEventListener('cancel', () => { resolve(false); dlg.remove(); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

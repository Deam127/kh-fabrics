import { h, api, toast, busy, formData, when, confirmDialog } from './ui.js';
import { menuButton } from './dashboard.js';

const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];

export async function settingsView(view, ctx) {
  const owner = ctx.state.user.role === 'owner';
  const [extra, users] = await Promise.all([api('/settings'), owner ? api('/users') : Promise.resolve({ users: [] })]);
  const s = extra.settings;
  let hours = {};
  try { hours = JSON.parse(s.hours); } catch { /* keep empty */ }
  const dis = owner ? '' : 'disabled';

  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Settings</h1>
    <p class="muted" style="margin:.3rem 0 0">${owner ? 'Changes show on the website immediately.' : 'Only the owner can change these.'}</p></div></div>
  <form id="sform">
  <div class="two-col">
    <section class="panel">
      <h2>Shop details</h2>
      <label>Banner message <span class="hint">Optional strip at the very top of the website — e.g. “Closed 25 Dec · New bridal lace in!”</span><input name="announcement" value="${s.announcement}" maxlength="160" ${dis}></label>
      <div class="grid grid-2">
        <label>Address line 1<input name="address_line1" value="${s.address_line1}" ${dis}></label>
        <label>Address line 2<input name="address_line2" value="${s.address_line2}" ${dis}></label>
        <label>Shop phone<input name="phone" value="${s.phone}" ${dis}></label>
        <label>Mobile<input name="mobile" value="${s.mobile}" ${dis}></label>
        <label>WhatsApp number <span class="hint">International, digits only: 27631305289</span><input name="whatsapp" value="${s.whatsapp}" ${dis}></label>
        <label>Email<input name="email" type="email" value="${s.email}" ${dis}></label>
        <label>Facebook page link<input name="facebook_url" value="${s.facebook_url}" ${dis}></label>
        <label>Instagram handle<input name="instagram_handle" value="${s.instagram_handle}" ${dis}></label>
      </div>
      <label>Email new enquiries to <span class="hint">Needs the email server set up by your web developer</span><input name="notify_email" type="email" value="${s.notify_email}" ${dis}></label>
      <label class="check"><input type="checkbox" name="show_prices" ${s.show_prices === '1' ? 'checked' : ''} ${dis}> Show prices on the website</label>
    </section>
    <section class="panel">
      <h2>Trading hours</h2>
      ${DAYS.map(([k, label]) => h`<div class="grid grid-3" style="align-items:end">
        <label class="check" style="margin-bottom:1.3rem"><input type="checkbox" data-open="${k}" ${hours[k] ? 'checked' : ''} ${dis}> ${label}</label>
        <label>Opens<input type="time" data-from="${k}" value="${hours[k]?.[0] || '08:30'}" ${dis}></label>
        <label>Closes<input type="time" data-to="${k}" value="${hours[k]?.[1] || '17:00'}" ${dis}></label></div>`)}
    </section>
  </div>
  <div class="two-col" style="margin-top:1.2rem">
    <section class="panel">
      <h2>Online ordering</h2>
      <label class="check"><input type="checkbox" name="orders_enabled" ${s.orders_enabled === '1' ? 'checked' : ''} ${dis}> Switch on online ordering</label>
      <p class="muted small">Only products with a price and stock on hand can be added to the cart. Payment by card (PayFast) is
        ${extra.payfastConfigured ? h`<strong>connected${extra.payfastSandbox ? ' in TEST mode' : ''}</strong>` : h`<strong>not connected</strong>. Your web developer adds the PayFast keys to the server`}.</p>
      <label>EFT banking details <span class="hint">Shown to customers who choose EFT. Leave blank to hide EFT.</span>
        <textarea name="eft_details" rows="4" maxlength="600" ${dis} placeholder="Bank: …&#10;Account name: K &amp; H Fabrics (Pty) Ltd&#10;Account number: …&#10;Branch code: …">${s.eft_details}</textarea></label>
      <div class="grid grid-2">
        <label>Delivery fee (R) <span class="hint">Blank = collection only</span><input name="delivery_rands" type="number" min="0" step="0.01" value="${s.delivery_cents === '' ? '' : (Number(s.delivery_cents) / 100).toFixed(2)}" ${dis}></label>
        <label>Free delivery over (R) <span class="hint">Optional</span><input name="free_rands" type="number" min="0" step="0.01" value="${s.free_delivery_over_cents === '' ? '' : (Number(s.free_delivery_over_cents) / 100).toFixed(2)}" ${dis}></label>
      </div>
      <label>Delivery note<input name="delivery_note" value="${s.delivery_note}" maxlength="200" ${dis}></label>
    </section>
    <section class="panel">
      <h2>Google reviews</h2>
      <label>“Review us on Google” link <span class="hint">From your Google Business Profile → “Ask for reviews”</span><input name="google_review_url" value="${s.google_review_url}" placeholder="https://g.page/r/…" ${dis}></label>
      <label>Google Place ID <span class="hint">Only needed for automatic review import</span><input name="google_place_id" value="${s.google_place_id}" ${dis}></label>
    </section>
    <section class="panel">
      <h2>Visitor statistics</h2>
      <p class="muted small">Free, cookie-free page-view counts from Cloudflare Web Analytics (no consent banner needed). In Cloudflare: Analytics &amp; Logs → Web Analytics → Add a site, then copy the token from the snippet.</p>
      <label>Web Analytics token <span class="hint">32 letters and numbers, or blank to switch off</span><input name="cf_beacon_token" value="${s.cf_beacon_token}" pattern="[a-f0-9]{32}" ${dis}></label>
      <p class="muted small">What people search for on the website is on the <a href="#/">dashboard</a>.</p>
    </section>
  </div>
  ${owner ? h`<div class="row" style="margin-top:1rem"><button class="btn" type="submit">Save settings</button></div>` : ''}
  </form>

  <div class="two-col" style="margin-top:1.6rem">
    ${owner ? h`<section class="panel">
      <h2>Staff logins</h2>
      <table class="list"><tbody>${users.users.map((u) => h`<tr><td><strong>${u.name}</strong><div class="muted small">${u.username}</div></td>
        <td><span class="pill ${u.role === 'owner' ? 'pill-quoted' : 'pill-off'}">${u.role}</span></td><td class="muted small">since ${when(u.created_at)}</td>
        <td class="num">${u.id !== ctx.state.user.id ? h`<button class="btn btn-danger btn-sm" data-rmuser="${u.id}" data-name="${u.name}" type="button">Remove</button>` : ''}</td></tr>`)}</tbody></table>
      <form id="uform" style="margin-top:1rem"><h3>Add a login</h3>
        <div class="grid grid-2"><label>Name<input name="name" required></label><label>Username<input name="username" required autocomplete="off"></label>
        <label>Temporary password <span class="hint">10+ characters</span><input name="password" type="password" minlength="10" required autocomplete="new-password"></label>
        <label>Role<select name="role"><option value="staff">Staff — stock &amp; enquiries</option><option value="owner">Owner — everything</option></select></label></div>
        <button class="btn btn-light" type="submit">Add login</button></form>
    </section>` : ''}
    <form class="panel" id="pwform"><h2>Change my password</h2>
      <label>Current password<input name="current" type="password" required autocomplete="current-password"></label>
      <label>New password <span class="hint">10+ characters</span><input name="next" type="password" minlength="10" required autocomplete="new-password"></label>
      <button class="btn btn-light" type="submit">Change password</button></form>
  </div>`);

  const sform = view.querySelector('#sform');
  sform.onsubmit = (e) => {
    e.preventDefault();
    const hoursOut = Object.fromEntries(DAYS.map(([k]) => [k, sform.querySelector(`[data-open=${k}]`).checked
      ? [sform.querySelector(`[data-from=${k}]`).value, sform.querySelector(`[data-to=${k}]`).value] : null]));
    const f = formData(sform);
    const toCents = (v) => (v === '' || v == null ? '' : String(Math.round(Number(v) * 100)));
    const body = {
      ...f, show_prices: sform.show_prices.checked ? '1' : '0', orders_enabled: sform.orders_enabled.checked ? '1' : '0',
      hours: JSON.stringify(hoursOut), delivery_cents: toCents(f.delivery_rands), free_delivery_over_cents: toCents(f.free_rands),
    };
    delete body.delivery_rands; delete body.free_rands;
    busy(sform.querySelector('[type=submit]'), async () => { await api('/settings', { method: 'PUT', body }); toast('Settings saved'); });
  };
  const uform = view.querySelector('#uform');
  uform?.addEventListener('submit', (e) => {
    e.preventDefault();
    busy(uform.querySelector('button'), async () => { await api('/users', { method: 'POST', body: formData(uform) }); toast('Login added'); settingsView(view, ctx); });
  });
  view.querySelectorAll('[data-rmuser]').forEach((b) => {
    b.onclick = async () => {
      if (!(await confirmDialog(`Remove ${b.dataset.name}'s login?`, 'Remove'))) return;
      busy(b, async () => { await api(`/users/${b.dataset.rmuser}`, { method: 'DELETE' }); settingsView(view, ctx); });
    };
  });
  const pw = view.querySelector('#pwform');
  pw.onsubmit = (e) => {
    e.preventDefault();
    busy(pw.querySelector('button'), async () => { await api('/password', { method: 'POST', body: formData(pw) }); toast('Password changed'); pw.reset(); });
  };
}

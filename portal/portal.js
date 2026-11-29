/* K & H staff portal — hash-routed single page app, no build step. */
import { h, api, toast, busy } from './js/ui.js';
import { dashboardView } from './js/dashboard.js';
import { stockListView, productEditView } from './js/stock.js';
import { enquiriesView, enquiryView } from './js/enquiries.js';
import { instagramView } from './js/instagram.js';
import { settingsView } from './js/settings.js';
import { ordersView, orderView } from './js/orders.js';
import { makersView, alertsView, reviewsView } from './js/community.js';

const app = document.getElementById('app');
const state = { user: null, newEnquiries: 0 };

const ROUTES = [
  [/^\/?$/, () => dashboardView],
  [/^\/stock$/, () => stockListView],
  [/^\/stock\/(new|\d+)$/, () => productEditView],
  [/^\/enquiries$/, () => enquiriesView],
  [/^\/enquiries\/(\d+)$/, () => enquiryView],
  [/^\/instagram$/, () => instagramView],
  [/^\/orders$/, () => ordersView],
  [/^\/orders\/(\d+)$/, () => orderView],
  [/^\/makers$/, () => makersView],
  [/^\/alerts$/, () => alertsView],
  [/^\/reviews$/, () => reviewsView],
  [/^\/settings$/, () => settingsView],
];

const NAV = [
  ['/', 'Dashboard'], ['/enquiries', 'Enquiries'], ['/orders', 'Online orders'], ['/stock', 'Stock & catalogue'],
  ['/alerts', 'Customer alerts'], ['/makers', 'Makers directory'], ['/reviews', 'Reviews'], ['/instagram', 'Instagram'], ['/settings', 'Settings'],
];

function shell() {
  const path = location.hash.slice(1).split('?')[0] || '/';
  const section = `/${path.split('/')[1] || ''}`;
  app.innerHTML = String(h`<div class="shell">
    <aside class="side" id="side">
      <a class="brand" href="#/">K<i>&amp;</i>H<small>Staff portal</small></a>
      <nav>${NAV.map(([href, label]) => h`<a href="#${href}" class="${section === href ? 'on' : ''}">${label}
        ${href === '/enquiries' && state.newEnquiries ? h`<span class="badge">${state.newEnquiries}</span>` : ''}</a>`)}</nav>
      <div class="side-foot">
        <span>Signed in as <strong>${state.user.name}</strong></span>
        <a href="/" target="_blank" rel="noopener">View website ↗</a>
        <button type="button" id="logout">Sign out</button>
      </div>
    </aside>
    <main class="main" id="view"><div class="muted">Loading…</div></main>
  </div>`);
  document.getElementById('logout').onclick = async () => { await api('/logout', { method: 'POST' }).catch(() => {}); location.hash = ''; boot(); };
  return document.getElementById('view');
}

async function route() {
  if (!state.user) return;
  const path = location.hash.slice(1).split('?')[0] || '/';
  const match = ROUTES.find(([re]) => re.test(path));
  const view = shell();
  if (!match) { view.innerHTML = String(h`<h1>Not found</h1><p><a href="#/">Back to dashboard</a></p>`); return; }
  const params = path.match(match[0]).slice(1);
  try {
    await match[1]()(view, { params, state, refreshBadge });
  } catch (err) {
    view.innerHTML = String(h`<div class="notice err">${err.message}</div>`);
  }
  window.scrollTo(0, 0);
}

async function refreshBadge() {
  try {
    const d = await api('/dashboard');
    state.newEnquiries = d.newEnquiries;
    const link = document.querySelector('.side nav a[href="#/enquiries"]');
    if (link) link.innerHTML = String(h`Enquiries ${d.newEnquiries ? h`<span class="badge">${d.newEnquiries}</span>` : ''}`);
  } catch { /* badge is cosmetic */ }
}

function loginView() {
  app.innerHTML = String(h`<div class="login"><form id="login" autocomplete="on">
    <div class="brand">K<i>&amp;</i>H</div>
    <p class="muted" style="margin:.4rem 0 1.4rem">Staff portal — stock, enquiries &amp; Instagram</p>
    <label>Username<input name="username" autocomplete="username" required autofocus></label>
    <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn" type="submit">Sign in</button>
    <p class="err-text" id="login-err"></p>
  </form></div>`);
  const form = document.getElementById('login');
  form.onsubmit = (e) => {
    e.preventDefault();
    busy(form.querySelector('button'), async () => {
      try {
        const { user } = await api('/login', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
        state.user = user;
        await refreshBadge();
        route();
      } catch (err) { document.getElementById('login-err').textContent = err.message; }
    });
  };
}

async function boot() {
  try {
    const { user } = await api('/me');
    state.user = user;
    await refreshBadge();
    route();
  } catch {
    state.user = null;
    loginView();
  }
}

window.addEventListener('hashchange', route);
window.addEventListener('kh:signed-out', () => { state.user = null; toast('Your session ended — please sign in again.', true); loginView(); });
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-menu]')) document.getElementById('side')?.classList.toggle('open');
  else if (e.target.closest('.side nav a')) document.getElementById('side')?.classList.remove('open');
});
boot();

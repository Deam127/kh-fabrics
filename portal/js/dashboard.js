import { h, api, rand, qtyFmt, when, STATUS_LABEL, TYPE_LABEL, UNIT_SHORT } from './ui.js';

export const menuButton = h`<button class="btn btn-light btn-sm menu-btn" data-menu type="button">☰ Menu</button>`;

export async function dashboardView(view, { state }) {
  const [d, searches] = await Promise.all([api('/dashboard'), api('/searches').catch(() => null)]);
  const ig = d.instagram;
  const hour = Number(new Intl.DateTimeFormat('en-ZA', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Africa/Johannesburg' }).format(new Date()));
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>${greet}, ${state.user.name.split(' ')[0]}</h1>
    <p class="muted" style="margin:.3rem 0 0">Here’s what’s happening at K &amp; H today.</p></div>
    <div class="row"><a class="btn" href="#/stock/new">+ Add product</a><a class="btn btn-light" href="/" target="_blank" rel="noopener">View website ↗</a></div></div>

  ${d.flaggedOrders ? h`<div class="notice err" style="margin-bottom:1rem"><strong>${d.flaggedOrders} order${d.flaggedOrders > 1 ? 's need' : ' needs'} attention</strong> (payment or stock issue). <a href="#/orders?status=all">Open orders →</a></div>` : ''}
  <div class="grid grid-4">
    <a class="kpi ${d.newEnquiries ? 'alert' : ''}" href="#/enquiries?status=new"><span>New enquiries</span><strong>${d.newEnquiries}</strong></a>
    <a class="kpi" href="#/enquiries?status=open"><span>Open enquiries</span><strong>${d.openEnquiries}</strong></a>
    <a class="kpi ${d.lowStock ? 'alert' : ''}" href="#/stock?filter=low"><span>Low / out of stock</span><strong>${d.lowStock}</strong></a>
    <a class="kpi" href="#/stock"><span>Products on website</span><strong>${d.products}</strong></a>
  </div>
  <div class="grid grid-4" style="margin-top:1.2rem">
    <a class="kpi ${d.paidOrders ? 'alert' : ''}" href="#/orders?status=paid"><span>Orders to prepare</span><strong>${d.ordersEnabled ? d.paidOrders : '—'}</strong></a>
    <a class="kpi" href="#/orders"><span>Open orders</span><strong>${d.ordersEnabled ? d.openOrders : 'Off'}</strong></a>
    <a class="kpi ${d.restockReady ? 'alert' : ''}" href="#/alerts"><span>Back-in-stock alerts ready</span><strong>${d.restockReady}</strong></a>
    <a class="kpi" href="#/alerts"><span>New-stock subscribers</span><strong>${d.subscribers}</strong></a>
  </div>

  <div class="two-col" style="margin-top:1.2rem">
    <section class="panel">
      <div class="row" style="justify-content:space-between"><h2>Latest enquiries</h2><a href="#/enquiries">All enquiries →</a></div>
      ${d.recentEnquiries.length ? h`<table class="list"><tbody>${d.recentEnquiries.map((e) => h`
        <tr class="click" data-href="#/enquiries/${e.id}"><td><strong>${e.name}</strong><div class="muted small">${TYPE_LABEL[e.type]}${e.product_name ? ` · ${e.product_name}` : ''}</div></td>
        <td><span class="pill pill-${e.status}">${STATUS_LABEL[e.status]}</span></td><td class="num muted small">${when(e.created_at)}</td></tr>`)}</tbody></table>`
    : h`<div class="empty">No enquiries yet. They’ll appear here the moment someone uses a form on the website.</div>`}
    </section>
    <div>
      <section class="panel">
        <div class="row" style="justify-content:space-between"><h2>Reorder soon</h2><a href="#/stock?filter=low">View →</a></div>
        ${d.lowStockItems.length ? h`<table class="list"><tbody>${d.lowStockItems.map((p) => h`
          <tr class="click" data-href="#/stock/${p.id}"><td>${p.name}</td>
          <td class="num"><span class="pill pill-low">${qtyFmt(p.qty)} ${UNIT_SHORT[p.unit]}</span></td></tr>`)}</tbody></table>`
    : h`<p class="muted">Nothing below its reorder level. 👍</p>`}
        <p class="muted small" style="margin:.8rem 0 0">Stock value at selling price: <strong>${rand(d.stockValueCents)}</strong></p>
      </section>
      <section class="panel">
        <div class="row" style="justify-content:space-between"><h2>Instagram</h2><a href="#/instagram">Manage →</a></div>
        ${ig.connected
    ? h`<p><span class="pill pill-ok">Connected</span> @${ig.username} · ${ig.postCount} posts · synced ${when(ig.lastSync) || 'never'}</p>
          ${ig.error ? h`<div class="notice err">Last sync failed: ${ig.error}</div>` : ''}`
    : h`<p class="muted">Not connected yet. Connect once and new posts appear on the website automatically.</p><a class="btn btn-sm" href="#/instagram">Connect Instagram</a>`}
      </section>
    </div>
  </div>
  ${searches ? searchPanel(searches, state.user.role === 'owner') : ''}`);
  view.querySelector('[data-clear-searches]')?.addEventListener('click', async () => {
    if (!window.confirm('Clear the search history?')) return;
    await api('/searches', { method: 'DELETE' });
    dashboardView(view, { state });
  });
  view.querySelectorAll('tr[data-href]').forEach((tr) => { tr.onclick = () => { location.hash = tr.dataset.href; }; });
}

/** What customers typed into the website search, especially searches that found nothing (stock to consider). */
function searchPanel({ missed, top, days }, owner) {
  const enc = encodeURIComponent;
  return h`<div class="two-col" style="margin-top:1.2rem">
    <section class="panel">
      <h2>Searched for, but not found</h2>
      <p class="muted small" style="margin-top:0">Last ${days} days. Worth stocking, listing or adding to a product description.</p>
      ${missed.length ? h`<table class="list"><tbody>${missed.map((m) => h`<tr><td><a href="/catalogue?q=${enc(m.term)}" target="_blank" rel="noopener">${m.term}</a></td>
        <td class="num">${m.searches}×</td><td class="num muted small">${when(m.last_at)}</td></tr>`)}</tbody></table>`
    : h`<p class="muted">Nothing yet. Every search on the website found something.</p>`}
    </section>
    <section class="panel">
      <div class="row" style="justify-content:space-between"><h2>Most searched</h2>${owner ? h`<button class="btn btn-light btn-sm" type="button" data-clear-searches>Clear history</button>` : ''}</div>
      ${top.length ? h`<table class="list"><tbody>${top.map((t) => h`<tr><td><a href="/catalogue?q=${enc(t.term)}" target="_blank" rel="noopener">${t.term}</a></td>
        <td class="num">${t.searches}×</td><td class="num muted small">${t.results ? `${t.results} found` : h`<span class="pill pill-low">none found</span>`}</td></tr>`)}</tbody></table>`
    : h`<p class="muted">No searches yet.</p>`}
    </section>
  </div>`;
}

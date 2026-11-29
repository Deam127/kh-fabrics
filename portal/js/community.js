/* Portal screens: maker directory, customer alerts and reviews. */
import { h, api, toast, busy, when, formData, confirmDialog } from './ui.js';
import { menuButton } from './dashboard.js';

/* ------------------------------------------------------------------ makers */
export async function makersView(view, ctx) {
  const { makers } = await api('/makers');
  const owner = ctx.state.user.role === 'owner';
  const editing = new URLSearchParams(location.hash.split('?')[1] || '').get('edit');
  const m = makers.find((x) => String(x.id) === editing) || {};
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Find-a-seamstress directory</h1>
    <p class="muted" style="margin:.3rem 0 0">Makers who apply on the website arrive as enquiries. Open one and tap “Add to directory”. Only published makers show on <a href="/makers" target="_blank" rel="noopener">/makers</a>.</p></div></div>
  <div class="two-col">
    <div class="table-wrap">${makers.length ? h`<table class="list"><tbody>${makers.map((x) => h`<tr class="click" data-edit="${x.id}">
      <td><strong>${x.business || x.name}</strong><div class="muted small">${x.services}</div></td><td class="muted small">${x.area}</td>
      <td>${x.is_published ? h`<span class="pill pill-ok">Published</span>` : h`<span class="pill pill-off">Hidden</span>`}</td></tr>`)}</tbody></table>`
    : h`<div class="empty">No makers yet.</div>`}</div>
    <form class="panel" id="mform"><h2>${m.id ? `Edit ${m.name}` : 'Add a maker'}</h2>
      <div class="grid grid-2">
        <label>Name<input name="name" value="${m.name || ''}" required></label><label>Business name<input name="business" value="${m.business || ''}"></label>
        <label>Phone<input name="phone" value="${m.phone || ''}"></label><label>WhatsApp<input name="whatsapp" value="${m.whatsapp || ''}"></label>
        <label>Email<input name="email" value="${m.email || ''}"></label><label>Instagram<input name="instagram" value="${m.instagram || ''}"></label>
      </div>
      <label>Services <span class="hint">Comma separated, e.g. Dressmaking, Alterations</span><input name="services" value="${m.services || ''}"></label>
      <label>Area<input name="area" value="${m.area || ''}"></label>
      <label>About <span class="hint">Shown on the website</span><textarea name="about" rows="3" maxlength="600">${m.about || ''}</textarea></label>
      <label class="check"><input type="checkbox" name="is_published" ${m.is_published ? 'checked' : ''}> Publish on the website <span class="hint">&nbsp;Confirm with the maker first.</span></label>
      <div class="row"><button class="btn" type="submit">${m.id ? 'Save' : 'Add maker'}</button>
        ${m.id ? h`<a class="btn btn-light" href="#/makers">New</a>${owner ? h`<button class="btn btn-danger" type="button" id="mdel">Delete</button>` : ''}` : ''}</div>
    </form>
  </div>`);
  view.querySelectorAll('[data-edit]').forEach((tr) => { tr.onclick = () => { location.hash = `#/makers?edit=${tr.dataset.edit}`; }; });
  const form = view.querySelector('#mform');
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = { ...formData(form), is_published: form.is_published.checked };
    busy(form.querySelector('[type=submit]'), async () => {
      if (m.id) await api(`/makers/${m.id}`, { method: 'PUT', body }); else await api('/makers', { method: 'POST', body });
      toast('Saved'); location.hash = '#/makers'; makersView(view, ctx);
    });
  };
  view.querySelector('#mdel')?.addEventListener('click', async () => {
    if (!(await confirmDialog(`Remove ${m.name} from the directory?`, 'Remove'))) return;
    busy(null, async () => { await api(`/makers/${m.id}`, { method: 'DELETE' }); location.hash = '#/makers'; });
  });
}

/* ------------------------------------------------------------------ alerts */
export async function alertsView(view, ctx) {
  const a = await api('/alerts');
  const owner = ctx.state.user.role === 'owner';
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Customer alerts</h1>
    <p class="muted" style="margin:.3rem 0 0">People who asked to hear about new stock, or about a sold-out fabric coming back. Everyone here opted in.</p></div>
    ${owner ? h`<button class="btn btn-light" id="csv" type="button">Export list (CSV)</button>` : ''}</div>
  <div class="grid grid-3">
    <div class="kpi"><span>New-stock subscribers</span><strong>${a.newsSubscribers}</strong></div>
    <div class="kpi"><span>by email</span><strong>${a.emailSubscribers}</strong></div>
    <div class="kpi"><span>by WhatsApp</span><strong>${a.whatsappSubscribers}</strong></div>
  </div>
  ${a.emailEnabled ? '' : h`<div class="notice" style="margin-top:1rem">Email sending isn’t set up on the server yet, so you’ll get WhatsApp links and copy-ready text instead.</div>`}
  <div class="two-col" style="margin-top:1.2rem">
    <section class="panel"><h2>Waiting for restocks</h2>
      ${a.restock.length ? h`<table class="list"><tbody>${a.restock.map((r) => h`<tr><td><strong>${r.name}</strong><div class="muted small">${r.waiting} waiting · ${r.qty > 0 ? `${r.qty} in stock` : 'still out of stock'}</div></td>
        <td class="num">${r.qty > 0 ? h`<button class="btn btn-sm" data-restock="${r.id}" type="button">Tell them it’s back</button>` : ''}</td></tr>`)}</tbody></table>`
    : h`<p class="muted">Nobody is waiting right now.</p>`}
      <div id="wa-out"></div>
    </section>
    <section class="panel"><h2>Send a “just landed” update</h2>
      ${owner ? h`<form id="nform">
        <label>Intro<textarea name="intro" rows="2" maxlength="600">New fabric has just landed at K &amp; H Fabrics!</textarea></label>
        <p class="small" style="font-weight:700;margin:.2rem 0 .5rem">Products to feature ${a.lastNewsAt ? h`<span class="muted">(added since last update ${when(a.lastNewsAt)})</span>` : ''}</p>
        ${a.fresh.length ? a.fresh.map((p) => h`<label class="check"><input type="checkbox" name="p" value="${p.id}" checked> ${p.name}</label>`) : h`<p class="muted">No new products since the last update.</p>`}
        <label class="check"><input type="checkbox" name="send_email" ${a.emailEnabled ? 'checked' : 'disabled'}> Email ${a.emailSubscribers} subscribers now</label>
        <button class="btn" type="submit">Prepare update</button></form><div id="news-out"></div>` : h`<p class="muted">The owner sends updates.</p>`}
    </section>
  </div>`);
  view.querySelector('#csv')?.addEventListener('click', async () => {
    const res = await fetch('/portal/api/subscribers.csv', { headers: { 'X-KH-Portal': '1' } });
    const url = URL.createObjectURL(await res.blob());
    Object.assign(document.createElement('a'), { href: url, download: 'kh-subscribers.csv' }).click();
  });
  view.querySelectorAll('[data-restock]').forEach((b) => {
    b.onclick = () => busy(b, async () => {
      const r = await api(`/alerts/restock/${b.dataset.restock}`, { method: 'POST' });
      toast(`${r.emailed} emailed`);
      view.querySelector('#wa-out').innerHTML = String(r.whatsapp.length ? h`<h3 style="margin-top:1rem">Send on WhatsApp</h3>
        ${r.whatsapp.map((u, i) => h`<a class="btn btn-sm btn-light" style="margin:0 .3rem .3rem 0" href="${u}" target="_blank" rel="noopener">Customer ${i + 1}</a>`)}` : '');
    });
  });
  const nform = view.querySelector('#nform');
  nform?.addEventListener('submit', (e) => {
    e.preventDefault();
    const product_ids = [...nform.querySelectorAll('[name=p]:checked')].map((c) => Number(c.value));
    busy(nform.querySelector('button'), async () => {
      const r = await api('/alerts/news', { method: 'POST', body: { intro: nform.intro.value, product_ids, send_email: nform.send_email.checked } });
      view.querySelector('#news-out').innerHTML = String(h`<div class="notice" style="margin-top:1rem">${r.emailed} emails sent.</div>
        <label>WhatsApp message (copy into a broadcast list)<textarea rows="6" readonly>${r.whatsappText}</textarea></label>
        <p class="muted small">${r.whatsappNumbers.length} WhatsApp subscribers: ${r.whatsappNumbers.join(', ')}</p>`);
    });
  });
}

/* ----------------------------------------------------------------- reviews */
export async function reviewsView(view, ctx) {
  const { reviews, googleSync } = await api('/reviews');
  const owner = ctx.state.user.role === 'owner';
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Reviews</h1>
    <p class="muted" style="margin:.3rem 0 0">Published reviews appear on the home page. Only add genuine reviews, and copy them word for word.</p></div>
    ${owner && googleSync ? h`<button class="btn" id="gsync" type="button">Import from Google</button>` : ''}</div>
  <div class="two-col">
    <div>${reviews.length ? reviews.map((r) => h`<div class="panel"><div class="row" style="justify-content:space-between">
      <strong>${r.author} · ${'★'.repeat(r.rating)}</strong><span class="muted small">${r.source}${r.reviewed_on ? ` · ${r.reviewed_on}` : ''}</span></div>
      <p>${r.body}</p><div class="row"><button class="btn btn-sm btn-light" data-pub="${r.id}" data-on="${r.is_published ? '0' : '1'}" type="button">${r.is_published ? 'Hide' : 'Publish'}</button>
      ${owner ? h`<button class="btn btn-sm btn-danger" data-del="${r.id}" type="button">Delete</button>` : ''}</div></div>`)
    : h`<div class="panel empty">No reviews yet. ${googleSync ? 'Import them from Google, or add one.' : 'Add your Google reviews here.'}</div>`}</div>
    <form class="panel" id="rform"><h2>Add a review</h2>
      <div class="grid grid-2"><label>Customer name<input name="author" required></label>
        <label>Stars<select name="rating">${[5, 4, 3, 2, 1].map((n) => h`<option value="${n}">${'★'.repeat(n)}</option>`)}</select></label>
        <label>Source<select name="source"><option value="google">Google</option><option value="facebook">Facebook</option><option value="in-store">In store (with permission)</option></select></label>
        <label>Date<input name="reviewed_on" type="date"></label></div>
      <label>Review text<textarea name="body" rows="4" required></textarea></label>
      <label>Link to review (optional)<input name="source_url" placeholder="https://"></label>
      <button class="btn" type="submit">Add review</button></form>
  </div>`);
  const reload = () => reviewsView(view, ctx);
  view.querySelector('#gsync')?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const r = await api('/reviews/sync-google', { method: 'POST' }); toast(`Imported ${r.imported} reviews`); reload();
  }));
  view.querySelectorAll('[data-pub]').forEach((b) => { b.onclick = () => busy(b, async () => { await api(`/reviews/${b.dataset.pub}`, { method: 'PATCH', body: { is_published: b.dataset.on === '1' } }); reload(); }); });
  view.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = async () => { if (await confirmDialog('Delete this review?')) busy(b, async () => { await api(`/reviews/${b.dataset.del}`, { method: 'DELETE' }); reload(); }); };
  });
  const form = view.querySelector('#rform');
  form.onsubmit = (e) => { e.preventDefault(); busy(form.querySelector('button'), async () => { await api('/reviews', { method: 'POST', body: formData(form) }); toast('Review added'); reload(); }); };
}

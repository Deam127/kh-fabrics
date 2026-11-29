import { h, api, toast, busy, when } from './ui.js';
import { menuButton } from './dashboard.js';

export async function instagramView(view, ctx) {
  const { status: s, posts } = await api('/instagram');
  const owner = ctx.state.user.role === 'owner';
  const reload = () => instagramView(view, ctx);

  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Instagram</h1>
    <p class="muted" style="margin:.3rem 0 0">Post on Instagram as usual — new posts appear on the website automatically within 30 minutes.</p></div>
    ${s.connected ? h`<div class="row"><button class="btn" id="sync" type="button">Sync now</button>
      ${owner ? h`<button class="btn btn-light" id="disconnect" type="button">Disconnect</button>` : ''}</div>` : ''}</div>

  ${s.connected ? h`
    <div class="panel" style="margin-bottom:1.2rem">
      <span class="pill pill-ok">Connected</span> <strong>@${s.username}</strong>
      <span class="muted"> · last synced ${when(s.lastSync) || 'never'} · access renews automatically (current key valid until ${s.tokenExpires ? new Date(s.tokenExpires).toLocaleDateString('en-ZA') : '—'})</span>
      ${s.error ? h`<div class="notice err" style="margin:1rem 0 0">Last sync failed: ${s.error}</div>` : ''}
    </div>
    <p class="muted small">Hide anything you don’t want on the website. <strong>Add to catalogue</strong> copies the photo and caption into a new hidden product so you can price it and publish it.</p>
    ${posts.length ? h`<div class="ig-grid">${posts.map((p) => h`
      <div class="ig-card ${p.hidden ? 'hidden' : ''}">
        <a href="${p.permalink}" target="_blank" rel="noopener"><img src="${p.media_type === 'VIDEO' ? p.thumbnail_url : p.media_url}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>
        <div class="cap">${p.caption || h`<em>No caption</em>`}</div>
        <div class="row">
          <button class="btn btn-light btn-sm" data-toggle="${p.id}" data-hidden="${p.hidden ? '1' : '0'}" type="button">${p.hidden ? 'Show on site' : 'Hide'}</button>
          <button class="btn btn-sm" data-product="${p.id}" type="button">Add to catalogue</button>
        </div>
      </div>`)}</div>` : h`<div class="panel empty">No posts yet — press “Sync now”.</div>`}`
    : connectPanel(owner)}`);

  view.querySelector('#sync')?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    const r = await api('/instagram/sync', { method: 'POST' });
    toast(`Synced ${r.synced} posts`);
    reload();
  }));
  view.querySelector('#disconnect')?.addEventListener('click', (e) => busy(e.currentTarget, async () => {
    await api('/instagram/disconnect', { method: 'POST' });
    toast('Disconnected');
    reload();
  }));
  view.querySelectorAll('[data-toggle]').forEach((b) => {
    b.onclick = () => busy(b, async () => {
      await api(`/instagram/${b.dataset.toggle}`, { method: 'PATCH', body: { hidden: b.dataset.hidden !== '1' } });
      reload();
    });
  });
  view.querySelectorAll('[data-product]').forEach((b) => {
    b.onclick = () => busy(b, async () => {
      const { id } = await api(`/instagram/${b.dataset.product}/to-product`, { method: 'POST' });
      toast('Draft product created — add a price and publish it');
      location.hash = `#/stock/${id}`;
    });
  });
  const form = view.querySelector('#connect');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    busy(form.querySelector('button'), async () => {
      await api('/instagram/connect', { method: 'POST', body: { token: form.token.value } });
      toast('Instagram connected');
      reload();
    });
  });
}

function connectPanel(owner) {
  return h`<div class="two-col">
    <section class="panel">
      <h2>Connect your Instagram (one-time, ~10 minutes)</h2>
      <p class="muted">The account must be an Instagram <strong>Business</strong> or <strong>Creator</strong> account (free — Settings › Account type and tools).</p>
      <ol class="steps-guide">
        <li>Go to <a href="https://developers.facebook.com/apps" target="_blank" rel="noopener">developers.facebook.com/apps</a>, sign in, and choose <strong>Create app</strong> › use case <strong>“Manage messaging &amp; content on Instagram”</strong>.</li>
        <li>In the app, open <strong>Instagram › API setup with Instagram login</strong>.</li>
        <li>Under <strong>Generate access tokens</strong>, click <strong>Add account</strong> and log in as <strong>@kandhfabrics</strong>.</li>
        <li>Click <strong>Generate token</strong>, copy it, and paste it below.</li>
      </ol>
      <p class="muted small">The website renews this key automatically every few weeks, so you only do this once. Your Instagram password is never stored here.</p>
    </section>
    <section class="panel">
      ${owner ? h`<form id="connect">
        <label>Instagram access token<textarea name="token" rows="5" required placeholder="IGAA…" autocomplete="off" spellcheck="false"></textarea></label>
        <button class="btn" type="submit">Connect</button>
      </form>` : h`<p class="muted">Ask the owner to connect Instagram.</p>`}
    </section>
  </div>`;
}

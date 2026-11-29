import { h, api, toast, busy, rand, qtyFmt, when, UNIT_SHORT, formData, confirmDialog } from './ui.js';
import { menuButton } from './dashboard.js';

const hashQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');

function categoryOptions(categories, selected) {
  return categories.map((c) => h`<option value="${c.id}" ${String(c.id) === String(selected) ? 'selected' : ''}>${c.parent_id ? `   ${c.parent_name} › ${c.name}` : c.name}</option>`);
}

/* ------------------------------------------------------------------ list */
export async function stockListView(view, { state }) {
  const q = hashQuery();
  const filter = q.get('filter') || '';
  const [{ products }, { categories }] = await Promise.all([
    api(`/products?${new URLSearchParams({ filter, q: q.get('q') || '', category: q.get('category') || '' })}`),
    api('/categories'),
  ]);
  const tab = (key, label) => h`<a href="#/stock${key ? `?filter=${key}` : ''}" class="${filter === key ? 'on' : ''}">${label}</a>`;

  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Stock &amp; catalogue</h1>
    <p class="muted" style="margin:.3rem 0 0">Everything here is what customers see on the website. Hidden items stay private.</p></div>
    <div class="row"><a class="btn btn-light" href="/portal/api/stock.csv" id="csv">Export to Excel (CSV)</a><a class="btn" href="#/stock/new">+ Add product</a></div></div>
  <div class="row" style="justify-content:space-between;margin-bottom:1rem">
    <div class="tabs" style="margin:0">${tab('', 'All')}${tab('low', 'Low / out of stock')}${tab('hidden', 'Hidden from website')}</div>
    <form class="row" id="search"><select name="category" style="width:auto;margin:0"><option value="">All categories</option>${categoryOptions(categories, q.get('category'))}</select>
      <input name="q" value="${q.get('q') || ''}" placeholder="Search name, code, colour" style="width:220px;margin:0"><button class="btn btn-light">Search</button></form>
  </div>
  ${products.length ? h`<div class="table-wrap"><table class="list"><thead><tr>
      <th></th><th>Product</th><th>Category</th><th class="num">Price</th><th class="num">On hand</th><th>Website</th><th></th></tr></thead><tbody>
    ${products.map((p) => h`<tr class="click" data-href="#/stock/${p.id}">
      <td style="width:60px">${p.image ? h`<img class="thumb" src="${p.image}" alt="" loading="lazy">` : h`<div class="thumb-empty"></div>`}</td>
      <td><strong>${p.name}</strong>${p.sku ? h`<div class="muted small">${p.sku}</div>` : ''}</td>
      <td class="muted">${p.category_name || '—'}</td>
      <td class="num">${rand(p.price_cents)}</td>
      <td class="num">${p.reorder_level > 0 && p.qty <= p.reorder_level ? h`<span class="pill pill-low">${qtyFmt(p.qty)} ${UNIT_SHORT[p.unit]}</span>` : h`${qtyFmt(p.qty)} ${UNIT_SHORT[p.unit]}`}</td>
      <td>${p.is_active ? h`<span class="pill pill-ok">Live</span>` : h`<span class="pill pill-off">Hidden</span>`}${p.is_featured ? h` <span class="pill pill-quoted">Featured</span>` : ''}</td>
      <td class="num"><button class="btn btn-light btn-sm" data-quick="${p.id}" data-name="${p.name}" data-unit="${p.unit}" type="button">± Stock</button></td>
    </tr>`)}</tbody></table></div>
  <ul class="stock-cards">${products.map((p) => h`<li class="stock-card">
    <a href="#/stock/${p.id}" class="stock-card-main">${p.image ? h`<img class="thumb" src="${p.image}" alt="" loading="lazy">` : h`<div class="thumb-empty"></div>`}
      <span><strong>${p.name}</strong><small class="muted">${p.sku || ''}${p.is_active ? '' : ' · Hidden'}</small></span></a>
    <div class="stock-card-qty">
      <button type="button" class="btn btn-light btn-sm" data-step="-1" data-id="${p.id}" data-unit="${p.unit}" aria-label="Sold or used 1 ${UNIT_SHORT[p.unit]} of ${p.name}">−</button>
      <strong data-qty="${p.id}" class="${p.reorder_level > 0 && p.qty <= p.reorder_level ? 'low' : ''}">${qtyFmt(p.qty)} ${UNIT_SHORT[p.unit]}</strong>
      <button type="button" class="btn btn-light btn-sm" data-step="1" data-id="${p.id}" data-unit="${p.unit}" aria-label="Received 1 ${UNIT_SHORT[p.unit]} of ${p.name}">+</button>
      <button type="button" class="btn btn-light btn-sm" data-quick="${p.id}" data-name="${p.name}" data-unit="${p.unit}">More</button>
    </div></li>`)}</ul>`
    : h`<div class="panel empty">No products match. <a href="#/stock/new">Add one</a>.</div>`}`);

  // The API needs the portal header, so download through fetch rather than a plain link.
  view.querySelector('#csv').onclick = (e) => {
    e.preventDefault();
    busy(e.currentTarget, async () => {
      const res = await fetch('/portal/api/stock.csv', { headers: { 'X-KH-Portal': '1' }, credentials: 'same-origin' });
      if (!res.ok) throw new Error('Export failed.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(await res.blob());
      a.download = `kh-stock-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  };

  view.querySelector('#search').onsubmit = (e) => {
    e.preventDefault();
    const f = formData(e.target);
    location.hash = `#/stock?${new URLSearchParams({ ...(filter && { filter }), ...(f.q && { q: f.q }), ...(f.category && { category: f.category }) })}`;
  };
  view.querySelectorAll('tr[data-href]').forEach((tr) => {
    tr.onclick = (e) => { if (!e.target.closest('button')) location.hash = tr.dataset.href; };
  });
  // Phone cards: one tap = sold/received one metre or item (recorded in the ledger like any other movement).
  view.querySelectorAll('[data-step]').forEach((b) => {
    b.onclick = () => busy(b, async () => {
      const up = b.dataset.step === '1';
      const r = await api(`/products/${b.dataset.id}/stock`, { method: 'POST', body: { reason: up ? 'receive' : 'sale', amount: 1, note: 'Quick +/− on phone' } });
      const el = view.querySelector(`[data-qty="${b.dataset.id}"]`);
      el.textContent = `${qtyFmt(r.qty)} ${UNIT_SHORT[b.dataset.unit] || ''}`;
      toast(`${up ? 'Added' : 'Took off'} 1 — ${qtyFmt(r.qty)} ${UNIT_SHORT[b.dataset.unit] || ''} on hand`);
    });
  });
  view.querySelectorAll('[data-quick]').forEach((b) => {
    b.onclick = () => stockDialog({ id: b.dataset.quick, name: b.dataset.name, unit: b.dataset.unit }, () => stockListView(view, { state }));
  });
}

/* ---------------------------------------------------- stock movement dialog */
function stockDialog(product, onDone) {
  const dlg = document.createElement('dialog');
  dlg.innerHTML = String(h`<form method="dialog" id="mv">
    <h2 style="margin-top:0">${product.name}</h2>
    <label>What happened?<select name="reason">
      <option value="receive">Received stock (add)</option><option value="sale">Sold / used (subtract)</option><option value="adjust">Stock count (set exact amount)</option></select></label>
    <label>Quantity (${UNIT_SHORT[product.unit] || product.unit})<input name="amount" type="number" step="0.01" min="0" required autofocus></label>
    <label>Note <span class="hint">Optional — e.g. supplier invoice, customer name</span><input name="note" maxlength="200"></label>
    <div class="row" style="justify-content:flex-end"><button type="button" class="btn btn-light" value="cancel">Cancel</button><button class="btn" type="submit">Save</button></div>
  </form>`);
  document.body.append(dlg);
  dlg.showModal();
  const form = dlg.querySelector('form');
  dlg.querySelector('[value=cancel]').onclick = () => { dlg.close(); dlg.remove(); };
  dlg.addEventListener('cancel', () => dlg.remove());
  form.onsubmit = (e) => {
    e.preventDefault();
    busy(form.querySelector('[type=submit]'), async () => {
      const r = await api(`/products/${product.id}/stock`, { method: 'POST', body: formData(form) });
      toast(`Saved — ${qtyFmt(r.qty)} ${UNIT_SHORT[product.unit] || ''} on hand`);
      dlg.close(); dlg.remove(); onDone();
    });
  };
}

/* ------------------------------------------------------------- edit form */
export async function productEditView(view, ctx) {
  const isNew = ctx.params[0] === 'new';
  const [{ categories }, detail] = await Promise.all([
    api('/categories'), isNew ? Promise.resolve({ product: null, movements: [], images: [] }) : api(`/products/${ctx.params[0]}`),
  ]);
  const p = detail.product || { unit: 'metre', is_active: 1, qty: 0, reorder_level: 0 };
  const owner = ctx.state.user.role === 'owner';
  const val = (k) => p[k] ?? '';

  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<p class="muted" style="margin:0"><a href="#/stock">← Stock &amp; catalogue</a></p>
    <h1>${isNew ? 'Add a product' : p.name}</h1></div>
    ${!isNew ? h`<div class="row">${p.is_active ? h`<a class="btn btn-light" href="/catalogue/${p.slug}" target="_blank" rel="noopener">View on website ↗</a>` : ''}
      ${owner ? h`<button class="btn btn-danger" id="del" type="button">Delete</button>` : ''}</div>` : ''}</div>
  <div class="two-col">
    <form class="panel" id="pform">
      <div class="grid grid-2">
        <label>Name<input name="name" value="${val('name')}" required maxlength="120" placeholder="e.g. TRS Jacquard"></label>
        <label>Category<select name="category_id"><option value="">— None —</option>${categoryOptions(categories, p.category_id)}</select></label>
      </div>
      <label>Description <span class="hint">Shown on the website. Leave a blank line between paragraphs.</span>
        <textarea name="description" rows="5" maxlength="5000">${val('description')}</textarea></label>
      <div class="grid grid-3">
        <label>Composition<input name="composition" value="${val('composition')}" placeholder="e.g. 100% viscose"></label>
        <label>Colour(s)<input name="colour" value="${val('colour')}" placeholder="e.g. Navy, Ivory"></label>
        <label>Width (cm)<input name="width_cm" type="number" min="0" value="${val('width_cm')}"></label>
      </div>
      <div class="grid grid-3">
        <label>Sold by<select name="unit">${['metre', 'each', 'roll', 'set', 'pack'].map((u) => h`<option ${p.unit === u ? 'selected' : ''}>${u}</option>`)}</select></label>
        <label>Price (R) <span class="hint">Blank = “price on request”</span><input name="price" type="number" step="0.01" min="0" value="${p.price_cents == null ? '' : (p.price_cents / 100).toFixed(2)}"></label>
        <label>Code / SKU<input name="sku" value="${val('sku')}" maxlength="40"></label>
      </div>
      <div class="grid grid-3">
        ${isNew ? h`<label>Opening stock<input name="qty" type="number" step="0.01" min="0" value="0"></label>` : ''}
        <label>Reorder when at or below<input name="reorder_level" type="number" step="0.01" min="0" value="${val('reorder_level')}"></label>
      </div>
      <label class="check"><input type="checkbox" name="is_active" ${p.is_active ? 'checked' : ''}> Show on website</label>
      <label class="check"><input type="checkbox" name="is_featured" ${p.is_featured ? 'checked' : ''}> Feature on the home page</label>
      <div class="row"><button class="btn" type="submit">${isNew ? 'Create product' : 'Save changes'}</button>
        ${isNew ? h`<span class="muted small">You can add photos after creating it.</span>` : ''}</div>
    </form>
    <div>${isNew ? '' : h`
      <section class="panel">
        <h2>Photos &amp; swatches</h2>
        <p class="muted small" style="margin-top:0">The first photo is the main one. Add one photo per colour or design — customers can flick through them.
          For patterned fabric, open “Colour name &amp; full-width sample” to add a flat photo and its width: the website then shows a to-scale metre with rulers.</p>
        <div class="gallery-edit" id="gallery">
          ${detail.images.map((im, i) => h`<div class="gimg">${i === 0 ? h`<span class="main-tag">Main</span>` : ''}
            <img src="${im.url}" alt="" loading="lazy">
            <div class="gbar">${i ? h`<button class="btn btn-light btn-sm" data-main="${im.id}" type="button">Make main</button>` : ''}
              <button class="btn btn-danger btn-sm" data-rm="${im.id}" type="button">Remove</button></div>
            <details class="gmore"><summary>${im.label || 'Name & sample'}${im.flat_url && im.flat_cm ? h` <span class="gok" title="Has a full-width sample">✓ sample</span>` : ''}</summary>
              <form class="gform" data-img="${im.id}">
                <label>Colour / design name<input name="label" value="${im.label || ''}" maxlength="60" placeholder="e.g. Emerald &amp; Gold"></label>
                <div class="gflat">${im.flat_url ? h`<img src="${im.flat_url}" alt="Flat sample">` : h`<span class="muted small">No flat photo yet</span>`}
                  <label class="btn btn-light btn-sm">${im.flat_url ? 'Replace' : 'Upload'} flat photo<input type="file" accept="image/jpeg,image/png,image/webp" hidden data-flat-file></label>
                  ${im.flat_url ? h`<button class="btn btn-light btn-sm" type="button" data-flat-clear>Remove</button>` : ''}</div>
                <label>Width shown in the flat photo (cm)<span class="hint">Lay the fabric flat in even light, photograph it straight on, and measure how much fabric fits across the photo.</span>
                  <input name="flat_cm" type="number" min="5" max="1000" step="0.5" value="${im.flat_cm ?? ''}" placeholder="e.g. 50"></label>
                <button class="btn btn-sm" type="submit">Save</button>
              </form>
            </details></div>`)}
          <label class="drop" id="drop">+ Add photos<span class="hint">JPG, PNG or WebP · drag &amp; drop</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden id="file"></label>
        </div>
      </section>
      <section class="panel">
        <div class="row" style="justify-content:space-between"><h2>Stock: ${qtyFmt(p.qty)} ${UNIT_SHORT[p.unit]}</h2>
          <button class="btn btn-sm" id="move" type="button">± Record movement</button></div>
        ${detail.movements.length ? h`<table class="list moves"><tbody>${detail.movements.map((m) => h`<tr>
          <td class="muted">${when(m.created_at)}</td><td>${m.reason}${m.note ? h`<div class="muted small">${m.note}</div>` : ''}</td>
          <td class="num ${m.change >= 0 ? 'plus' : 'minus'}">${m.change >= 0 ? '+' : ''}${qtyFmt(m.change)}</td>
          <td class="num">${qtyFmt(m.balance_after)}</td><td class="muted small">${m.user_name || ''}</td></tr>`)}</tbody></table>`
    : h`<p class="muted">No stock movements yet.</p>`}
      </section>`}
    </div>
  </div>`);

  const form = view.querySelector('#pform');
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = { ...formData(form), is_active: form.is_active.checked, is_featured: form.is_featured.checked };
    busy(form.querySelector('[type=submit]'), async () => {
      if (isNew) {
        const { id } = await api('/products', { method: 'POST', body });
        toast('Product created — now add some photos');
        location.hash = `#/stock/${id}`;
      } else {
        await api(`/products/${p.id}`, { method: 'PUT', body });
        toast('Saved');
        productEditView(view, ctx);
      }
    });
  };
  if (isNew) return;

  const reload = () => productEditView(view, ctx);
  view.querySelector('#move').onclick = () => stockDialog(p, reload);
  view.querySelector('#del')?.addEventListener('click', async () => {
    if (!(await confirmDialog(`Delete “${p.name}” and its stock history? This cannot be undone. Tip: untick “Show on website” to hide it instead.`))) return;
    await busy(null, async () => { await api(`/products/${p.id}`, { method: 'DELETE' }); toast('Deleted'); location.hash = '#/stock'; });
  });
  view.querySelectorAll('[data-rm]').forEach((b) => {
    b.onclick = () => busy(b, async () => { await api(`/products/${p.id}/images/${b.dataset.rm}`, { method: 'DELETE' }); reload(); });
  });
  // Colour name + flat sample per photo
  view.querySelectorAll('form[data-img]').forEach((f) => {
    const imgId = f.dataset.img;
    f.onsubmit = (e) => {
      e.preventDefault();
      busy(f.querySelector('[type=submit]'), async () => {
        await api(`/products/${p.id}/images/${imgId}`, { method: 'PATCH', body: { label: f.label.value, flat_cm: f.flat_cm.value } });
        toast('Saved');
        reload();
      });
    };
    f.querySelector('[data-flat-file]').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      busy(null, async () => {
        const fd = new FormData();
        fd.append('image', await shrink(file));
        const { url } = await api('/upload', { method: 'POST', form: fd });
        await api(`/products/${p.id}/images/${imgId}`, { method: 'PATCH', body: { flat_url: url, ...(f.flat_cm.value && { flat_cm: f.flat_cm.value }) } });
        toast(f.flat_cm.value ? 'Flat photo added' : 'Flat photo added — now enter the width it shows, in cm');
        reload();
      });
    };
    f.querySelector('[data-flat-clear]')?.addEventListener('click', () => busy(null, async () => {
      await api(`/products/${p.id}/images/${imgId}`, { method: 'PATCH', body: { flat_url: '', flat_cm: '' } });
      reload();
    }));
  });

  view.querySelectorAll('[data-main]').forEach((b) => {
    b.onclick = () => busy(b, async () => { await api(`/products/${p.id}/images/${b.dataset.main}`, { method: 'PATCH', body: { main: true } }); reload(); });
  });

  /* Phone photos can be 12–48 MP. Shrink them in the browser first (longest side MAX_SIDE px), so uploads
     are quick on mobile data and the server never has to decode a huge image. */
  const MAX_SIDE = 2400;
  const shrink = async (file) => {
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
      if (scale === 1 && file.size < 1.5e6) { bmp.close(); return file; }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close();
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.88));
      return blob ? new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file;
    } catch { return file; } // older browsers: send as-is, the server still checks the size
  };

  const uploadFiles = async (files) => {
    const list = [...files].filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type));
    if (!list.length) return toast('Please choose JPG, PNG or WebP images.', true);
    toast(`Uploading ${list.length} photo${list.length > 1 ? 's' : ''}…`);
    await busy(null, async () => {
      for (const file of list) {
        const fd = new FormData();
        fd.append('image', await shrink(file));
        const { url } = await api('/upload', { method: 'POST', form: fd });
        await api(`/products/${p.id}/images`, { method: 'POST', body: { url } });
      }
      toast('Photos added');
      reload();
    });
  };
  const drop = view.querySelector('#drop');
  view.querySelector('#file').onchange = (e) => uploadFiles(e.target.files);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); uploadFiles(e.dataTransfer.files); };
}

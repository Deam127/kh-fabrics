/* K & H — swatch tray, cart, checkout and alert sign-ups. Plain script, no build step. */
(() => {
  const MAX_SWATCHES = 5;
  const store = {
    get: (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } },
    set: (k, v) => { localStorage.setItem(k, JSON.stringify(v)); updateCounts(); },
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rand = (c) => `R ${(c / 100).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  function toast(msg, link) {
    let t = document.getElementById('kh-toast');
    if (!t) { t = document.createElement('div'); t.id = 'kh-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.innerHTML = `${esc(msg)}${link ? ` <a href="${esc(link[0])}">${esc(link[1])}</a>` : ''}`;
    t.className = 'show';
    clearTimeout(t.timer);
    t.timer = setTimeout(() => { t.className = ''; }, 4000);
  }

  function updateCounts() {
    const counts = { swatches: store.get('kh_swatches').length, cart: store.get('kh_cart').length, board: store.get('kh_board').length };
    document.querySelectorAll('[data-count]').forEach((el) => {
      const n = counts[el.dataset.count];
      el.textContent = n;
      el.hidden = !n;
    });
  }
  // Arriving on an order page means checkout succeeded: empty the cart.
  if (location.pathname.startsWith('/order/')) localStorage.removeItem('kh_cart');
  updateCounts();

  async function postJson(url, body) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || 'Something went wrong — please try again or WhatsApp us.');
    return data;
  }

  /* ---- Swatch requests ---- */
  const currentDesign = () => {
    const on = document.querySelector('.gallery-thumbs button.on');
    return on ? (on.getAttribute('aria-label') || '').replace(/^Show /, '') : '';
  };
  document.querySelectorAll('[data-swatch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = { ...JSON.parse(btn.dataset.swatch), design: currentDesign() };
      const list = store.get('kh_swatches');
      if (list.some((s) => s.id === item.id && s.design === item.design)) return toast('Already in your swatch list.', ['/kh-fabrics/swatches', 'View list →']);
      if (list.length >= MAX_SWATCHES) return toast(`You can request up to ${MAX_SWATCHES} swatches at a time.`, ['/kh-fabrics/swatches', 'View list →']);
      store.set('kh_swatches', [...list, item]);
      toast(`${item.name} added to your swatch list.`, ['/kh-fabrics/swatches', 'Request now →']);
    });
  });

  const swatchPage = document.querySelector('[data-swatch-page]');
  if (swatchPage) {
    const listEl = swatchPage.querySelector('[data-swatch-list]');
    const render = () => {
      const list = store.get('kh_swatches');
      listEl.innerHTML = list.length ? list.map((s, i) => `<li>${s.image ? `<img src="${esc(s.image)}" alt="">` : '<span class="ph"></span>'}
        <div><a href="/kh-fabrics/catalogue/${esc(s.slug)}">${esc(s.name)}</a>${s.design ? `<small>${esc(s.design)}</small>` : ''}</div>
        <button type="button" data-rm="${i}" aria-label="Remove">×</button></li>`).join('')
        : '<li class="muted">No swatches yet. Open any fabric and tap “Request a swatch”.</li>';
    };
    render();
    listEl.addEventListener('click', (e) => {
      const i = e.target.dataset?.rm;
      if (i === undefined) return;
      store.set('kh_swatches', store.get('kh_swatches').filter((_, j) => j !== Number(i)));
      render();
    });
    const form = swatchPage.querySelector('[data-swatch-form]');
    const addr = form.querySelector('[data-address]');
    form.addEventListener('change', () => { addr.hidden = form.delivery.value !== 'post'; });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true;
      try {
        const data = Object.fromEntries(new FormData(form));
        await postJson('/api/enquiries', { ...data, type: 'swatch', swatches: store.get('kh_swatches').map((s) => ({ product_id: s.id, design: s.design })) });
        store.set('kh_swatches', []);
        render();
        form.innerHTML = '<div class="form-done"><div class="tick">✓</div><h3>Request sent!</h3><p class="muted">We’ll let you know when your swatches are ready.</p></div>';
      } catch (err) {
        status.className = 'form-status err'; status.textContent = err.message;
      } finally { btn.disabled = false; }
    });
  }

  /* ---- Alerts (new stock / back in stock) ---- */
  document.querySelectorAll('form[data-subscribe]').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const fd = new FormData(form);
      const body = Object.fromEntries(fd);
      body.interests = fd.getAll('interests');
      body.consent = form.consent.checked;
      try {
        const r = await postJson('/api/subscribe', body);
        form.innerHTML = `<p class="form-status ok">✓ ${esc(r.message)}</p>`;
      } catch (err) { status.className = 'form-status err'; status.textContent = err.message; }
    });
  });

  /* ---- Cart ---- */
  document.querySelectorAll('form[data-add-cart]').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const p = JSON.parse(form.dataset.addCart);
      const qty = Number(form.qty.value);
      const design = form.design ? form.design.value : '';
      const cart = store.get('kh_cart');
      const existing = cart.find((l) => l.product_id === p.id && l.design === design);
      if (existing) existing.qty += qty;
      else cart.push({ product_id: p.id, design, qty, name: p.name, image: p.image, slug: p.slug });
      store.set('kh_cart', cart);
      toast(`${p.name} added to your cart.`, ['/kh-fabrics/cart', 'Checkout →']);
    });
  });

  const checkout = document.querySelector('[data-checkout]');
  if (checkout) {
    const linesEl = checkout.querySelector('[data-cart-lines]');
    const form = checkout.querySelector('[data-checkout-form]');
    const totalsEl = form.querySelector('[data-totals]');
    let quote = null;

    const refresh = async () => {
      const cart = store.get('kh_cart');
      if (!cart.length) {
        linesEl.innerHTML = '<div class="empty"><h3>Your cart is empty</h3><p><a href="/kh-fabrics/catalogue">Browse fabrics →</a></p></div>';
        form.hidden = true; return;
      }
      try {
        quote = await postJson('/api/cart', { items: cart });
      } catch (err) { linesEl.innerHTML = `<div class="notice err">${esc(err.message)}</div>`; return; }
      // Keep local cart in step with what the server will actually sell.
      store.set('kh_cart', quote.lines.map((l) => ({ product_id: l.product_id, design: l.design, qty: l.qty, name: l.name, image: l.image, slug: l.slug })));
      linesEl.innerHTML = `${quote.problems.map((p) => `<div class="notice">${esc(p)}</div>`).join('')}
        ${quote.lines.map((l, i) => `<div class="cart-line">
          ${l.image ? `<img src="${esc(l.image)}" alt="">` : '<span class="ph"></span>'}
          <div><a href="/kh-fabrics/catalogue/${esc(l.slug)}">${esc(l.name)}</a>${l.design ? `<small>${esc(l.design)}</small>` : ''}<small>${rand(l.price_cents)} ${l.unit === 'metre' ? 'per metre' : 'each'}</small></div>
          <input type="number" min="${l.step}" max="${l.max}" step="${l.step}" value="${l.qty}" data-qty="${i}" aria-label="Quantity">
          <strong>${rand(l.line_cents)}</strong>
          <button type="button" data-rm="${i}" aria-label="Remove">×</button></div>`).join('')}`;
      renderTotals();
    };

    const renderTotals = () => {
      if (!quote) return;
      const deliver = form.fulfilment?.value === 'deliver';
      const delivery = deliver ? quote.delivery : 0;
      form.querySelector('[data-address]')?.toggleAttribute('hidden', !deliver);
      const store = form.querySelector('[data-pay="store"]');
      if (store) { store.hidden = deliver; if (deliver && store.querySelector('input').checked) form.querySelector('[data-pay]:not([hidden]) input')?.click(); }
      totalsEl.innerHTML = `<div><span>Subtotal</span><span>${rand(quote.subtotal)}</span></div>
        ${deliver ? `<div><span>Delivery</span><span>${delivery === 0 ? 'Free' : rand(delivery)}</span></div>` : ''}
        <div class="grand"><span>Total</span><span>${rand(quote.subtotal + (delivery || 0))}</span></div>`;
    };

    linesEl.addEventListener('change', (e) => {
      const i = e.target.dataset.qty;
      if (i === undefined) return;
      const cart = store.get('kh_cart');
      cart[i].qty = Number(e.target.value);
      store.set('kh_cart', cart);
      refresh();
    });
    linesEl.addEventListener('click', (e) => {
      const i = e.target.dataset?.rm;
      if (i === undefined) return;
      store.set('kh_cart', store.get('kh_cart').filter((_, j) => j !== Number(i)));
      refresh();
    });
    form.addEventListener('change', renderTotals);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const status = form.querySelector('.form-status');
      const btn = form.querySelector('[type=submit]');
      btn.disabled = true; status.className = 'form-status'; status.textContent = 'Placing your order…';
      try {
        const body = { ...Object.fromEntries(new FormData(form)), accept_terms: form.accept_terms.checked, items: store.get('kh_cart') };
        const r = await postJson('/api/orders', body);
        // The cart is cleared on the order page, so a cancelled PayFast payment leaves it intact.
        if (r.payfast) {
          const pf = document.createElement('form');
          pf.method = 'post'; pf.action = r.payfast.action;
          r.payfast.fields.forEach(([k, v]) => { const inp = document.createElement('input'); inp.type = 'hidden'; inp.name = k; inp.value = v; pf.append(inp); });
          document.body.append(pf);
          status.textContent = 'Taking you to PayFast…';
          pf.submit();
        } else {
          location.href = r.url;
        }
      } catch (err) {
        status.className = 'form-status err'; status.textContent = err.message; btn.disabled = false;
        refresh();
      }
    });
    refresh();
  }
  // Shared with board.js (fabric board, sticky bar, calculator note).
  window.KH = { store, toast, esc, rand, currentDesign, MAX_SWATCHES };
})();

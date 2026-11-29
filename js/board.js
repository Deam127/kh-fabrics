/* K & H — fabric board (saved favourites), the phone sticky bar on product pages, and the calculator
   estimate hand-off. Plain script; uses window.KH from shop.js (loaded first). */
(() => {
  const { store, toast, esc, rand, currentDesign, MAX_SWATCHES } = window.KH;
  const BOARD = 'kh_board';
  const MAX_BOARD = 40;
  const NEED_KEY = 'kh_need';
  const NEED_MAX_AGE_MS = 24 * 60 * 60 * 1000;

  /* ------------------------------------------------------------ board hearts */
  const onBoard = (id) => store.get(BOARD).some((b) => b.id === id);
  function syncHearts() {
    document.querySelectorAll('[data-fav]').forEach((btn) => {
      const { id } = JSON.parse(btn.dataset.fav);
      const on = onBoard(id);
      btn.setAttribute('aria-pressed', String(on));
      const label = btn.querySelector('[data-fav-label]');
      if (label) label.textContent = on ? 'Saved to my board' : 'Save to my board';
    });
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fav]');
    if (!btn) return;
    e.preventDefault();
    const item = JSON.parse(btn.dataset.fav);
    const list = store.get(BOARD);
    if (list.some((b) => b.id === item.id)) {
      store.set(BOARD, list.filter((b) => b.id !== item.id));
      toast(`${item.name} removed from your board.`);
    } else {
      if (list.length >= MAX_BOARD) return toast(`Your board holds up to ${MAX_BOARD} fabrics.`, ['/kh-fabrics/board', 'Open board →']);
      const design = document.querySelector('[data-gallery]') ? currentDesign() : '';
      store.set(BOARD, [...list, { ...item, design }]);
      toast(`${item.name} saved to your board.`, ['/kh-fabrics/board', 'Open board →']);
    }
    syncHearts();
  });
  syncHearts();
  document.addEventListener('kh:cards-added', syncHearts); // "Show more" in the catalogue

  /* ---------------------------------------------------- product page extras */
  const sticky = document.querySelector('[data-sticky-buy]');
  const actions = document.querySelector('.product-actions');
  if (sticky && actions && 'IntersectionObserver' in window) {
    // Show the bar only once the real buttons have scrolled up out of view, and hide it at the enquiry form.
    const form = document.getElementById('enquire');
    let actionsGone = false; let formShowing = false;
    const update = () => {
      const show = actionsGone && !formShowing;
      sticky.hidden = !show;
      document.body.classList.toggle('has-sticky-buy', show);
    };
    new IntersectionObserver(([en]) => { actionsGone = !en.isIntersecting && en.boundingClientRect.top < 0; update(); }).observe(actions);
    // Hide only once the form reaches the top 40% of the screen (it has its own buttons by then).
    if (form) new IntersectionObserver(([en]) => { formShowing = en.isIntersecting; update(); }, { rootMargin: '0px 0px -60% 0px' }).observe(form);
  }

  // Calculator estimate → product page: "You need about 10.4 m. Use it?"
  const note = document.querySelector('[data-need-note]');
  if (note) {
    const params = new URLSearchParams(location.search);
    let need = Number(params.get('need'));
    if (!(need > 0)) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(NEED_KEY) || 'null');
        if (saved && Date.now() - saved.at < NEED_MAX_AGE_MS) need = Number(saved.metres);
      } catch { /* ignore */ }
    }
    if (need > 0 && need < 1000) {
      const metres = Math.round(need * 10) / 10;
      note.innerHTML = `From the calculator you need about <strong>${metres} m</strong>. <button type="button" class="link-btn" data-use-need>Use this amount</button>`;
      note.hidden = false;
      note.querySelector('[data-use-need]').addEventListener('click', () => {
        const qty = document.querySelector('.enquiry-form [name=quantity]');
        if (qty) qty.value = `${metres} metres (from the calculator)`;
        const cartQty = document.querySelector('form.add-cart [name=qty]');
        if (cartQty) cartQty.value = String(Math.ceil(metres * 2) / 2);
        toast(`${metres} m added to your enquiry.`, ['#enquire', 'Finish enquiry →']);
      });
    }
  }

  /* -------------------------------------------------------------- board page */
  const page = document.querySelector('[data-board-page]');
  if (!page) return;
  const sharedEl = document.getElementById('board-shared');
  const shared = sharedEl ? JSON.parse(sharedEl.textContent || '[]') : [];
  const viewingShared = shared.length > 0;
  const listEl = page.querySelector('[data-board-list]');
  const wa = page.dataset.whatsapp;
  const items = () => (viewingShared ? shared : store.get(BOARD));

  const shareUrl = (list) => `${location.origin}/board?items=${encodeURIComponent(list.map((b) => `${b.slug}${b.design ? `~${b.design}` : ''}`).join('|'))}`;

  function render() {
    const list = items();
    page.querySelector('[data-board-empty]').hidden = list.length > 0;
    page.querySelector('[data-board-actions]').hidden = list.length === 0;
    page.querySelector('[data-board-shared-note]').hidden = !viewingShared;
    listEl.innerHTML = list.map((b, i) => `<li class="board-item">
      <a href="/kh-fabrics/catalogue/${encodeURIComponent(b.slug)}" class="board-img">${b.image ? `<img src="${esc(b.image)}" alt="" loading="lazy">` : ''}</a>
      <div class="board-text"><a href="/kh-fabrics/catalogue/${encodeURIComponent(b.slug)}"><strong>${esc(b.name)}</strong></a>
        ${b.design ? `<small>${esc(b.design)}</small>` : ''}
        <span>${b.price != null ? `${rand(b.price)}${b.unit === 'metre' ? ' per metre' : ''}` : 'Price on request'}</span></div>
      ${viewingShared ? '' : `<button type="button" class="board-rm" data-rm="${i}" aria-label="Remove ${esc(b.name)}">×</button>`}
    </li>`).join('');
  }

  listEl.addEventListener('click', (e) => {
    const i = e.target.closest('[data-rm]')?.dataset.rm;
    if (i === undefined) return;
    store.set(BOARD, store.get(BOARD).filter((_, j) => j !== Number(i)));
    render();
  });

  page.querySelector('[data-board-wa]').addEventListener('click', () => {
    const list = items();
    const lines = list.map((b) => `• ${b.name}${b.design ? ` (${b.design})` : ''}`);
    const text = `Hi K & H, I'm interested in these fabrics:\n${lines.join('\n')}\n\n${shareUrl(list)}`;
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });

  page.querySelector('[data-board-share]').addEventListener('click', async () => {
    const url = shareUrl(items());
    try {
      if (navigator.share) await navigator.share({ title: 'My fabric board — K & H Fabrics', url });
      else { await navigator.clipboard.writeText(url); toast('Link copied. Send it to your seamstress or a friend.'); }
    } catch { /* share sheet closed */ }
  });

  page.querySelector('[data-board-swatches]').addEventListener('click', () => {
    const swatches = store.get('kh_swatches');
    const room = MAX_SWATCHES - swatches.length;
    const add = items().filter((b) => b.unit === 'metre' && !swatches.some((s) => s.id === b.id && s.design === (b.design || '')))
      .slice(0, Math.max(0, room)).map((b) => ({ id: b.id, slug: b.slug, name: b.name, image: b.image, design: b.design || '' }));
    if (!add.length) return toast(room <= 0 ? `Your swatch list is full (${MAX_SWATCHES}).` : 'These are already in your swatch list.', ['/kh-fabrics/swatches', 'View list →']);
    store.set('kh_swatches', [...swatches, ...add]);
    location.href = '/kh-fabrics/swatches';
  });

  const save = page.querySelector('[data-board-save]');
  save.hidden = !viewingShared;
  save.addEventListener('click', () => {
    const mine = store.get(BOARD);
    const merged = [...mine, ...shared.filter((s) => !mine.some((m) => m.id === s.id))].slice(0, MAX_BOARD);
    store.set(BOARD, merged);
    location.href = '/kh-fabrics/board';
  });

  render();
})();

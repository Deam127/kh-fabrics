/* K & H Fabrics — small progressive enhancements. The site works without this file. */
(() => {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');

  // Mobile menu
  toggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('nav-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // Header shadow once the page scrolls
  const onScroll = () => header?.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // "Open now" — always evaluated in South African time, whatever the visitor's clock says.
  const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const NAMES = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const fmt = (t) => t.replace(/^0/, '');

  function openState(hours) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Johannesburg', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    const day = parts.weekday.toLowerCase().slice(0, 3);
    const now = Number(parts.hour) * 60 + Number(parts.minute);
    const today = hours[day];
    if (today && now >= toMin(today[0]) && now < toMin(today[1])) {
      return { open: true, text: `Open now · until ${fmt(today[1])}` };
    }
    if (today && now < toMin(today[0])) return { open: false, text: `Closed · opens today at ${fmt(today[0])}` };
    for (let i = 1; i <= 7; i += 1) {
      const d = DAYS[(DAYS.indexOf(day) + i) % 7];
      if (hours[d]) return { open: false, text: `Closed · opens ${i === 1 ? 'tomorrow' : NAMES[d]} at ${fmt(hours[d][0])}` };
    }
    return { open: false, text: 'Closed' };
  }

  document.querySelectorAll('.open-status[data-hours]').forEach((el) => {
    try {
      const s = openState(JSON.parse(el.dataset.hours));
      el.classList.toggle('is-open', s.open);
      const label = el.querySelector('span');
      label.textContent = s.text;
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.setAttribute('aria-hidden', 'true');
      el.insertBefore(dot, label);
    } catch { /* leave the static label */ }
  });

  // Enquiry forms → JSON API, with inline validation messages
  document.querySelectorAll('form[data-enquiry]').forEach((form) => {
    const status = form.querySelector('.form-status');
    const button = form.querySelector('button[type=submit]');
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      status.className = 'form-status';
      status.textContent = '';
      const fd = new FormData(form);
      const data = Object.fromEntries(fd);
      ['services', 'interests'].forEach((k) => { if (fd.has(k)) data[k] = fd.getAll(k); });
      // The calculator stores its estimate on the form so it travels with the enquiry.
      if (form.calcDetails) Object.assign(data, form.calcDetails);
      if (!data.name?.trim()) return showError('Please tell us your name.', 'name');
      if (!data.email?.trim() && !data.phone?.trim()) return showError('Please give us a phone number or email so we can reply.', 'phone');
      button.disabled = true;
      button.dataset.label = button.textContent;
      button.textContent = 'Sending…';
      try {
        const res = await fetch('/api/enquiries', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || !body.ok) throw new Error(body.error || 'Something went wrong.');
        form.innerHTML = `<div class="form-done"><div class="tick" aria-hidden="true">✓</div>
          <h3>Thank you, ${escapeHtml(data.name.split(' ')[0])}!</h3>
          <p class="muted">We’ve received your ${({ curtains: 'quote request', maker: 'application' })[data.type] || 'message'} and will be in touch soon.</p></div>`;
        form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (err) {
        showError(err.message || 'Could not send. Please call or WhatsApp us.');
      } finally {
        button.disabled = false;
        if (button.dataset.label) button.textContent = button.dataset.label;
      }
    });

    function showError(msg, field) {
      status.className = 'form-status err';
      status.textContent = msg;
      if (field) form.elements[field]?.focus();
    }
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // Hero: wall of fabric bolts. Hover/focus opens one; otherwise they open in turn.
  const bolts = document.querySelector('[data-bolts]');
  if (bolts) {
    const items = [...bolts.querySelectorAll('.bolt')];
    let idx = 0; let paused = false;
    const open = (i) => items.forEach((b, j) => b.classList.toggle('open', j === i));
    items.forEach((b, i) => {
      b.addEventListener('mouseenter', () => { paused = true; idx = i; open(i); });
      b.addEventListener('focus', () => { paused = true; idx = i; open(i); });
    });
    bolts.addEventListener('mouseleave', () => { paused = false; });
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches && items.length > 1) {
      setInterval(() => { if (!paused && !document.hidden) { idx = (idx + 1) % items.length; open(idx); } }, 3800);
    }
  }

  // Swatch book carousel buttons
  document.querySelectorAll('[data-scroll]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const book = btn.closest('section').querySelector('[data-book]');
      book?.scrollBy({ left: Number(btn.dataset.scroll) * book.clientWidth * 0.8, behavior: 'smooth' });
    });
  });

  // Home visualiser teaser: cycle fabrics on the curtains
  document.querySelectorAll('[data-viz-cycle]').forEach((el) => {
    const imgs = JSON.parse(el.dataset.vizCycle || '[]');
    const img = el.querySelector('[data-fabric-img]');
    if (!img || imgs.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = 0;
    setInterval(() => { if (!document.hidden) { i = (i + 1) % imgs.length; img.setAttribute('href', imgs[i]); } }, 3000);
  });

  // Stitch line draws itself when it scrolls into view
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('drawn'); so.unobserve(en.target); } }), { threshold: 0.3 });
    document.querySelectorAll('.stitch-line').forEach((el) => so.observe(el));
  }

  // Product gallery: thumbnails swap the main photo, and the chosen design follows the customer into
  // the enquiry form, the WhatsApp message, the swatch list (shop.js) and the room visualiser.
  document.querySelectorAll('[data-gallery]').forEach((g) => {
    const main = g.querySelector('.gallery-main img');
    const full = g.querySelector('.gallery-main [data-full]');
    const pick = (b) => {
      const label = b.dataset.label || '';
      document.dispatchEvent(new CustomEvent('kh:design', { detail: label })); // the full-width sample follows along
      document.querySelectorAll('[data-current-design]').forEach((i) => { i.value = label; });
      document.querySelectorAll('[data-design-note]').forEach((n) => { n.hidden = !label; const s = n.querySelector('[data-design-name]'); if (s) s.textContent = label; });
      document.querySelectorAll('[data-wa-product]').forEach((a) => {
        const text = `${a.dataset.waText}${label ? ` in ${label}` : ''}`;
        a.href = `https://wa.me/${a.dataset.waProduct}?text=${encodeURIComponent(text)}`;
      });
      document.querySelectorAll('[data-viz-from-product]').forEach((a) => {
        const u = new URL(a.href, location.href);
        u.searchParams.set('design', label);
        a.href = u.pathname + u.search;
      });
    };
    const buttons = g.querySelectorAll('.gallery-thumbs button');
    buttons.forEach((b) => b.addEventListener('click', () => {
      main.src = b.dataset.src;
      main.alt = b.getAttribute('aria-label').replace(/^Show /, '');
      if (full) full.href = b.dataset.full;
      buttons.forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      pick(b);
    }));
    if (buttons[0]) pick(buttons[0]);
  });

  // Phones: the department strip scrolls sideways, so bring the current department into view
  const activeDept = document.querySelector('.filters nav a.on');
  if (activeDept && matchMedia('(max-width: 860px)').matches) {
    const nav = activeDept.closest('nav');
    nav.scrollLeft = activeDept.offsetLeft - (nav.clientWidth - activeDept.offsetWidth) / 2;
  }

  // Gentle reveal for sections as they scroll in
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -60px 0px' });
    document.querySelectorAll('.section .wrap > *').forEach((el) => { el.classList.add('reveal'); io.observe(el); });
  }
})();

/* Catalogue: filters apply as soon as they change, and "Show more" adds the next page in place. */
(() => {
  const tools = document.querySelector('[data-cat-tools]');
  if (tools) {
    tools.addEventListener('change', () => {
      // Build the URL ourselves so blank choices ("Any price", "Best match") don't clutter it.
      const params = new URLSearchParams();
      for (const [k, v] of new FormData(tools)) if (v && !(k === 'sort' && v === 'best')) params.set(k, v);
      location.href = `/kh-fabrics/catalogue${params.size ? `?${params}` : ''}#results`;
    });
  }
  const more = document.querySelector('[data-load-more]');
  const grid = document.querySelector('[data-results]');
  if (!more || !grid) return;
  const STEP = 24;
  more.addEventListener('click', async (e) => {
    e.preventDefault();
    const shown = Number(more.dataset.shown);
    const url = new URL(more.href, location.href);
    url.searchParams.set('show', String(shown + STEP));
    url.searchParams.set('from', String(shown));
    url.searchParams.set('partial', '1');
    url.hash = '';
    more.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      grid.insertAdjacentHTML('beforeend', await res.text());
      const now = Math.min(shown + STEP, Number(more.dataset.total));
      more.dataset.shown = String(now);
      const left = Number(more.dataset.total) - now;
      if (res.headers.get('X-Has-More') !== 'true' || left <= 0) more.parentElement.remove();
      else more.querySelector('[data-left]').textContent = `(${left} more)`;
      document.dispatchEvent(new CustomEvent('kh:cards-added'));
    } catch {
      location.href = more.href; // fall back to a normal page load
    } finally { more.removeAttribute('aria-busy'); }
  });
})();

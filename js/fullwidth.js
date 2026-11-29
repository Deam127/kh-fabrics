/* K & H — "See the full width": draws one metre of fabric across its roll width, to scale, from a flat photo
   of known width (repeated across and down if it shows less than the full width), with cm rulers. Plain script. */
(() => {
  const root = document.querySelector('[data-fullwidth]');
  if (!root) return;
  const samples = JSON.parse(root.querySelector('[data-fw-samples]').textContent || '[]');
  const widthCm = Number(root.dataset.width);
  if (!samples.length || !(widthCm > 0)) return;

  const stage = root.querySelector('[data-fw-stage]');
  const canvas = root.querySelector('[data-fw-canvas]');
  const top = root.querySelector('[data-fw-top]');
  const left = root.querySelector('[data-fw-left]');
  const caption = root.querySelector('[data-fw-caption]');
  const a4Box = root.querySelector('[data-fw-a4]');
  const RULER = 30; // top ruler height, px (matches the CSS)
  const LEFT = 40; // left ruler width, px (room for "100")
  const MAX_HEIGHT_SHARE = 0.78; // a tall (narrow-fabric) metre still fits on one screen
  const CLOSE_UP_CM = 50;
  const FULL_LENGTH_CM = 100;
  const A4 = { w: 21, h: 29.7 };
  const SVG = 'http://www.w3.org/2000/svg';
  const state = { index: 0, mode: 'full', a4: false };
  const images = new Map();
  const MIN_TILE_PX = 4;
  const MAX_TILES = 4000;

  function message(ctx, w, h, text) {
    ctx.fillStyle = '#5d6475';
    ctx.font = '500 14px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(text, w / 2, h / 2);
  }

  function load(src) {
    if (!images.has(src)) {
      images.set(src, new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      }));
    }
    return images.get(src);
  }

  /** Tick spacing that stays readable at this zoom: minor every 1/5/10 cm, labels every 10/20/50 cm. */
  function steps(pxPerCm) {
    const minor = [1, 5, 10, 20].find((c) => c * pxPerCm >= 5) || 50;
    const label = [10, 20, 50, 100].find((c) => c * pxPerCm >= 46) || 100;
    return { minor, label };
  }

  function ruler(svg, lengthCm, pxPerCm, vertical) {
    const len = lengthCm * pxPerCm;
    const { minor, label } = steps(pxPerCm);
    const size0 = vertical ? LEFT : RULER;
    svg.setAttribute('width', vertical ? size0 : len);
    svg.setAttribute('height', vertical ? len : RULER);
    svg.replaceChildren();
    for (let cm = 0; cm <= lengthCm + 0.001; cm += minor) {
      const p = Math.min(len - 0.5, Math.round(cm * pxPerCm) + 0.5);
      const major = cm % label === 0;
      const tick = document.createElementNS(SVG, 'line');
      const size = major ? 12 : cm % (minor * 2) === 0 ? 8 : 5;
      if (vertical) { tick.setAttribute('x1', LEFT - size); tick.setAttribute('x2', LEFT); tick.setAttribute('y1', p); tick.setAttribute('y2', p); }
      else { tick.setAttribute('y1', RULER - size); tick.setAttribute('y2', RULER); tick.setAttribute('x1', p); tick.setAttribute('x2', p); }
      tick.setAttribute('class', major ? 'major' : '');
      svg.append(tick);
      if (major && cm > 0 && cm < lengthCm - (label * 0.35)) {
        const t = document.createElementNS(SVG, 'text');
        t.textContent = String(cm);
        if (vertical) { t.setAttribute('x', LEFT - 15); t.setAttribute('y', p + 4); t.setAttribute('text-anchor', 'end'); }
        else { t.setAttribute('x', p); t.setAttribute('y', RULER - 15); t.setAttribute('text-anchor', 'middle'); }
        svg.append(t);
      }
    }
    // the end value, right at the edge
    const end = document.createElementNS(SVG, 'text');
    end.textContent = `${Math.round(lengthCm * 10) / 10}`;
    end.setAttribute('class', 'end');
    if (vertical) { end.setAttribute('x', LEFT - 15); end.setAttribute('y', len - 4); end.setAttribute('text-anchor', 'end'); }
    else { end.setAttribute('x', len - 3); end.setAttribute('y', RULER - 15); end.setAttribute('text-anchor', 'end'); }
    svg.append(end);
  }

  async function draw() {
    const sample = samples[state.index];
    const viewW = state.mode === 'full' ? widthCm : Math.min(CLOSE_UP_CM, widthCm);
    const viewH = state.mode === 'full' ? FULL_LENGTH_CM : CLOSE_UP_CM;
    const pad = getComputedStyle(stage);
    const available = stage.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - LEFT;
    const maxH = Math.max(320, window.innerHeight * MAX_HEIGHT_SHARE);
    const pxPerCm = Math.min(available / viewW, maxH / viewH);
    if (!(pxPerCm > 0) || !Number.isFinite(pxPerCm)) return; // no room yet (hidden or collapsed): draw on the next resize
    const cssW = Math.floor(viewW * pxPerCm); // exactly the ruler's length, so the scale stays true
    const cssH = Math.round(viewH * pxPerCm);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ruler(top, viewW, pxPerCm, false);
    ruler(left, viewH, pxPerCm, true);
    caption.textContent = state.mode === 'full'
      ? `${widthCm} cm wide (the full roll width) × ${FULL_LENGTH_CM} cm long${sample.label ? ` · ${sample.label}` : ''}`
      : `Close-up: ${viewW} × ${viewH} cm${sample.label ? ` · ${sample.label}` : ''}`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#efe9df';
    ctx.fillRect(0, 0, cssW, cssH);
    message(ctx, cssW, cssH, 'Loading the sample…'); // the flat photo can take a moment on a slow connection
    stage.classList.add('loading');
    let img;
    try { img = await load(sample.src); } catch {
      stage.classList.remove('loading');
      message(ctx, cssW, cssH, 'Sorry, this sample could not be loaded.');
      return;
    }
    stage.classList.remove('loading');
    if (samples[state.index] !== sample) return; // switched while loading

    // The photo shows sample.cm across; repeat it across the roll and down the metre.
    const tileW = sample.cm * pxPerCm;
    const tileH = img.naturalWidth > 0 ? tileW * (img.naturalHeight / img.naturalWidth) : 0;
    // Guard against tiny tiles (an odd photo shape or size): they would mean thousands of draws and a frozen page.
    if (!(tileW >= MIN_TILE_PX && tileH >= MIN_TILE_PX) || (cssW / tileW) * (cssH / tileH) > MAX_TILES) {
      message(ctx, cssW, cssH, 'This sample photo is too small to show at this size.');
      return;
    }
    ctx.imageSmoothingQuality = 'high';
    for (let y = 0; y < cssH; y += tileH) {
      for (let x = 0; x < cssW; x += tileW) ctx.drawImage(img, x, y, tileW, tileH);
    }
    if (state.a4) {
      const x = 8 * pxPerCm; const y = 8 * pxPerCm; const w = A4.w * pxPerCm; const h = A4.h * pxPerCm;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.strokeStyle = '#0f2350';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);
      ctx.fillStyle = '#0f2350';
      ctx.font = `600 ${Math.max(11, Math.min(18, w / 6))}px Manrope, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('A4', x + w / 2, y + h / 2 + 5);
      ctx.restore();
    }
  }

  root.addEventListener('click', (e) => {
    const d = e.target.closest('[data-fw-design]');
    const m = e.target.closest('[data-fw-mode]');
    if (d) {
      state.index = Number(d.dataset.fwDesign);
      root.querySelectorAll('[data-fw-design]').forEach((b) => b.classList.toggle('on', b === d));
      draw();
    }
    if (m) {
      state.mode = m.dataset.fwMode;
      root.querySelectorAll('[data-fw-mode]').forEach((b) => b.classList.toggle('on', b === m));
      draw();
    }
  });
  a4Box?.addEventListener('change', () => { state.a4 = a4Box.checked; draw(); });

  // Follow the colourway picked in the photo gallery at the top of the page.
  document.addEventListener('kh:design', (e) => {
    const i = samples.findIndex((s) => s.label && s.label === e.detail);
    if (i < 0 || i === state.index) return;
    state.index = i;
    root.querySelectorAll('[data-fw-design]').forEach((b) => b.classList.toggle('on', Number(b.dataset.fwDesign) === i));
    if (started) draw();
  });

  let started = false;
  let resizeTimer;
  const start = () => {
    if (started) return;
    started = true;
    draw();
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(draw, 150); });
  };
  // Only fetch the (large) flat photo when the section is near the screen.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => { if (entries.some((en) => en.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '400px' });
    io.observe(root);
  } else start();
})();

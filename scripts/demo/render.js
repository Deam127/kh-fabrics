/* Procedural "product photos" for the demo catalogue: fabrics with weave, drape and sheen, plus
   haberdashery, accessories, blinds, bedding and rugs. Everything is drawn here, so there are no
   copyright questions. Real shop photos replace these when K & H send them. */
import { createCanvas } from '@napi-rs/canvas';

export const W = 1200;
export const H = 900;

/* ------------------------------------------------------------------ helpers */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgbHex = (r, g, b) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
/** Lighten (amt > 0) or darken (amt < 0) a colour; amt in -1..1. */
export function shade(hex, amt) {
  const [r, g, b] = hexRgb(hex);
  const t = amt < 0 ? 0 : 255; const p = Math.abs(amt);
  return rgbHex(r + (t - r) * p, g + (t - g) * p, b + (t - b) * p);
}
const mix = (a, b, t) => { const x = hexRgb(a); const y = hexRgb(b); return rgbHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); };
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const canvas = (w = W, h = H) => { const c = createCanvas(w, h); return [c, c.getContext('2d')]; };

function ellipse(ctx, x, y, rx, ry, rot, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}
function circle(ctx, x, y, r, fill) { ellipse(ctx, x, y, r, r, 0, fill); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
/** Soft drop shadow under whatever is drawn inside fn. */
function withShadow(ctx, blur, dy, fn, alpha = 0.35) {
  ctx.save(); ctx.shadowColor = `rgba(0,0,0,${alpha})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy; fn(); ctx.restore();
}

/** Per-pixel grain: adds random +/- noise (strength in 0..255). */
function grain(ctx, strength, r, w = W, h = H) {
  const img = ctx.getImageData(0, 0, w, h); const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * strength;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}
/** Fine woven texture: light/dark threads in both directions. */
function weave(ctx, step, alpha, w = W, h = H) {
  ctx.save();
  for (let x = 0; x < w; x += step) { ctx.fillStyle = `rgba(${x / step % 2 ? '255,255,255' : '0,0,0'},${alpha})`; ctx.fillRect(x, 0, step / 2, h); }
  for (let y = 0; y < h; y += step) { ctx.fillStyle = `rgba(${y / step % 2 ? '0,0,0' : '255,255,255'},${alpha * 0.8})`; ctx.fillRect(0, y, w, step / 2); }
  ctx.restore();
}
function vignette(ctx, strength = 0.35, w = W, h = H) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
function warmLight(ctx, w = W, h = H) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,244,225,0.10)'); g.addColorStop(1, 'rgba(0,0,30,0.04)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------- fabric patterns
   Each draws a flat swatch onto ctx (size w x h) from palette p = [ground, c1, c2, c3...]. */
function drawFlower(ctx, r, x, y, size, colours, leaf) {
  const petals = 5 + Math.floor(r() * 3); const rot = r() * Math.PI;
  if (leaf) for (let i = 0; i < 2; i += 1) { const a = rot + i * Math.PI + 0.6; ellipse(ctx, x + Math.cos(a) * size * 1.1, y + Math.sin(a) * size * 1.1, size * 0.9, size * 0.35, a, leaf); }
  const col = pick(r, colours);
  for (let i = 0; i < petals; i += 1) {
    const a = rot + (i / petals) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.6, size * 0.36, a, col);
    ellipse(ctx, x + Math.cos(a) * size * 0.5, y + Math.sin(a) * size * 0.5, size * 0.3, size * 0.16, a, shade(col, 0.25));
  }
  circle(ctx, x, y, size * 0.28, shade(pick(r, colours), -0.3));
  circle(ctx, x - size * 0.06, y - size * 0.06, size * 0.1, 'rgba(255,255,255,0.35)');
}

const PATTERNS = {
  plain(ctx, p, r, s, w, h) { ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); },
  stripe(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const widths = [s * 0.5, s * 0.15, s * 0.25, s * 0.1]; let x = 0; let i = 0;
    while (x < w) { const bw = widths[i % widths.length]; if (i % 2 === 0) { ctx.fillStyle = p[1 + ((i / 2) % (p.length - 1))]; ctx.fillRect(x, 0, bw, h); } x += bw * 1.4; i += 1; }
  },
  check(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.55; ctx.fillStyle = p[1];
    for (let x = 0; x < w; x += s * 2) ctx.fillRect(x, 0, s, h);
    for (let y = 0; y < h; y += s * 2) ctx.fillRect(0, y, w, s);
    ctx.globalAlpha = 1;
  },
  tartan(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const bands = [[0, s * 1.2, p[1], 0.6], [s * 1.6, s * 0.25, p[2], 0.8], [s * 2.2, s * 0.6, p[1], 0.45], [s * 3.2, s * 0.12, p[3] || p[2], 0.9]];
    const rep = s * 4;
    for (const [o, bw, c, a] of bands) {
      ctx.globalAlpha = a; ctx.fillStyle = c;
      for (let x = o; x < w; x += rep) ctx.fillRect(x, 0, bw, h);
      for (let y = o; y < h; y += rep) ctx.fillRect(0, y, w, bw);
    }
    ctx.globalAlpha = 1;
  },
  dots(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h + s; y += s, row += 1) for (let x = (row % 2) * s / 2; x < w + s; x += s) circle(ctx, x, y, s * 0.18, p[1 + ((row + Math.round(x / s)) % (p.length - 1))]);
  },
  floral(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const leaf = p[p.length - 1]; const colours = p.slice(1, -1).length ? p.slice(1, -1) : [p[1]];
    const n = Math.round((w * h) / (s * s * 1.6));
    for (let i = 0; i < n * 0.5; i += 1) circle(ctx, r() * w, r() * h, s * 0.08, shade(leaf, 0.3)); // tiny buds
    for (let i = 0; i < n; i += 1) drawFlower(ctx, r, r() * w, r() * h, s * (0.3 + r() * 0.35), colours, leaf);
  },
  ditsy(ctx, p, r, s, w, h) { PATTERNS.floral(ctx, p, r, s * 0.45, w, h); },
  shweshwe(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const ink = p[1] || '#f3efe6'; const motif = Math.floor(r() * 4);
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = Math.max(1.5, s * 0.06);
    for (let y = 0, row = 0; y < h + s; y += s, row += 1) {
      for (let x = (row % 2) * s / 2; x < w + s; x += s) {
        if (motif === 0) { ctx.beginPath(); ctx.arc(x, y, s * 0.28, 0, Math.PI * 2); ctx.stroke(); circle(ctx, x, y, s * 0.08, ink); }
        if (motif === 1) { ctx.beginPath(); ctx.moveTo(x, y - s * 0.32); ctx.lineTo(x + s * 0.22, y); ctx.lineTo(x, y + s * 0.32); ctx.lineTo(x - s * 0.22, y); ctx.closePath(); ctx.stroke(); circle(ctx, x + s / 2, y, s * 0.05, ink); }
        if (motif === 2) { for (let k = 0; k < 8; k += 1) { const a = (k / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * s * 0.08, y + Math.sin(a) * s * 0.08); ctx.lineTo(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3); ctx.stroke(); } }
        if (motif === 3) { for (let k = -2; k <= 2; k += 1) circle(ctx, x + k * s * 0.12, y, s * 0.04, ink); ctx.beginPath(); ctx.arc(x, y + s * 0.5, s * 0.18, Math.PI, 0); ctx.stroke(); }
      }
    }
  },
  ankara(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const big = s * 1.6;
    for (let y = 0, row = 0; y < h + big; y += big, row += 1) {
      for (let x = (row % 2) * big / 2; x < w + big; x += big) {
        for (let k = 4; k >= 1; k -= 1) circle(ctx, x, y, (big * 0.46 * k) / 4, p[1 + ((k + row) % (p.length - 1))]);
        circle(ctx, x, y, big * 0.06, p[0]);
      }
    }
    ctx.strokeStyle = p[1]; ctx.lineWidth = s * 0.12;
    for (let y = big / 2; y < h; y += big) { ctx.beginPath(); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + Math.sin(x / (big * 0.16)) * big * 0.08); ctx.stroke(); }
  },
  damask(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const t = s * 2.2; const ink = p[1];
    for (let y = 0, row = 0; y < h + t; y += t, row += 1) {
      for (let x = (row % 2) * t / 2; x < w + t; x += t) {
        ctx.save(); ctx.translate(x, y); ctx.fillStyle = ink;
        for (const m of [1, -1]) {
          ctx.save(); ctx.scale(m, 1); ctx.beginPath();
          ctx.moveTo(0, -t * 0.42);
          ctx.bezierCurveTo(t * 0.3, -t * 0.3, t * 0.05, -t * 0.05, t * 0.32, 0);
          ctx.bezierCurveTo(t * 0.05, t * 0.05, t * 0.3, t * 0.3, 0, t * 0.42);
          ctx.lineTo(0, t * 0.3); ctx.bezierCurveTo(t * 0.14, t * 0.16, -t * 0.02, t * 0.04, t * 0.16, 0);
          ctx.bezierCurveTo(-t * 0.02, -t * 0.04, t * 0.14, -t * 0.16, 0, -t * 0.3); ctx.closePath(); ctx.fill();
          ellipse(ctx, t * 0.36, -t * 0.22, t * 0.08, t * 0.03, -0.7, ink); ellipse(ctx, t * 0.36, t * 0.22, t * 0.08, t * 0.03, 0.7, ink);
          ctx.restore();
        }
        circle(ctx, 0, 0, t * 0.06, ink);
        ctx.restore();
      }
    }
  },
  lace(ctx, p, r, s, w, h) {
    const [backing, thread] = p;
    ctx.fillStyle = backing; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = thread; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.2;
    const m = s * 0.18;
    for (let y = 0, row = 0; y < h + m; y += m * 0.86, row += 1) for (let x = (row % 2) * m / 2; x < w + m; x += m) { ctx.beginPath(); ctx.arc(x, y, m / 2, 0, Math.PI * 2); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineWidth = Math.max(2, s * 0.05);
    const n = Math.round((w * h) / (s * s * 0.45));
    for (let i = 0; i < n; i += 1) {
      const x = r() * w; const y = r() * h; const size = s * (0.3 + r() * 0.3); const k = 5 + Math.floor(r() * 3); const rot = r() * 6;
      for (let j = 0; j < k; j += 1) { const a = rot + (j / k) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * size * 0.55, y + Math.sin(a) * size * 0.55, size * 0.5, size * 0.28, a, 0, Math.PI * 2); ctx.stroke(); }
      circle(ctx, x, y, size * 0.18, thread);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + size * 1.4, y + size * 0.2 * (r() - 0.5) * 6, x + size * 2.2, y + size); ctx.stroke();
    }
    // scalloped edge
    ctx.fillStyle = thread;
    for (let x = 0; x < w; x += s * 0.6) { ctx.beginPath(); ctx.arc(x + s * 0.3, h - s * 0.15, s * 0.3, 0, Math.PI); ctx.lineWidth = 3; ctx.stroke(); circle(ctx, x + s * 0.3, h - s * 0.05, 4, thread); }
  },
  tulle(ctx, p, r, s, w, h) {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, shade(p[0], 0.25)); g.addColorStop(1, p[1] || shade(p[0], -0.15));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; const m = 9;
    for (let y = 0, row = 0; y < h + m; y += m * 0.86, row += 1) for (let x = (row % 2) * m / 2; x < w + m; x += m) { ctx.beginPath(); ctx.arc(x, y, m / 2, 0, Math.PI * 2); ctx.stroke(); }
    if (p.length > 2) { // multi-colour rainbow tulle bands
      ctx.globalAlpha = 0.45;
      p.slice(1).forEach((c, i, arr) => { ctx.fillStyle = c; ctx.fillRect((w / arr.length) * i, 0, w / arr.length + 2, h); });
      ctx.globalAlpha = 1;
    }
  },
  sequins(ctx, p, r, s, w, h) {
    ctx.fillStyle = shade(p[0], -0.5); ctx.fillRect(0, 0, w, h);
    const m = s * 0.22;
    for (let y = 0, row = 0; y < h + m; y += m * 0.8, row += 1) {
      for (let x = (row % 2) * m / 2; x < w + m; x += m) {
        const c = p[Math.floor(r() * p.length)]; const lift = r();
        const g = ctx.createRadialGradient(x - m * 0.15, y - m * 0.2, 1, x, y, m * 0.55);
        g.addColorStop(0, shade(c, 0.4 + lift * 0.5)); g.addColorStop(0.6, c); g.addColorStop(1, shade(c, -0.45));
        circle(ctx, x, y, m * 0.52, g); circle(ctx, x, y, m * 0.07, shade(c, -0.6));
      }
    }
  },
  tiedye(ctx, p, r, s, w, h) {
    const img = ctx.createImageData(w, h); const d = img.data; const cols = p.map(hexRgb); const cx = w * (0.3 + r() * 0.4); const cy = h * (0.3 + r() * 0.4);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const dx = x - cx; const dy = y - cy; const rad = Math.sqrt(dx * dx + dy * dy); const a = Math.atan2(dy, dx);
      let t = (a / (Math.PI * 2) * 3 + rad / (s * 1.6) + Math.sin(rad / 40) * 0.25) % 1; if (t < 0) t += 1;
      const f = t * cols.length; const i0 = Math.floor(f) % cols.length; const i1 = (i0 + 1) % cols.length; const k = f - Math.floor(f);
      const j = (y * w + x) * 4;
      for (let c = 0; c < 3; c += 1) d[j + c] = cols[i0][c] + (cols[i1][c] - cols[i0][c]) * k;
      d[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  },
  leopard(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    const n = Math.round((w * h) / (s * s * 0.7));
    for (let i = 0; i < n; i += 1) {
      const x = r() * w; const y = r() * h; const size = s * (0.18 + r() * 0.2);
      ellipse(ctx, x, y, size * 0.75, size * 0.6, r() * 3, p[2] || shade(p[0], -0.15));
      for (let k = 0; k < 5; k += 1) { const a = (k / 5) * Math.PI * 2 + r(); ellipse(ctx, x + Math.cos(a) * size, y + Math.sin(a) * size * 0.8, size * 0.32, size * 0.18, a + 1.4, p[1]); }
    }
  },
  chevron(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); ctx.lineWidth = s * 0.35; ctx.lineJoin = 'miter';
    for (let y = -s, i = 0; y < h + s; y += s * 0.9, i += 1) {
      ctx.strokeStyle = p[1 + (i % (p.length - 1))]; ctx.beginPath();
      for (let x = -s, k = 0; x < w + s; x += s * 0.8, k += 1) ctx.lineTo(x, y + (k % 2 ? s * 0.45 : 0));
      ctx.stroke();
    }
  },
  geometric(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); const t = s * 1.2;
    for (let y = 0; y < h + t; y += t) for (let x = 0; x < w + t; x += t) {
      const c = p[1 + Math.floor(r() * (p.length - 1))]; ctx.fillStyle = c; ctx.beginPath();
      const k = Math.floor(r() * 4);
      if (k === 0) { ctx.moveTo(x, y); ctx.lineTo(x + t, y); ctx.lineTo(x, y + t); }
      else if (k === 1) { ctx.moveTo(x + t, y); ctx.lineTo(x + t, y + t); ctx.lineTo(x, y + t); }
      else if (k === 2) ctx.arc(x, y, t * 0.9, 0, Math.PI / 2);
      else ctx.arc(x + t / 2, y + t / 2, t * 0.3, 0, Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
  },
  tweed(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 40; i += 1) { ctx.fillStyle = pick(r, p); ctx.fillRect(r() * w, r() * h, 2 + r() * 6, 1.5 + r() * 2); }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 3; const b = 22;
    for (let x = 0, i = 0; x < w; x += b, i += 1) for (let y = 0; y < h; y += 12) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + b, y + (i % 2 ? 10 : -10)); ctx.stroke(); }
  },
  knit(ctx, p, r, s, w, h) {
    ctx.fillStyle = shade(p[0], -0.35); ctx.fillRect(0, 0, w, h); const sw = s * 0.16; const sh = sw * 1.25;
    for (let y = 0, row = 0; y < h + sh; y += sh, row += 1) for (let x = 0; x < w + sw; x += sw) {
      const c = p.length > 1 && Math.floor(row / 6) % 2 ? p[1] : p[0];
      for (const m of [-1, 1]) { const g = ctx.createLinearGradient(x, y, x + m * sw * 0.5, y + sh); g.addColorStop(0, shade(c, 0.25)); g.addColorStop(1, shade(c, -0.25)); ellipse(ctx, x + m * sw * 0.22, y + sh * 0.5, sw * 0.24, sh * 0.62, m * 0.5, g); }
    }
  },
  boucle(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 70; i += 1) { const c = r() > 0.5 ? shade(pick(r, p), 0.25) : shade(pick(r, p), -0.2); ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(r() * w, r() * h, 2 + r() * 4, r() * 6, r() * 6 + 4); ctx.stroke(); }
  },
  pile(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 25; i += 1) circle(ctx, r() * w, r() * h, 1.5 + r() * 2.2, r() > 0.5 ? shade(p[0], 0.18) : shade(p[0], -0.22));
    if (p[1]) for (let i = 0; i < w * h / 200; i += 1) circle(ctx, r() * w, r() * h, 2, p[1]);
  },
  canvas(ctx, p, r, s, w, h) { ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); if (p[1]) PATTERNS.stripe(ctx, p, r, s * 2, w, h); weave(ctx, 6, 0.09, w, h); },
  paisley(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); const t = s * 1.4;
    for (let y = 0, row = 0; y < h + t; y += t, row += 1) for (let x = (row % 2) * t / 2; x < w + t; x += t) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(row % 2 ? 0.6 : -0.6);
      [1, 0.7, 0.42].forEach((k, i) => { ctx.fillStyle = p[1 + (i % (p.length - 1))]; ctx.beginPath(); ctx.moveTo(0, -t * 0.4 * k); ctx.bezierCurveTo(t * 0.4 * k, -t * 0.3 * k, t * 0.35 * k, t * 0.35 * k, 0, t * 0.3 * k); ctx.bezierCurveTo(-t * 0.3 * k, t * 0.25 * k, -t * 0.2 * k, -t * 0.1 * k, 0, -t * 0.4 * k); ctx.fill(); });
      ctx.restore();
    }
  },
  leaves(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); const n = Math.round((w * h) / (s * s * 0.55));
    for (let i = 0; i < n; i += 1) {
      const x = r() * w; const y = r() * h; const L = s * (0.8 + r() * 0.7); const a = r() * Math.PI * 2; const c = p[1 + Math.floor(r() * (p.length - 1))];
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(L * 0.5, -L * 0.35, L, 0); ctx.quadraticCurveTo(L * 0.5, L * 0.35, 0, 0); ctx.fill();
      ctx.strokeStyle = shade(c, -0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L, 0); ctx.stroke();
      for (let k = 1; k < 6; k += 1) { ctx.beginPath(); ctx.moveTo(L * k / 6, 0); ctx.lineTo(L * k / 6 + L * 0.08, -L * 0.12); ctx.moveTo(L * k / 6, 0); ctx.lineTo(L * k / 6 + L * 0.08, L * 0.12); ctx.stroke(); }
      ctx.restore();
    }
  },
  brush(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); ctx.lineCap = 'round';
    for (let i = 0; i < 70; i += 1) { ctx.strokeStyle = p[1 + Math.floor(r() * (p.length - 1))]; ctx.globalAlpha = 0.6 + r() * 0.4; ctx.lineWidth = s * (0.15 + r() * 0.35); ctx.beginPath(); const x = r() * w; const y = r() * h; ctx.moveTo(x, y); ctx.bezierCurveTo(x + s * r(), y - s * r(), x + s * 1.5 * r(), y + s * r(), x + s * 2 * r(), y + s * (r() - 0.5)); ctx.stroke(); }
    ctx.globalAlpha = 1;
  },
  houndstooth(ctx, p, r, s, w, h) {
    ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); const t = s * 0.5; ctx.fillStyle = p[1];
    for (let y = 0; y < h + t; y += t) for (let x = 0; x < w + t; x += t) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + t / 2, y); ctx.lineTo(x + t, y + t / 2); ctx.lineTo(x + t, y + t); ctx.lineTo(x + t / 2, y + t / 2); ctx.lineTo(x + t / 2, y + t); ctx.lineTo(x, y + t / 2); ctx.closePath(); ctx.fill();
    }
  },
  fusible(ctx, p, r, s, w, h) { ctx.fillStyle = p[0]; ctx.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 * 3.5; x < w; x += 7) circle(ctx, x, y, 1.3, 'rgba(0,0,0,0.12)'); },
};

/* -------------------------------------------------------------- drape & finish */
const FINISH = {
  matte: { amp: 0.16, sheen: 0.05, weave: 0.035, grain: 10 },
  cotton: { amp: 0.18, sheen: 0.04, weave: 0.05, grain: 12 },
  satin: { amp: 0.32, sheen: 0.32, weave: 0.012, grain: 4 },
  velvet: { amp: 0.42, sheen: 0.2, weave: 0, grain: 26 },
  sheer: { amp: 0.3, sheen: 0.22, weave: 0.02, grain: 4, wash: 0.35 },
  coarse: { amp: 0.12, sheen: 0.03, weave: 0.08, grain: 16 },
  flat: { amp: 0.05, sheen: 0.02, weave: 0.02, grain: 8 },
  knit: { amp: 0.14, sheen: 0.05, weave: 0, grain: 8 },
};

/** Fabric swatch: flat pattern warped through vertical folds, then light and texture. */
export async function renderFabric({ pattern, palette, scale = 90, finish = 'matte', seed = 1, folds = 5 }) {
  const r = rng(seed); const f = FINISH[finish] || FINISH.matte;
  const A = 26 * f.amp * 2.2; // vertical displacement of folds
  const [flat, fctx] = canvas(W, H + Math.ceil(A * 2) + 4);
  PATTERNS[pattern](fctx, palette, r, scale, W, H + Math.ceil(A * 2) + 4);
  if (f.weave) weave(fctx, 4, f.weave, W, H + Math.ceil(A * 2) + 4);

  const [out, ctx] = canvas();
  const phase = r() * 6; const freq = (folds * Math.PI * 2) / W; const tilt = (r() - 0.5) * 0.25;
  const fold = (x) => Math.sin(x * freq + phase) * 0.7 + Math.sin(x * freq * 2.3 + phase * 1.7) * 0.3;
  for (let x = 0; x < W; x += 3) ctx.drawImage(flat, x, A + fold(x) * A + x * tilt * 0.05, 3, H, x, 0, 3, H);

  // light across the folds: troughs dark, crests bright (sheen = sharp highlight on crests)
  const g = ctx.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 60; i += 1) {
    const x = (i / 60) * W; const v = Math.cos(x * freq + phase) * 0.7 + Math.cos(x * freq * 2.3 + phase * 1.7) * 0.3;
    g.addColorStop(i / 60, v < 0 ? `rgba(0,0,0,${-v * f.amp * 1.0})` : `rgba(255,255,255,${Math.pow(v, 3) * f.sheen * 1.4 + v * f.amp * 0.25})`);
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (f.wash) { ctx.fillStyle = `rgba(255,255,255,${f.wash})`; ctx.fillRect(0, 0, W, H); }
  if (f.grain) grain(ctx, f.grain, r);
  warmLight(ctx); vignette(ctx, 0.12);
  return out.encode('jpeg', 84);
}

/* --------------------------------------------------------------- flat-lay scenes */
function linenBackground(ctx, r, tone = '#e9e2d6') {
  ctx.fillStyle = tone; ctx.fillRect(0, 0, W, H); weave(ctx, 4, 0.03); grain(ctx, 10, r);
}
function woodBackground(ctx, r, tone = '#a87b52') {
  ctx.fillStyle = tone; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 150) { ctx.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; ctx.fillRect(0, y, W, 150); ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, y, W, 2); }
  ctx.strokeStyle = 'rgba(60,30,10,0.12)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 160; i += 1) { const y = r() * H; ctx.beginPath(); ctx.moveTo(0, y); for (let x = 0; x <= W; x += 40) ctx.lineTo(x, y + Math.sin(x / 90 + i) * 4); ctx.stroke(); }
  grain(ctx, 10, r);
}
function finishScene(ctx) { warmLight(ctx); vignette(ctx, 0.14); }
/** Scatter n non-overlapping circles of radius rad, returning their centres. */
function scatter(r, n, rad, margin = 60) {
  const pts = []; let tries = 0;
  while (pts.length < n && tries < 4000) {
    tries += 1; const x = margin + rad + r() * (W - 2 * (margin + rad)); const y = margin + rad + r() * (H - 2 * (margin + rad));
    if (pts.every((q) => (q.x - x) ** 2 + (q.y - y) ** 2 > (rad * 2.15) ** 2)) pts.push({ x, y });
  }
  return pts;
}

function button(ctx, r, x, y, rad, colour, style) {
  withShadow(ctx, 14, 6, () => circle(ctx, x, y, rad, colour));
  const g = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.4, rad * 0.1, x, y, rad);
  const pearl = style === 'pearl'; const metal = style === 'metal';
  g.addColorStop(0, shade(colour, metal ? 0.7 : pearl ? 0.55 : 0.3)); g.addColorStop(0.7, colour); g.addColorStop(1, shade(colour, -0.35));
  circle(ctx, x, y, rad, g);
  ctx.strokeStyle = shade(colour, -0.25); ctx.lineWidth = rad * 0.08; ctx.beginPath(); ctx.arc(x, y, rad * 0.78, 0, Math.PI * 2); ctx.stroke();
  if (style === 'wood') { ctx.strokeStyle = 'rgba(60,30,10,0.25)'; ctx.lineWidth = 1.2; for (let k = 0; k < 7; k += 1) { ctx.beginPath(); ctx.arc(x + rad * 1.4, y, rad * (0.8 + k * 0.12), 2.4, 3.9); ctx.stroke(); } }
  if (metal) { circle(ctx, x, y, rad * 0.45, shade(colour, 0.25)); circle(ctx, x - rad * 0.12, y - rad * 0.14, rad * 0.16, 'rgba(255,255,255,0.6)'); return; }
  const holes = style === 'two' ? [[-0.2, 0], [0.2, 0]] : [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]];
  for (const [hx, hy] of holes) { circle(ctx, x + hx * rad, y + hy * rad, rad * 0.09, shade(colour, -0.6)); }
  if (pearl) { ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(x - rad * 0.3, y - rad * 0.35, rad * 0.4, rad * 0.18, -0.6, 0, Math.PI * 2); ctx.fill(); }
}

function spool(ctx, x, y, w, h, colour, flange = '#d8b98a') {
  withShadow(ctx, 16, 8, () => { ctx.fillStyle = flange; ctx.fillRect(x - w * 0.6, y - h / 2, w * 1.2, h); });
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, shade(colour, -0.45)); g.addColorStop(0.35, shade(colour, 0.25)); g.addColorStop(0.55, colour); g.addColorStop(1, shade(colour, -0.5));
  ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - h / 2 + h * 0.08, w, h * 0.84);
  ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
  for (let yy = y - h / 2 + h * 0.1; yy < y + h * 0.42; yy += 3) { ctx.beginPath(); ctx.moveTo(x - w / 2, yy); ctx.lineTo(x + w / 2, yy + 1.5); ctx.stroke(); }
  for (const yy of [y - h / 2, y + h / 2 - h * 0.08]) { const fg = ctx.createLinearGradient(x - w * 0.6, 0, x + w * 0.6, 0); fg.addColorStop(0, shade(flange, -0.3)); fg.addColorStop(0.4, shade(flange, 0.2)); fg.addColorStop(1, shade(flange, -0.35)); ctx.fillStyle = fg; ctx.fillRect(x - w * 0.6, yy, w * 1.2, h * 0.08); }
}

function zip(ctx, x, y, len, tape, teeth, invisible) {
  withShadow(ctx, 12, 6, () => { ctx.fillStyle = tape; ctx.fillRect(x - 34, y, 68, len); });
  ctx.fillStyle = 'rgba(0,0,0,0.08)'; for (let k = y; k < y + len; k += 3) ctx.fillRect(x - 34, k, 68, 1);
  if (invisible) { ctx.fillStyle = shade(tape, -0.2); ctx.fillRect(x - 3, y, 6, len); }
  else for (let k = y + 40; k < y + len - 12; k += 9) { ctx.fillStyle = shade(teeth, 0.2); roundRect(ctx, x - 11, k, 11, 6, 2); ctx.fill(); ctx.fillStyle = shade(teeth, -0.15); roundRect(ctx, x, k + 4.5, 11, 6, 2); ctx.fill(); }
  const sg = ctx.createLinearGradient(x - 18, 0, x + 18, 0); sg.addColorStop(0, '#8d8f94'); sg.addColorStop(0.5, '#eceef2'); sg.addColorStop(1, '#7c7e83');
  withShadow(ctx, 8, 4, () => { ctx.fillStyle = sg; roundRect(ctx, x - 17, y + 12, 34, 34, 7); ctx.fill(); });
  ctx.fillStyle = sg; roundRect(ctx, x - 7, y + 40, 14, 52, 6); ctx.fill(); circle(ctx, x, y + 82, 4, '#55575c');
}

function yarnBall(ctx, r, x, y, rad, colour) {
  withShadow(ctx, 22, 12, () => circle(ctx, x, y, rad, colour));
  const g = ctx.createRadialGradient(x - rad * 0.4, y - rad * 0.4, rad * 0.1, x, y, rad); g.addColorStop(0, shade(colour, 0.3)); g.addColorStop(1, shade(colour, -0.35));
  circle(ctx, x, y, rad, g);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.clip(); ctx.lineWidth = 3.2;
  for (let i = 0; i < 60; i += 1) { ctx.strokeStyle = i % 2 ? shade(colour, 0.15) : shade(colour, -0.2); ctx.beginPath(); const a = r() * Math.PI; ctx.ellipse(x, y, rad * (0.5 + r() * 0.6), rad * (0.15 + r() * 0.35), a, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

function ribbonRoll(ctx, r, x, y, rad, colour, satin) {
  withShadow(ctx, 18, 9, () => circle(ctx, x, y, rad, colour));
  const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.2, x, y, rad); g.addColorStop(0, shade(colour, satin ? 0.35 : 0.15)); g.addColorStop(1, shade(colour, -0.3));
  circle(ctx, x, y, rad, g);
  ctx.strokeStyle = 'rgba(0,0,0,0.10)'; ctx.lineWidth = 1; for (let k = rad * 0.4; k < rad; k += 3) { ctx.beginPath(); ctx.arc(x, y, k, 0, Math.PI * 2); ctx.stroke(); }
  circle(ctx, x, y, rad * 0.36, '#f4efe6'); circle(ctx, x, y, rad * 0.2, '#cfc5b4');
  ctx.save(); ctx.fillStyle = shade(colour, 0.05); ctx.translate(x + rad * 0.95, y); ctx.rotate(0.35 + r() * 0.5); ctx.fillRect(0, -rad * 0.13, rad * 1.2, rad * 0.26); ctx.restore();
}

function tapeMeasure(ctx, x, y) {
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#f2c230'; ctx.lineWidth = 44; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 300, y - 160, x + 520, y + 220, x + 780, y + 40); ctx.stroke();
  ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 2; ctx.setLineDash([2, 12]); ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.bezierCurveTo(x + 300, y - 174, x + 520, y + 206, x + 780, y + 26); ctx.stroke(); ctx.setLineDash([]);
}

function scissors(ctx, x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  const blade = ctx.createLinearGradient(0, -20, 0, 20); blade.addColorStop(0, '#f4f5f7'); blade.addColorStop(0.5, '#a6a9ae'); blade.addColorStop(1, '#e2e4e8');
  withShadow(ctx, 14, 8, () => {
    for (const m of [-1, 1]) { ctx.save(); ctx.rotate(m * 0.12); ctx.fillStyle = blade; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(330, -2); ctx.lineTo(330, 4); ctx.lineTo(0, 12); ctx.fill(); ctx.restore(); }
    for (const m of [-1, 1]) { ctx.lineWidth = 22; ctx.strokeStyle = '#1f2a44'; ctx.beginPath(); ctx.ellipse(-95, m * 48, 58, 34, m * 0.3, 0, Math.PI * 2); ctx.stroke(); }
  });
  circle(ctx, 0, 0, 9, '#555');
  ctx.restore();
}

function pinCushion(ctx, r, x, y) {
  withShadow(ctx, 20, 10, () => circle(ctx, x, y, 120, '#c73a3a'));
  const g = ctx.createRadialGradient(x - 40, y - 50, 10, x, y, 120); g.addColorStop(0, '#ef6b6b'); g.addColorStop(1, '#8e1f1f'); circle(ctx, x, y, 120, g);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; for (let k = 0; k < 8; k += 1) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(k * 0.785) * 120, y + Math.sin(k * 0.785) * 120); ctx.stroke(); }
  for (let i = 0; i < 26; i += 1) { const a = r() * 6.28; const d = r() * 95; const px = x + Math.cos(a) * d; const py = y + Math.sin(a) * d; ctx.strokeStyle = '#d6d8dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 30 * Math.cos(a), py + 30 * Math.sin(a) - 20); ctx.stroke(); circle(ctx, px + 30 * Math.cos(a), py + 30 * Math.sin(a) - 20, 8, pick(r, ['#f2c230', '#2f7de1', '#e24a8d', '#3bb273', '#ffffff', '#7a4bd1'])); }
}

/** Window with wall: shared by blinds and curtain-accessory scenes. */
function wallAndWindow(ctx, r, wall = '#ece6dc') {
  ctx.fillStyle = wall; ctx.fillRect(0, 0, W, H); grain(ctx, 6, r);
  const sky = ctx.createLinearGradient(0, 160, 0, 760); sky.addColorStop(0, '#9fc9ea'); sky.addColorStop(0.65, '#d9ecf7'); sky.addColorStop(0.66, '#3d7fa8'); sky.addColorStop(1, '#2d6a8f');
  ctx.fillStyle = '#f8f8f6'; ctx.fillRect(270, 140, 660, 640); ctx.fillStyle = sky; ctx.fillRect(290, 160, 620, 600);
  ctx.fillStyle = '#f8f8f6'; ctx.fillRect(595, 160, 10, 600);
  ctx.fillStyle = 'rgba(0,0,0,0.07)'; ctx.fillRect(250, 780, 700, 24);
}

const SCENES = {
  buttons(ctx, r, o) {
    linenBackground(ctx, r, o.bg); const pts = scatter(r, o.count || 13, o.size || 78);
    pts.forEach((pt) => button(ctx, r, pt.x, pt.y, (o.size || 78) * (0.75 + r() * 0.35), pick(r, o.colours), o.style || pick(r, ['four', 'two'])));
  },
  zips(ctx, r, o) {
    linenBackground(ctx, r, o.bg); const n = o.colours.length; const gap = W / (n + 1);
    o.colours.forEach((c, i) => zip(ctx, gap * (i + 1), 80 + r() * 40, (o.len || 680) - r() * 80, c, o.teeth || '#c9ccd1', o.invisible));
  },
  spools(ctx, r, o) {
    woodBackground(ctx, r, o.bg || '#b48a60'); const cols = o.colours; const per = Math.ceil(cols.length / 2); const gap = W / (per + 1);
    cols.forEach((c, i) => spool(ctx, gap * ((i % per) + 1), i < per ? 270 : 640, o.w || 92, o.h || 260, c, o.flange));
  },
  yarn(ctx, r, o) { woodBackground(ctx, r, '#9c7350'); scatter(r, o.colours.length, 150, 40).forEach((pt, i) => yarnBall(ctx, r, pt.x, pt.y, 135 + r() * 25, o.colours[i])); },
  ribbons(ctx, r, o) { linenBackground(ctx, r, o.bg); scatter(r, o.colours.length, 130, 40).forEach((pt, i) => ribbonRoll(ctx, r, pt.x, pt.y, 118, o.colours[i], o.satin)); },
  elastic(ctx, r, o) {
    linenBackground(ctx, r, o.bg); scatter(r, o.colours.length, 150, 50).forEach((pt, i) => {
      const c = o.colours[i]; withShadow(ctx, 18, 9, () => circle(ctx, pt.x, pt.y, 140, c));
      for (let k = 140; k > 40; k -= 6) { ctx.strokeStyle = k % 12 ? shade(c, -0.12) : shade(c, 0.1); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(pt.x, pt.y, k, 0, Math.PI * 2); ctx.stroke(); }
      circle(ctx, pt.x, pt.y, 40, '#d9cdb8'); circle(ctx, pt.x, pt.y, 22, '#b3a58d');
    });
  },
  trims(ctx, r, o) {
    linenBackground(ctx, r, o.bg); const n = o.colours.length; const band = H / (n + 1);
    o.colours.forEach((c, i) => {
      const y = band * (i + 1); const kind = o.kinds[i % o.kinds.length];
      withShadow(ctx, 10, 5, () => {
        if (kind === 'pompom') { ctx.fillStyle = c; ctx.fillRect(0, y - 12, W, 18); for (let x = 20; x < W; x += 48) { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 34); ctx.stroke(); circle(ctx, x, y + 46, 16, shade(c, 0.1)); } }
        if (kind === 'braid') { ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.beginPath(); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, y + ((x / 24) % 2 ? 18 : -18)); ctx.stroke(); ctx.strokeStyle = shade(c, -0.25); ctx.lineWidth = 4; ctx.stroke(); }
        if (kind === 'lace') { ctx.fillStyle = c; ctx.fillRect(0, y - 20, W, 14); for (let x = 0; x < W; x += 40) { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 20, y - 6, 20, 0, Math.PI); ctx.stroke(); circle(ctx, x + 20, y + 4, 5, c); } }
        if (kind === 'ribbon') { const g = ctx.createLinearGradient(0, y - 22, 0, y + 22); g.addColorStop(0, shade(c, -0.2)); g.addColorStop(0.4, shade(c, 0.35)); g.addColorStop(1, shade(c, -0.25)); ctx.fillStyle = g; ctx.fillRect(0, y - 22, W, 44); }
        if (kind === 'sequin') { ctx.fillStyle = shade(c, -0.4); ctx.fillRect(0, y - 4, W, 8); for (let x = 10; x < W; x += 22) { const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, 13); g.addColorStop(0, '#fff'); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.4)); circle(ctx, x, y, 12, g); } }
      });
    });
  },
  beads(ctx, r, o) {
    linenBackground(ctx, r, o.bg || '#2c2a2e');
    for (let i = 0; i < (o.count || 900); i += 1) {
      const x = r() * W; const y = r() * H; const rad = (o.size || 9) * (0.7 + r() * 0.6); const c = pick(r, o.colours);
      const g = ctx.createRadialGradient(x - rad * 0.4, y - rad * 0.4, 0.5, x, y, rad); g.addColorStop(0, shade(c, 0.7)); g.addColorStop(0.5, c); g.addColorStop(1, shade(c, -0.5));
      circle(ctx, x, y + 2, rad, 'rgba(0,0,0,0.3)'); circle(ctx, x, y, rad, g);
    }
  },
  fasteners(ctx, r, o) {
    linenBackground(ctx, r, o.bg);
    scatter(r, 22, 46).forEach((pt) => {
      const c = pick(r, o.colours);
      if (o.kind === 'hooks') { ctx.strokeStyle = c; ctx.lineWidth = 6; withShadow(ctx, 8, 4, () => { ctx.beginPath(); ctx.moveTo(pt.x - 26, pt.y + 18); ctx.lineTo(pt.x + 10, pt.y + 18); ctx.arc(pt.x + 10, pt.y, 18, Math.PI / 2, -Math.PI / 2, true); ctx.lineTo(pt.x - 6, pt.y - 18); ctx.stroke(); }); return; }
      withShadow(ctx, 10, 5, () => circle(ctx, pt.x, pt.y, 36, c));
      const g = ctx.createRadialGradient(pt.x - 12, pt.y - 12, 2, pt.x, pt.y, 36); g.addColorStop(0, shade(c, 0.65)); g.addColorStop(1, shade(c, -0.35)); circle(ctx, pt.x, pt.y, 36, g);
      ctx.strokeStyle = shade(c, -0.3); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(pt.x, pt.y, 26, 0, Math.PI * 2); ctx.stroke();
      circle(ctx, pt.x, pt.y, 11, shade(c, 0.3)); circle(ctx, pt.x - 3, pt.y - 3, 4, 'rgba(255,255,255,0.7)');
    });
  },
  tools(ctx, r) { woodBackground(ctx, r, '#b58c62'); tapeMeasure(ctx, 120, 760); pinCushion(ctx, r, 920, 280); ctx.save(); ctx.translate(380, 360); ctx.scale(1.5, 1.5); scissors(ctx, 0, 0, -0.35); ctx.restore(); },
  rod(ctx, r, o) {
    wallAndWindow(ctx, r);
    const y = 110; const metal = ctx.createLinearGradient(0, y - 14, 0, y + 14); metal.addColorStop(0, shade(o.colour, 0.55)); metal.addColorStop(0.5, o.colour); metal.addColorStop(1, shade(o.colour, -0.45));
    withShadow(ctx, 16, 10, () => { ctx.fillStyle = metal; roundRect(ctx, 120, y - 13, 960, 26, 13); ctx.fill(); });
    for (const x of [110, 1090]) { const g = ctx.createRadialGradient(x - 10, y - 12, 3, x, y, 36); g.addColorStop(0, shade(o.colour, 0.6)); g.addColorStop(1, shade(o.colour, -0.45)); withShadow(ctx, 14, 8, () => circle(ctx, x, y, 34, g)); }
    for (let x = 200; x < 1020; x += 64) { ctx.strokeStyle = shade(o.colour, -0.1); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(x, y + 4, 14, 26, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = shade(o.curtain || '#cbb79b', 0); for (const [x0, x1] of [[150, 330], [870, 1050]]) { ctx.fillRect(x0, y + 26, x1 - x0, H); for (let x = x0; x < x1; x += 30) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x, y + 26, 12, H); ctx.fillStyle = o.curtain || '#cbb79b'; } }
  },
  track(ctx, r, o) {
    wallAndWindow(ctx, r); const y = 112;
    withShadow(ctx, 12, 6, () => { const g = ctx.createLinearGradient(0, y - 18, 0, y + 18); g.addColorStop(0, '#fbfbfb'); g.addColorStop(0.6, o.colour); g.addColorStop(1, shade(o.colour, -0.3)); ctx.fillStyle = g; ctx.fillRect(170, y - 18, 860, 36); });
    for (let x = 190; x < 1020; x += 38) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + 16, 16, 14); ctx.fillStyle = '#9ba0a6'; ctx.fillRect(x + 6, y + 30, 4, 16); }
  },
  tape(ctx, r, o) {
    linenBackground(ctx, r, o.bg);
    for (let i = 0; i < 3; i += 1) {
      const y = 170 + i * 250; withShadow(ctx, 10, 5, () => { ctx.fillStyle = '#f7f5ef'; ctx.fillRect(0, y, W, 120); });
      ctx.fillStyle = 'rgba(0,0,0,0.06)'; for (let x = 0; x < W; x += 4) ctx.fillRect(x, y, 1, 120);
      for (const cy of [y + 22, y + 60, y + 98]) { ctx.strokeStyle = '#d8d2c4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(W, cy); ctx.stroke(); }
      if (i === 1) for (let x = 60; x < W; x += 130) { ctx.strokeStyle = o.hook || '#b9bcc2'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y - 20); ctx.arc(x + 16, y - 20, 16, Math.PI, 0); ctx.stroke(); }
    }
  },
  tieback(ctx, r, o) {
    linenBackground(ctx, r, '#d9d0c2'); const c = o.colour;
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k += 1) { ctx.strokeStyle = k ? shade(c, 0.2) : shade(c, -0.2); ctx.lineWidth = k ? 10 : 26; ctx.beginPath(); ctx.moveTo(200, 160); ctx.bezierCurveTo(260, 760, 940, 760, 1000, 160); ctx.stroke(); }
    const x = 600; const y = 520;
    withShadow(ctx, 18, 10, () => { const g = ctx.createRadialGradient(x - 20, y - 20, 4, x, y, 70); g.addColorStop(0, shade(c, 0.35)); g.addColorStop(1, shade(c, -0.35)); circle(ctx, x, y, 66, g); });
    for (let i = 0; i < 90; i += 1) { const dx = (r() - 0.5) * 120; ctx.strokeStyle = r() > 0.5 ? shade(c, 0.15) : shade(c, -0.2); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + dx * 0.5, y + 60); ctx.lineTo(x + dx, y + 330); ctx.stroke(); }
  },
  foam(ctx, r, o) {
    linenBackground(ctx, r, '#d9dcdf'); const c = o.colour || '#f1d87a'; const d = o.depth || 140;
    const face = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
    withShadow(ctx, 30, 20, () => face([[200, 380], [820, 300], [1000, 420], [380, 520]], c));
    face([[380, 520], [1000, 420], [1000, 420 + d], [380, 520 + d]], shade(c, -0.18));
    face([[200, 380], [380, 520], [380, 520 + d], [200, 380 + d]], shade(c, -0.3));
    for (let i = 0; i < 2600; i += 1) { const x = 200 + r() * 800; const y = 300 + r() * (220 + d); ctx.fillStyle = 'rgba(80,60,0,0.12)'; ctx.fillRect(x, y, 2, 2); }
  },
  batting(ctx, r) {
    linenBackground(ctx, r, '#cfd6dc');
    for (let l = 0; l < 4; l += 1) { const y = 260 + l * 90; withShadow(ctx, 20, 8, () => { ctx.fillStyle = '#fbfbf8'; roundRect(ctx, 160 + l * 10, y, 880, 120, 50); ctx.fill(); }); for (let i = 0; i < 700; i += 1) circle(ctx, 170 + r() * 860, y + 10 + r() * 100, 3 + r() * 6, `rgba(220,220,214,${0.3 + r() * 0.4})`); }
  },
  roller(ctx, r, o) {
    wallAndWindow(ctx, r); const drop = o.drop || 380;
    withShadow(ctx, 14, 8, () => { ctx.fillStyle = o.colour; ctx.fillRect(280, 150, 640, drop); }); weaveRegion(ctx, 280, 150, 640, drop, 0.05);
    ctx.fillStyle = shade(o.colour, -0.3); ctx.fillRect(272, 150 + drop - 6, 656, 16);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(266, 134, 668, 26);
    ctx.strokeStyle = '#d9d9d9'; ctx.lineWidth = 3; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(925, 160); ctx.lineTo(925, 560); ctx.stroke(); ctx.setLineDash([]);
  },
  venetian(ctx, r, o) {
    wallAndWindow(ctx, r);
    for (let y = 150; y < 760; y += 30) { const g = ctx.createLinearGradient(0, y, 0, y + 24); g.addColorStop(0, shade(o.colour, 0.3)); g.addColorStop(1, shade(o.colour, -0.25)); withShadow(ctx, 6, 3, () => { ctx.fillStyle = g; ctx.fillRect(278, y, 644, 22); }); }
    ctx.fillStyle = shade(o.colour, -0.35); for (const x of [380, 600, 820]) ctx.fillRect(x, 140, 3, 630);
  },
  vertical(ctx, r, o) {
    wallAndWindow(ctx, r);
    for (let x = 270; x < 930; x += 46) { const g = ctx.createLinearGradient(x, 0, x + 42, 0); g.addColorStop(0, shade(o.colour, -0.25)); g.addColorStop(0.5, shade(o.colour, 0.2)); g.addColorStop(1, shade(o.colour, -0.3)); withShadow(ctx, 8, 2, () => { ctx.fillStyle = g; ctx.fillRect(x, 140, 40, 650); }); }
    ctx.fillStyle = '#efefef'; ctx.fillRect(260, 124, 680, 22);
  },
  towels(ctx, r, o) {
    woodBackground(ctx, r, '#c7a785'); const cols = o.colours;
    cols.forEach((c, i) => {
      const y = 600 - i * 120; const x = 260 + (i % 2) * 18;
      withShadow(ctx, 18, 10, () => { ctx.fillStyle = c; roundRect(ctx, x, y, 680, 130, 40); ctx.fill(); });
      ctx.save(); roundRect(ctx, x, y, 680, 130, 40); ctx.clip(); for (let k = 0; k < 2600; k += 1) circle(ctx, x + r() * 680, y + r() * 130, 2.4, r() > 0.5 ? shade(c, 0.15) : shade(c, -0.15));
      ctx.fillStyle = shade(c, -0.18); ctx.fillRect(x, y + 92, 680, 14); ctx.restore();
    });
  },
  bedding(ctx, r, o) {
    ctx.fillStyle = '#e7e1d8'; ctx.fillRect(0, 0, W, H); grain(ctx, 6, r);
    ctx.fillStyle = '#7b5a3c'; ctx.fillRect(120, 160, 960, 200); // headboard
    for (const x of [230, 620]) withShadow(ctx, 16, 8, () => { ctx.fillStyle = '#f8f6f1'; roundRect(ctx, x, 260, 350, 150, 40); ctx.fill(); });
    const [pat, pctx] = canvas(960, 520); PATTERNS[o.pattern](pctx, o.palette, r, o.scale || 70, 960, 520); weave(pctx, 4, 0.03, 960, 520);
    withShadow(ctx, 24, 14, () => { ctx.save(); roundRect(ctx, 120, 380, 960, 520, 24); ctx.clip(); ctx.drawImage(pat, 120, 380); ctx.restore(); });
    const fg = ctx.createLinearGradient(0, 380, 0, 900); fg.addColorStop(0, 'rgba(255,255,255,0.15)'); fg.addColorStop(1, 'rgba(0,0,0,0.25)'); ctx.fillStyle = fg; ctx.fillRect(120, 380, 960, 520);
  },
  rug(ctx, r, o) {
    woodBackground(ctx, r, '#b08a66'); const x0 = 170; const y0 = 110; const w = 860; const h = 680; const [bg, c1, c2, c3] = o.palette;
    withShadow(ctx, 30, 16, () => { ctx.fillStyle = bg; ctx.fillRect(x0, y0, w, h); });
    ctx.strokeStyle = c1; ctx.lineWidth = 34; ctx.strokeRect(x0 + 40, y0 + 40, w - 80, h - 80);
    ctx.strokeStyle = c2; ctx.lineWidth = 10; ctx.strokeRect(x0 + 80, y0 + 80, w - 160, h - 160);
    if (o.style === 'medallion') {
      ctx.save(); ctx.translate(x0 + w / 2, y0 + h / 2);
      for (let k = 4; k >= 1; k -= 1) { ctx.fillStyle = [c1, c2, c3 || c1, bg][k % 4]; ctx.beginPath(); ctx.moveTo(0, -k * 60); ctx.lineTo(k * 85, 0); ctx.lineTo(0, k * 60); ctx.lineTo(-k * 85, 0); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    } else {
      for (let y = y0 + 120; y < y0 + h - 140; y += 70) { ctx.strokeStyle = (y / 70) % 2 ? c1 : c2; ctx.lineWidth = 16; ctx.beginPath(); for (let x = x0 + 120; x <= x0 + w - 120; x += 40) ctx.lineTo(x, y + ((x / 40) % 2 ? 22 : -22)); ctx.stroke(); }
    }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); for (let i = 0; i < 9000; i += 1) circle(ctx, x0 + r() * w, y0 + r() * h, 1.6, r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.1)'); ctx.restore();
    ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 3; for (let x = x0; x < x0 + w; x += 9) for (const [ya, yb] of [[y0, y0 - 34], [y0 + h, y0 + h + 34]]) { ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x + (r() - 0.5) * 6, yb); ctx.stroke(); }
  },
};
function weaveRegion(ctx, x, y, w, h, a) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y); weave(ctx, 4, a, w, h); ctx.restore(); }

/** Flat-lay or room scene for non-fabric products. */
export async function renderScene(kind, options, seed = 1) {
  const r = rng(seed); const [out, ctx] = canvas();
  SCENES[kind](ctx, r, options);
  finishScene(ctx);
  return out.encode('jpeg', 84);
}

export const PATTERN_NAMES = Object.keys(PATTERNS);
export const SCENE_NAMES = Object.keys(SCENES);

/* ------------------------------------------------------------- flat, to-scale sample
   The demo "photos" are taken to show about 60 cm of fabric across their 1200 px (20 px per cm). A flat
   sample redraws the same pattern at that real-world scale across the whole roll width × 1 metre, with no
   drape or lighting, so the product page can lay rulers over it. */
const PHOTO_PX_PER_CM = W / 60;
const MAX_SAMPLE_PX = 2400;
export const PATTERNED = new Set(['stripe', 'check', 'tartan', 'dots', 'floral', 'ditsy', 'shweshwe', 'ankara', 'damask', 'lace',
  'tiedye', 'leopard', 'chevron', 'geometric', 'paisley', 'leaves', 'brush', 'houndstooth']);

/** True when a demo fabric has a visible repeat worth showing at full width. */
export function isPatterned({ pattern, palette }) {
  return PATTERNED.has(pattern) || ((pattern === 'knit' || pattern === 'canvas') && palette.length > 1);
}

/** Flat sample covering widthCm × lengthCm. Returns { buf, pxPerCm }. */
export async function renderFlatSample({ pattern, palette, scale = 90 }, widthCm, lengthCm = 100, seed = 1) {
  const pxPerCm = Math.min(10, Math.max(5, MAX_SAMPLE_PX / widthCm));
  const w = Math.round(widthCm * pxPerCm); const h = Math.round(lengthCm * pxPerCm);
  const r = rng(seed);
  const [c, ctx] = canvas(w, h);
  PATTERNS[pattern](ctx, palette, r, (scale / PHOTO_PX_PER_CM) * pxPerCm, w, h);
  weave(ctx, 3, 0.025, w, h);
  grain(ctx, 5, r, w, h);
  return { buf: await c.encode('jpeg', 85), pxPerCm };
}

/**
 * Web-sized copies of product photos (pure JS, so it also runs on Cloudflare Workers).
 * /uploads/abc.jpg → /uploads/abc-w900.jpg. Originals are kept for the zoomable gallery.
 */
import jpeg from 'jpeg-js';
import { decodeImage } from './image.js';
import { files } from './storage.js';
import { log } from './log.js';

export const THUMB_WIDTH = 900;
const QUALITY = 78;

export const thumbName = (url) => String(url).replace(/(\.\w+)$/, `-w${THUMB_WIDTH}.jpg`);

/** URL of the web-sized copy. Pure (no disk check): the /uploads handler serves the original if a copy is missing. */
export function thumb(url) {
  if (!url || !url.startsWith('/uploads/')) return url;
  return thumbName(url);
}

/** For a requested "-w900.jpg" name, the original names it may have come from. */
export function thumbSources(name) {
  const suffix = `-w${THUMB_WIDTH}.jpg`;
  const base = String(name).endsWith(suffix) ? String(name).slice(0, -suffix.length) : '';
  const m = base ? [name, base] : null;
  return m ? ['.jpg', '.jpeg', '.png', '.webp'].map((ext) => m[1] + ext) : [];
}

/** Box-filter downscale of RGBA pixels to `w` wide, keeping the aspect ratio. */
function downscale({ width, height, data }, w) {
  const h = Math.max(1, Math.round((height * w) / width));
  const out = Buffer.alloc(w * h * 4);
  const sx = width / w; const sy = height / h;
  for (let y = 0; y < h; y += 1) {
    const y0 = Math.floor(y * sy); const y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
    for (let x = 0; x < w; x += 1) {
      const x0 = Math.floor(x * sx); const x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
      let r = 0; let g = 0; let b = 0; let n = 0;
      for (let yy = y0; yy < y1; yy += 1) {
        for (let xx = x0; xx < x1; xx += 1) {
          const i = (yy * width + xx) * 4;
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n += 1;
        }
      }
      const o = (y * w + x) * 4;
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

/** Web-sized JPEG bytes for an image, or null (unsupported format or already small enough to skip). */
export function makeThumbBuffer(buf) {
  return thumbFromPixels(decodeImage(buf));
}

/** Web-sized JPEG bytes from already-decoded pixels, or null. */
export function thumbFromPixels(img) {
  if (!img) return null;
  const small = img.width > THUMB_WIDTH ? downscale(img, THUMB_WIDTH) : img;
  return Buffer.from(jpeg.encode(small, QUALITY).data);
}

/** Create and store the web-sized copy for an /uploads/ image. Never throws. Returns true if one was stored. */
export async function makeThumb(url, buf = null, pixels = null) {
  try {
    const source = pixels ? null : buf || await files.get(url);
    const out = pixels ? thumbFromPixels(pixels) : source && makeThumbBuffer(source);
    if (!out) return false;
    await files.put(thumbName(url), out); // files.put accepts /uploads/ URLs or bare names
    return true;
  } catch (err) {
    log.error(`Thumbnail failed for ${url}`, err);
    return false;
  }
}

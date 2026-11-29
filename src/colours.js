/**
 * Colour detection for "shop by colour". Decodes a product photo (JPEG/PNG, pure JS so it
 * also runs on Cloudflare), samples ~12k pixels and sorts them into named colour families.
 */
import { decodeImage } from './image.js';
import { files } from './storage.js';

export const FAMILIES = [
  ['white', 'White & ivory', '#f4f1ea'], ['cream', 'Beige & cream', '#dcc7a3'], ['brown', 'Brown', '#7a5232'],
  ['black', 'Black', '#1d1d1f'], ['grey', 'Grey & silver', '#9a9da3'], ['red', 'Red', '#c62f2f'],
  ['pink', 'Pink', '#e48aa8'], ['orange', 'Orange', '#e3792b'], ['yellow', 'Yellow & gold', '#e5c13b'],
  ['green', 'Green', '#3c8a4a'], ['teal', 'Teal', '#1e8a8a'], ['blue', 'Blue', '#2f6fd6'],
  ['navy', 'Navy', '#1d2d5c'], ['purple', 'Purple', '#7d4bb0'], ['multi', 'Multicolour', ''],
];
export const FAMILY_KEYS = FAMILIES.map(([k]) => k);

const SAMPLES = 12000;
const MIN_SHARE = 0.14;
const MAX_FAMILIES = 3;

function hsl(r, g, b) {
  const R = r / 255; const G = g / 255; const B = b / 255;
  const max = Math.max(R, G, B); const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = ((G - B) / d + (G < B ? 6 : 0));
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return [h * 60, s, l];
}

/** Map one pixel to a colour family. */
export function classify(r, g, b) {
  const [h, s, l] = hsl(r, g, b);
  if (l < 0.13) return 'black';
  if (l > 0.86 && s < 0.35) return 'white';
  if (s < 0.14) return l < 0.3 ? 'black' : l > 0.8 ? 'white' : 'grey';
  if (h >= 18 && h < 50) {
    if (l > 0.68 && s < 0.65) return 'cream';
    if (l < 0.42 && s < 0.7) return 'brown';
  }
  if (h < 12 || h >= 345) return l > 0.68 ? 'pink' : 'red';
  if (h < 40) return 'orange';
  if (h < 66) return 'yellow';
  if (h < 165) return 'green';
  if (h < 196) return 'teal';
  if (h < 252) return l < 0.32 ? 'navy' : 'blue';
  if (h < 290) return 'purple';
  return 'pink';
}

/**
 * Analyse image bytes. Returns { hex, families } where families are the dominant colour
 * families, most common first, plus 'multi' for busy multi-coloured prints.
 */
export function analyseImage(buf) {
  return analysePixels(decodeImage(buf));
}

/** Same, for already-decoded pixels (so one decode can serve colours and the web copy). */
export function analysePixels(img) {
  if (!img) return null;
  const { width, height, data } = img;
  const total = width * height;
  const step = Math.max(1, Math.floor(total / SAMPLES));
  const counts = {};
  const sums = {};
  let n = 0;
  for (let p = 0; p < total; p += step) {
    const i = p * 4;
    const fam = classify(data[i], data[i + 1], data[i + 2]);
    counts[fam] = (counts[fam] || 0) + 1;
    const acc = sums[fam] || (sums[fam] = [0, 0, 0]);
    acc[0] += data[i]; acc[1] += data[i + 1]; acc[2] += data[i + 2];
    n += 1;
  }
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const [topFam] = ranked[0];
  const [r, g, b] = sums[topFam].map((v) => Math.round(v / counts[topFam]));
  const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const strong = ranked.filter(([, c]) => c / n >= MIN_SHARE).map(([f]) => f);
  const families = (strong.length ? strong : [topFam]).slice(0, MAX_FAMILIES);
  const chromatic = ranked.filter(([f, c]) => c / n >= 0.08 && !['white', 'black', 'grey', 'cream'].includes(f));
  if (chromatic.length >= 3) families.push('multi');
  return { hex, families };
}

/** Analyse an uploaded file by its public /uploads/ URL. Never throws: colour is a nice-to-have. */
export async function analyseUpload(url, buf = null) {
  try {
    const source = buf || await files.get(url);
    return source ? analyseImage(source) : null;
  } catch {
    return null;
  }
}

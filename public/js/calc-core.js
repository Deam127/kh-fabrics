/**
 * Fabric calculator maths (pure functions — used by the browser and by tests).
 * These are industry rule-of-thumb estimates; the shop always confirms before cutting.
 */

export const CURTAIN_STYLES = {
  pencil: { label: 'Pencil pleat', fullness: 2.25 },
  eyelet: { label: 'Eyelet', fullness: 2.0 },
  pinch: { label: 'Pinch pleat', fullness: 2.25 },
  tab: { label: 'Tab top', fullness: 1.75 },
  sheer: { label: 'Sheer / voile', fullness: 2.5 },
};

const HEM_ALLOWANCE_CM = 30; // heading turn-down + bottom hem
const SIDE_ALLOWANCE_CM = 10; // per panel, both side hems
const SEAM_LOSS_CM = 5; // per width, selvedge and seam
const EXTRA_WIDE_CM = 280;
const MAX_RAILROAD_DROP_CM = 270;

const roundUp = (m, step = 0.1) => Math.ceil(m / step - 1e-9) * step;
const to1 = (n) => Math.round(n * 10) / 10;

/**
 * Curtain fabric for one or more identical windows.
 * @param {{trackCm:number, dropCm:number, windows?:number, style?:string, panels?:1|2, fabricWidthCm?:number, repeatCm?:number}} o
 */
export function curtainEstimate(o) {
  const track = Number(o.trackCm); const drop = Number(o.dropCm);
  if (!(track > 0 && drop > 0)) throw new Error('Enter the track width and drop.');
  const windows = Math.max(1, Math.round(Number(o.windows) || 1));
  const panels = Number(o.panels) === 1 ? 1 : 2;
  const style = CURTAIN_STYLES[o.style] || CURTAIN_STYLES.pencil;
  const fabricWidth = Number(o.fabricWidthCm) || 150;
  const repeat = Math.max(0, Number(o.repeatCm) || 0);

  const finishedWidth = track * style.fullness + panels * SIDE_ALLOWANCE_CM;
  let cutLength = drop + HEM_ALLOWANCE_CM;
  if (repeat > 0) cutLength = Math.ceil(cutLength / repeat) * repeat;

  // Extra-wide curtaining can be "railroaded" (turned sideways) when the drop fits the roll width.
  const railroad = fabricWidth >= EXTRA_WIDE_CM && drop + HEM_ALLOWANCE_CM <= MAX_RAILROAD_DROP_CM;
  let widths; let metresPerWindow;
  if (railroad) {
    widths = 1;
    metresPerWindow = (finishedWidth + 20) / 100;
  } else {
    widths = Math.max(panels, Math.ceil(finishedWidth / (fabricWidth - SEAM_LOSS_CM)));
    if (panels === 2 && widths % 2) widths += 1; // equal panels
    metresPerWindow = (widths * cutLength) / 100;
  }
  const metres = to1(roundUp(metresPerWindow * windows));
  const liningWidths = Math.max(panels, Math.ceil(finishedWidth / (150 - SEAM_LOSS_CM)));
  const liningMetres = to1(roundUp(((liningWidths + (panels === 2 && liningWidths % 2 ? 1 : 0)) * (drop + 20)) / 100 * windows));
  return {
    metres, liningMetres, widths, railroad, styleLabel: style.label, fullness: style.fullness,
    cutLengthCm: Math.round(cutLength), finishedWidthCm: Math.round(finishedWidth), windows,
  };
}

/** Guide quantities in metres of 150 cm fabric. */
export const PROJECTS = {
  'straight-skirt': { label: 'Straight / pencil skirt', base: 1.0, per: 'item' },
  'a-line-skirt': { label: 'A-line or gathered skirt', base: 1.8, per: 'item' },
  blouse: { label: 'Blouse or top', base: 1.5, per: 'item' },
  shirt: { label: 'Shirt', base: 1.8, per: 'item' },
  trousers: { label: 'Trousers', base: 1.6, per: 'item' },
  'short-dress': { label: 'Day dress (knee length)', base: 2.5, per: 'item' },
  'maxi-dress': { label: 'Maxi / evening dress', base: 3.5, per: 'item' },
  gown: { label: 'Ball gown / matric dance dress', base: 5.0, per: 'item' },
  'wedding-gown': { label: 'Wedding gown (main fabric)', base: 6.5, per: 'item' },
  'kids-dress': { label: 'Child’s dress (age 4–8)', base: 1.2, per: 'item' },
  cushion: { label: 'Scatter cushion 45×45 cm (front & back)', base: 0.5, per: 'item' },
  armchair: { label: 'Re-cover an armchair', base: 6.0, per: 'item' },
  'sofa-2': { label: 'Re-cover a 2-seater couch', base: 9.0, per: 'item' },
  'sofa-3': { label: 'Re-cover a 3-seater couch', base: 12.0, per: 'item' },
  tablecloth: { label: 'Tablecloth for 6-seater table', base: 2.6, per: 'item' },
};

export const SIZE_FACTOR = { s: 0.9, m: 1, l: 1.15, xl: 1.3 };

/**
 * @param {{project:string, quantity?:number, size?:string, fabricWidthCm?:number, patterned?:boolean}} o
 */
export function projectEstimate(o) {
  const p = PROJECTS[o.project];
  if (!p) throw new Error('Choose a project.');
  const qty = Math.max(1, Math.round(Number(o.quantity) || 1));
  const width = Number(o.fabricWidthCm) || 150;
  const sizeFactor = SIZE_FACTOR[o.size] || 1;
  const widthFactor = width <= 115 ? 1.4 : width >= 270 ? 0.6 : 150 / width;
  const patternFactor = o.patterned ? 1.1 : 1;
  const metres = to1(roundUp(p.base * sizeFactor * widthFactor * patternFactor * qty, 0.5));
  return { metres, label: p.label, quantity: qty };
}

/** Price range in cents for an estimate (the upper end allows for a little extra). */
export function priceRange(metres, priceCents) {
  if (priceCents == null || !(metres > 0)) return null;
  return { low: Math.round(metres * priceCents), high: Math.round(roundUp(metres * 1.1, 0.5) * priceCents) };
}

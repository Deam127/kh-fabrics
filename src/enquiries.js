/* Enquiry validation and storage, shared by every public form. */
import { db } from './db.js';
import { notifyNewEnquiry } from './mailer.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^[+\d][\d\s()-]{6,}$/;
export const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const asList = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);

const TYPES = ['general', 'product', 'curtains', 'swatch', 'maker'];
const CURTAIN_KEYS = ['product_type', 'room', 'windows', 'width_cm', 'drop_cm', 'lining', 'measure_visit', 'suburb',
  'style', 'fabric', 'fabric_width', 'estimate_metres', 'estimate_lining', 'estimate_price', 'project'];
const MAKER_SERVICES = ['Dressmaking', 'Bridal & evening wear', 'Alterations', 'Traditional wear', 'Curtains & blinds', 'Upholstery', 'Children’s wear'];
export const MAX_SWATCHES = 5;

/** Validate and normalise an enquiry body. Returns { error } or { value }. */
export function validateEnquiry(body) {
  const type = TYPES.includes(body.type) ? body.type : 'general';
  const value = {
    type,
    name: clip(body.name, 120),
    email: clip(body.email, 160).toLowerCase(),
    phone: clip(body.phone, 40),
    message: clip(body.message, 4000),
    product_id: null,
    details: {},
  };
  if (!value.name) return { error: 'Please tell us your name.' };
  if (!value.email && !value.phone) return { error: 'Please give us a phone number or email so we can reply.' };
  if (value.email && !EMAIL_RE.test(value.email)) return { error: 'That email address doesn’t look right.' };
  if (value.phone && !PHONE_RE.test(value.phone)) return { error: 'That phone number doesn’t look right.' };
  if (type === 'general' && !value.message) return { error: 'Please add a short message.' };

  if (type === 'product') {
    const id = Number(body.product_id);
    if (Number.isInteger(id) && id > 0) value.product_id = id;
    if (body.quantity) value.details.quantity = clip(body.quantity, 60);
    if (body.design) value.details.design = clip(body.design, 60);
  }
  if (type === 'curtains') {
    CURTAIN_KEYS.forEach((k) => { if (body[k]) value.details[k] = clip(body[k], 80); });
  }
  if (type === 'maker') {
    const services = asList(body.services).filter((s) => MAKER_SERVICES.includes(s));
    if (!services.length) return { error: 'Please tick at least one service you offer.' };
    value.details.services = services.join(', ');
    ['business', 'area'].forEach((k) => { if (body[k]) value.details[k] = clip(body[k], 80); });
    if (body.instagram) value.details.instagram = clip(body.instagram, 40).replace(/[^\w.@]/g, '');
  }
  if (type === 'swatch') {
    const items = asList(body.swatches).slice(0, MAX_SWATCHES + 1);
    if (!items.length) return { error: 'Your swatch list is empty — add swatches from any fabric page.' };
    if (items.length > MAX_SWATCHES) return { error: `Please choose up to ${MAX_SWATCHES} swatches.` };
    value.swatches = items.map((s) => ({ product_id: Number(s?.product_id), design: clip(s?.design, 40) }))
      .filter((s) => Number.isInteger(s.product_id) && s.product_id > 0);
    const delivery = body.delivery === 'post' ? 'post' : 'collect';
    value.details.delivery = delivery === 'post' ? 'Post to me' : 'Collect in store';
    if (delivery === 'post') {
      const address = clip(body.address, 300);
      if (address.length < 10) return { error: 'Please enter your postal address.' };
      value.details.address = address;
    }
  }
  return { value };
}

/** Store a validated enquiry and notify the shop. Resolves swatch product names from the database. */
export function saveEnquiry(value) {
  let productName = null;
  if (value.type === 'swatch') {
    const find = db.prepare('SELECT id, name FROM products WHERE id = ? AND is_active = 1');
    const resolved = value.swatches.map((s) => ({ ...s, p: find.get(s.product_id) })).filter((s) => s.p);
    if (!resolved.length) throw Object.assign(new Error('Those fabrics are no longer available.'), { status: 400 });
    value.details.swatches = resolved.map((s) => `${s.p.name}${s.design ? ` (${s.design})` : ''}`).join('; ');
    value.product_id = resolved[0].p.id;
  }
  const product = value.product_id ? db.prepare('SELECT id, name FROM products WHERE id = ?').get(value.product_id) : null;
  productName = product?.name;
  const info = db.prepare(`INSERT INTO enquiries (type, name, email, phone, message, product_id, details)
    VALUES (@type, @name, @email, @phone, @message, @product_id, @details)`)
    .run({
      type: value.type, name: value.name, email: value.email, phone: value.phone, message: value.message,
      product_id: product?.id ?? null, details: JSON.stringify(value.details),
    });
  notifyNewEnquiry({ ...value, id: info.lastInsertRowid }, productName);
  return info.lastInsertRowid;
}

/**
 * Online orders: pricing (always from the database, never the browser), order creation,
 * payment state changes and stock movements, plus PayFast signing/verification.
 */
import crypto from 'node:crypto';
import { db, getSettings } from './db.js';
import { EMAIL_RE, PHONE_RE, clip } from './enquiries.js';
import { PAYFAST } from './config.js';

export const MAX_LINES = 30;
const PAYFAST_HOSTS = { live: 'https://www.payfast.co.za', sandbox: 'https://sandbox.payfast.co.za' };

const cents = (v) => (v === '' || v == null ? null : Number(v));

export function paymentOptions(settings = getSettings()) {
  const options = [];
  // Live payments require a passphrase: without one the signature is forgeable.
  if (PAYFAST.merchantId && PAYFAST.merchantKey && (PAYFAST.sandbox || PAYFAST.passphrase)) options.push(['payfast', 'Pay now by card or Instant EFT (PayFast)']);
  if (settings.eft_details) options.push(['eft', 'Bank transfer (EFT)']);
  options.push(['store', 'Pay in store when you collect']);
  return options;
}

/**
 * Price a cart against the live catalogue.
 * @param {{product_id:number, design?:string, qty:number}[]} items
 * @returns {{ lines, subtotal, problems: string[] }}
 */
export function priceCart(items) {
  const list = Array.isArray(items) ? items.slice(0, MAX_LINES) : [];
  const get = db.prepare('SELECT id, name, slug, unit, price_cents, qty, image, is_active FROM products WHERE id = ?');
  const labels = db.prepare("SELECT label FROM product_images WHERE product_id = ? AND label != ''");
  const lines = [];
  const problems = [];
  const used = new Map(); // stock is per product, even when a cart has several designs of it
  for (const raw of list) {
    const p = get.get(Number(raw?.product_id));
    if (!p || !p.is_active || p.price_cents == null) { problems.push('An item in your cart is no longer available online.'); continue; }
    const step = p.unit === 'metre' ? 0.5 : 1;
    const available = p.qty - (used.get(p.id) || 0);
    let qty = Number(raw.qty);
    if (!Number.isFinite(qty) || qty < step) qty = step;
    qty = Math.round(qty / step) * step;
    if (qty > available) {
      if (available < step) { problems.push(`${p.name} has just sold out.`); continue; }
      problems.push(`Only ${p.qty} ${p.unit === 'metre' ? 'm' : ''} of ${p.name} available — we've adjusted your cart.`);
      qty = Math.floor(available / step) * step;
    }
    used.set(p.id, (used.get(p.id) || 0) + qty);
    const designs = labels.all(p.id).map((r) => r.label);
    const design = designs.includes(raw.design) ? raw.design : '';
    lines.push({
      product_id: p.id, name: p.name, slug: p.slug, image: p.image, unit: p.unit, design, qty, step,
      price_cents: p.price_cents, line_cents: Math.round(qty * p.price_cents), max: p.qty,
    });
  }
  return { lines, subtotal: lines.reduce((t, l) => t + l.line_cents, 0), problems };
}

export function deliveryCost(subtotal, settings = getSettings()) {
  const fee = cents(settings.delivery_cents);
  if (fee == null) return null; // delivery not offered
  const freeOver = cents(settings.free_delivery_over_cents);
  return freeOver != null && subtotal >= freeOver ? 0 : fee;
}

const reference = () => `KH-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

/** Validate a checkout and create a pending order. Returns { error } or { order }. */
export function createOrder(body) {
  const settings = getSettings();
  if (settings.orders_enabled !== '1') return { error: 'Online ordering is not open yet.' };
  const customer = { name: clip(body.name, 120), email: clip(body.email, 160).toLowerCase(), phone: clip(body.phone, 40) };
  if (!customer.name) return { error: 'Please enter your name.' };
  if (!EMAIL_RE.test(customer.email)) return { error: 'Please enter a valid email address for your order confirmation.' };
  if (!PHONE_RE.test(customer.phone)) return { error: 'Please enter a phone number we can reach you on.' };
  if (!body.accept_terms) return { error: 'Please accept the terms of sale.' };

  const fulfilment = body.fulfilment === 'deliver' ? 'deliver' : 'collect';
  const address = clip(body.address, 400);
  const methods = paymentOptions(settings).map(([k]) => k);
  const method = methods.includes(body.payment_method) ? body.payment_method : null;
  if (!method) return { error: 'Please choose how you would like to pay.' };
  if (method === 'store' && fulfilment !== 'collect') return { error: 'Pay-in-store is only for orders you collect.' };

  return db.transaction(() => {
    const { lines, subtotal, problems } = priceCart(body.items);
    if (problems.length) return { error: problems.join(' '), problems };
    if (!lines.length) return { error: 'Your cart is empty.' };
    let delivery = 0;
    if (fulfilment === 'deliver') {
      delivery = deliveryCost(subtotal, settings);
      if (delivery == null) return { error: 'Delivery isn’t available yet — please choose collection.' };
      if (address.length < 15) return { error: 'Please enter your full delivery address.' };
    }
    const token = crypto.randomBytes(24).toString('base64url');
    const info = db.prepare(`INSERT INTO orders (reference, token, customer_name, email, phone, fulfilment, address, payment_method,
        subtotal_cents, delivery_cents, total_cents, notes)
      VALUES (@reference, @token, @name, @email, @phone, @fulfilment, @address, @method, @subtotal, @delivery, @total, @notes)`).run({
      reference: reference(), token, ...customer, fulfilment, address: fulfilment === 'deliver' ? address : '', method,
      subtotal, delivery, total: subtotal + delivery, notes: clip(body.notes, 1000),
    });
    const ins = db.prepare(`INSERT INTO order_items (order_id, product_id, name, design, qty, unit, price_cents, line_cents)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    lines.forEach((l) => ins.run(info.lastInsertRowid, l.product_id, l.name, l.design, l.qty, l.unit, l.price_cents, l.line_cents));
    return { order: getOrder(info.lastInsertRowid) };
  })();
}

export function getOrder(id) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) return null;
  return { ...order, items: db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(order.id) };
}

export const orderByToken = (token) => {
  const row = db.prepare('SELECT id FROM orders WHERE token = ?').get(String(token));
  return row ? getOrder(row.id) : null;
};

function moveStockForOrder(order, direction, note, userId = null) {
  const prod = db.prepare('SELECT qty FROM products WHERE id = ?');
  const upd = db.prepare("UPDATE products SET qty = ?, updated_at = datetime('now') WHERE id = ?");
  const log = db.prepare(`INSERT INTO stock_movements (product_id, change, balance_after, reason, note, user_id)
    VALUES (?, ?, ?, 'order', ?, ?)`);
  const shortages = [];
  order.items.forEach((it) => {
    const p = it.product_id && prod.get(it.product_id);
    if (!p) return;
    const change = direction * it.qty;
    const balance = Math.round((p.qty + change) * 100) / 100;
    // A negative balance means we've been paid for more than the system says we hold.
    // Record it truthfully, and report it so staff can check the shelf and contact the customer.
    if (balance < 0) shortages.push(`${it.name}: short ${Math.abs(balance)} ${it.unit === 'metre' ? 'm' : ''}`.trim());
    upd.run(balance, it.product_id);
    log.run(it.product_id, change, balance, `${note} ${order.reference}`, userId);
  });
  return shortages;
}

/** Prefix a visible warning to an order's staff notes. */
export function flagOrder(orderId, warning) {
  db.prepare("UPDATE orders SET staff_notes = ? || CASE WHEN staff_notes = '' THEN '' ELSE char(10) || staff_notes END, updated_at = datetime('now') WHERE id = ?")
    .run(`⚠ ${warning}`, orderId);
}

/**
 * Mark a pending order paid and take its stock. Idempotent.
 * Returns { changed, shortages } — shortages list lines the shop didn't have enough of.
 */
export function markPaidDetailed(orderId, paymentRef = '', userId = null) {
  return db.transaction(() => {
    const order = getOrder(orderId);
    if (!order || order.status !== 'pending') return { changed: false, shortages: [], status: order?.status };
    db.prepare("UPDATE orders SET status = 'paid', paid_at = datetime('now'), payment_ref = ?, updated_at = datetime('now') WHERE id = ?")
      .run(clip(paymentRef, 80), order.id);
    const shortages = moveStockForOrder(order, -1, 'Order', userId);
    if (shortages.length) flagOrder(order.id, `SHORT STOCK, check the shelf before cutting: ${shortages.join('; ')}`);
    return { changed: true, shortages };
  })();
}

export const markPaid = (orderId, paymentRef = '', userId = null) => markPaidDetailed(orderId, paymentRef, userId).changed;

const FLOW = { pending: ['paid', 'cancelled'], paid: ['ready', 'cancelled'], ready: ['completed', 'cancelled'], completed: [], cancelled: [] };

/** Staff status change. Cancelling a paid order puts its stock back. */
export function setOrderStatus(orderId, next, userId = null) {
  return db.transaction(() => {
    const order = getOrder(orderId);
    if (!order) return { error: 'Order not found.' };
    if (next === 'paid') return markPaid(order.id, 'Marked paid by staff', userId) ? { ok: true } : { error: 'Order is not awaiting payment.' };
    if (!FLOW[order.status].includes(next)) return { error: `Can’t move an order from ${order.status} to ${next}.` };
    if (next === 'cancelled' && order.status !== 'pending') moveStockForOrder(order, 1, 'Cancelled', userId);
    db.prepare("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?").run(next, order.id);
    return { ok: true };
  })();
}

/* ---------------------------------------------------------------- PayFast */

/** PHP-style urlencode, which is what PayFast signs with. */
export function pfEncode(value) {
  return encodeURIComponent(String(value).trim())
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

export function pfSignature(pairs, passphrase) {
  const str = pairs.filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${pfEncode(v)}`).join('&')
    + (passphrase ? `&passphrase=${pfEncode(passphrase)}` : '');
  return crypto.createHash('md5').update(str).digest('hex');
}

export function payfastHost(pf = PAYFAST) {
  return pf.sandbox ? PAYFAST_HOSTS.sandbox : PAYFAST_HOSTS.live;
}

/** Fields for the auto-submitting form that sends the customer to PayFast. */
export function payfastForm(order, siteUrl, pf = PAYFAST) {
  const [first, ...rest] = order.customer_name.split(' ');
  const pairs = [
    ['merchant_id', pf.merchantId], ['merchant_key', pf.merchantKey],
    ['return_url', `${siteUrl}/order/${order.token}?paid=1`], ['cancel_url', `${siteUrl}/cart?cancelled=1`],
    ['notify_url', `${siteUrl}/api/payfast/notify`],
    ['name_first', first.slice(0, 100)], ['name_last', rest.join(' ').slice(0, 100)], ['email_address', order.email],
    ['m_payment_id', order.reference], ['amount', (order.total_cents / 100).toFixed(2)],
    ['item_name', `K & H Fabrics order ${order.reference}`],
  ].filter(([, v]) => v !== '' && v != null);
  return { action: `${payfastHost(pf)}/eng/process`, fields: [...pairs, ['signature', pfSignature(pairs, pf.passphrase)]] };
}

/**
 * Verify and apply a PayFast ITN (payment notification).
 * `pairs` are the posted fields in the order received. `validate` asks PayFast to confirm (injectable for tests).
 */
export async function handlePayfastItn(pairs, { validate, pf = PAYFAST } = {}) {
  const data = Object.fromEntries(pairs);
  const unsigned = pairs.filter(([k]) => k !== 'signature');
  if (pfSignature(unsigned, pf.passphrase) !== data.signature) return { ok: false, reason: 'bad signature' };
  if (!pf.merchantId || data.merchant_id !== pf.merchantId) return { ok: false, reason: 'wrong merchant' };
  const order = db.prepare('SELECT id, total_cents, status FROM orders WHERE reference = ?').get(String(data.m_payment_id));
  if (!order) return { ok: false, reason: 'unknown order' };
  if (Math.abs(Math.round(Number(data.amount_gross) * 100) - order.total_cents) > 1) return { ok: false, reason: 'amount mismatch' };
  const ref = `PayFast ${data.pf_payment_id || ''}`.trim();
  let confirmed;
  try {
    confirmed = await validate(unsigned.map(([k, v]) => `${k}=${pfEncode(v)}`).join('&'));
  } catch {
    // PayFast won't resend after our 200, so never drop this silently: flag the order for a manual check.
    if (data.payment_status === 'COMPLETE') flagOrder(order.id, `PayFast says PAID (${ref}) but we couldn't confirm it with PayFast. Check the PayFast dashboard, then mark paid.`);
    return { ok: false, reason: 'validate unreachable', orderId: order.id, needsAttention: true };
  }
  if (!confirmed) return { ok: false, reason: 'not validated' };
  if (data.payment_status !== 'COMPLETE') return { ok: true, orderId: order.id, status: data.payment_status, changed: false };
  const result = markPaidDetailed(order.id, ref);
  if (!result.changed && result.status !== 'paid' && result.status !== 'ready' && result.status !== 'completed') {
    // e.g. staff cancelled the order before the payment came through: the customer has been charged.
    flagOrder(order.id, `Payment received (${ref}) for an order that is ${result.status}. Refund or reinstate it.`);
    return { ok: true, orderId: order.id, status: data.payment_status, changed: false, needsAttention: true };
  }
  return { ok: true, orderId: order.id, status: data.payment_status, changed: result.changed, shortages: result.shortages };
}

const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Ask PayFast to confirm a notification, retrying transient failures. Throws if PayFast can't be reached. */
export async function payfastValidate(paramString, pf = PAYFAST, attempts = 3) {
  for (let i = 1; ; i += 1) {
    try {
      const res = await fetch(`${payfastHost(pf)}/eng/query/validate`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: paramString,
        signal: AbortSignal.timeout(15000),
      });
      if (res.status >= 500) throw new Error(`PayFast validate HTTP ${res.status}`);
      return (await res.text()).trim() === 'VALID';
    } catch (err) {
      if (i >= attempts) throw err;
      await sleep(2000 * i);
    }
  }
}

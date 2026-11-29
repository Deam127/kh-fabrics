/* Cart, checkout, order status and PayFast notifications. */
import express from 'express';
import { getSettings } from '../db.js';
import { SITE_URL } from '../config.js';
import { rateLimit } from '../auth.js';
import { log } from '../log.js';
import { sendOrderEmails, sendMail } from '../mailer.js';
import {
  priceCart, deliveryCost, paymentOptions, createOrder, orderByToken, getOrder, payfastForm, handlePayfastItn, payfastValidate,
} from '../orders.js';
import * as shop from '../views/shop.js';

export const shopRouter = express.Router();

const ordersOn = (req, res, next) => (getSettings().orders_enabled === '1' ? next() : res.redirect(302, '/catalogue'));

shopRouter.get('/cart', ordersOn, (req, res) => {
  const settings = getSettings();
  res.send(shop.cartPage({ settings, payments: paymentOptions(settings), cancelled: req.query.cancelled === '1' }));
});

shopRouter.get('/terms', (_req, res) => res.send(shop.termsPage({ settings: getSettings() })));

/** Live price check for the cart in the browser. */
shopRouter.post('/api/cart', express.json({ limit: '20kb' }), rateLimit({ windowMs: 60 * 1000, max: 60 }), (req, res) => {
  const settings = getSettings();
  if (settings.orders_enabled !== '1') return res.status(403).json({ ok: false, error: 'Online ordering is not open yet.' });
  const { lines, subtotal, problems } = priceCart(req.body?.items);
  res.json({ ok: true, lines, subtotal, problems, delivery: deliveryCost(subtotal, settings) });
});

shopRouter.post('/api/orders', express.json({ limit: '30kb' }), rateLimit({ windowMs: 15 * 60 * 1000, max: 10 }), (req, res) => {
  const { error, order } = createOrder(req.body || {});
  if (error) return res.status(400).json({ ok: false, error });
  sendOrderEmails(order, 'placed');
  const payfast = order.payment_method === 'payfast' ? payfastForm(order, SITE_URL) : null;
  res.json({ ok: true, url: `/order/${order.token}`, payfast });
});

shopRouter.get('/order/:token', (req, res, next) => {
  const order = orderByToken(req.params.token);
  if (!order) return next();
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.send(shop.orderPage({ settings: getSettings(), order, justPaid: req.query.paid === '1' }));
});

/** PayFast server-to-server notification. Always answer 200 quickly; work out validity ourselves. */
shopRouter.post('/api/payfast/notify', express.urlencoded({ extended: false, limit: '20kb' }), rateLimit({ windowMs: 60 * 1000, max: 60 }), async (req, res) => {
  res.status(200).end();
  try {
    const pairs = Object.entries(req.body || {}).map(([k, v]) => [k, String(v)]);
    const result = await handlePayfastItn(pairs, { validate: (s) => payfastValidate(s) });
    if (result.needsAttention) {
      const o = getOrder(result.orderId);
      log.error('PayFast payment needs attention', `${o.reference}: ${result.reason || 'status conflict'}`);
      sendMail({ to: getSettings().notify_email, subject: `ACTION NEEDED: PayFast payment for ${o.reference}`,
        text: `A PayFast payment for order ${o.reference} needs checking. See the order notes:
${SITE_URL}/portal#/orders/${o.id}` });
      return;
    }
    if (!result.ok) { log.error('PayFast ITN rejected', result.reason); return; }
    if (result.changed) sendOrderEmails(getOrder(result.orderId), 'paid');
  } catch (err) {
    log.error('PayFast ITN failed', err);
  }
});

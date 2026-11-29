import nodemailer from 'nodemailer';
import { SMTP, SITE_URL } from './config.js';
import { getSettings } from './db.js';
import { log } from './log.js';

/* Two ways to send: SMTP via nodemailer (Node hosting), or a sender function installed with
   useMailSender() — on Cloudflare that is the Email Service binding (see src/cf/worker.js). */
let smtp = null;
function smtpTransport() {
  if (!SMTP.host) return null;
  smtp ??= nodemailer.createTransport({
    host: SMTP.host, port: SMTP.port, secure: SMTP.port === 465,
    auth: SMTP.user ? { user: SMTP.user, pass: SMTP.pass } : undefined,
  });
  return smtp;
}

let customSender = null;
/** Install a sender: async ({ to, subject, text, replyTo, unsubscribe }) => void. */
export function useMailSender(fn) { customSender = fn; }

export const emailEnabled = () => Boolean(customSender || SMTP.host);

/** Send a plain-text email. Never throws: returns false if email is off or sending failed. */
export async function sendMail({ to, subject, text, replyTo, unsubscribe }) {
  if (!to || !emailEnabled()) return false;
  try {
    if (customSender) {
      await customSender({ to, subject, text, replyTo, unsubscribe });
      return true;
    }
    await smtpTransport().sendMail({
      from: SMTP.from || SMTP.user, to, subject, text, replyTo,
      ...(unsubscribe && { list: { unsubscribe: { url: unsubscribe, comment: 'Unsubscribe' } } }),
    });
    return true;
  } catch (err) {
    log.error(`Email to ${to} failed`, err);
    return false;
  }
}

const TYPE_LABEL = {
  general: 'General enquiry', product: 'Fabric enquiry', curtains: 'Curtain & blind quote request',
  swatch: 'Swatch request', maker: 'Maker directory application',
};

/** Emails the shop when a new enquiry lands. */
export function notifyNewEnquiry(enquiry, productName) {
  const lines = [
    `${TYPE_LABEL[enquiry.type] || 'Enquiry'} from ${enquiry.name}`, '',
    `Phone: ${enquiry.phone || '-'}`, `Email: ${enquiry.email || '-'}`,
    productName && enquiry.type !== 'swatch' ? `Product: ${productName}` : '',
    ...Object.entries(enquiry.details || {}).map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`),
    '', enquiry.message || '', '',
    `Open in the portal: ${SITE_URL}/portal#/enquiries/${enquiry.id}`,
  ];
  return sendMail({
    to: getSettings().notify_email, replyTo: enquiry.email || undefined,
    subject: `New ${TYPE_LABEL[enquiry.type] || 'enquiry'} — ${enquiry.name}`, text: lines.join('\n'),
  });
}

const rands = (c) => `R ${(c / 100).toFixed(2)}`;

function orderText(order) {
  return [
    ...order.items.map((i) => `  ${i.qty} ${i.unit === 'metre' ? 'm' : '×'} ${i.name}${i.design ? ` (${i.design})` : ''} — ${rands(i.line_cents)}`),
    order.delivery_cents ? `  Delivery — ${rands(order.delivery_cents)}` : '',
    `  Total — ${rands(order.total_cents)}`,
  ].filter(Boolean).join('\n');
}

/** Confirmation to the customer and a heads-up to the shop when an order is placed or paid. */
export function sendOrderEmails(order, event) {
  const s = getSettings();
  const link = `${SITE_URL}/order/${order.token}`;
  const customer = {
    placed: [`Thank you for your order ${order.reference}.`, '', orderText(order), '',
      order.payment_method === 'eft' ? `Please pay by EFT using reference ${order.reference}:\n${s.eft_details}` : '',
      order.payment_method === 'store' ? 'You can pay when you collect in store.' : '',
      `Track your order: ${link}`],
    paid: [`We’ve received payment for order ${order.reference}. We’ll let you know when it’s ready.`, '', orderText(order), '', link],
    ready: [order.fulfilment === 'collect'
      ? `Your order ${order.reference} is ready for collection at ${s.address_line1}, ${s.address_line2}.`
      : `Your order ${order.reference} is on its way.`, '', link],
  }[event];
  sendMail({ to: order.email, subject: `K & H Fabrics — order ${order.reference}`, text: [`Hi ${order.customer_name.split(' ')[0]},`, '', ...customer, '', 'K & H Fabrics', s.phone].join('\n') });
  if (event !== 'ready') {
    sendMail({ to: s.notify_email, subject: `${event === 'paid' ? 'PAID' : 'New'} order ${order.reference} — ${rands(order.total_cents)}`,
      text: [`${order.customer_name} · ${order.phone} · ${order.email}`, `${order.fulfilment === 'deliver' ? `Deliver to: ${order.address}` : 'Collect in store'}`,
        `Payment: ${order.payment_method}`, '', orderText(order), '', `${SITE_URL}/portal#/orders/${order.id}`].join('\n') });
  }
}

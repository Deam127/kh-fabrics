import { html, rand } from './helpers.js';
import { layout, icon } from './layout.js';

const STATUS = {
  pending: ['Awaiting payment', 'We’ve received your order.'],
  paid: ['Paid — being prepared', 'Payment received. We’re cutting and packing your order.'],
  ready: ['Ready', 'Your order is ready.'],
  completed: ['Completed', 'Thank you for shopping with us!'],
  cancelled: ['Cancelled', 'This order was cancelled. Please contact us if this is unexpected.'],
};

export function cartPage({ settings, payments, cancelled }) {
  const deliveryOn = settings.delivery_cents !== '';
  const body = html`
<section class="section section-tight"><div class="wrap">
  <h1 class="page-title">Your cart</h1>
  ${cancelled ? html`<div class="notice">Payment was cancelled, so nothing was charged. Your cart is still here. Try again, or choose another payment method.</div>` : ''}
  <div class="checkout" data-checkout>
    <div>
      <div class="cart-lines" data-cart-lines><p class="muted">Loading your cart…</p></div>
      <p class="muted small">Fabric is cut to order in 0.5 m steps. Prices include VAT.</p>
    </div>
    <form class="enquiry-form checkout-form" data-checkout-form novalidate>
      <h3>Checkout</h3>
      <div class="grid-2"><label>Full name<input name="name" required maxlength="120" autocomplete="name"></label>
        <label>Phone<input name="phone" type="tel" required maxlength="40" autocomplete="tel"></label></div>
      <label>Email<input name="email" type="email" required maxlength="160" autocomplete="email"></label>
      <fieldset class="radio-row"><legend>Delivery</legend>
        <label><input type="radio" name="fulfilment" value="collect" checked> Collect in store (free)</label>
        ${deliveryOn ? html`<label><input type="radio" name="fulfilment" value="deliver"> Deliver to me</label>` : ''}</fieldset>
      ${deliveryOn ? html`<label data-address hidden>Delivery address<textarea name="address" rows="3" maxlength="400" autocomplete="street-address"></textarea>
        <span class="hint">${settings.delivery_note}</span></label>` : ''}
      <fieldset class="radio-row radio-col"><legend>Payment</legend>
        ${payments.map(([k, label], i) => html`<label data-pay="${k}"><input type="radio" name="payment_method" value="${k}" ${i === 0 ? 'checked' : ''}> ${label}</label>`)}</fieldset>
      <label>Order notes<textarea name="notes" rows="2" maxlength="1000" placeholder="Anything we should know?"></textarea></label>
      <div class="totals" data-totals></div>
      <label class="consent"><input type="checkbox" name="accept_terms" required> I accept the <a href="/terms" target="_blank">terms of sale</a>.</label>
      <button class="btn btn-lg btn-gold" type="submit">Place order</button>
      <p class="form-status" role="status" aria-live="polite"></p>
    </form>
  </div>
</div></section>`;
  return layout({ settings, title: 'Cart', path: '/cart', body });
}

export function orderPage({ settings, order: o, justPaid }) {
  const [label, blurb] = STATUS[o.status];
  const waiting = justPaid && o.status === 'pending';
  const body = html`
<section class="section section-tight"><div class="wrap narrow">
  <p class="eyebrow">Order ${o.reference}</p>
  <h1 class="page-title">${waiting ? 'Thank you! Confirming your payment…' : label}</h1>
  <p class="lede-dark">${waiting ? 'This usually takes a few seconds. Refresh this page shortly. You’ll also get an email.' : blurb}</p>
  ${o.status === 'pending' && o.payment_method === 'eft' ? html`<div class="panel-card pay-box"><h3>Pay by EFT</h3>
    <pre>${settings.eft_details}</pre><p>Use <strong>${o.reference}</strong> as your payment reference and send proof of payment to ${settings.email} or WhatsApp ${settings.mobile}.</p></div>` : ''}
  ${o.status === 'pending' && o.payment_method === 'store' ? html`<div class="panel-card pay-box"><h3>Pay when you collect</h3><p>We’ll WhatsApp or email you when it’s ready at ${settings.address_line1}.</p></div>` : ''}
  <div class="panel-card">
    <table class="order-table">${o.items.map((i) => html`<tr><td>${i.name}${i.design ? html`<br><small class="muted">${i.design}</small>` : ''}</td>
      <td class="num">${i.qty}${i.unit === 'metre' ? ' m' : ''} × ${rand(i.price_cents)}</td><td class="num">${rand(i.line_cents)}</td></tr>`)}
      ${o.delivery_cents ? html`<tr><td>Delivery</td><td></td><td class="num">${rand(o.delivery_cents)}</td></tr>` : ''}
      <tr class="total"><td>Total</td><td></td><td class="num">${rand(o.total_cents)}</td></tr></table>
    <p class="muted small">${o.fulfilment === 'collect' ? `Collect from ${settings.address_line1}, ${settings.address_line2}.` : `Delivering to: ${o.address}`}</p>
  </div>
  <p><a class="btn btn-outline" href="https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(`Hi, about my order ${o.reference}…`)}" target="_blank" rel="noopener">${icon('wa')} Questions? WhatsApp us</a></p>
</div></section>`;
  return layout({ settings, title: `Order ${o.reference}`, path: '/order', body });
}

export function termsPage({ settings }) {
  const body = html`<section class="section"><div class="wrap narrow prose">
  <h1>Terms of sale</h1>
  <p class="notice">Draft. K &amp; H Fabrics must review and confirm these terms before online ordering is switched on.</p>
  <h2>Prices</h2><p>All prices are in South African Rand and include VAT. Prices and availability can change without notice. Your order is confirmed at the price shown when you placed it.</p>
  <h2>Cut fabric</h2><p>Fabric is cut to order in 0.5 m steps. Because it is cut specially for you, cut fabric cannot be returned or exchanged unless it is faulty. Please check colours with a swatch if you are unsure.</p>
  <h2>Faulty items</h2><p>Let us know within 7 days of receiving your order, before cutting or sewing, and we will replace or refund faulty items in line with the Consumer Protection Act.</p>
  <h2>Payment</h2><p>Card and Instant EFT payments are processed securely by PayFast. We never see or store your card details. EFT orders are prepared once payment reflects.</p>
  <h2>Collection &amp; delivery</h2><p>Collection orders can be picked up at ${settings.address_line1}, ${settings.address_line2} during trading hours once we confirm they are ready. ${settings.delivery_note}</p>
  <h2>Contact</h2><p>${settings.business_name} · ${settings.phone} · ${settings.email}</p>
</div></section>`;
  return layout({ settings, title: 'Terms of Sale', path: '/terms', body });
}

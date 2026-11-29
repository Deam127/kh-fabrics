import { h, api, toast, busy, rand, when, formData } from './ui.js';
import { menuButton } from './dashboard.js';

const hashQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');
const STATUS = { pending: 'Awaiting payment', paid: 'Paid — to prepare', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled' };
const PILL = { pending: 'pill-in_progress', paid: 'pill-new', ready: 'pill-quoted', completed: 'pill-won', cancelled: 'pill-closed' };
const PAY = { payfast: 'PayFast', eft: 'EFT', store: 'Pay in store' };
const NEXT = {
  pending: [['paid', 'Mark as paid'], ['cancelled', 'Cancel order']],
  paid: [['ready', 'Ready for collection / dispatched'], ['cancelled', 'Cancel & restock']],
  ready: [['completed', 'Completed'], ['cancelled', 'Cancel & restock']],
};

export async function ordersView(view) {
  const status = hashQuery().get('status') || 'open';
  const [{ orders, payfast, sandbox }, { settings }] = await Promise.all([
    api(`/orders?status=${encodeURIComponent(status === 'all' ? '' : status)}`), api('/settings')]);
  const tab = (k, l) => h`<a href="#/orders?status=${k}" class="${status === k ? 'on' : ''}">${l}</a>`;
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Online orders</h1>
    <p class="muted" style="margin:.3rem 0 0">Online ordering is <strong>${settings.orders_enabled === '1' ? 'ON' : 'OFF'}</strong>.
      ${payfast ? h`PayFast connected${sandbox ? ' (test mode)' : ''}.` : 'PayFast not connected yet: customers can pay by EFT or in store.'}
      <a href="#/settings">Ordering settings →</a></p></div></div>
  <div class="tabs">${tab('open', 'Open')}${tab('pending', 'Awaiting payment')}${tab('paid', 'To prepare')}${tab('ready', 'Ready')}${tab('completed', 'Completed')}${tab('cancelled', 'Cancelled')}${tab('all', 'All')}</div>
  ${orders.length ? h`<div class="table-wrap"><table class="list"><thead><tr><th>Order</th><th>Customer</th><th>Delivery</th><th>Payment</th><th>Status</th><th class="num">Total</th><th class="num">Placed</th></tr></thead><tbody>
    ${orders.map((o) => h`<tr class="click" data-href="#/orders/${o.id}"><td><strong>${o.reference}</strong>${o.flagged ? h` <span class="pill pill-low">⚠ Check</span>` : ''}</td><td>${o.customer_name}<div class="muted small">${o.phone}</div></td>
      <td>${o.fulfilment === 'collect' ? 'Collect' : 'Deliver'}</td><td>${PAY[o.payment_method]}</td><td><span class="pill ${PILL[o.status]}">${STATUS[o.status]}</span></td>
      <td class="num">${rand(o.total_cents)}</td><td class="num muted small">${when(o.created_at)}</td></tr>`)}</tbody></table></div>`
    : h`<div class="panel empty">${settings.orders_enabled === '1' ? 'No orders here yet.' : 'Online ordering is switched off. Turn it on in Settings once prices and stock are captured.'}</div>`}`);
  view.querySelectorAll('tr[data-href]').forEach((tr) => { tr.onclick = () => { location.hash = tr.dataset.href; }; });
}

export async function orderView(view, ctx) {
  const { order: o } = await api(`/orders/${ctx.params[0]}`);
  const wa = o.phone.replace(/\D/g, '').replace(/^0/, '27');
  const readyMsg = encodeURIComponent(`Hi ${o.customer_name.split(' ')[0]}, your K & H Fabrics order ${o.reference} is ready ${o.fulfilment === 'collect' ? 'for collection' : 'and on its way'}. Thank you!`);
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<p class="muted" style="margin:0"><a href="#/orders">← Orders</a></p>
    <h1>${o.reference}</h1><p class="muted" style="margin:.2rem 0 0"><span class="pill ${PILL[o.status]}">${STATUS[o.status]}</span> · placed ${when(o.created_at)} · ${PAY[o.payment_method]}${o.payment_ref ? ` · ${o.payment_ref}` : ''}</p></div>
    <div class="row"><a class="btn" href="https://wa.me/${wa}?text=${readyMsg}" target="_blank" rel="noopener">WhatsApp ${o.customer_name.split(' ')[0]}</a>
      <a class="btn btn-light" href="tel:${o.phone.replace(/\s/g, '')}">Call</a><a class="btn btn-light" href="mailto:${o.email}?subject=${encodeURIComponent(`Your order ${o.reference}`)}">Email</a></div></div>
  <div class="two-col">
    <section class="panel">
      <h2>Items to cut &amp; pack</h2>
      <table class="list"><tbody>${o.items.map((i) => h`<tr><td><strong>${i.name}</strong>${i.design ? h`<div class="muted small">${i.design}</div>` : ''}</td>
        <td class="num">${i.qty} ${i.unit === 'metre' ? 'm' : '×'}</td><td class="num">${rand(i.price_cents)}</td><td class="num">${rand(i.line_cents)}</td></tr>`)}
        ${o.delivery_cents ? h`<tr><td>Delivery</td><td></td><td></td><td class="num">${rand(o.delivery_cents)}</td></tr>` : ''}
        <tr><td><strong>Total</strong></td><td></td><td></td><td class="num"><strong>${rand(o.total_cents)}</strong></td></tr></tbody></table>
      <div class="enq-detail" style="margin-top:1rem"><dl>
        <dt>Customer</dt><dd>${o.customer_name}</dd><dt>Phone</dt><dd>${o.phone}</dd><dt>Email</dt><dd>${o.email}</dd>
        <dt>Delivery</dt><dd>${o.fulfilment === 'collect' ? 'Collect in store' : o.address}</dd>
        ${o.notes ? h`<dt>Customer notes</dt><dd>${o.notes}</dd>` : ''}</dl></div>
    </section>
    <div>
      ${NEXT[o.status] ? h`<section class="panel"><h2>Next step</h2><div class="row">${NEXT[o.status].map(([k, l]) => h`<button class="btn ${k === 'cancelled' ? 'btn-danger' : ''}" data-status="${k}" type="button">${l}</button>`)}</div>
        <p class="muted small">Marking paid takes the items off stock. Cancelling a paid order puts them back. The customer is emailed when an order is paid or ready (if email is set up).</p></section>` : ''}
      <form class="panel" id="oform"><label>Staff notes<textarea name="staff_notes" rows="5">${o.staff_notes}</textarea></label><button class="btn btn-light" type="submit">Save notes</button></form>
    </div>
  </div>`);
  view.querySelectorAll('[data-status]').forEach((b) => {
    b.onclick = () => {
      if (b.dataset.status === 'cancelled' && !window.confirm('Cancel this order?')) return;
      busy(b, async () => { await api(`/orders/${o.id}`, { method: 'PATCH', body: { status: b.dataset.status } }); toast('Order updated'); orderView(view, ctx); });
    };
  });
  const form = view.querySelector('#oform');
  form.onsubmit = (e) => { e.preventDefault(); busy(form.querySelector('button'), async () => { await api(`/orders/${o.id}`, { method: 'PATCH', body: formData(form) }); toast('Saved'); }); };
}

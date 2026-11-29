import { h, api, toast, busy, when, STATUS_LABEL, TYPE_LABEL, formData, confirmDialog } from './ui.js';
import { menuButton } from './dashboard.js';

const hashQuery = () => new URLSearchParams(location.hash.split('?')[1] || '');
const DETAIL_LABEL = {
  quantity: 'Quantity', design: 'Design / colourway', product_type: 'Product', room: 'Room', windows: 'Windows', width_cm: 'Width (cm)',
  drop_cm: 'Drop (cm)', lining: 'Lining', measure_visit: 'Measuring', suburb: 'Suburb',
  style: 'Style', fabric: 'Fabric', fabric_width: 'Fabric width', estimate_metres: 'Estimate', estimate_lining: 'Lining estimate',
  estimate_price: 'Price estimate', project: 'Project', swatches: 'Swatches', delivery: 'Delivery', address: 'Address',
  services: 'Services', business: 'Business', area: 'Area', instagram: 'Instagram',
};

export async function enquiriesView(view, { refreshBadge }) {
  const status = hashQuery().get('status') || 'open';
  const { enquiries } = await api(`/enquiries?status=${encodeURIComponent(status === 'all' ? '' : status)}`);
  const tab = (key, label) => h`<a href="#/enquiries?status=${key}" class="${status === key ? 'on' : ''}">${label}</a>`;
  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<h1>Enquiries</h1>
    <p class="muted" style="margin:.3rem 0 0">Messages and quote requests from the website. Mark each one as you go so nothing slips.</p></div></div>
  <div class="tabs">${tab('open', 'Open')}${tab('new', 'New')}${tab('in_progress', 'In progress')}${tab('quoted', 'Quoted')}${tab('won', 'Won')}${tab('closed', 'Closed')}${tab('all', 'All')}</div>
  ${enquiries.length ? h`<div class="table-wrap"><table class="list"><thead><tr><th>From</th><th>Type</th><th>About</th><th>Status</th><th class="num">Received</th></tr></thead><tbody>
    ${enquiries.map((e) => h`<tr class="click" data-href="#/enquiries/${e.id}">
      <td><strong>${e.name}</strong><div class="muted small">${e.phone || e.email}</div></td>
      <td>${TYPE_LABEL[e.type]}</td>
      <td class="muted small" style="max-width:340px">${e.product_name || e.details.product_type || ''}${e.message ? ` — ${e.message.slice(0, 90)}` : ''}</td>
      <td><span class="pill pill-${e.status}">${STATUS_LABEL[e.status]}</span></td>
      <td class="num muted small">${when(e.created_at)}</td></tr>`)}</tbody></table></div>`
    : h`<div class="panel empty">Nothing here. 🎉</div>`}`);
  view.querySelectorAll('tr[data-href]').forEach((tr) => { tr.onclick = () => { location.hash = tr.dataset.href; }; });
  refreshBadge();
}

export async function enquiryView(view, ctx) {
  const { enquiry: e } = await api(`/enquiries/${ctx.params[0]}`);
  // Opening a new enquiry moves it to "in progress" so the badge count stays honest.
  if (e.status === 'new') {
    await api(`/enquiries/${e.id}`, { method: 'PATCH', body: { status: 'in_progress' } });
    e.status = 'in_progress';
    ctx.refreshBadge();
  }
  const digits = (e.phone || '').replace(/\D/g, '').replace(/^0/, '27');
  const first = e.name.split(' ')[0];
  const subject = encodeURIComponent(`Re: your ${TYPE_LABEL[e.type].toLowerCase()} enquiry — K & H Fabrics`);
  const greeting = encodeURIComponent(`Hi ${first}, thanks for your enquiry to K & H Fabrics. `);
  const details = Object.entries(e.details || {});

  view.innerHTML = String(h`
  <div class="topline"><div>${menuButton}<p class="muted" style="margin:0"><a href="#/enquiries">← Enquiries</a></p>
    <h1>${e.name}</h1><p class="muted" style="margin:.2rem 0 0">${TYPE_LABEL[e.type]} · received ${when(e.created_at)}</p></div>
    <div class="row">
      ${digits ? h`<a class="btn" href="https://wa.me/${digits}?text=${greeting}" target="_blank" rel="noopener">WhatsApp ${first}</a>` : ''}
      ${e.phone ? h`<a class="btn btn-light" href="tel:${e.phone.replace(/\s/g, '')}">Call</a>` : ''}
      ${e.email ? h`<a class="btn btn-light" href="mailto:${e.email}?subject=${subject}&body=${greeting}">Email</a>` : ''}
    </div></div>
  <div class="two-col">
    <section class="panel enq-detail">
      <dl>
        <dt>Phone</dt><dd>${e.phone || '—'}</dd>
        <dt>Email</dt><dd>${e.email || '—'}</dd>
        ${e.product_name ? h`<dt>Product</dt><dd><a href="/catalogue/${e.product_slug}" target="_blank" rel="noopener">${e.product_name} ↗</a></dd>` : ''}
        ${details.map(([k, v]) => h`<dt>${DETAIL_LABEL[k] || k}</dt><dd>${v}</dd>`)}
      </dl>
      ${e.message ? h`<h3>Message</h3><div class="enq-msg">${e.message}</div>` : ''}
      ${e.type === 'maker' ? h`<button class="btn" id="to-maker" type="button">Add to makers directory</button>` : ''}
    </section>
    <form class="panel" id="eform">
      <label>Status<select name="status">${Object.entries(STATUS_LABEL).map(([k, v]) => h`<option value="${k}" ${e.status === k ? 'selected' : ''}>${v}</option>`)}</select></label>
      <label>Staff notes <span class="hint">Private — quote amounts, follow-up dates, who is handling it.</span>
        <textarea name="staff_notes" rows="7" maxlength="4000">${e.staff_notes}</textarea></label>
      <div class="row" style="justify-content:space-between"><button class="btn" type="submit">Save</button>
        ${ctx.state.user.role === 'owner' ? h`<button class="btn btn-danger btn-sm" type="button" id="del">Delete</button>` : ''}</div>
    </form>
  </div>`);
  const form = view.querySelector('#eform');
  form.onsubmit = (ev) => {
    ev.preventDefault();
    busy(form.querySelector('[type=submit]'), async () => {
      await api(`/enquiries/${e.id}`, { method: 'PATCH', body: formData(form) });
      toast('Saved');
      ctx.refreshBadge();
    });
  };
  view.querySelector('#to-maker')?.addEventListener('click', (ev) => busy(ev.currentTarget, async () => {
    await api(`/makers/from-enquiry/${e.id}`, { method: 'POST' });
    toast('Added as a hidden listing. Check the details and publish it.');
    location.hash = '#/makers';
  }));
  view.querySelector('#del')?.addEventListener('click', async () => {
    if (!(await confirmDialog(`Permanently delete ${e.name}'s enquiry? This cannot be undone.`))) return;
    await busy(null, async () => { await api(`/enquiries/${e.id}`, { method: 'DELETE' }); toast('Deleted'); location.hash = '#/enquiries'; });
  });
}

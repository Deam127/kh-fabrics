import { html, raw } from './helpers.js';
import { SITE_URL } from '../config.js';

const DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];

export function parseHours(settings) {
  try { return JSON.parse(settings.hours); } catch { return {}; }
}

export const logo = (cls = '') => html`<span class="logo ${cls}" aria-label="K and H Fabrics">
  <span class="logo-mark">K<i>&amp;</i>H</span><span class="logo-word">Fabrics</span></span>`;

const NAV = [
  ['/catalogue', 'Catalogue'],
  ['/new', 'Just Landed'],
  ['/occasions', 'Occasions'],
  ['/curtains-and-blinds', 'Curtains &amp; Blinds'],
  ['/tools', 'Tools'],
  ['/contact', 'Contact'],
];

function icon(name) {
  const paths = {
    phone: '<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>',
    pin: '<path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/>',
    clock: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.2 1.9-.8 1.3L11 13V7h2z"/>',
    insta: '<path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm5.25-3.4a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z"/>',
    fb: '<path d="M14 8V6.2c0-.8.2-1.2 1.4-1.2H17V2h-2.6C11.3 2 10 3.5 10 6v2H8v3h2v11h4V11h2.6L17 8z"/>',
    bag: '<path d="M7 7V6a5 5 0 0 1 10 0v1h3a1 1 0 0 1 1 1l-1 12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2L3 8a1 1 0 0 1 1-1zm2 0h6V6a3 3 0 0 0-6 0zM5.1 9l.9 11h12l.9-11z"/>',
    swatch: '<path d="M4 3h9l7 7-9.5 9.5a2 2 0 0 1-2.8 0L3 14.8V4a1 1 0 0 1 1-1zm1 2v9l4.6 4.6L17.2 11 12.2 5zm3 1.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/>',
    heart: '<path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.6 4.5c2 0 3.4 1.1 4.1 2.3h2.6c.7-1.2 2.1-2.3 4.1-2.3 3.6 0 5.7 3.9 4.2 7.2C19.5 16.4 12 21 12 21z"/>',
    star: '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/>',
    mail: '<path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm9 7.2L4 7.4V17h16V7.4z"/>',
    wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .78.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.25-.12-1.47-.72-1.7-.8s-.39-.12-.56.13-.64.8-.79.97-.29.18-.54.06a6.7 6.7 0 0 1-3.3-2.9c-.25-.43.25-.4.71-1.33a.45.45 0 0 0-.02-.42c-.06-.12-.56-1.35-.77-1.85s-.41-.42-.56-.43h-.48a.92.92 0 0 0-.67.31 2.8 2.8 0 0 0-.87 2.08 4.9 4.9 0 0 0 1.02 2.58 11.2 11.2 0 0 0 4.3 3.8c1.6.69 2.23.75 3.03.63a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .15-1.2c-.06-.11-.23-.17-.48-.29z"/>',
  };
  return raw(`<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${paths[name]}</svg>`);
}
export { icon };

function jsonLd(settings, hours) {
  const spec = DAYS.filter(([k]) => hours[k]).map(([k, label]) => ({
    '@type': 'OpeningHoursSpecification', dayOfWeek: label, opens: hours[k][0], closes: hours[k][1],
  }));
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: settings.business_name,
    description: settings.tagline,
    url: SITE_URL,
    telephone: `+27 ${settings.phone.replace(/^0/, '')}`,
    email: settings.email,
    address: {
      '@type': 'PostalAddress', streetAddress: settings.address_line1,
      addressLocality: 'Beacon Bay, East London', postalCode: '5205', addressRegion: 'Eastern Cape', addressCountry: 'ZA',
    },
    openingHoursSpecification: spec,
    sameAs: [settings.facebook_url, `https://www.instagram.com/${settings.instagram_handle}/`],
  };
  // JSON in a script tag: escape '<' so no value can close the tag.
  return raw(`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`);
}

export function layout({ settings, title, description, path = '/', body, image, scripts = [], schema = [] }) {
  const ordersOn = settings.orders_enabled === '1';
  const hours = parseHours(settings);
  const fullTitle = title ? `${title} | ${settings.business_name}` : `${settings.business_name} — Fabric, Haberdashery & Made-to-Measure Curtains | East London`;
  const desc = description || settings.tagline;
  const wa = `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent('Hi K & H Fabrics, I have a question about…')}`;
  const ig = `https://www.instagram.com/${settings.instagram_handle}/`;
  const navLinks = NAV.map(([href, label]) => {
    const current = href === path || (href !== '/' && path.startsWith(href.split('?')[0]) && !href.includes('?'));
    return html`<a href="${href}" ${current ? raw('aria-current="page"') : ''}>${raw(label)}</a>`;
  });

  return String(html`<!doctype html>
<html lang="en-ZA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE_URL}${path}">
<meta property="og:type" content="website">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${SITE_URL}${path}">
${image ? html`<meta property="og:image" content="${image.startsWith('http') ? image : SITE_URL + image}">` : ''}
<meta name="theme-color" content="#0f2350">
<link rel="icon" href="/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/css/site.css">
<link rel="stylesheet" href="/css/features.css">
${jsonLd(settings, hours)}
${/^[a-f0-9]{32}$/.test(settings.cf_beacon_token || '') ? raw(`<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${settings.cf_beacon_token}"}'></script>`) : ''}
${schema.map((obj) => raw(`<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`))}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${settings.announcement ? html`<div class="announce">${settings.announcement}</div>` : ''}
<div class="topbar">
  <div class="wrap topbar-in">
    <span>${icon('pin')} ${settings.address_line1}, Beacon Bay</span>
    <span class="open-status" data-hours="${settings.hours}">${icon('clock')} <span>Trading hours</span></span>
    <span class="topbar-right">
      <a href="tel:${settings.phone.replace(/\s/g, '')}">${icon('phone')} ${settings.phone}</a>
      <a href="${ig}" target="_blank" rel="noopener" aria-label="Instagram">${icon('insta')}</a>
      <a href="${settings.facebook_url}" target="_blank" rel="noopener" aria-label="Facebook">${icon('fb')}</a>
    </span>
  </div>
</div>
<header class="site-header">
  <div class="wrap header-in">
    <a href="/" class="brand">${logo()}</a>
    <nav class="nav" id="nav" aria-label="Main">${navLinks}</nav>
    <div class="header-tools">
      <a class="hdr-icon" href="/board" aria-label="My fabric board" title="My fabric board">${icon('heart')}<span class="count" data-count="board" hidden></span></a>
      <a class="hdr-icon" href="/swatches" aria-label="Swatch requests" title="Swatch requests">${icon('swatch')}<span class="count" data-count="swatches" hidden></span></a>
      ${ordersOn ? html`<a class="hdr-icon" href="/cart" aria-label="Cart" title="Cart">${icon('bag')}<span class="count" data-count="cart" hidden></span></a>` : ''}
      <a class="btn btn-sm nav-cta" href="/curtains-and-blinds#quote">Curtain quote</a>
    </div>
    <button class="nav-toggle" aria-controls="nav" aria-expanded="false" aria-label="Menu"><span></span><span></span></button>
  </div>
</header>
<main id="main">${body}</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      ${logo('logo-light')}
      <p class="footer-tag">${settings.tagline}.</p>
      <div class="social">
        <a href="${ig}" target="_blank" rel="noopener" aria-label="Instagram">${icon('insta')}</a>
        <a href="${settings.facebook_url}" target="_blank" rel="noopener" aria-label="Facebook">${icon('fb')}</a>
        <a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('wa')}</a>
      </div>
    </div>
    <div>
      <h2 class="foot-h">Visit</h2>
      <p>${settings.address_line1}<br>${settings.address_line2}</p>
      <p><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('K & H Fabrics Beacon Bay Crossing')}" target="_blank" rel="noopener">Get directions →</a></p>
    </div>
    <div>
      <h2 class="foot-h">Explore</h2>
      <p class="footer-links"><a href="/about">Our store</a><a href="/makers">Find a seamstress</a><a href="/calculator">Fabric calculator</a>
      <a href="/visualiser">Room visualiser</a><a href="/catalogue?colour=">Shop by colour</a><a href="/swatches">Swatch requests</a></p>
    </div>
    <div>
      <h2 class="foot-h">Hours</h2>
      <table class="hours">${DAYS.map(([k, label]) => html`<tr><th>${label.slice(0, 3)}</th><td>${hours[k] ? `${hours[k][0]} – ${hours[k][1]}` : 'Closed'}</td></tr>`)}</table>
    </div>
    <div>
      <h2 class="foot-h">Talk to us</h2>
      <p><a href="tel:${settings.phone.replace(/\s/g, '')}">${settings.phone}</a><br>
      <a href="tel:${settings.mobile.replace(/\s/g, '')}">${settings.mobile}</a><br>
      <a href="mailto:${settings.email}">${settings.email}</a></p>
      <p><a href="/contact">Send an enquiry →</a></p>
    </div>
  </div>
  <div class="wrap footer-base">
    <span>© ${new Date().getFullYear()} K &amp; H Fabrics (Pty) Ltd. All rights reserved.</span>
    <span><a href="/privacy">Privacy</a>${ordersOn ? html` · <a href="/terms">Terms of sale</a>` : ''} · <a href="/portal" rel="nofollow">Staff</a></span>
  </div>
</footer>
<a class="wa-float" href="${wa}" target="_blank" rel="noopener" aria-label="Chat to us on WhatsApp">${icon('wa')}<span>Chat to us</span></a>
<script src="/js/site.js" defer></script>
<script src="/js/shop.js" defer></script>
<script src="/js/board.js" defer></script>
<script src="/js/fullwidth.js" defer></script>
${scripts.map((src) => html`<script src="${src}" type="module"></script>`)}
</body>
</html>`);
}

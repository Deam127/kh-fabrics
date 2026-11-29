/**
 * Illustrated scenes for the room visualiser. Any fabric photo is applied as an SVG
 * <pattern>, with fold/shading overlays so it reads as draped cloth.
 * Elements that take the fabric carry data-fabric="curtains|sofa|dress".
 */
import { html } from './helpers.js';

const defs = (id, image, scale) => html`<defs>
  <pattern id="fab-${id}" patternUnits="userSpaceOnUse" width="${scale}" height="${scale}">
    <image href="${image}" width="${scale}" height="${scale}" preserveAspectRatio="xMidYMid slice" data-fabric-img/>
  </pattern>
  <linearGradient id="folds-${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="24" y2="0" spreadMethod="repeat">
    <stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".45" stop-color="#fff" stop-opacity=".16"/>
    <stop offset=".6" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".34"/>
  </linearGradient>
  <linearGradient id="sky-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc6e6"/><stop offset="1" stop-color="#e8f1f6"/></linearGradient>
  <linearGradient id="sea-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f7fa6"/><stop offset="1" stop-color="#6fa7c4"/></linearGradient>
  <radialGradient id="shade-${id}" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
  <linearGradient id="drape-${id}" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/>
    <stop offset=".55" stop-color="#000" stop-opacity=".18"/><stop offset=".8" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".35"/>
  </linearGradient>
</defs>`;

/** Lounge with a sea-view window, curtains and a sofa. */
export function loungeScene({ id = 'v', image, scale = 160, target = 'curtains', wall = '#ebe4d8' }) {
  const fab = `url(#fab-${id})`;
  const sofaFill = target === 'sofa' ? fab : '#d9d1c4';
  const curtainFill = target === 'curtains' ? fab : '#f3efe8';
  return html`<svg class="scene" viewBox="0 0 800 560" role="img" aria-label="Fabric shown in a lounge" data-scene="lounge" data-scene-id="${id}">
  ${defs(id, image, scale)}
  <rect width="800" height="560" fill="${wall}" data-wall/>
  <rect y="470" width="800" height="90" fill="#c9b293"/>
  <g stroke="#b89f7f" stroke-width="2">${[0, 1, 2, 3, 4, 5, 6].map((i) => html`<line x1="${i * 130 - 20}" y1="470" x2="${i * 130 + 40}" y2="560"/>`)}</g>
  <rect y="462" width="800" height="10" fill="#f6f2ea"/>
  <!-- window with a view of the sea -->
  <rect x="244" y="64" width="312" height="342" fill="#fbf9f5"/>
  <rect x="258" y="78" width="284" height="314" fill="url(#sky-${id})"/>
  <circle cx="470" cy="150" r="26" fill="#fff6d8" opacity=".9"/>
  <path d="M258 262 C320 236 380 250 430 240 C480 230 520 246 542 240 L542 290 L258 290Z" fill="#7aa67a"/>
  <rect x="258" y="286" width="284" height="106" fill="url(#sea-${id})"/>
  <path d="M258 330 q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t44 0" stroke="#fff" stroke-opacity=".35" fill="none" stroke-width="2"/>
  <rect x="396" y="78" width="8" height="314" fill="#fbf9f5"/><rect x="258" y="232" width="284" height="8" fill="#fbf9f5"/>
  <rect x="236" y="400" width="328" height="12" rx="2" fill="#f6f2ea"/>
  <!-- curtains -->
  <rect x="150" y="52" width="500" height="7" rx="3.5" fill="#a98a57"/>
  <circle cx="148" cy="55.5" r="9" fill="#a98a57"/><circle cx="652" cy="55.5" r="9" fill="#a98a57"/>
  <g data-fabric="curtains">
    <path d="M166 60 L300 60 C292 190 300 330 318 466 L150 466 C160 330 168 190 166 60Z" fill="${curtainFill}"/>
    <path d="M166 60 L300 60 C292 190 300 330 318 466 L150 466 C160 330 168 190 166 60Z" fill="url(#folds-${id})" style="mix-blend-mode:multiply"/>
    <path d="M500 60 L634 60 C632 190 640 330 650 466 L482 466 C500 330 508 190 500 60Z" fill="${curtainFill}"/>
    <path d="M500 60 L634 60 C632 190 640 330 650 466 L482 466 C500 330 508 190 500 60Z" fill="url(#folds-${id})" style="mix-blend-mode:multiply"/>
  </g>
  <!-- side table, lamp, plant -->
  <rect x="688" y="392" width="70" height="8" rx="3" fill="#8a6a4a"/><rect x="700" y="400" width="6" height="66" fill="#8a6a4a"/><rect x="740" y="400" width="6" height="66" fill="#8a6a4a"/>
  <path d="M706 340 h34 l10 44 h-54z" fill="#f4ecdc"/><rect x="720" y="384" width="6" height="8" fill="#a98a57"/>
  <path d="M50 470 h56 l-8 -56 h-40z" fill="#b5764d"/>
  <g fill="#4f7d58"><path d="M78 414 C40 380 34 330 52 300 C66 340 76 370 78 414Z"/><path d="M78 414 C100 370 120 340 128 300 C134 350 110 390 78 414Z"/><path d="M78 414 C70 360 76 320 92 280 C98 330 92 380 78 414Z"/></g>
  <!-- sofa -->
  <g data-fabric="sofa">
    <rect x="150" y="352" width="500" height="80" rx="20" fill="${sofaFill}"/>
    <rect x="140" y="412" width="520" height="62" rx="14" fill="${sofaFill}"/>
    <rect x="112" y="380" width="64" height="100" rx="24" fill="${sofaFill}"/>
    <rect x="624" y="380" width="64" height="100" rx="24" fill="${sofaFill}"/>
    <rect x="150" y="352" width="500" height="80" rx="20" fill="url(#shade-${id})"/>
    <rect x="140" y="412" width="520" height="62" rx="14" fill="url(#shade-${id})"/>
    <rect x="112" y="380" width="64" height="100" rx="24" fill="url(#shade-${id})"/>
    <rect x="624" y="380" width="64" height="100" rx="24" fill="url(#shade-${id})"/>
    <line x1="400" y1="414" x2="400" y2="472" stroke="#000" stroke-opacity=".18" stroke-width="2"/>
  </g>
  <g data-fabric="cushions">
    <rect x="200" y="368" width="74" height="70" rx="14" fill="${fab}" transform="rotate(-8 237 403)"/>
    <rect x="200" y="368" width="74" height="70" rx="14" fill="url(#shade-${id})" transform="rotate(-8 237 403)"/>
    <rect x="528" y="368" width="74" height="70" rx="14" fill="${fab}" transform="rotate(8 565 403)"/>
    <rect x="528" y="368" width="74" height="70" rx="14" fill="url(#shade-${id})" transform="rotate(8 565 403)"/>
  </g>
  <rect x="168" y="474" width="10" height="14" fill="#5b4330"/><rect x="622" y="474" width="10" height="14" fill="#5b4330"/>
</svg>`;
}

/** A dress form for dress and bridal fabrics. */
export function dressScene({ id = 'd', image, scale = 120, wall = '#ebe4d8' }) {
  const fab = `url(#fab-${id})`;
  const dress = 'M352 150 C366 140 434 140 448 150 L452 196 C446 220 440 236 438 254 C470 330 520 420 560 500 L240 500 C280 420 330 330 362 254 C360 236 354 220 348 196Z';
  return html`<svg class="scene" viewBox="0 0 800 560" role="img" aria-label="Fabric shown as a dress" data-scene="dress" data-scene-id="${id}">
  ${defs(id, image, scale)}
  <rect width="800" height="560" fill="${wall}" data-wall/>
  <rect y="510" width="800" height="50" fill="#c9b293"/>
  <rect x="96" y="70" width="170" height="220" fill="#fbf9f5" stroke="#d8cfbf" stroke-width="6"/>
  <path d="M120 250 C150 200 170 230 200 180 C220 210 236 190 246 250Z" fill="#cfd9c5"/>
  <rect x="580" y="96" width="120" height="150" rx="60" fill="#f4ecdc" opacity=".7"/>
  <rect x="396" y="96" width="8" height="54" fill="#6b5a48"/><circle cx="400" cy="92" r="10" fill="#6b5a48"/>
  <rect x="396" y="500" width="8" height="20" fill="#6b5a48"/><rect x="350" y="516" width="100" height="8" rx="4" fill="#6b5a48"/>
  <g data-fabric="dress">
    <path d="${dress}" fill="${fab}"/>
    <path d="${dress}" fill="url(#drape-${id})" style="mix-blend-mode:multiply"/>
    <path d="M362 254 C380 262 420 262 438 254" stroke="#000" stroke-opacity=".25" stroke-width="3" fill="none"/>
  </g>
</svg>`;
}

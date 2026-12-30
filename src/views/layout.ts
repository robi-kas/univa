import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { getCookie } from 'hono/cookie';
import { html, raw } from 'hono/html';
import { CATEGORIES } from '../catalog.ts';
import { pickActiveAd } from '../cms.ts';
import { config } from '../config.ts';
import type { C } from '../context.ts';
import { ago, href, isKey, money, pick, t, type Key, type Vars } from '../i18n.ts';
import { stateKey } from '../notify.ts';
import { notifState, ordersOf, staffRecentOrders, type Order } from '../orders.ts';
import { localPhone, settings, type Settings } from '../shop.ts';

export type Html = ReturnType<typeof html>;
const version = (f: string) => `/${f}?v=${createHash('sha256').update(readFileSync(`${config.root}/public/${f}`)).digest('hex').slice(0, 10)}`;
const css = version('style.css'), js = version('app.js'), gsapJs = version('gsap.min.js'), mapJs = version('map.js'), mapCss = version('leaflet.css');
const logoBlack = version('univa_logo_black.svg'), logoWhite = version('univa_logo_white.svg');
const favSvg = version('icon.svg'), favApple = version('icon-180.png'), ogPng = version('og.png');
export const verifiedBadgeUrl = version('verified-badge.webp');
export const verifiedBadge = (label = 'Verified Buyer') => html`<img class="v-badge" src="${verifiedBadgeUrl}" width="18" height="18" alt="${label}" title="${label}">`;
export const heroImg = version('hero.webp'), heroSmall = version('hero-s.webp'), glassJs = version('glass.js');
/** Where real glass may be drawn behind what follows. Without it the pane is plain white, see .window-pane and .pick-bar. */
export const glass = (kind: 'still' | 'live') => html`<span class="glass-slot" data-glass="${kind}" data-src="${glassJs}" aria-hidden="true"></span>`;

const ICONS: Record<string, string> = {
  shirt: '<path d="m8 4-5 3 2 4 2-1v10h10V10l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  cookie: '<path d="M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-4-4 4 4 0 0 1-1-1z"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="14" r="1"/><circle cx="10" cy="15" r="1"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>',
  dress: '<path d="M9 3v4l-1 4-3 9h14l-3-9-1-4V3M9 7c2 1.5 4 1.5 6 0M8 11h8"/>',
  shoe: '<path d="M3 8v9h18v-2c0-2-2-2.5-4-3-2.5-.6-4-2-5-4l-2 1.5C8 10.5 5 10.5 3 8zM3 14.5h18M12.5 11l1.5-1M14.5 12.5l1.5-1"/>',
  // Snapicon handcrafted animated icons (https://snapicon.dev)
  handbag: '<g class="sn-bag-body"><path class="sn-fill" d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path class="sn-bag-handle" d="M16 10a4 4 0 0 1-8 0"/></g>',
  glasses: '<circle cx="7" cy="14" r="3.5"/><circle cx="17" cy="14" r="3.5"/><path d="M10.5 13.5c1-.8 2-.8 3 0M3.5 13 5 7h2M20.5 13 19 7h-2"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  box: '<g class="sn-box-hull"><path class="sn-fill" d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><g class="sn-box-seams"><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></g></g>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  check: '<path class="sn-check-spark" d="M20 6c0 .6.3 1 1 1-.7 0-1 .4-1 1 0-.6-.3-1-1-1 .7 0 1-.4 1-1Z" fill="currentColor" stroke="none"/><path class="sn-check-path" d="M4 12.5 9.5 18 20 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  menu: '<line class="sn-menu-top" x1="4" x2="20" y1="6" y2="6"/><line class="sn-menu-mid" x1="4" x2="20" y1="12" y2="12"/><line class="sn-menu-bot" x1="4" x2="20" y1="18" y2="18"/>',
  search: '<circle class="sn-search-lens" cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  heart: '<path class="sn-fill" d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  store: '<g class="sn-store-wall"><path class="sn-fill" d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path class="sn-store-door" d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/></g><g class="sn-store-awning"><path d="M2 7 6.41 2.59A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><line x1="2" y1="7" x2="22" y2="7"/><path d="M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/></g>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  user: '<circle class="sn-user-head sn-fill" cx="12" cy="7" r="4"/><path class="sn-user-body" d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  camera: '<path d="M4 8h4l1.5-2h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3"/>',
  pin: '<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  sliders: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.2"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  upload: '<path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  star: '<path d="m12 2.5 2.95 5.98 6.6.96-4.78 4.65 1.13 6.57L12 17.56l-5.9 3.1 1.13-6.57-4.78-4.65 6.6-.96z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  panelLeft: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.4 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.6 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4M19 17v4M3 5h4M17 19h4"/>',
  home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  chevron: '<path class="sn-chev-main" d="M6 9l6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const SNAP_ICONS = new Set(['handbag', 'box', 'check', 'menu', 'search', 'heart', 'store', 'user', 'chevron']);
const FLAGS: Record<'en' | 'am', string> = {
  en: '<svg class="flag" viewBox="0 0 30 20" fill="none" aria-hidden="true"><path d="M30 0H0V20H30V0Z" fill="#F0F0F0"/><path d="M30 2.49976H0V4.99951H30V2.49976Z" fill="#D80027"/><path d="M30 7.49988H0V9.99964H30V7.49988Z" fill="#D80027"/><path d="M30 12.4994H0V14.9991H30V12.4994Z" fill="#D80027"/><path d="M30 17.4996H0V19.9994H30V17.4996Z" fill="#D80027"/><path d="M15 0H0V10.7692H15V0Z" fill="#2E52B2"/><path d="M5.84916 4.41162L5.60758 5.15482H4.82617L5.45846 5.61389L5.21687 6.35703L5.84916 5.89795L6.48104 6.35703L6.23951 5.61389L6.8718 5.15482H6.09033L5.84916 4.41162Z" fill="#F0F0F0"/><path d="M6.09033 7.83676L5.84916 7.09363L5.60758 7.83676H4.82617L5.45846 8.2959L5.21687 9.03904L5.84916 8.5799L6.48104 9.03904L6.23951 8.2959L6.8718 7.83676H6.09033Z" fill="#F0F0F0"/><path d="M2.78766 7.83676L2.54643 7.09363L2.30484 7.83676H1.52344L2.15572 8.2959L1.91414 9.03904L2.54643 8.5799L3.17836 9.03904L2.93684 8.2959L3.569 7.83676H2.78766Z" fill="#F0F0F0"/><path d="M2.54643 4.41162L2.30484 5.15482H1.52344L2.15572 5.61389L1.91414 6.35703L2.54643 5.89795L3.17836 6.35703L2.93684 5.61389L3.569 5.15482H2.78766L2.54643 4.41162Z" fill="#F0F0F0"/><path d="M5.84916 1.72961L5.60758 2.47287H4.82617L5.45846 2.932L5.21687 3.67514L5.84916 3.216L6.48104 3.67514L6.23951 2.932L6.8718 2.47287H6.09033L5.84916 1.72961Z" fill="#F0F0F0"/><path d="M2.54643 1.72961L2.30484 2.47287H1.52344L2.15572 2.932L1.91414 3.67514L2.54643 3.216L3.17836 3.67514L2.93684 2.932L3.569 2.47287H2.78766L2.54643 1.72961Z" fill="#F0F0F0"/><path d="M9.15184 4.41162L8.91031 5.15482H8.12891L8.76113 5.61389L8.51967 6.35703L9.15184 5.89795L9.78383 6.35703L9.54225 5.61389L10.1745 5.15482H9.39312L9.15184 4.41162Z" fill="#F0F0F0"/><path d="M9.39312 7.83676L9.15184 7.09363L8.91031 7.83676H8.12891L8.76113 8.2959L8.51967 9.03904L9.15184 8.5799L9.78383 9.03904L9.54225 8.2959L10.1745 7.83676H9.39312Z" fill="#F0F0F0"/><path d="M12.6958 7.83676L12.4546 7.09363L12.213 7.83676H11.4316L12.0638 8.2959L11.8223 9.03904L12.4546 8.5799L13.0865 9.03904L12.8449 8.2959L13.4772 7.83676H12.6958Z" fill="#F0F0F0"/><path d="M12.4546 4.41162L12.213 5.15482H11.4316L12.0638 5.61389L11.8223 6.35703L12.4546 5.89795L13.0865 6.35703L12.8449 5.61389L13.4772 5.15482H12.6958L12.4546 4.41162Z" fill="#F0F0F0"/><path d="M9.15184 1.72961L8.91031 2.47287H8.12891L8.76113 2.932L8.51967 3.67514L9.15184 3.216L9.78383 3.67514L9.54225 2.932L10.1745 2.47287H9.39312L9.15184 1.72961Z" fill="#F0F0F0"/><path d="M12.4546 1.72961L12.213 2.47287H11.4316L12.0638 2.932L11.8223 3.67514L12.4546 3.216L13.0865 3.67514L12.8449 2.932L13.4772 2.47287H12.6958L12.4546 1.72961Z" fill="#F0F0F0"/></svg>',
  am: '<svg class="flag" viewBox="0 0 30 20" fill="none" aria-hidden="true"><path d="M30 0H0V20H30V0Z" fill="#FFDA44"/><path d="M30 0H0V6.66665H30V0Z" fill="#6DA544"/><path d="M30 13.3334H0V20H30V13.3334Z" fill="#D80027"/><path d="M14.9992 14.7825C17.6404 14.7825 19.7815 12.6413 19.7815 10C19.7815 7.35871 17.6404 5.21753 14.9992 5.21753C12.3579 5.21753 10.2168 7.35871 10.2168 10C10.2168 12.6413 12.3579 14.7825 14.9992 14.7825Z" fill="#0052B4"/><path d="M14.9994 6.29657L15.8628 8.95362H18.661L16.3964 10.5959L17.2664 13.2609L14.9994 11.6108L12.7359 13.2578L13.6025 10.5959L11.3398 8.95362H14.1361L14.9994 6.29657Z" fill="#FFDA44"/><path d="M18.4431 10.6613L15.7043 9.77134L17.3969 7.44166L16.6935 6.93048L15.0008 9.26028L13.3082 6.93054L12.6047 7.4416L14.2973 9.77146L11.5586 10.6613L11.8272 11.4884L14.566 10.5984V13.4782H15.4357V10.5984L18.1744 11.4884L18.4431 10.6613Z" fill="#FFDA44"/></svg>',
};
const flag = (l: 'en' | 'am') => raw(FLAGS[l]);
const LANG_OPTIONS: { code: 'en' | 'am'; short: string; label: string }[] = [
  { code: 'en', short: 'EN', label: 'English' },
  { code: 'am', short: 'AM', label: 'አማርኛ' },
];
const BRAND_ICONS: Record<string, string> = {
  // Official brand SVGs from https://thesvg.org (self-hosted, zero external requests)
  telegram: '<svg class="i bi" viewBox="0 0 256 256" aria-hidden="true"><path fill="#26A5E4" d="M128 0C94.06 0 61.48 13.494 37.5 37.49A128.038 128.038 0 0 0 0 128c0 33.934 13.5 66.514 37.5 90.51C61.48 242.506 94.06 256 128 256s66.52-13.494 90.5-37.49c24-23.996 37.5-56.576 37.5-90.51 0-33.934-13.5-66.514-37.5-90.51C194.52 13.494 161.94 0 128 0Z"/><path fill="#FFF" d="M57.94 126.648c37.32-16.256 62.2-26.974 74.64-32.152 35.56-14.786 42.94-17.354 47.76-17.441 1.06-.017 3.42.245 4.96 1.49 1.28 1.05 1.64 2.47 1.82 3.467.16.996.38 3.266.2 5.038-1.92 20.24-10.26 69.356-14.5 92.026-1.78 9.592-5.32 12.808-8.74 13.122-7.44.684-13.08-4.912-20.28-9.63-11.26-7.386-17.62-11.982-28.56-19.188-12.64-8.328-4.44-12.906 2.76-20.386 1.88-1.958 34.64-31.748 35.26-34.45.08-.338.16-1.598-.6-2.262-.74-.666-1.84-.438-2.64-.258-1.14.256-19.12 12.152-54 35.686-5.1 3.508-9.72 5.218-13.88 5.128-4.56-.098-13.36-2.584-19.9-4.708-8-2.606-14.38-3.984-13.82-8.41.28-2.304 3.46-4.662 9.52-7.072Z"/></svg>',
  whatsapp: '<svg class="i bi" viewBox="0 0 720 720" aria-hidden="true"><path fill="#25D366" d="M360 0C161.18 0 0 161.18 0 360c0 65.41 17.45 126.75 47.94 179.61L0 720l187.02-44.21C238.36 703.97 297.3 720 360 720c198.82 0 360-161.18 360-360S558.82 0 360 0m0 655.52c-60.17 0-116.13-17.98-162.82-48.87L86.69 634.79l30.99-105.61c-33.53-47.93-53.2-106.26-53.2-169.19C64.48 196.78 196.79 64.47 360 64.47s295.52 132.31 295.52 295.52S523.21 655.51 360 655.51Z"/><path fill="#25D366" d="m444.35 407.52 87.1 41.06c4 1.88 6.56 5.94 6.2 10.34-.94 11.46-5.54 34.43-26.13 55.02-58.12 58.12-162.49-7.64-166.74-10.18-25.67-13.79-50.06-32.24-73.19-55.36-23.12-23.12-41.58-47.52-55.37-73.19-2.55-4.24-68.31-108.61-10.18-166.74 20.59-20.59 43.56-25.19 55.02-26.13 4.41-.36 8.46 2.2 10.34 6.2l41.07 87.1c1.94 4.12 1.09 9.02-2.13 12.24l-30.61 30.61c-6.62 6.62-8.56 16.93-4 25.11 11.17 20.03 26.19 39.32 43.59 57.07 17.75 17.4 37.04 32.43 57.07 43.59 8.18 4.56 18.48 2.62 25.11-4l30.61-30.61c3.22-3.22 8.12-4.08 12.24-2.13"/></svg>',
  instagram: '<svg class="i bi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
  tiktok: '<svg class="i bi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>',
  youtube: '<svg class="i bi" viewBox="0 0 24 24" aria-hidden="true"><path fill="#FF0000" d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8z"/><path fill="#FFF" d="M9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>',
  facebook: '<svg class="i bi" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.32l-.53 3.49h-2.79V24C19.61 23.09 24 18.1 24 12.07z"/></svg>',
};
const brandLogo = html`<img class="logo-img logo-light" src="${logoBlack}" width="730" height="242" alt="${config.name}"><img class="logo-img logo-dark" src="${logoWhite}" width="730" height="242" alt="" aria-hidden="true">`;
export const icon = (name: string) => (BRAND_ICONS[name] ? raw(BRAND_ICONS[name]) : html`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${SNAP_ICONS.has(name) ? html` data-snap="${name}"` : ''}>${raw(ICONS[name] ?? '')}</svg>`);

/** DashRing SVG loader (smooth faint track + morphing rotating dash, stroke="currentColor"). */
export const dashRing = (cls = 'dr-sm') => html`<svg class="dash-ring ${cls}" viewBox="0 0 24 24" fill="none" role="status" aria-label="Loading">
  <circle class="dr-track" cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2.4" stroke-opacity="0.18"/>
  <circle class="dr-arc" cx="12" cy="12" r="9.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="14 60">
    <animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1.05s" repeatCount="indefinite"/>
    <animate attributeName="stroke-dasharray" values="8 60;38 60;8 60" keyTimes="0;0.5;1" dur="1.35s" repeatCount="indefinite"/>
    <animate attributeName="stroke-dashoffset" values="0;-18;-58" keyTimes="0;0.5;1" dur="1.35s" repeatCount="indefinite"/>
  </circle>
</svg>`;

/** JSON inside a script element: the escapes stop "</script>" in user text from closing it. */
const jsonLd = (o: unknown) => raw(JSON.stringify(o).replace(/[<>&\u2028\u2029]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')));

export function view(c: C) {
  const lang = c.get('lang');
  return { lang, user: c.get('user'), t: (k: Key, v?: Vars) => t(lang, k, v), u: (p: string) => href(lang, p) };
}
export type V = ReturnType<typeof view>;

export { localPhone };

const placesJson = version('map/places.json');
const PLACE_KINDS = ['food', 'stay', 'bank', 'health', 'school', 'worship', 'shop', 'transit', 'gov', 'nature', 'area', 'road', 'square', 'place'] as const;
/**
 * A map to pin a place on (checkout, a shop's location, the pickup point), with place search and "use my location".
 * The pin fills the hidden inputs `lat` and `lng` (their ids). Needs `page({ map: true })`.
 */
export function pinPicker(v: V, o: { lat: string; lng: string; label: string; cls: 'co-map' | 'cb-map'; clear?: boolean; statusCls?: string }) {
  const { t } = v, kinds = JSON.stringify(Object.fromEntries(PLACE_KINDS.map((k) => [k, t(`mk_${k}`)])));
  return html`<div class="${o.cls}" data-map-pick data-lat="${o.lat}" data-lng="${o.lng}" data-places="${placesJson}" data-kinds="${kinds}"
      data-search="${t('mapSearch')}" data-none="${t('mapNone')}" data-done="${t('pinDone')}" data-outside="${t('pinOutside')}" data-finding="${t('pinFinding')}"
      data-denied="${t('pinDenied')}" data-nofix="${t('pinNoFix')}" data-mine="${t('pinMine')}" data-rough="${t('pinRough')}" data-near="${t('pinNear')}"
      role="application" aria-label="${o.label}"></div>
    <div class="co-pin-acts"><button type="button" class="btn" data-map-locate>${icon('pin')}<span>${t('pinLocate')}</span></button>${o.clear ? html`<button type="button" class="link" data-map-clear>${t('pinClear')}</button>` : ''}<span class="${o.statusCls ?? 'hint'}" data-map-status aria-live="polite"></span></div>`;
}

export type Page = {
  title: string;
  desc?: string;
  path: string;
  index?: boolean;
  ogType?: 'website' | 'product' | 'article';
  image?: string;
  imageSize?: [number, number];
  imageType?: string;
  meta?: Record<string, string>;
  ld?: unknown[];
  body: unknown;
  /** Where to ask for changes, the mark of this version, and how many seconds between questions. Parts marked data-part are then replaced. */
  live?: [string, string, number];
  /** For browsers without scripts. */
  refresh?: boolean;
  /** The page shows a map: load the (self-hosted) map code and its stylesheet. */
  map?: boolean;
};

const PRIVATE_PATH = /^\/(?:owner|seller|rider|account|order|ticket|sign-in|sign-up|welcome|forgot|reset|bag|rewards)(?:\/|$)/;
const inferImageType = (src: string) => (/\.jpe?g(?:[?#]|$)/i.test(src) ? 'image/jpeg' : /\.webp(?:[?#]|$)/i.test(src) ? 'image/webp' : /\.png(?:[?#]|$)/i.test(src) ? 'image/png' : '');

export async function page(c: C, p: Page, status: 200 | 400 | 401 | 403 | 404 | 413 | 429 | 500 | 503 = 200) {
  const v = view(c), { t, u, user, lang } = v;
  const other = lang === 'am' ? 'en' : 'am';
  const abs = (l: 'en' | 'am') => config.origin + href(l, p.path);
  // The details at the bottom are not worth an error page when the database is away.
  const shop = await settings().catch(() => ({}) as Settings), account = c.get('account'), where = lang === 'am' ? shop.addressAm || shop.address : shop.address, hours = lang === 'am' ? shop.hoursAm || shop.hours : shop.hours;
  const inBag = c.get('bag').reduce((n, x) => n + x.qty, 0);
  const staffNew = user ? c.get('newOrders') : 0;
  const notifItems: Order[] = user
    ? await staffRecentOrders(6).catch(() => [])
    : account
      ? await ordersOf(account.id, 6).catch(() => [])
      : [];
  const readInfo = account ? await notifState(account.id).catch(() => ({ seenAt: 0, readIds: new Set<number>() })) : { seenAt: 0, readIds: new Set<number>() };
  const isUnread = (o: Order) => {
    const ts = o.updated_at || o.created_at;
    return ts > readInfo.seenAt && !readInfo.readIds.has(o.id);
  };
  const notifCount = account ? notifItems.filter(isUnread).length : 0;
  const note = c.req.query('ok');
  const okKey = note ? `ok_${note}` : '';
  const curLang = LANG_OPTIONS.find((x) => x.code === lang) ?? LANG_OPTIONS[0]!;
  const navLinks = ([['/shop', 'shop'], ['/food', 'foodNav'], ['/shops', 'shopsNav'], ['/#categories', 'categories'], ['/about', 'about']] as const);
  const theme = getCookie(c, 'theme') === 'dark' ? 'dark' : 'light';
  const isDark = theme === 'dark';
  const hasConsent = !!getCookie(c, 'consent');
  // The shop's admin and the merchants' /seller portal share the admin look.
  const isOwnerArea = p.path === '/owner' || p.path.startsWith('/owner/') || p.path === '/seller' || p.path.startsWith('/seller/') || p.path === '/rider' || p.path.startsWith('/rider/');
  const brand = (lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name);
  const tagline = (lang === 'am' ? shop.taglineAm || shop.taglineEn : shop.taglineEn) || t('tagline');
  const adBlocked = /^\/(?:bag|order|sign-in|sign-up|welcome|owner)(?:\/|$)/.test(p.path);
  const popupAd = adBlocked ? null : await pickActiveAd('popup', account?.shop_pref, account?.persona).catch(() => null);
  const popupTitle = popupAd ? (lang === 'am' ? popupAd.title_am || popupAd.title_en : popupAd.title_en) : '';
  const popupBody = popupAd ? (lang === 'am' ? popupAd.body_am || popupAd.body_en : popupAd.body_en) : '';
  const popupCta = popupAd ? (lang === 'am' ? popupAd.cta_label_am || popupAd.cta_label_en : popupAd.cta_label_en) : '';
  const popupUrl = popupAd && /^(https?:\/\/|\/)/.test(popupAd.cta_url) ? (popupAd.cta_url.startsWith('/') ? u(popupAd.cta_url) : popupAd.cta_url) : '';
  const logoLightSrc = shop.logoLight ? `/brand/${shop.logoLight}` : logoBlack;
  const logoDarkSrc = shop.logoDark ? `/brand/${shop.logoDark}` : (shop.logoLight ? `/brand/${shop.logoLight}` : logoWhite);
  const dynamicBrandLogo = html`<img class="logo-img logo-light" src="${logoLightSrc}" width="730" height="242" alt="${brand}"><img class="logo-img logo-dark" src="${logoDarkSrc}" width="730" height="242" alt="" aria-hidden="true">`;
  const title = p.title.includes(brand) ? p.title : `${p.title} | ${brand}`;
  const desc = (p.desc ?? (p.index ? tagline : '')).replace(/\s+/g, ' ').trim();
  const ogImgPath = p.image ?? ogPng;
  const ogImgUrl = ogImgPath.startsWith('http') ? ogImgPath : `${config.origin}${ogImgPath}`;
  const ogImgSize: [number, number] | undefined = p.imageSize ?? (!p.image ? [1200, 630] : undefined);
  const ogImgType = p.imageType ?? inferImageType(ogImgPath);
  const ogType = p.ogType ?? 'website';
  const robots = p.index ? 'index, follow, max-image-preview:large, max-snippet:-1' : PRIVATE_PATH.test(p.path) ? 'noindex, nofollow' : 'noindex, follow';
  const extraMeta = Object.entries(p.meta ?? {});
  return c.html(html`<!doctype html>
<html lang="${lang}" data-theme="${theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${desc ? html`<meta name="description" content="${desc}">` : ''}
<meta name="application-name" content="${brand}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="${brand}">
<meta name="format-detection" content="telephone=no">
${p.index ? html`<meta name="robots" content="${robots}">
<link rel="canonical" href="${abs(lang)}">
<link rel="alternate" hreflang="en" href="${abs('en')}">
<link rel="alternate" hreflang="am" href="${abs('am')}">
<link rel="alternate" hreflang="x-default" href="${abs('en')}">` : html`<meta name="robots" content="${robots}">`}
<meta property="og:site_name" content="${brand}">
<meta property="og:type" content="${ogType}">
<meta property="og:title" content="${p.title}">
${desc ? html`<meta property="og:description" content="${desc}">` : ''}
<meta property="og:url" content="${abs(lang)}">
<meta property="og:image" content="${ogImgUrl}">
${config.secure ? html`<meta property="og:image:secure_url" content="${ogImgUrl}">` : ''}
${ogImgType ? html`<meta property="og:image:type" content="${ogImgType}">` : ''}
${ogImgSize ? html`<meta property="og:image:width" content="${ogImgSize[0]}">
<meta property="og:image:height" content="${ogImgSize[1]}">` : ''}
<meta property="og:image:alt" content="${p.title}">
<meta property="og:locale" content="${lang === 'am' ? 'am_ET' : 'en_US'}">
<meta property="og:locale:alternate" content="${lang === 'am' ? 'en_US' : 'am_ET'}">
${extraMeta.map(([k, val]) => html`<meta property="${k}" content="${val}">`)}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${p.title}">
${desc ? html`<meta name="twitter:description" content="${desc}">` : ''}
<meta name="twitter:image" content="${ogImgUrl}">
<meta name="twitter:image:alt" content="${p.title}">
<meta name="theme-color" content="${isDark ? '#0b0b0e' : '#ffffff'}" data-theme-meta>
<link rel="icon" href="${favSvg}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${favApple}">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/fonts/${lang === 'am' ? 'noto-sans-ethiopic-ethiopic' : 'sora-latin'}-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${lang === 'am' ? '' : html`<link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>`}
<link rel="stylesheet" href="${css}">${p.map ? html`
<link rel="stylesheet" href="${mapCss}">` : ''}
${p.refresh ? html`<noscript><meta http-equiv="refresh" content="5"></noscript>` : ''}
<script src="${gsapJs}" defer></script>
<script src="${js}" defer></script>${p.map ? html`
<script src="${mapJs}" defer></script>` : ''}
${(p.ld ?? []).map((o) => html`<script type="application/ld+json">${jsonLd(o)}</script>`)}
</head>
<body class="${isOwnerArea ? 'is-owner-app' : ''}">
<a class="skip" href="#main">${t('skip')}</a>
${(() => {
  const bText = (lang === 'am' ? shop.bannerTextAm || shop.bannerTextEn : shop.bannerTextEn) ?? '';
  if (shop.bannerActive !== '1' || !bText) return '';
  const bEnds = shop.bannerEndsAt ? Date.parse(shop.bannerEndsAt) : 0;
  if (bEnds && bEnds < Date.now()) return '';
  const bCta = (lang === 'am' ? shop.bannerCtaAm || shop.bannerCtaEn : shop.bannerCtaEn) ?? '';
  const bUrl = (shop.bannerUrl ?? '').trim();
  const safeUrl = /^(https?:\/\/|\/)/.test(bUrl) ? bUrl : '';
  const isExt = /^https?:\/\//.test(safeUrl);
  const bKey = createHash('sha256').update(`${bText}|${safeUrl}|${bEnds}`).digest('hex').slice(0, 10);
  const bImg = shop.bannerImage ? `/brand/${shop.bannerImage}` : '';
  return html`<div class="top-banner" role="region" aria-label="Announcement" data-top-banner="${bKey}">
  <div class="tb-inner">
    <div class="tb-main">
      ${bImg ? html`<img class="tb-avatar" src="${bImg}" width="28" height="28" alt="">` : html`<span class="tb-ico" aria-hidden="true">${icon('bell')}</span>`}
      <p class="tb-text">${bText}</p>
      ${bEnds ? html`<span class="tb-timer" data-ends-at="${bEnds}" aria-live="off"></span>` : ''}
    </div>
    <div class="tb-end">
      ${safeUrl && bCta ? html`<a class="tb-cta" href="${safeUrl}"${isExt ? html` target="_blank" rel="noopener noreferrer"` : ''}>${bCta}</a>` : ''}
      <button type="button" class="tb-close" aria-label="Close banner" data-tb-close>${icon('x')}</button>
    </div>
  </div>
</div>`;
})()}
<header class="site-header"><div class="header-inner">
  <div class="gm" data-gm>
    <button type="button" class="gm-trigger" aria-haspopup="menu" aria-expanded="false" aria-controls="gm-menu" aria-label="${t('shop')}">
      <span class="gm-trigger-glass" aria-hidden="true"></span>
      <span class="gm-trigger-label">${icon('menu')}</span>
    </button>
    <div id="gm-menu" class="gm-shell" role="menu" aria-label="${t('shop')}" hidden>
      <div class="gm-list" data-glass-list>
        <a class="gm-item" role="menuitem" href="${u('/shop')}" ${p.path === '/shop' || p.path.startsWith('/shop/') ? 'aria-current=page' : ''}>${icon('search')}<span>${t('shop')}</span></a>
        <a class="gm-item" role="menuitem" href="${u('/')}#categories">${icon('store')}<span>${t('categories')}</span></a>
        <a class="gm-item" role="menuitem" href="${u('/food')}" ${p.path === '/food' || p.path.startsWith('/food/') ? 'aria-current=page' : ''}>${icon('cookie')}<span>${t('foodNav')}</span></a>
        <a class="gm-item" role="menuitem" href="${u('/shops')}" ${p.path === '/shops' || p.path.startsWith('/shops/') ? 'aria-current=page' : ''}>${icon('pin')}<span>${t('shopsNav')}</span></a>
        <a class="gm-item" role="menuitem" href="${u('/about')}" ${p.path === '/about' ? 'aria-current=page' : ''}>${icon('info')}<span>${t('about')}</span></a>
        <div class="gm-sep" role="separator"></div>
        <a class="gm-item" role="menuitem" href="${u('/ordering')}" ${p.path === '/ordering' ? 'aria-current=page' : ''}>${icon('box')}<span>${t('howTo')}</span></a>
        <a class="gm-item" role="menuitem" href="${u('/faq')}" ${p.path === '/faq' ? 'aria-current=page' : ''}>${icon('chat')}<span>${t('faq')}</span></a>
        ${user ? html`<div class="gm-sep" role="separator"></div><a class="gm-item" role="menuitem" href="${u('/owner')}">${icon('check')}<span>${t('orders')}</span>${c.get('newOrders') ? html`<b class="dot">${c.get('newOrders')}</b>` : ''}</a>` : ''}
        <button type="button" class="gm-item gm-install" role="menuitem" data-pwa-install data-ios-hint="${t('pwaIosHint')}" data-generic-hint="Open your browser menu (⋮) and tap “Install app” or “Add to Home Screen”."><img class="gm-app-ico" src="/icon-192.png" width="20" height="20" alt=""><span>${t('pwaInstall')}</span><span class="gm-app-pill">${icon('arrow')}</span></button>
        <div class="gm-sep" role="separator"></div>
        <div class="gm-theme" role="none">
          <button type="button" class="gm-theme-ico" data-set-theme="dark" aria-label="${t('themeDark')}">${icon('moon')}</button>
          <button type="button" class="lg-switch" role="switch" aria-checked="${isDark ? 'false' : 'true'}" aria-label="${t('themeLabel')}" data-theme-switch>
            <span class="lg-switch-track" aria-hidden="true"></span>
            <span class="lg-switch-knob" aria-hidden="true"></span>
          </button>
          <button type="button" class="gm-theme-ico" data-set-theme="light" aria-label="${t('themeLight')}">${icon('sun')}</button>
        </div>
      </div>
    </div>
  </div>
  <a class="brand" href="${u('/')}" aria-label="${brand}">${dynamicBrandLogo}</a>
  <nav class="main-nav" aria-label="${t('shop')}">${navLinks.map(([h, k]) => html`<a href="${h === '/#categories' ? `${u('/')}#categories` : u(h)}" ${p.path === h || (h === '/shop' && p.path.startsWith('/shop/')) ? 'aria-current=page' : ''}>${t(k)}</a>`)}</nav>
  <div class="header-right">
    <button type="button" class="theme-btn" data-theme-toggle aria-label="${t(isDark ? 'themeLight' : 'themeDark')}" aria-pressed="${isDark ? 'true' : 'false'}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
    <details class="nav-drop notif-menu" data-drop>
      <summary class="notif-trigger" aria-label="${t('acctNotify')}${notifCount ? ` (${notifCount})` : ''}" data-notif-label="${t('acctNotify')}">
        ${icon('bell')}
        ${notifCount ? html`<b class="notif-badge" data-notif-badge aria-hidden="true">${notifCount > 9 ? '9+' : notifCount}</b>` : ''}
      </summary>
      <div class="drop-panel notif-panel" role="region" aria-label="${t('acctNotify')}">
        <div class="notif-head">
          <div class="notif-head-l"><b>${t('acctNotify')}</b>${notifCount ? html`<span class="notif-pill" data-notif-pill>${notifCount}</span>` : ''}</div>
          ${account && notifItems.length ? html`<form method="post" action="${u('/account/notifications/read-all')}" data-notif-read-all>
            <input type="hidden" name="back" value="${p.path}">
            <button type="submit" class="notif-markall"${notifCount ? '' : ' hidden'}>${icon('check')}<span>${t('notifMarkAll')}</span></button>
          </form>` : ''}
        </div>
        ${account ? (notifItems.length ? html`<ul class="notif-list" data-notif-list data-all-read="${t('notifAllRead')}" data-marked="${t('notifMarkedRead')}">
          ${notifItems.map((o) => {
            const unread = isUnread(o);
            const action = !user && o.status === 'new' && (!o.proof_at || o.refused);
            const to = user ? u('/owner') : u(`/order/${o.pid}`);
            return html`<li class="notif-item${unread ? ' is-unread' : ''}" data-notif-id="${o.id}">
              <a class="notif-row" href="${to}">
                <span class="notif-ico${action ? ' is-warn' : ''}">${icon(action ? 'card' : 'box')}</span>
                <span class="notif-txt">
                  <b>${t('orderNo', { n: o.id })}${action ? html` · <em>${t('notifActionNeeded')}</em>` : ''}</b>
                  <small>${t(stateKey(o))} · ${money(lang, o.total)} · ${ago(lang, o.updated_at || o.created_at)}</small>
                </span>
              </a>
              ${unread ? html`<form method="post" action="${u('/account/notifications/read')}" data-notif-read>
                <input type="hidden" name="order_id" value="${o.id}">
                <input type="hidden" name="back" value="${p.path}">
                <button type="submit" class="notif-check" title="${t('notifMarkRead')}" aria-label="${t('notifMarkRead')}">${icon('check')}</button>
              </form>` : html`<span class="notif-dot-read" aria-hidden="true"></span>`}
            </li>`;
          })}
        </ul>
        <div class="notif-foot"><a href="${u(user ? '/owner' : '/account/orders')}">${t('notifViewAll')}</a><a href="${u(user ? '/owner/settings' : '/account/notify')}">${t('notifSettings')}</a></div>`
        : html`<div class="notif-empty">${icon('bell')}<p>${user && staffNew ? t('notifStaffNew', { n: staffNew }) : t('notifEmpty')}</p></div>
        <div class="notif-foot"><a href="${u(user ? '/owner/settings' : '/account/notify')}">${t('notifSettings')}</a></div>`)
        : html`<div class="notif-empty">${icon('bell')}<p>${t('notifGuest')}</p><a class="btn main notif-signin" href="${u('/sign-in')}">${t('signIn')}</a></div>`}
      </div>
    </details>
    <details class="nav-drop lang-menu" data-drop>
      <summary class="lang-trigger" aria-label="${curLang.label}">${flag(curLang.code)}<span class="lang-code">${curLang.short}</span>${icon('chevron')}</summary>
      <ul class="drop-panel lang-panel">
        ${LANG_OPTIONS.map((o) => html`<li><a href="${href(o.code, p.path)}" hreflang="${o.code}" lang="${o.code}" ${o.code === lang ? 'aria-current=true' : ''}>${flag(o.code)}<span class="lang-name">${o.label}</span>${o.code === lang ? icon('check') : ''}</a></li>`)}
      </ul>
    </details>
    <span class="nav-sep" aria-hidden="true"></span>
    <div class="header-actions" data-part>
      ${user ? html`<a class="plain ic" href="${u('/owner')}">${icon('box')}<span>${t('orders')}</span>${c.get('newOrders') ? html`<b class="dot">${c.get('newOrders')}</b>` : ''}</a>` : ''}
      ${user ? '' : html`<a class="plain ic" href="${u(account ? '/account' : '/sign-in')}">${account?.avatar ? html`<img class="nav-avatar" src="/avatar/${account.avatar}" width="24" height="24" alt="">` : icon('user')}<span>${t(account ? 'accountShort' : 'signIn')}</span></a>`}
      <a class="plain ic" href="${u('/saved')}">${icon('heart')}<span>${t('saved')}</span></a>
      <a class="sell-button" href="${u('/bag')}">${icon('handbag')}<span>${t('bag')}</span>${inBag ? html`<b class="count">${inBag}</b>` : ''}</a>
    </div>
  </div></div>
</header>
<main id="main" tabindex="-1" ${p.live ? html`data-live="${p.live[0]}" data-v="${p.live[1]}" data-every="${p.live[2]}"` : ''}>
${isKey(okKey) ? html`<p class="flash wrap" role="status">${t(okKey)}</p>` : ''}
${p.body}
</main>
<footer class="footer">
  ${(() => {
    const tgChannel = shop.telegramChannel || shop.telegram || '';
    const waDigits = shop.phone ? shop.phone.replace(/\D/g, '') : '';
    const socials = [
      ...(shop.telegram ? [{ href: `https://t.me/${shop.telegram}`, label: 'Telegram', ico: 'telegram' }] : []),
      ...(waDigits ? [{ href: `https://wa.me/${waDigits}`, label: 'WhatsApp', ico: 'whatsapp' }] : []),
      ...(shop.instagram ? [{ href: `https://instagram.com/${shop.instagram}`, label: 'Instagram', ico: 'instagram' }] : []),
      ...(shop.tiktok ? [{ href: `https://tiktok.com/@${shop.tiktok}`, label: 'TikTok', ico: 'tiktok' }] : []),
    ];
    const year = new Date().getFullYear();
    return html`<div class="footer-card">
      <div class="footer-grid">
        <div class="footer-id">
          <a class="brand footer-brand" href="${u('/')}" aria-label="${brand}">${dynamicBrandLogo}</a>
          <p class="footer-tag">${tagline}</p>
          <ul class="footer-meta">
            <li>${icon('pin')}<span>${where || t('ftLocation')}</span></li>
            ${hours ? html`<li>${icon('clock')}<span>${hours}</span></li>` : ''}
            ${shop.phone ? html`<li>${icon('phone')}<a href="tel:${shop.phone}">${localPhone(shop.phone)}</a></li>` : ''}
          </ul>
          ${tgChannel ? html`<a class="footer-tg-cta" href="https://t.me/${tgChannel}" target="_blank" rel="noopener noreferrer">
            <span class="footer-tg-ico">${icon('telegram')}</span>
            <span class="footer-tg-txt"><b>${t('ftJoinChannel')}</b><small>@${tgChannel} · ${t('ftChannelSub')}</small></span>
            <span class="footer-tg-arrow" aria-hidden="true">${icon('arrow')}</span>
          </a>` : ''}
          ${socials.length ? html`<div class="footer-social" aria-label="${t('ftFollow')}">
            ${socials.map((s) => html`<a class="footer-soc-btn" href="${s.href}" target="_blank" rel="noopener noreferrer" aria-label="${s.label}" title="${s.label}">${icon(s.ico)}</a>`)}
          </div>` : ''}
        </div>
        <div class="footer-col">
          <h3>${t('ftShop')}</h3>
          <ul>
            <li><a href="${u('/shop')}">${t('allItems')}</a></li>
            ${CATEGORIES.map((cat) => html`<li><a href="${u(`/shop/${cat.slug}`)}">${pick(lang, cat.name)}</a></li>`)}
          </ul>
        </div>
        <div class="footer-col">
          <h3>${t('ftCustomer')}</h3>
          <ul>
            <li><a href="${u(account ? '/account' : '/sign-in')}">${t(account ? 'account' : 'signIn')}</a></li>
            <li><a href="${u('/account/orders')}">${t('orders')}</a></li>
            <li><a href="${u('/ticket')}">${t('tkTitle')}</a></li>
            <li><a href="${u('/saved')}">${t('saved')}</a></li>
            <li><a href="${u('/bag')}">${t('bag')}</a></li>
            <li><a href="${u('/ordering')}">${t('howTo')}</a></li>
            <li><a href="${u('/faq')}">${t('faq')}</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h3>${t('ftLegal')}</h3>
          <ul>
            <li><a href="${u('/about')}">${t('about')}</a></li>
            <li><a href="${u('/terms')}">${t('termsFull')}</a></li>
            <li><a href="${u('/privacy')}">${t('privacyFull')}</a></li>
            ${shop.phone ? html`<li><a href="tel:${shop.phone}">${t('callShop')}</a></li>` : ''}
            ${shop.telegram ? html`<li><a href="https://t.me/${shop.telegram}" target="_blank" rel="noopener noreferrer">${t('telegram')}</a></li>` : ''}
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <div class="footer-copy">
          <span>© ${year} ${brand}</span>
          <span class="footer-dot" aria-hidden="true">·</span>
          <span>${t('ftRights')}</span>
          <span class="footer-dot" aria-hidden="true">·</span>
          <span>${t('ftPayNote')}</span>
        </div>
        <div class="footer-bottom-end">
          <div class="footer-legal-inline">
            <a href="${u('/terms')}">${t('termsFull')}</a>
            <a href="${u('/privacy')}">${t('privacyFull')}</a>
          </div>
          <div class="footer-langs" aria-label="${t('acctLanguage')}">
            ${LANG_OPTIONS.map((o) => html`<a class="footer-lang-pill${o.code === lang ? ' on' : ''}" href="${href(o.code, p.path)}" hreflang="${o.code}" lang="${o.code}"${o.code === lang ? html` aria-current="true"` : ''}>${flag(o.code)}<span>${o.short}</span></a>`)}
          </div>
        </div>
      </div>
      <div class="footer-mark" aria-hidden="true">${dynamicBrandLogo}</div>
    </div>`;
  })()}
</footer>
${(() => {
  const nbKey = p.path === '/' ? 'home'
    : p.path === '/shop' || p.path.startsWith('/shop/') || p.path.startsWith('/item/') ? 'shop'
    : p.path === '/bag' ? 'bag'
    : p.path === '/saved' ? 'saved'
    : p.path === '/account' || p.path.startsWith('/account/') || p.path === '/sign-in' || p.path === '/sign-up' || p.path.startsWith('/owner') ? 'account'
    : '';
  const acctHref = user ? '/owner' : account ? '/account' : '/sign-in';
  const acctLabel = t(user ? 'orders' : account ? 'accountShort' : 'signIn');
  const acctIcon = user ? 'box' : 'user';
  const newCount = user ? c.get('newOrders') : 0;
  const nbLink = (id: string, to: string, label: string, ic: string, badge?: number) => html`<a class="nb-item${nbKey === id ? ' on' : ''}" href="${u(to)}" data-nb-id="${id}" ${nbKey === id ? 'aria-current=page' : ''}><span class="nb-ico">${icon(ic)}${badge ? html`<b class="nb-dot">${badge}</b>` : ''}</span><span class="nb-lbl">${label}</span></a>`;
  return html`<nav class="nb-wrap" aria-label="${t('shop')}" data-nb data-nb-active="${nbKey}">
  <div class="nb">
    <div class="nb-clip" aria-hidden="true">
      <div class="nb-pill"></div>
      <div class="nb-sheen"></div>
    </div>
    <a class="nb-fab${nbKey === 'bag' ? ' on' : ''}" href="${u('/bag')}" aria-label="${t('bag')}" data-nb-id="bag" ${nbKey === 'bag' ? 'aria-current=page' : ''}>${icon('handbag')}${inBag ? html`<b class="nb-fab-badge">${inBag}</b>` : ''}</a>
    <div class="nb-row">
      ${nbLink('home', '/', t('home'), 'store')}
      ${nbLink('shop', '/shop', t('shop'), 'search')}
      <span class="nb-gap" aria-hidden="true"></span>
      ${nbLink('saved', '/saved', t('navSaved'), 'heart')}
      ${nbLink('account', acctHref, acctLabel, acctIcon, newCount)}
    </div>
    <div class="nb-indicator" aria-hidden="true"></div>
  </div>
</nav>`;
})()}
<div id="gt-config" hidden data-title="${t('acctNotify')}" data-less="${t('notifShowLess')}" data-clear="${t('notifClear')}" data-bag-url="${u('/bag')}" data-view-bag="${t('notifViewBag')}" data-saved-url="${u('/saved')}" data-saved-ok="${t('notifSavedOk')}" data-removed-ok="${t('notifRemovedOk')}" data-view="${t('notifView')}" data-copied="${t('copied')}" data-show-pw="${t('showPw')}" data-hide-pw="${t('hidePw')}"></div>
<div class="nav-loader" data-nav-loader hidden aria-hidden="true">
  <div class="nav-loader-bar"></div>
  <div class="nav-loader-pill">${dashRing('dr-xs')}<span>${t('loadingTxt')}</span></div>
</div>
${popupAd ? html`<div class="ad-modal" role="dialog" aria-modal="true" aria-label="${popupTitle}" hidden data-ad-popup="${popupAd.id}" data-ad-freq="${popupAd.frequency}" data-ad-seen="${u(`/ad/${popupAd.id}/seen`)}">
  <div class="ad-backdrop" data-ad-close></div>
  <div class="ad-card">
    <button type="button" class="ad-close" aria-label="${t('adClose')}" data-ad-close>${icon('x')}</button>
    ${popupAd.image ? html`<div class="ad-media">${/\.(mp4|webm)$/i.test(popupAd.image) ? html`<video class="ad-video" src="/brand/${popupAd.image}" autoplay muted loop playsinline controls preload="metadata"></video>` : html`<img src="/brand/${popupAd.image}" alt="" loading="lazy">`}</div>` : ''}
    <div class="ad-body">
      ${popupAd.scope === 'external' ? html`<span class="ad-tag">${t('adSponsored')}</span>` : ''}
      <h2>${popupTitle}</h2>
      ${popupBody ? html`<p>${popupBody}</p>` : ''}
      ${popupUrl && popupCta ? html`<a class="btn main wide ad-cta" href="${popupUrl}" data-ad-click="${u(`/ad/${popupAd.id}/click`)}"${popupAd.scope === 'external' ? html` target="_blank" rel="sponsored noopener noreferrer"` : ''}>${popupCta} ${icon('arrow')}</a>` : ''}
    </div>
  </div>
</div>` : ''}
${hasConsent ? '' : html`<aside class="cookie-banner" role="dialog" aria-label="${t('cookieTitle')}" data-cookie-banner>
  <div class="cookie-txt">
    <b>${t('cookieTitle')}</b>
    <p>${t('cookieBody')} <a href="${u('/privacy')}">${t('privacyFull')}</a></p>
  </div>
  <div class="cookie-acts">
    <form method="post" action="${u('/consent')}" data-cookie-form>
      <input type="hidden" name="choice" value="essential">
      <input type="hidden" name="back" value="${p.path}">
      <button type="submit" class="btn cookie-btn-soft">${t('cookieEssential')}</button>
    </form>
    <form method="post" action="${u('/consent')}" data-cookie-form>
      <input type="hidden" name="choice" value="all">
      <input type="hidden" name="back" value="${p.path}">
      <button type="submit" class="btn main cookie-btn-main">${t('cookieAccept')}</button>
    </form>
  </div>
</aside>`}
<aside class="pwa-bar" role="dialog" aria-label="${t('pwaCardTitle')}" hidden data-pwa-bar data-ios-hint="${t('pwaIosHint')}">
  <img class="pwa-bar-ico" src="/icon-192.png" width="44" height="44" alt="">
  <div class="pwa-bar-txt">
    <b>${t('pwaCardTitle')}</b>
    <small>${t('pwaCardSub')}</small>
  </div>
  <button type="button" class="btn main pwa-bar-btn" data-pwa-bar-go>${t('pwaCardBtn')}</button>
  <button type="button" class="pwa-bar-x" aria-label="${t('adClose')}" data-pwa-bar-close>${icon('x')}</button>
</aside>
${!account && !/^\/(?:sign-in|sign-up|forgot|reset|welcome|bag|order|owner)(?:\/|$)/.test(p.path) ? html`<aside class="guest-nudge" role="dialog" aria-label="${t('guestTitle')}" hidden data-guest-nudge>
  <button type="button" class="gn-x" aria-label="${t('adClose')}" data-gn-close>${icon('x')}</button>
  <div class="gn-head">
    <span class="gn-ico" aria-hidden="true">${icon('user')}</span>
    <div>
      <b>${t('guestTitle')}</b>
      <small>${t('guestSub')}</small>
    </div>
  </div>
  <div class="gn-acts">
    <a class="btn main gn-go" href="${u('/sign-in')}?next=${encodeURIComponent(p.path)}">${t('guestCta')} ${icon('arrow')}</a>
    <a class="btn gn-join" href="${u('/sign-up')}?next=${encodeURIComponent(p.path)}">${t('guestJoin')}</a>
  </div>
</aside>` : ''}
</body></html>`, status);
}

export const eyebrow = (text: string) => html`<p class="eyebrow"><span class="eyebrow-dot" aria-hidden="true"></span>${text}</p>`;

export const crumbs = (v: V, items: { name: string; path?: string }[]) => html`<nav class="crumbs" aria-label="Breadcrumb"><ol>${items.map((i, idx) =>
  html`<li>${idx > 0 ? html`<span class="crumb-sep" aria-hidden="true">${icon('chevron')}</span>` : ''}${i.path ? html`<a href="${v.u(i.path)}">${idx === 0 ? icon('store') : ''}<span>${i.name}</span></a>` : html`<span class="crumb-cur" aria-current="page">${i.name}</span>`}</li>`)}</ol></nav>`;
export const crumbsLd = (v: V, items: { name: string; path?: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map((i, n) => ({ '@type': 'ListItem', position: n + 1, name: i.name, ...(i.path ? { item: config.origin + v.u(i.path) } : {}) })),
});

/** A labelled field. The error is tied to the input for screen readers. */
export function field(v: V, o: { name: string; id?: string; label: string; value?: string | number | null; type?: string; error?: string; hint?: string; attrs?: string; area?: boolean; options?: [string, string][]; required?: boolean; unit?: string }) {
  const id = o.id ?? `f-${o.name}`;
  const by = [o.hint ? `${id}-h` : '', o.error ? `${id}-e` : ''].filter(Boolean).join(' ');
  const common = html`id="${id}" name="${o.name}" ${o.required ? 'required' : ''} ${raw(o.attrs ?? '')} ${o.error ? raw('aria-invalid="true"') : ''} ${by ? html`aria-describedby="${by}"` : ''}`;
  const val = o.value ?? '';
  return html`<div class="field"><label for="${id}">${o.label}${o.unit ? ` (${o.unit})` : ''}</label>
${o.options ? html`<select ${common}><option value="">${v.t('choose')}</option>${o.options.map(([k, n]) => html`<option value="${k}" ${k === String(val) ? 'selected' : ''}>${n}</option>`)}</select>`
  : o.area ? html`<textarea ${common} rows="7">${val}</textarea>`
  : o.type === 'password' ? html`<div class="pw-wrap"><input type="password" value="${val}" ${common}><button type="button" class="pw-eye" data-pw-toggle aria-label="${v.t('showPw')}" aria-pressed="false"><span class="pw-ico-show">${icon('eye')}</span><span class="pw-ico-hide">${icon('eyeOff')}</span></button></div>`
  : html`<input type="${o.type ?? 'text'}" value="${val}" ${common}>`}
${o.hint ? html`<p class="hint" id="${id}-h">${o.hint}</p>` : ''}${o.error ? html`<p class="err" id="${id}-e">${isKey(o.error) ? v.t(o.error) : o.error}</p>` : ''}</div>`;
}

/** Reusable liquid/glass drag-and-drop file uploader with live image/GIF/video preview (strict CSP). */
export function uploadZone(o: { id: string; name: string; label: string; accept: string; sub: string; multiple?: boolean; required?: boolean; compact?: boolean; current?: unknown; error?: string; removeLabel?: string; describedBy?: string; autoPreview?: boolean }) {
  return html`<div class="field${o.error ? ' bad' : ''}">
  <label for="${o.id}">${o.label}</label>
  ${o.current ? html`<div class="t-dz-current">${o.current}</div>` : ''}
  <div class="t-dropzone${o.compact ? ' is-compact' : ''}" data-dropzone${o.autoPreview === false ? '' : ' data-dz-auto-preview'}>
    <input id="${o.id}" type="file" name="${o.name}" accept="${o.accept}"${o.multiple ? ' multiple' : ''}${o.required ? ' required' : ''}${o.describedBy ? html` aria-describedby="${o.describedBy}"` : ''}>
    <div class="t-dz-idle">
      <span class="t-dz-ico" aria-hidden="true">${icon('upload')}</span>
      <b>Drop file${o.multiple ? 's' : ''} here or click to browse</b>
      <small>${o.sub}</small>
    </div>
    <div class="t-dz-grid" data-preview></div>
    <small class="t-dz-meta" data-dz-meta hidden></small>
    <button type="button" class="t-dz-clear" data-dz-clear hidden>${icon('x')}<span>${o.removeLabel ?? 'Remove'}</span></button>
  </div>
  ${o.error ? html`<p class="err" id="${o.id}-e" role="alert">${o.error}</p>` : ''}
</div>`;
}

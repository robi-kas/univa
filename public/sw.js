/* UNIVA Service Worker — safe minimal offline shell (never caches private/account/order/admin data). */
const CACHE = 'univa-shell-v1';
const PRECACHE = [
  '/offline.html',
  '/icon-192.png',
  '/icon-512.png',
  '/univa_logo_black.svg',
  '/univa_logo_white.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(PRECACHE).catch(() => {})).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const NEVER_CACHE = /^\/(?:am\/)?(?:owner|account|order|ticket|bag|saved|rewards|sign-in|sign-up|welcome|forgot|reset|search\/live|live\/|healthz|ad\/)/;
const STATIC_ASSET = /^\/(?:fonts|banks)\/|^\/(?:icon|univa_logo_|verified-badge\.webp|hero|style\.css|app\.js|glass\.js|gsap\.min\.js)/;

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.origin !== self.location.origin) return;

  // Static public assets: cache-first with background refresh
  if (STATIC_ASSET.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
          return res;
        }).catch(() => hit);
        return hit || net;
      }),
    );
    return;
  }

  // Page navigations: always network-first, offline fallback only when unreachable
  if (req.mode === 'navigate') {
    if (NEVER_CACHE.test(url.pathname)) {
      event.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
      return;
    }
    event.respondWith(
      fetch(req).catch(() => caches.match('/offline.html')),
    );
  }
});

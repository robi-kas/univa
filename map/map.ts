/**
 * UNIVA maps (bundled into public/map.js by map/build.ts). Self-hosted: Leaflet draws, protomaps-leaflet paints our own
 * /map/hawassa.pmtiles (OpenStreetMap data). No outside requests, no inline styles in HTML, markers are vector circles.
 * Pages opt in with data attributes:
 *   [data-map-pick]   choose a point (checkout pin, shop pickup point): fills the inputs named in data-lat / data-lng
 *   [data-map-points] show points from data-points (JSON): dispatch board
 *   [data-map-track]  follow a rider: polls data-src every 15 s for {rider, dest}
 */
import L from 'leaflet';
import { leafletLayer } from 'protomaps-leaflet';

const AREA = L.latLngBounds([6.6, 38.2], [7.35, 38.8]);
const HAWASSA = L.latLng(7.0504, 38.4955);
const dark = () => document.documentElement.dataset.theme === 'dark';
const ink = () => (dark() ? '#ededeb' : '#121212');

function base(el: HTMLElement, center = HAWASSA, zoom = 13) {
  const map = L.map(el, { center, zoom, minZoom: 10, maxZoom: 18, maxBounds: AREA.pad(0.2), maxBoundsViscosity: 0.8, attributionControl: true, zoomControl: true });
  leafletLayer({ url: '/map/hawassa.pmtiles', flavor: dark() ? 'dark' : 'light', lang: document.documentElement.lang === 'am' ? 'am' : 'en', maxDataZoom: 15,
    attribution: '© <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' } as never).addTo(map);
  return map;
}
/** ● pins and orders, ◉ riders (a ring around a dot), ○ the pickup point. All vector, so no images and nothing to fetch. */
type Mark = { setLatLng(p: L.LatLngExpression): unknown; addTo(m: L.Map): Mark; bindTooltip(t: HTMLElement, o: L.TooltipOptions): Mark; remove(): unknown };
function dot(at: L.LatLngExpression, kind: 'pin' | 'rider' | 'shop' | 'order'): Mark {
  const paper = dark() ? '#121212' : '#fff';
  if (kind !== 'rider') return L.circleMarker(at, { radius: kind === 'pin' ? 8 : kind === 'shop' ? 7 : 6, weight: 3, color: kind === 'shop' ? ink() : paper, fillColor: kind === 'shop' ? paper : ink(), fillOpacity: 1 }) as unknown as Mark;
  const ring = L.circleMarker(at, { radius: 11, weight: 3, color: ink(), fillColor: paper, fillOpacity: 1 }), core = L.circleMarker(at, { radius: 4, weight: 0, fillColor: ink(), fillOpacity: 1 });
  const g = L.featureGroup([ring, core]);
  const m: Mark = { setLatLng: (p) => { ring.setLatLng(p); core.setLatLng(p); return m; }, addTo: (map) => { g.addTo(map); return m; }, bindTooltip: (t, o) => { g.bindTooltip(t, o); return m; }, remove: () => g.remove() };
  return m;
}

function pick(el: HTMLElement) {
  const lat = document.getElementById(el.dataset.lat ?? '') as HTMLInputElement | null, lng = document.getElementById(el.dataset.lng ?? '') as HTMLInputElement | null;
  if (!lat || !lng) return;
  const start = lat.value && lng.value ? L.latLng(Number(lat.value), Number(lng.value)) : null;
  const map = base(el, start ?? HAWASSA, start ? 16 : 13);
  let marker: Mark | null = null;
  const status = el.parentElement?.querySelector<HTMLElement>('[data-map-status]');
  const set = (p: L.LatLng, fly = false) => {
    if (!AREA.contains(p)) { if (status) status.textContent = el.dataset.outside ?? ''; return; }
    lat.value = p.lat.toFixed(5); lng.value = p.lng.toFixed(5);
    marker ? marker.setLatLng(p) : (marker = dot(p, 'pin').addTo(map));
    if (fly) map.setView(p, 17);
    if (status) status.textContent = el.dataset.done ?? '';
  };
  if (start) set(start);
  map.on('click', (e: L.LeafletMouseEvent) => set(e.latlng));
  el.parentElement?.querySelector('[data-map-locate]')?.addEventListener('click', () => {
    if (!navigator.geolocation) return;
    if (status) status.textContent = el.dataset.finding ?? '';
    navigator.geolocation.getCurrentPosition((pos) => set(L.latLng(pos.coords.latitude, pos.coords.longitude), true),
      () => { if (status) status.textContent = el.dataset.denied ?? ''; }, { enableHighAccuracy: true, timeout: 15_000 });
  });
  el.parentElement?.querySelector('[data-map-clear]')?.addEventListener('click', () => {
    lat.value = ''; lng.value = ''; marker?.remove(); marker = null; if (status) status.textContent = '';
  });
}

type Pt = { kind: 'order' | 'rider' | 'shop'; lat: number; lng: number; label: string };
function points(el: HTMLElement) {
  let pts: Pt[] = [];
  try { pts = JSON.parse(el.dataset.points ?? '[]'); } catch { return; }
  const map = base(el), all: L.LatLng[] = [];
  for (const p of pts) {
    const at = L.latLng(p.lat, p.lng);
    if (!AREA.contains(at)) continue;
    all.push(at);
    // Leaflet would read a string as HTML; names come from customers, so the label is plain text in an element.
    const label = document.createElement('span'); label.textContent = p.label;
    dot(at, p.kind).bindTooltip(label, { direction: 'top' }).addTo(map);
  }
  if (all.length) map.fitBounds(L.latLngBounds(all).pad(0.25), { maxZoom: 15 });
}

function track(el: HTMLElement) {
  const src = el.dataset.src;
  if (!src) return;
  const map = base(el, HAWASSA, 14);
  let rider: Mark | null = null, dest: Mark | null = null, fitted = false;
  const tick = async () => {
    try {
      const r = await fetch(src, { headers: { accept: 'application/json' }, cache: 'no-store' });
      if (!r.ok) return;
      const j = (await r.json()) as { rider: { lat: number; lng: number } | null; dest: { lat: number; lng: number } | null };
      if (j.dest && !dest) dest = dot([j.dest.lat, j.dest.lng], 'pin').addTo(map);
      if (j.rider) rider ? rider.setLatLng([j.rider.lat, j.rider.lng]) : (rider = dot([j.rider.lat, j.rider.lng], 'rider').addTo(map));
      el.classList.toggle('has-rider', !!j.rider);
      if (!fitted && (j.rider || j.dest)) {
        const b = L.latLngBounds([...(j.rider ? [[j.rider.lat, j.rider.lng] as L.LatLngTuple] : []), ...(j.dest ? [[j.dest.lat, j.dest.lng] as L.LatLngTuple] : [])]);
        map.fitBounds(b.pad(0.4), { maxZoom: 16 }); fitted = true;
      }
    } catch { /* try again on the next tick */ }
  };
  void tick();
  const t = setInterval(() => { if (document.visibilityState === 'visible') void tick(); }, 15_000);
  addEventListener('pagehide', () => clearInterval(t));
}

for (const el of document.querySelectorAll<HTMLElement>('[data-map-pick]')) pick(el);
for (const el of document.querySelectorAll<HTMLElement>('[data-map-points]')) points(el);
for (const el of document.querySelectorAll<HTMLElement>('[data-map-track]')) track(el);

/**
 * UNIVA maps (bundled into public/map.js by map/build.ts). Self-hosted: Leaflet draws, protomaps-leaflet paints our own
 * /map/hawassa.pmtiles (OpenStreetMap data). No outside requests, no inline styles in HTML, markers are vector circles.
 * Pages opt in with data attributes:
 *   [data-map-pick]   choose a point (checkout pin, shop pickup point): fills the inputs named in data-lat / data-lng,
 *                     with a place search (data-places, our own place list) and "use my location"
 *   [data-map-points] show points from data-points (JSON): dispatch board
 *   [data-map-track]  follow a rider: polls data-src every 15 s for {rider, dest}
 */
import { namedFlavor } from '@protomaps/basemaps';
import L from 'leaflet';
import { CenteredTextSymbolizer, CircleSymbolizer, GeomType, GroupSymbolizer, OffsetTextSymbolizer, labelRules, leafletLayer, paintRules, type LabelRule } from 'protomaps-leaflet';

const AREA = L.latLngBounds([6.6, 38.2], [7.35, 38.8]);
const HAWASSA = L.latLng(7.0504, 38.4955);
const dark = () => document.documentElement.dataset.theme === 'dark';
const ink = () => (dark() ? '#ededeb' : '#121212');
const lang = () => (document.documentElement.lang === 'am' ? 'am' : 'en');

/** Shops, hotels, banks, churches, schools and neighbourhoods: the default style leaves them out, so the city looked empty. */
const IMPORTANT = new Set(['hospital', 'university', 'college', 'stadium', 'bus_station', 'marketplace', 'aerodrome', 'townhall', 'park', 'attraction', 'viewpoint']);
function labels(): LabelRule[] {
  const f = namedFlavor(dark() ? 'dark' : 'light'), names = [`name:${lang()}`, 'name'];
  const poiInk = dark() ? '#c8c8c4' : '#3a3a38', halo = dark() ? '#1a1a1a' : '#ffffff';
  const isPoi = (min: number) => (z: number, feat: { geomType: GeomType; props: Record<string, unknown> }) =>
    feat.geomType === GeomType.Point && !!feat.props.name && (z >= min || IMPORTANT.has(String(feat.props.kind)));
  return [
    ...labelRules(f, lang()),
    { dataLayer: 'places', minzoom: 13, symbolizer: new CenteredTextSymbolizer({ labelProps: names, fill: f.subplace_label, stroke: f.subplace_label_halo, width: 2, font: '600 11px sans-serif', textTransform: 'uppercase', letterSpacing: 0.6 }),
      filter: (_z, feat) => ['neighbourhood', 'suburb', 'quarter', 'macrohood'].includes(String(feat.props.kind)) },
    { dataLayer: 'pois', minzoom: 14, symbolizer: new GroupSymbolizer([
        new CircleSymbolizer({ radius: 2.5, fill: poiInk, stroke: halo, width: 1.5 }),
        new OffsetTextSymbolizer({ labelProps: names, fill: poiInk, stroke: halo, width: 2, offsetX: 6, offsetY: 4.5, font: '500 11px sans-serif' }),
      ]), filter: isPoi(16) },
  ];
}
function base(el: HTMLElement, center = HAWASSA, zoom = 13, zoomAt: L.ControlPosition = 'topleft') {
  const map = L.map(el, { center, zoom, minZoom: 10, maxZoom: 18, maxBounds: AREA.pad(0.2), maxBoundsViscosity: 0.8, attributionControl: true, zoomControl: false });
  L.control.zoom({ position: zoomAt }).addTo(map);
  const f = namedFlavor(dark() ? 'dark' : 'light');
  leafletLayer({ url: '/map/hawassa.pmtiles', paintRules: paintRules(f), labelRules: labels(), backgroundColor: f.background, lang: lang(), maxDataZoom: 15,
    attribution: '© <a href="https://openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>' } as never).addTo(map);
  return map;
}

/* ---------- Places: our own list (public/map/places.json, built by map/places.ts), fetched once, searched on the phone ---------- */
type Place = [name: string, am: string, kind: string, lat: number, lng: number, flags: number];
let placeList: Promise<Place[]> | null = null;
const loadPlaces = (url: string) => (placeList ??= fetch(url, { headers: { accept: 'application/json' } })
  .then((r) => (r.ok ? (r.json() as Promise<Place[]>) : []))
  .catch(() => { placeList = null; return []; }));
const fold = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Best matches first: the whole name, then the start of the name, then the start of a word, then anywhere. Big places win ties. */
function search(list: Place[], q: string, max = 8) {
  const words = fold(q).split(' ').filter(Boolean);
  if (!words.length) return [];
  const scored: [number, Place][] = [];
  for (const p of list) {
    let best = 99;
    for (const n of [p[0], p[1]]) {
      if (!n) continue;
      const f = fold(n);
      if (!words.every((w) => f.includes(w))) continue;
      const first = words[0]!;
      const s = f === words.join(' ') ? 0 : f.startsWith(first) ? 1 : f.split(' ').some((w) => w.startsWith(first)) ? 2 : 3;
      best = Math.min(best, s);
    }
    if (best < 99) scored.push([best * 10 - (p[5] & 1) * 3 + (p[2] === 'road' ? 2 : 0) + Math.min(p[0].length / 40, 1), p]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, max).map((x) => x[1]);
}
/**
 * Places only in the hand-made list are not in the tiles, so they are drawn here: a small dot from zoom 15 (its name on
 * hover or tap), and the name beside it from zoom 17, where the map's own labels have room. Names are plain text elements.
 */
async function drawHandPlaces(map: L.Map, url: string) {
  const list = (await loadPlaces(url)).filter((p) => p[5] & 2);
  const dots = L.layerGroup(), names = L.layerGroup();
  for (const p of list) {
    const text = (lang() === 'am' && p[1]) || p[0];
    const tip = () => { const s = document.createElement('span'); s.textContent = text; return s; };
    L.circleMarker([p[3], p[4]], { radius: 3.5, weight: 1.5, color: dark() ? '#1a1a1a' : '#fff', fillColor: dark() ? '#c8c8c4' : '#3a3a38', fillOpacity: 1, bubblingMouseEvents: false })
      .bindTooltip(tip(), { direction: 'top', offset: [0, -4] }).addTo(dots);
    L.marker([p[3], p[4]], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'map-place-anchor', iconSize: [0, 0] }) })
      .bindTooltip(tip(), { permanent: true, direction: 'right', offset: [5, 0], className: 'map-place-lbl' }).addTo(names);
  }
  const show = () => {
    const z = map.getZoom();
    for (const [g, on] of [[dots, z >= 15], [names, z >= 17]] as const) if (on !== map.hasLayer(g)) on ? g.addTo(map) : g.remove();
  };
  map.on('zoomend', show); show();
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

type Kinds = Record<string, string>;
type Where = { lat: number; lng: number; acc?: number };
type Locate = () => Promise<Where>;
function pick(el: HTMLElement) {
  const lat = document.getElementById(el.dataset.lat ?? '') as HTMLInputElement | null, lng = document.getElementById(el.dataset.lng ?? '') as HTMLInputElement | null;
  if (!lat || !lng) return;
  const start = lat.value && lng.value ? L.latLng(Number(lat.value), Number(lng.value)) : null;
  // The search box takes the top of the map, so zoom goes to the bottom.
  const map = base(el, start ?? HAWASSA, start ? 16 : 13, el.dataset.places ? 'bottomleft' : 'topleft');
  let marker: L.Marker | null = null;
  const status = el.parentElement?.querySelector<HTMLElement>('[data-map-status]');
  const say = (key: string, vars: Record<string, string> = {}) => {
    if (status) status.textContent = (el.dataset[key] ?? '').replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
  };
  const set = (p: L.LatLng, fly = false, msg = 'done', vars: Record<string, string> = {}) => {
    if (!AREA.contains(p)) { say('outside'); return; }
    lat.value = p.lat.toFixed(5); lng.value = p.lng.toFixed(5);
    if (marker) marker.setLatLng(p);
    else {
      // A pin you can drag: a plain element styled by .map-pin (Leaflet positions it through the CSSOM, which the CSP allows).
      marker = L.marker(p, { draggable: true, keyboard: true, autoPan: true, icon: L.divIcon({ className: 'map-pin', iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(map);
      marker.on('dragend', () => set(marker!.getLatLng()));
    }
    if (fly) map.setView(p, Math.max(map.getZoom(), 17));
    say(msg, vars);
  };
  if (start) set(start);
  map.on('click', (e: L.LeafletMouseEvent) => set(e.latlng));
  if (el.dataset.places) { void drawHandPlaces(map, el.dataset.places); finder(el, map, (p, name) => set(p, true, 'near', { place: name })); }
  const locateBtn = el.parentElement?.querySelector<HTMLButtonElement>('[data-map-locate]');
  locateBtn?.addEventListener('click', async () => {
    const locate = (window as unknown as { univaLocate?: Locate }).univaLocate;
    if (!locate) { say('denied'); return; }
    say('finding'); locateBtn.disabled = true;
    try {
      const w = await locate();
      set(L.latLng(w.lat, w.lng), true, w.acc && w.acc > 80 ? 'rough' : 'mine', { m: String(Math.round(w.acc ?? 0)) });
    } catch (e) { say(e instanceof Error && e.message === 'denied' ? 'denied' : 'nofix'); }
    finally { locateBtn.disabled = false; }
  });
  el.parentElement?.querySelector('[data-map-clear]')?.addEventListener('click', () => {
    lat.value = ''; lng.value = ''; marker?.remove(); marker = null; if (status) status.textContent = '';
  });
}

/** The place search box on a picking map (a Leaflet control, so it sits on the map on phones and computers alike). */
function finder(el: HTMLElement, map: L.Map, choose: (p: L.LatLng, name: string) => void) {
  let kinds: Kinds = {};
  try { kinds = JSON.parse(el.dataset.kinds ?? '{}'); } catch { /* labels are optional */ }
  const box = L.DomUtil.create('div', 'map-find'), id = `mf-${Math.random().toString(36).slice(2, 8)}`;
  const input = L.DomUtil.create('input', 'map-find-in', box) as HTMLInputElement;
  Object.assign(input, { type: 'search', placeholder: el.dataset.search ?? '', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  input.setAttribute('aria-label', el.dataset.search ?? '');
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', id);
  const list = L.DomUtil.create('ul', 'map-find-list', box); list.id = id; list.setAttribute('role', 'listbox'); list.hidden = true;
  L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box);
  const Ctl = L.Control.extend({ onAdd: () => box });
  new Ctl({ position: 'topleft' }).addTo(map);
  // As wide as the map allows (phones), at most 340 px (computers). Set through the CSSOM, which the CSP allows.
  const fit = () => { box.style.width = `${Math.max(160, Math.min(340, map.getSize().x - 20))}px`; };
  map.on('resize', fit); fit();

  let shown: Place[] = [], active = -1;
  const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; input.removeAttribute('aria-activedescendant'); };
  const pickAt = (i: number) => {
    const p = shown[i]; if (!p) return;
    const name = (lang() === 'am' && p[1]) || p[0];
    input.value = name; close(); input.blur();
    choose(L.latLng(p[3], p[4]), name);
  };
  const mark = (i: number) => {
    active = i;
    list.querySelectorAll('li').forEach((li, n) => li.setAttribute('aria-selected', String(n === i)));
    if (i >= 0) { input.setAttribute('aria-activedescendant', `${id}-${i}`); list.children[i]?.scrollIntoView({ block: 'nearest' }); }
  };
  const render = async () => {
    const q = input.value;
    if (!q.trim()) { close(); list.replaceChildren(); return; }
    const found = search(await loadPlaces(el.dataset.places!), q);
    if (input.value !== q) return; // typed on while the list was loading
    shown = found;
    list.replaceChildren(...(found.length ? found.map((p, i) => {
      const li = document.createElement('li'); li.id = `${id}-${i}`; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', 'false');
      const b = document.createElement('b'); b.textContent = (lang() === 'am' && p[1]) || p[0];
      const other = lang() === 'am' ? (p[1] ? p[0] : '') : p[1];
      const small = document.createElement('small'); small.textContent = [kinds[p[2]] ?? '', other].filter(Boolean).join(' · ');
      li.append(b, small);
      li.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus, so the tap is not lost to blur
      li.addEventListener('click', () => pickAt(i));
      return li;
    }) : [Object.assign(document.createElement('li'), { className: 'map-find-none', textContent: el.dataset.none ?? '' })]));
    list.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1;
  };
  let t = 0;
  input.addEventListener('input', () => { clearTimeout(t); t = window.setTimeout(render, 90); });
  input.addEventListener('focus', () => { void loadPlaces(el.dataset.places!); if (input.value.trim()) void render(); });
  input.addEventListener('blur', () => setTimeout(close, 150));
  input.addEventListener('keydown', (e) => {
    // The map sits inside the checkout form: Enter picks a place, it must never send the order.
    if (e.key === 'Enter') { e.preventDefault(); pickAt(active >= 0 ? active : 0); }
    else if (e.key === 'ArrowDown' && shown.length) { e.preventDefault(); if (list.hidden) void render(); mark(Math.min(active + 1, shown.length - 1)); }
    else if (e.key === 'ArrowUp' && shown.length) { e.preventDefault(); mark(Math.max(active - 1, 0)); }
    else if (e.key === 'Escape') { if (!list.hidden) { e.preventDefault(); close(); } }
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

/**
 * Builds public/map/places.json, the place list behind map search: every named place, shop, hotel, church, school and road
 * in our own map tiles (OpenStreetMap), plus the hand-made Hawassa list in map/hawassa-places.json (Amharic names, squares,
 * local landmarks). Where both have the same place, the OpenStreetMap position wins and the Amharic name is kept.
 * Run with `npm run map:places` after `npm run map:data`.
 */
import { openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { PMTiles } from 'pmtiles';

const here = import.meta.dirname, Z = 15, N = 2 ** Z;
class File {
  fd = openSync(`${here}/../public/map/hawassa.pmtiles`, 'r');
  getKey() { return 'hawassa'; }
  async getBytes(offset: number, length: number) { const b = Buffer.alloc(length); readSync(this.fd, b, 0, length, offset); return { data: b.buffer.slice(b.byteOffset, b.byteOffset + length) as ArrayBuffer }; }
}
const pm = new PMTiles(new File());
const h = await pm.getHeader();
const tx = (lng: number) => Math.floor(((lng + 180) / 360) * N);
const ty = (lat: number) => { const r = (lat * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N); };
const toLng = (x: number) => (x / N) * 360 - 180;
const toLat = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI;
const metres = (a: P, b: P) => { const k = 111_320; return Math.hypot((a.lat - b.lat) * k, (a.lng - b.lng) * k * Math.cos((a.lat * Math.PI) / 180)); };

/** Groups shown in search, so people see "Bank" or "Hotel" next to a name. */
const GROUP: Record<string, string> = {
  restaurant: 'food', cafe: 'food', fast_food: 'food', bar: 'food', pub: 'food', bakery: 'food', ice_cream: 'food', nightclub: 'food',
  hotel: 'stay', motel: 'stay', guest_house: 'stay', hostel: 'stay', resort: 'stay', apartment: 'stay',
  bank: 'bank', atm: 'bank', bureau_de_change: 'bank',
  hospital: 'health', clinic: 'health', pharmacy: 'health', doctors: 'health', dentist: 'health',
  school: 'school', college: 'school', university: 'school', kindergarten: 'school', library: 'school', dormitory: 'school',
  place_of_worship: 'worship', church: 'worship', mosque: 'worship',
  supermarket: 'shop', marketplace: 'shop', clothes: 'shop', variety_store: 'shop', convenience: 'shop', mall: 'shop', trade: 'shop', hairdresser: 'shop', beauty: 'shop', electronics: 'shop', mobile_phone: 'shop', shoes: 'shop', butcher: 'shop', car_repair: 'shop', car_wash: 'shop', hardware: 'shop',
  bus_station: 'transit', taxi: 'transit', fuel: 'transit', aerodrome: 'transit', parking: 'transit',
  townhall: 'gov', police: 'gov', courthouse: 'gov', post_office: 'gov', government: 'gov', embassy: 'gov', community_centre: 'gov', ngo: 'gov',
  park: 'nature', viewpoint: 'nature', water: 'nature', lake: 'nature', peak: 'nature', attraction: 'nature', beach: 'nature', garden: 'nature', stadium: 'nature', forest: 'nature', nature_reserve: 'nature', artwork: 'nature',
  neighbourhood: 'area', suburb: 'area', locality: 'area', quarter: 'area', residential: 'area', hamlet: 'area', village: 'area',
};
const CURATED: Record<string, string> = {
  'Circles & Squares': 'square', 'Shops & Markets': 'shop', 'Cafés, Banks & Health': 'place', 'Nature & Lake': 'nature', 'Hotels & Resorts': 'stay',
  'Campus & Industry': 'school', 'Transit & Civic': 'transit', 'Worship & Culture': 'worship', 'Schools & Colleges': 'school', 'Gov & NGO Offices': 'gov',
};
type P = { name: string; am: string; kind: string; lat: number; lng: number; major: boolean; road?: boolean; hand?: boolean };
/** A kind from the name, when the source gives none (or only a mixed group like "Cafés, Banks & Health"). */
const guess = (name: string, fallback: string) =>
  /bank|ባንክ|atm/i.test(name) ? 'bank' : /hospital|clinic|pharma|health|ሆስፒታል|ክሊኒክ|ፋርማሲ/i.test(name) ? 'health'
  : /caf[eé]|coffee|bunna|buna|juice|pizza|burger|restaurant|bar\b|ቡና|ካፌ|ምግብ ቤት/i.test(name) ? 'food'
  : /hotel|resort|lodge|guest ?house|ሆቴል|ሪዞርት/i.test(name) ? 'stay' : /school|college|university|academy|ትምህርት|ኮሌጅ/i.test(name) ? 'school'
  : /church|mosque|cathedral|ቤተ ?ክርስቲያን|መስጊድ/i.test(name) ? 'worship' : /market|mall|supermarket|shop|ገበያ|ሱቅ/i.test(name) ? 'shop' : fallback;
const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const ethiopic = (s: string) => /[ሀ-፿]/.test(s);

const found: P[] = [];
for (let x = tx(h.minLon); x <= tx(h.maxLon); x++) for (let y = ty(h.maxLat); y <= ty(h.minLat); y++) {
  const tile = await pm.getZxy(Z, x, y);
  if (!tile?.data) continue;
  const vt = new VectorTile(new Pbf(new Uint8Array(tile.data)));
  for (const layer of ['pois', 'places', 'roads', 'water'] as const) {
    const l = vt.layers[layer];
    if (!l) continue;
    for (let i = 0; i < l.length; i++) {
      const f = l.feature(i), p = f.properties, raw = String(p.name ?? '').trim();
      if (!raw || (layer === 'water' && f.type !== 1)) continue;
      const ring = f.loadGeometry().flat(), mid = ring[Math.floor(ring.length / 2)];
      if (!mid) continue;
      const lat = toLat(y + mid.y / l.extent), lng = toLng(x + mid.x / l.extent);
      const m = 0.001; if (!(lat > h.minLat + m && lat < h.maxLat - m && lng > h.minLon + m && lng < h.maxLon - m)) continue; // the edge of the area holds places cut off from outside it
      const am = String(p['name:am'] ?? '') || (ethiopic(raw) ? raw : ''), en = String(p['name:en'] ?? '') || (ethiopic(raw) ? '' : raw);
      const kind = layer === 'roads' ? 'road' : GROUP[String(p.kind)] ?? (layer === 'places' ? 'area' : guess(raw, 'place'));
      found.push({ name: en || am, am: en ? am : '', kind, lat, lng, major: layer === 'places', road: layer === 'roads' });
    }
  }
}
// The same name in several tiles (a long road, a big campus) is one place unless the copies are far apart.
const out: P[] = [];
for (const p of found) {
  const twin = out.find((q) => norm(q.name) === norm(p.name) && metres(p, q) < (p.road ? 1500 : 300));
  if (twin) { twin.am ||= p.am; twin.major ||= p.major; } else out.push(p);
}
const osm = out.length;
let merged = 0, moved = 0;
for (const c of JSON.parse(readFileSync(`${here}/hawassa-places.json`, 'utf8')) as P[]) {
  const twin = out.find((q) => (norm(q.name) === norm(c.name) || (c.am && (q.am === c.am || q.name === c.am))) && metres(q, c) < 1500);
  if (twin) { merged++; if (metres(twin, c) > 150) moved++; twin.am ||= c.am; twin.major ||= c.major; if (twin.name === twin.am && !ethiopic(c.name)) twin.name = c.name; continue; }
  const kind = CURATED[c.kind] ?? 'place';
  out.push({ ...c, kind: kind === 'place' ? guess(`${c.name} ${c.am}`, 'place') : kind, hand: true });
}
out.sort((a, b) => Number(b.major) - Number(a.major) || a.name.localeCompare(b.name));
const r5 = (n: number) => Number(n.toFixed(5));
// [name, Amharic name, group, lat, lng, flags (1 = big place, 2 = not in the map tiles, so the map draws it itself)]: short keys keep the file small; it is fetched only when someone searches.
writeFileSync(`${here}/../public/map/places.json`, JSON.stringify(out.map((p) => [p.name, p.am === p.name ? '' : p.am, p.kind, r5(p.lat), r5(p.lng), (p.major ? 1 : 0) | (p.hand ? 2 : 0)])));
console.log(`${out.length} places (${osm} from the map, ${out.length - osm} only in the hand-made list; ${merged} on both, ${moved} of those more than 150 m apart — map position kept)`);

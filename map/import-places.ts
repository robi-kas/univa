/**
 * One-off: copies the hand-made Hawassa place list (names, Amharic names, kinds, positions) out of a map prototype page
 * into map/hawassa-places.json. Only the data arrays are read, in a sandbox with no globals; nothing else on the page runs.
 * Usage: node map/import-places.ts /path/to/index.html
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const src = readFileSync(process.argv[2] ?? '', 'utf8');
const grab = (name: string) => {
  const at = src.indexOf(`const ${name} = [`);
  if (at < 0) throw new Error(`${name} not found`);
  let depth = 0, i = src.indexOf('[', at), q = '';
  for (let j = i; j < src.length; j++) {
    const ch = src[j]!;
    if (q) { if (ch === '\\') j++; else if (ch === q) q = ''; continue; }
    if (ch === "'" || ch === '"') q = ch;
    else if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) return runInNewContext(`(${src.slice(i, j + 1)})`, Object.create(null), { timeout: 1000 }) as Raw[];
  }
  throw new Error(`${name} not closed`);
};
type Raw = { name?: unknown; amharic?: unknown; category?: unknown; lat?: unknown; lng?: unknown; major?: unknown };
const out = [...grab('VERIFIED_PLACES'), ...grab('EXTRA_PLACES')].flatMap((p) => {
  const lat = Number(p.lat), lng = Number(p.lng), name = String(p.name ?? '').trim();
  if (!name || !(lat > 6.6 && lat < 7.35 && lng > 38.2 && lng < 38.8)) return [];
  return [{ name, am: String(p.amharic ?? '').trim(), kind: String(p.category ?? '').trim(), lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), major: p.major === true }];
});
writeFileSync(new URL('./hawassa-places.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${out.length} places written to map/hawassa-places.json`);

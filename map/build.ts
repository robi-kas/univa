/** Bundles the map code into public/map.js and copies Leaflet's stylesheet next to it. Run with `npm run map`. */
import { copyFileSync } from 'node:fs';
import { build } from 'esbuild';

const here = import.meta.dirname;
await build({ entryPoints: [`${here}/map.ts`], outfile: `${here}/../public/map.js`, bundle: true, format: 'iife', target: 'es2022', minify: true, legalComments: 'none',
  banner: { js: '/* UNIVA maps: Leaflet (BSD-2), protomaps-leaflet (BSD-3), pmtiles (BSD-3). Map data © OpenStreetMap contributors (ODbL). Built by map/build.ts. */' } });
copyFileSync(`${here}/../node_modules/leaflet/dist/leaflet.css`, `${here}/../public/leaflet.css`);
console.log('public/map.js and public/leaflet.css written');

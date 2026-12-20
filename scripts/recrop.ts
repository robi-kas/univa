/** Makes the upright small pictures for photos added before the shop showed clothes upright. Safe to run again. */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { all } from '../src/db.ts';
import { dir, portrait } from '../src/photos.ts';

let n = 0;
for (const { id } of await all<{ id: string }>('SELECT id FROM photos')) {
  if (!existsSync(`${dir}/${id}-p.webp`)) { writeFileSync(`${dir}/${id}-p.webp`, await portrait(readFileSync(`${dir}/${id}.webp`)), { mode: 0o600 }); n++; }
  rmSync(`${dir}/${id}-s.webp`, { force: true });
}
console.log(`${n} pictures made.`);
process.exit(0);

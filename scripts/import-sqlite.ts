/** Copies a shop made before PostgreSQL (data/shop.db) into the new database, once. Run it with the site stopped. The old file is only read. */
import { DatabaseSync } from 'node:sqlite';
import { config } from '../src/config.ts';
import { one, run, tx } from '../src/db.ts';
import { itemWords } from '../src/shop.ts';

const fail = (m: string): never => { console.error(m); process.exit(1); };
const old = new DatabaseSync(process.argv[2] ?? `${config.dataDir}/shop.db`, { readOnly: true });
const tables = ['users', 'sessions', 'settings', 'items', 'stock', 'photos', 'orders', 'order_lines', 'used_txns'];
for (const t of tables) if (await one(`SELECT 1 FROM ${t} LIMIT 1`)) fail(`The new database already has something in "${t}". Nothing was changed.`);
await tx(async () => {
  for (const t of tables) {
    const rows = old.prepare(`SELECT * FROM ${t}`).all() as Record<string, string | number | null>[];
    for (const r of rows) {
      if (t === 'users') r.role = 'staff'; // the old site had no customer accounts
      const keys = Object.keys(r), words = t === 'items' ? [itemWords(String(r.title), String(r.description))] : [];
      await run(`INSERT INTO ${t} (${[...keys, ...(words.length ? ['words'] : [])].join(', ')}) VALUES (${[...keys.map(() => '?'), ...(words.length ? ['array_to_tsvector(?::text[])'] : [])].join(', ')})`, ...keys.map((k) => r[k]!), ...words);
    }
    const n = (await one<{ n: number }>(`SELECT count(*) AS n FROM ${t}`))!.n;
    if (n !== rows.length) fail(`"${t}": ${rows.length} rows read, ${n} written. Nothing was changed.`);
    console.log(`${t}: ${n}`);
  }
  for (const t of ['users', 'items', 'orders', 'order_lines']) await one(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT coalesce(max(id), 0) + 1 FROM ${t}), false)`);
});
console.log('Done.');
process.exit(0);

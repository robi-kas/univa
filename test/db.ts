/** A throwaway database beside the real one, owned by the same limited role the site uses. */
import { readFileSync } from 'node:fs';
import pg from 'pg';

export async function spareDb() {
  const env = readFileSync(new URL('../data/db.env', import.meta.url), 'utf8'), url = new URL(env.match(/^DATABASE_URL=(.+)$/m)![1]!), name = `medeb_test_${process.pid}_${Date.now()}`;
  const admin = async (sql: string) => {
    const c = new pg.Client({ host: url.hostname, port: Number(url.port), user: 'postgres', password: env.match(/^POSTGRES_PASSWORD=(.+)$/m)![1], database: 'postgres' });
    await c.connect();
    try { await c.query(sql); } finally { await c.end(); }
  };
  await admin(`CREATE DATABASE ${name} OWNER medeb`);
  url.pathname = `/${name}`;
  return { url: String(url), drop: () => admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`) };
}

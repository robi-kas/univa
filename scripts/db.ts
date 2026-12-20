/** The shop's PostgreSQL on this computer: `npm run db` starts it, `npm run db -- backup` saves a copy, `stop` stops it. */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import pg from 'pg';

const root = new URL('..', import.meta.url).pathname, file = `${root}data/db.env`, port = process.env.MEDEB_DB_PORT ?? '5433';
const fail = (m: string): never => { console.error(m); process.exit(1); };
const compose = (args: string[], out: 'inherit' | number = 'inherit') => spawnSync('docker', ['compose', '--project-directory', root, '-f', `${root}compose.yaml`, ...args], { stdio: ['ignore', out, 'inherit'] }).status === 0;
const cmd = process.argv[2] ?? 'start';

if (cmd === 'start') {
  mkdirSync(`${root}data`, { recursive: true, mode: 0o700 });
  if (!existsSync(file)) {
    const admin = randomBytes(24).toString('hex'), app = randomBytes(24).toString('hex');
    writeFileSync(file, `POSTGRES_PASSWORD=${admin}\nDATABASE_URL=postgres://medeb:${app}@127.0.0.1:${port}/medeb\n`, { mode: 0o600 });
  }
  if (!compose(['up', '-d', '--wait', 'db'])) fail('The database did not start. Is Docker running?');
  const env = Object.fromEntries(readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
  const url = new URL(env.DATABASE_URL!), c = new pg.Client({ host: url.hostname, port: Number(url.port), user: 'postgres', password: env.POSTGRES_PASSWORD, database: 'postgres' });
  await c.connect();
  // The site signs in as "medeb", which owns its own database and nothing else.
  if (!(await c.query("SELECT 1 FROM pg_roles WHERE rolname = 'medeb'")).rowCount) await c.query(`CREATE ROLE medeb LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD ${c.escapeLiteral(url.password)}`);
  if (!(await c.query("SELECT 1 FROM pg_database WHERE datname = 'medeb'")).rowCount) { await c.query('CREATE DATABASE medeb OWNER medeb'); await c.query('REVOKE ALL ON DATABASE medeb FROM PUBLIC'); }
  await c.end();
  console.log('The database is running. It starts again by itself with the computer.');
} else if (cmd === 'stop') { if (!compose(['stop', 'db'])) process.exit(1); }
else if (cmd === 'backup') {
  mkdirSync(`${root}data/backups`, { recursive: true, mode: 0o700 });
  const to = `${root}data/backups/medeb-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.dump`;
  if (!compose(['exec', '-T', 'db', 'pg_dump', '-U', 'postgres', '-Fc', 'medeb'], openSync(to, 'w', 0o600)) || !statSync(to).size) { rmSync(to, { force: true }); fail('The backup failed.'); }
  console.log(`Saved ${to}\nCopy it somewhere else too, together with data/photos and data/proofs.`);
} else fail('Usage: npm run db, or npm run db -- backup|stop');
process.exit(0);

/**
 * Automated UNIVA backup script: dumps PostgreSQL (pg_dump if installed, else JSON snapshot)
 * and archives data/photos, data/proofs, and data/brand into backups/YYYY-MM-DD_HHmmss/.
 * Run: npm run backup
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { config } from '../src/config.ts';
import { all, db } from '../src/db.ts';

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const outDir = `${config.root}/backups/${stamp}`;
mkdirSync(outDir, { recursive: true, mode: 0o700 });

console.log(`Creating backup in ${outDir} ...`);

// 1. Database backup: try pg_dump first, otherwise portable JSON table export.
let dbOk = false;
if (config.databaseUrl) {
  try {
    const dumpFile = `${outDir}/database.sql`;
    execFileSync('pg_dump', ['--no-owner', '--no-acl', '-f', dumpFile, config.databaseUrl], { stdio: 'inherit' });
    console.log('✓ PostgreSQL dumped via pg_dump');
    dbOk = true;
  } catch {
    console.log('pg_dump unavailable — exporting tables to JSON snapshot...');
  }
}
if (!dbOk) {
  const tables = [
    'users', 'settings', 'items', 'stock', 'photos', 'orders', 'order_lines', 'used_txns',
    'saved_items', 'notif_reads', 'audit_log', 'hero_slides', 'delivery_zones', 'site_content',
    'order_reviews', 'payment_accounts', 'receipt_cache', 'coin_txns', 'referrals',
    'promo_codes', 'promo_uses', 'reward_tasks', 'user_tasks', 'ads',
  ];
  const snapshot: Record<string, unknown[]> = {};
  for (const tbl of tables) {
    snapshot[tbl] = await all(`SELECT * FROM ${tbl}`).catch(() => []);
  }
  await writeFile(`${outDir}/database.json`, JSON.stringify(snapshot, null, 2), { mode: 0o600 });
  console.log(`✓ JSON snapshot saved (${tables.length} tables)`);
}

// 2. Archive media directories (photos, proofs, brand).
const dirs = ['photos', 'proofs', 'brand'].filter((d) => existsSync(`${config.dataDir}/${d}`));
if (dirs.length) {
  const archive = `${outDir}/media.tar.gz`;
  try {
    execFileSync('tar', ['-czf', archive, '-C', config.dataDir, ...dirs], { stdio: 'inherit' });
    console.log(`✓ Media archived (${dirs.join(', ')})`);
  } catch {
    console.warn('! tar failed — skipped media archive');
  }
}

await db.end();
console.log('Backup complete:', outDir);

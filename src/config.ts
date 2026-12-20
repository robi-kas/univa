import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const prod = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT ?? 4600);
const origin = (process.env.SITE_ORIGIN ?? `http://localhost:${port}`).replace(/\/$/, '');

if (prod && !origin.startsWith('https://')) {
  throw new Error('In production set SITE_ORIGIN to the public https:// address. Cookies and the origin check depend on it.');
}

const dataDir = resolve(process.env.DATA_DIR ?? `${root}/data`);
/** Made by `npm run db`. Only the site's own address is read, not the administrator password beside it. */
const savedUrl = () => { try { return readFileSync(`${dataDir}/db.env`, 'utf8').match(/^DATABASE_URL=(.+)$/m)?.[1] ?? ''; } catch { return ''; } };

export const config = {
  name: 'UNIVA',
  nameAm: 'ዩኒቫ',
  root,
  prod,
  port,
  host: process.env.HOST ?? '127.0.0.1',
  origin,
  secure: origin.startsWith('https://'),
  dataDir,
  databaseUrl: process.env.DATABASE_URL || savedUrl(),
  supabaseUrl: (process.env.SUPABASE_URL ?? '').replace(/\/$/, ''),
  supabasePublishableKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? '',
  supabaseSecretKey: process.env.SUPABASE_SECRET_KEY ?? '',
  supabaseJwksUrl: process.env.SUPABASE_JWKS_URL ?? '',
  /** Only turn on behind a proxy you run that appends to X-Forwarded-For. */
  trustProxy: process.env.TRUST_PROXY === '1',
  contactEmail: process.env.CONTACT_EMAIL ?? '',
  adDays: 60,
  pageSize: 24,
  maxPhotos: 8,
  maxPhotoBytes: 8 * 1024 * 1024,
};

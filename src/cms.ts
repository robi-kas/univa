import { mkdirSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { randomId } from './auth.ts';
import { config } from './config.ts';
import type { C } from './context.ts';
import { all, one, run } from './db.ts';
import { BadPhoto } from './photos.ts';
import { clientIp, pool } from './security.ts';
import { storageDel, storageGet, storagePut } from './supabase.ts';

export const brandDir = `${config.dataDir}/brand`;
mkdirSync(brandDir, { recursive: true, mode: 0o700 });
const work = pool(2, 30);

function isImage(b: Buffer): boolean {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return true;
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return true;
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return true;
  return false;
}
function isGif(b: Buffer): boolean {
  if (b.length < 10) return false;
  const h = b.toString('ascii', 0, 6);
  return h === 'GIF87a' || h === 'GIF89a';
}
function videoExt(b: Buffer): 'mp4' | 'webm' | null {
  if (b.length < 12) return null;
  if (b.toString('ascii', 4, 8) === 'ftyp') return 'mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'webm';
  return null;
}

export const MAX_AD_VIDEO_BYTES = 25 * 1024 * 1024;
export const MAX_GIF_BYTES = 12 * 1024 * 1024;
export const isVideoFile = (file: string | null | undefined) => !!file && /\.(mp4|webm)$/i.test(file);
export const BRAND_FILE_RE = /^(?:logo|hero|cat|ad)-[2-9a-zA-Z]{18}\.(?:webp|gif|mp4|webm)$/;

/**
 * Rasterizes admin-uploaded brand assets (logos, hero banners, category thumbnails) safely to WebP.
 * Never serves raw user SVG inline (prevents stored XSS).
 */
export async function storeBrandImage(input: Buffer, kind: 'logo' | 'hero' | 'cat'): Promise<string> {
  if (input.length > config.maxPhotoBytes || !isImage(input)) throw new BadPhoto();
  return work(async () => {
    try {
      const base = sharp(input, { limitInputPixels: 50_000_000, failOn: 'error', animated: false }).rotate();
      const resized = kind === 'logo'
        ? base.resize(640, 240, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 92, alphaQuality: 100 })
        : kind === 'cat'
          ? base.resize(480, 480, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 88, alphaQuality: 100 })
          : base.resize(1600, 960, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 });
      const { data, info } = await resized.toBuffer({ resolveWithObject: true });
      if (info.width < 32 || info.height < 24) throw new BadPhoto();
      const id = `${kind}-${randomId(18)}`;
      const name = `${id}.webp`;
      await writeFile(`${brandDir}/${name}`, data, { mode: 0o600 }).catch(() => {});
      await storagePut('brand', name, data, 'image/webp');
      return name;
    } catch {
      throw new BadPhoto();
    }
  });
}

/**
 * Saves admin-uploaded Ad media: JPEG/PNG/WebP (rasterized to WebP), animated GIF, or MP4/WebM video.
 * Strict magic-byte checks prevent arbitrary file uploads.
 */
export async function storeAdMedia(input: Buffer): Promise<string> {
  const vExt = videoExt(input);
  if (vExt) {
    if (input.length > MAX_AD_VIDEO_BYTES) throw new BadPhoto();
    const id = `ad-${randomId(18)}.${vExt}`;
    await writeFile(`${brandDir}/${id}`, input, { mode: 0o600 }).catch(() => {});
    await storagePut('brand', id, input, vExt === 'mp4' ? 'video/mp4' : 'video/webm');
    return id;
  }
  if (isGif(input)) {
    if (input.length > MAX_GIF_BYTES) throw new BadPhoto();
    const id = `ad-${randomId(18)}.gif`;
    await writeFile(`${brandDir}/${id}`, input, { mode: 0o600 }).catch(() => {});
    await storagePut('brand', id, input, 'image/gif');
    return id;
  }
  if (!isImage(input) || input.length > config.maxPhotoBytes) throw new BadPhoto();
  return work(async () => {
    try {
      const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: 'error', animated: false })
        .rotate()
        .resize(1600, 1200, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer({ resolveWithObject: true });
      if (info.width < 32 || info.height < 24) throw new BadPhoto();
      const id = `ad-${randomId(18)}.webp`;
      await writeFile(`${brandDir}/${id}`, data, { mode: 0o600 }).catch(() => {});
      await storagePut('brand', id, data, 'image/webp');
      return id;
    } catch {
      throw new BadPhoto();
    }
  });
}

const MIME_OF: Record<string, string> = {
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

export async function readBrandMedia(file: string): Promise<{ data: Buffer; contentType: string } | null> {
  if (!BRAND_FILE_RE.test(file)) return null;
  const ext = file.split('.').pop()!.toLowerCase();
  const contentType = MIME_OF[ext] ?? 'application/octet-stream';
  const local = await readFile(`${brandDir}/${file}`).catch(() => null);
  if (local) return { data: local, contentType };
  const remote = await storageGet('brand', file);
  if (remote) await writeFile(`${brandDir}/${file}`, remote, { mode: 0o600 }).catch(() => {});
  return remote ? { data: remote, contentType } : null;
}

export async function readBrandImage(file: string): Promise<Buffer | null> {
  return (await readBrandMedia(file))?.data ?? null;
}

export async function dropBrandImage(file: string | null | undefined) {
  if (file && BRAND_FILE_RE.test(file)) {
    await unlink(`${brandDir}/${file}`).catch(() => {});
    await storageDel('brand', [file]);
  }
}

/* ---------- Audit Log ---------- */
export type AuditRow = {
  id: number;
  user_id: number | null;
  user_name: string;
  action: string;
  target: string;
  detail: string;
  ip: string;
  created_at: number;
};

export async function logAudit(c: C, action: string, target = '', detail = '') {
  const who = c.get('user') ?? c.get('account');
  await run(
    'INSERT INTO audit_log (user_id, user_name, action, target, detail, ip, created_at) VALUES (?,?,?,?,?,?,?)',
    who?.id ?? null,
    who?.name ?? '',
    action.slice(0, 64),
    target.slice(0, 120),
    detail.slice(0, 300),
    clientIp(c).slice(0, 64),
    Date.now(),
  ).catch(() => {});
}

export const recentAudit = (limit = 100) =>
  all<AuditRow>('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?', limit);

/* ---------- Hero Banner Slides ---------- */
export type HeroSlide = {
  id: number;
  image: string;
  title_en: string;
  title_am: string;
  title_b_en: string;
  title_b_am: string;
  sub_en: string;
  sub_am: string;
  sub_b_en: string;
  sub_b_am: string;
  badge_en: string;
  badge_am: string;
  cta_url: string;
  pos: number;
  active: number;
  created_at: number;
};

export const allHeroSlides = () => all<HeroSlide>('SELECT * FROM hero_slides ORDER BY pos, id DESC');
export const activeHeroSlides = () => all<HeroSlide>('SELECT * FROM hero_slides WHERE active = 1 ORDER BY pos, id DESC');
export const heroSlideById = (id: number) => one<HeroSlide>('SELECT * FROM hero_slides WHERE id = ?', id);

/* ---------- Delivery Zones ---------- */
export type DeliveryZone = {
  id: number;
  name_en: string;
  name_am: string;
  fee: number;
  pos: number;
  active: number;
};

export const allDeliveryZones = () => all<DeliveryZone>('SELECT * FROM delivery_zones ORDER BY pos, id');
export const activeDeliveryZones = () => all<DeliveryZone>('SELECT * FROM delivery_zones WHERE active = 1 ORDER BY pos, id');

/* ---------- Site Content Overrides (Terms, Privacy, About, etc.) ---------- */
export const CONTENT_KEYS = ['about', 'terms', 'privacy', 'ordering', 'faq'] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];
export type ContentRow = { key: string; val_en: string; val_am: string; updated_at: number };

export const siteContent = (key: ContentKey) => one<ContentRow>('SELECT * FROM site_content WHERE key = ?', key);
export async function allSiteContent(): Promise<Record<string, ContentRow>> {
  const rows = await all<ContentRow>('SELECT * FROM site_content');
  return Object.fromEntries(rows.map((r) => [r.key, r]));
}
export const saveSiteContent = (key: ContentKey, valEn: string, valAm: string) =>
  run(
    'INSERT INTO site_content (key, val_en, val_am, updated_at) VALUES (?,?,?,?) ON CONFLICT (key) DO UPDATE SET val_en = excluded.val_en, val_am = excluded.val_am, updated_at = excluded.updated_at',
    key, valEn, valAm, Date.now(),
  );

/* ---------- Popup & Inline Ads (Phase 6) ---------- */
export type AdRow = {
  id: number;
  kind: 'popup' | 'inline';
  scope: 'internal' | 'external';
  image: string;
  title_en: string;
  title_am: string;
  body_en: string;
  body_am: string;
  cta_label_en: string;
  cta_label_am: string;
  cta_url: string;
  target_pref: string;
  frequency: 'once_session' | 'once_day' | 'always';
  starts_at: number;
  ends_at: number;
  active: number;
  impressions: number;
  clicks: number;
  created_at: number;
};

export const allAds = () => all<AdRow>('SELECT * FROM ads ORDER BY active DESC, created_at DESC');
export const adById = (id: number) => one<AdRow>('SELECT * FROM ads WHERE id = ?', id);

/** Returns one active scheduled ad matching user's persona/shop_pref (if any). */
export async function pickActiveAd(kind: 'popup' | 'inline', shopPref = '', persona = ''): Promise<AdRow | null> {
  const now = Date.now();
  const rows = await all<AdRow>(
    'SELECT * FROM ads WHERE active = 1 AND kind = ? AND (starts_at = 0 OR starts_at <= ?) AND (ends_at = 0 OR ends_at >= ?) ORDER BY id DESC LIMIT 20',
    kind, now, now,
  );
  if (!rows.length) return null;
  const targets = new Set(['all', '', shopPref, persona].filter(Boolean));
  return rows.find((a) => targets.has(a.target_pref)) ?? rows.find((a) => a.target_pref === 'all') ?? null;
}

export const trackAdImpression = (id: number) =>
  run('UPDATE ads SET impressions = impressions + 1 WHERE id = ?', id).catch(() => {});
export const trackAdClick = (id: number) =>
  run('UPDATE ads SET clicks = clicks + 1 WHERE id = ?', id).catch(() => {});

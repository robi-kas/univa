import { mkdirSync } from 'node:fs';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { config } from './config.ts';
import { all, one, run } from './db.ts';
import { randomId } from './auth.ts';
import { pool } from './security.ts';

sharp.cache(false);
sharp.concurrency(1);
const work = pool(2, 40);
export const dir = `${config.dataDir}/photos`;
export type Photo = { id: string; width: number; height: number };

export class BadPhoto extends Error {}

/** Checked by content. The file name and declared type come from the client and mean nothing. */
function kind(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

/** The shop shows clothes upright. The crop keeps the part of the photo with the most going on. */
export const portrait = (data: Buffer) => sharp(data).resize(480, 600, { fit: 'cover', position: 'attention' }).webp({ quality: 74 }).toBuffer();

/** Decodes and re-encodes. The result holds pixels only: no location data, no hidden payload. */
export async function storePhoto(input: Buffer, trusted = false): Promise<Photo> {
  if (!trusted && (input.length > config.maxPhotoBytes || !kind(input))) throw new BadPhoto();
  return work(async () => {
    try {
      const base = sharp(input, { limitInputPixels: 50_000_000, failOn: 'error', animated: false }).rotate();
      const { data, info } = await base.clone().resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
      if (info.width < 100 || info.height < 100) throw new BadPhoto();
      const thumb = await portrait(data);
      const id = randomId(22);
      await writeFile(`${dir}/${id}.webp`, data, { mode: 0o600 });
      await writeFile(`${dir}/${id}-p.webp`, thumb, { mode: 0o600 });
      return { id, width: info.width, height: info.height };
    } catch {
      throw new BadPhoto();
    }
  });
}

/** Payment screenshots are private: their own folder, no public address, re-encoded like every other picture. */
const proofs = `${config.dataDir}/proofs`;
export async function storeProof(input: Buffer): Promise<string> {
  if (input.length > config.maxPhotoBytes || !kind(input)) throw new BadPhoto();
  return work(async () => {
    try {
      const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, failOn: 'error', animated: false }).rotate().resize(1600, 2000, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
      if (info.width < 100 || info.height < 100) throw new BadPhoto();
      const id = randomId(22);
      await writeFile(`${proofs}/${id}.webp`, data, { mode: 0o600 });
      return id;
    } catch { throw new BadPhoto(); }
  });
}
export const readProof = (id: string) => readFile(`${proofs}/${id}.webp`).catch(() => null);
export const dropProof = async (id: string | null) => { if (id) await unlink(`${proofs}/${id}.webp`).catch(() => {}); };

export async function readPhoto(file: string): Promise<Buffer | null> {
  const m = file.match(/^([2-9a-zA-Z]{22})(-p)?\.webp$/);
  if (!m || !(await one('SELECT 1 FROM photos WHERE id = ?', m[1]!))) return null;
  return readFile(`${dir}/${m[1]}${m[2] ?? ''}.webp`).catch(() => null);
}

export async function dropFiles(ids: string[]) {
  for (const id of ids) for (const s of ['', '-p']) await unlink(`${dir}/${id}${s}.webp`).catch(() => {});
}
export const photosOf = (itemId: number) => all<Photo>('SELECT id, width, height FROM photos WHERE item_id = ? ORDER BY pos', itemId);
export const addPhoto = (itemId: number, p: Photo, pos: number) =>
  run('INSERT INTO photos (id, item_id, pos, width, height) VALUES (?,?,?,?,?)', p.id, itemId, pos, p.width, p.height);

/* ---------- User profile pictures (< 2 MB, safely rasterized to 256×256 WebP) ---------- */
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const avatarDir = `${config.dataDir}/avatars`;
mkdirSync(avatarDir, { recursive: true, mode: 0o700 });

export async function storeAvatar(input: Buffer): Promise<string> {
  if (!input.length || input.length > MAX_AVATAR_BYTES || !kind(input)) throw new BadPhoto();
  return work(async () => {
    try {
      const data = await sharp(input, { limitInputPixels: 30_000_000, failOn: 'error', animated: false })
        .rotate()
        .resize(256, 256, { fit: 'cover', position: 'attention' })
        .webp({ quality: 84 })
        .toBuffer();
      const id = `av-${randomId(18)}`;
      await writeFile(`${avatarDir}/${id}.webp`, data, { mode: 0o600 });
      return `${id}.webp`;
    } catch {
      throw new BadPhoto();
    }
  });
}
export const readAvatar = async (file: string): Promise<Buffer | null> =>
  /^av-[2-9a-zA-Z]{18}\.webp$/.test(file) ? readFile(`${avatarDir}/${file}`).catch(() => null) : null;
export const dropAvatar = async (file: string | null | undefined) => {
  if (file && /^av-[2-9a-zA-Z]{18}\.webp$/.test(file)) await unlink(`${avatarDir}/${file}`).catch(() => {});
};

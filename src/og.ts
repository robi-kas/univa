import { mkdirSync, readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { CONDITIONS, cat } from './catalog.ts';
import { config } from './config.ts';
import { money } from './i18n.ts';
import { photosOf, readPhoto } from './photos.ts';
import { pool } from './security.ts';
import type { Item } from './shop.ts';

const ogDir = `${config.dataDir}/og`;
mkdirSync(ogDir, { recursive: true, mode: 0o700 });
const work = pool(2, 30);

const W = 1200;
const H = 630;

// Embed the official white UNIVA wordmark path once at startup (zero external requests).
const logoRaw = readFileSync(`${config.root}/public/univa_logo_white.svg`, 'utf8');
const logoPath = logoRaw.match(/<path[^>]*d="([^"]+)"/s)?.[1] ?? '';

const esc = (s: string) => s
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

function buildOverlaySvg(item: Item): Buffer {
  const priceText = esc(money('en', item.price));
  const condLabel = esc(CONDITIONS[item.condition]?.en ?? item.condition);
  const catLabel = esc(cat(item.category)?.name.en ?? item.category);
  const rawTitle = item.title.trim();

  // Wrap title nicely across up to 2 lines so it stays strictly in the left editorial column.
  const words = rawTitle.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > 20 && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === 1 && rawTitle.length > 40) break;
    } else {
      cur = next;
    }
  }
  if (lines.length < 2 && cur) lines.push(cur);
  const titleLines = lines.slice(0, 2).map((l, i) => esc(i === 1 ? clip(l, 22) : l));

  // Upper: Price pill badge (cleanly positioned on the left column, zero overlap on product photo).
  const priceWidth = Math.max(216, Math.round(money('en', item.price).length * 26 + 68));
  const tagText = `${catLabel} · ${condLabel}`;

  // Scale the 730×242 logo cleanly to 184×61 in the lower-left footer strip.
  const logoScale = 184 / 730;
  const logoY = H - 56 - Math.round(242 * logoScale);

  const titleStartY = titleLines.length === 2 ? logoY - 118 : logoY - 72;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="leftFade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#09090b" stop-opacity="0.96"/>
      <stop offset="46%" stop-color="#09090b" stop-opacity="0.92"/>
      <stop offset="68%" stop-color="#09090b" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="botFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#09090b" stop-opacity="0"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0.45"/>
    </linearGradient>
    <linearGradient id="priceAccent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#e4e4e7"/>
      <stop offset="50%" stop-color="#a1a1aa"/>
      <stop offset="100%" stop-color="#52525b"/>
    </linearGradient>
  </defs>

  <!-- Smooth editorial left scrim blending seamlessly into the product photo -->
  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#leftFade)"/>
  <rect x="0" y="${H - 120}" width="${W}" height="120" fill="url(#botFade)"/>

  <!-- Upper: Price pill badge + subtle category/condition eyebrow -->
  <rect x="56" y="54" width="${priceWidth}" height="78" rx="39" fill="#ffffff"/>
  <rect x="56" y="54" width="${priceWidth}" height="78" rx="39" fill="none" stroke="url(#priceAccent)" stroke-width="3"/>
  <text x="${56 + priceWidth / 2}" y="106" text-anchor="middle" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="38" font-weight="700" fill="#09090b" letter-spacing="-0.6">${priceText}</text>

  <text x="60" y="176" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, Noto Sans Ethiopic, sans-serif" font-size="22" font-weight="600" fill="#a1a1aa" letter-spacing="0.4">${tagText}</text>

  <!-- Middle/lower-left: Crisp wrapped item title -->
  ${titleLines.map((ln, idx) => `<text x="56" y="${titleStartY + idx * 58}" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, Noto Sans Ethiopic, sans-serif" font-size="50" font-weight="700" fill="#ffffff" letter-spacing="-1.2">${ln}</text>`).join('\n  ')}

  <!-- Lower-left: Official white UNIVA logo + subtle city line -->
  <g transform="translate(56, ${logoY}) scale(${logoScale.toFixed(5)})">
    <path fill="#ffffff" fill-rule="evenodd" d="${logoPath}"/>
  </g>
  <text x="262" y="${H - 64}" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="21" font-weight="500" fill="#a1a1aa">Hawassa · Delivery</text>

  <!-- Thin signature prism bar along bottom edge -->
  <rect x="0" y="${H - 6}" width="${W}" height="6" fill="url(#priceAccent)"/>
</svg>`;
  return Buffer.from(svg);
}

/**
 * Generates (and caches on disk) a crisp 1200×630 JPEG Open Graph card for an item:
 * editorial dark left panel (upper price pill, title, lower UNIVA logo) + full unobstructed product photo on right.
 */
export async function itemOgImage(item: Item): Promise<Buffer | null> {
  const photos = await photosOf(item.id);
  const cover = photos[0];
  if (!cover) return null;

  const cacheFile = `${ogDir}/${item.pid}-${item.updated_at}-${cover.id}-v4.jpg`;
  const cached = await readFile(cacheFile).catch(() => null);
  if (cached) return cached;

  const photoBuf = await readPhoto(`${cover.id}.webp`);
  if (!photoBuf) return null;

  return work(async () => {
    // Rich ambient color-bleed backdrop from the product photo itself.
    const bg = await sharp(photoBuf)
      .resize(W, H, { fit: 'cover', position: 'attention' })
      .blur(36)
      .modulate({ brightness: 0.36, saturation: 1.25 })
      .toBuffer();

    // Full-height crisp unobstructed product photo placed on the right half (no overlays on the subject!).
    const fg = await sharp(photoBuf)
      .resize(620, H, { fit: 'cover', position: 'top' })
      .toBuffer();

    const out = await sharp(bg)
      .composite([
        { input: fg, top: 0, left: W - 620 },
        { input: buildOverlaySvg(item), top: 0, left: 0 },
      ])
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();

    await writeFile(cacheFile, out, { mode: 0o600 }).catch(() => {});
    return out;
  });
}

/** Generates a shareable 1200×630 luxury referral invite card via sharp. */
export async function referralOgImage(code: string, referrerName: string, offerText: string): Promise<Buffer> {
  const safeCode = esc(code.toUpperCase().slice(0, 12));
  const safeName = esc(clip(referrerName || 'A friend', 24));
  const safeOffer = esc(clip(offerText, 48));
  const logoScale = 190 / 730;
  const logoY = H - 64 - Math.round(242 * logoScale);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="55%" stop-color="#141419"/>
      <stop offset="100%" stop-color="#1d1d26"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="55%" stop-color="#a1a1aa"/>
      <stop offset="100%" stop-color="#52525b"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="1020" cy="140" r="240" fill="#ffffff" fill-opacity="0.04"/>
  <circle cx="960" cy="480" r="180" fill="#ffffff" fill-opacity="0.03"/>

  <rect x="64" y="64" width="248" height="54" rx="27" fill="#ffffff" fill-opacity="0.1" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
  <text x="188" y="99" text-anchor="middle" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="22" font-weight="600" fill="#e4e4e7">INVITE &amp; EARN</text>

  <text x="64" y="218" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, Noto Sans Ethiopic, sans-serif" font-size="60" font-weight="700" fill="#ffffff" letter-spacing="-1.6">${safeName} invited you</text>
  <text x="64" y="280" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="30" font-weight="500" fill="#a1a1aa">${safeOffer}</text>

  <rect x="64" y="346" width="380" height="86" rx="43" fill="#ffffff"/>
  <text x="254" y="402" text-anchor="middle" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="38" font-weight="700" fill="#09090b" letter-spacing="4">${safeCode}</text>

  <g transform="translate(64, ${logoY}) scale(${logoScale.toFixed(5)})">
    <path fill="#ffffff" fill-rule="evenodd" d="${logoPath}"/>
  </g>
  <text x="${W - 64}" y="${H - 72}" text-anchor="end" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="22" font-weight="500" fill="#a1a1aa">Hawassa · Online Delivery</text>
  <rect x="0" y="${H - 6}" width="${W}" height="6" fill="url(#rim)"/>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 88, mozjpeg: true }).toBuffer();
}

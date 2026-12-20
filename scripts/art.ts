/** Makes the app icons, hero photos, and official UNIVA share card (public/og.png). Run: node scripts/art.ts */
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const out = new URL('../public/', import.meta.url).pathname;
const hero = new URL('./hero.jpg', import.meta.url).pathname;
const iconSvg = readFileSync(`${out}icon.svg`, 'utf8');
const logoRaw = readFileSync(`${out}univa_logo_white.svg`, 'utf8');
const logoPath = logoRaw.match(/<path[^>]*d="([^"]+)"/s)?.[1] ?? '';

// Regenerate PNG app icons directly from the official UNIVA icon.svg (square background for iOS/Android).
const squareIcon = iconSvg.replace('rx="116"', 'rx="0"');
for (const s of [180, 192, 512]) {
  await sharp(Buffer.from(squareIcon)).resize(s, s).png().toFile(`${out}icon-${s}.png`);
}

// Regenerate hero banner WebPs.
for (const [w, h, n] of [[1100, 733, 'hero'], [720, 480, 'hero-s']] as const) {
  await sharp(hero).resize(w, h, { fit: 'cover', position: 'top' }).webp({ quality: 78 }).toFile(`${out}${n}.webp`);
}

// Regenerate official 1200×630 Open Graph share card (public/og.png) — Hawassa online marketplace.
const W = 1200, H = 630;
const photo = await sharp(hero).resize(540, H, { fit: 'cover', position: 'top' }).toBuffer();
const logoScale = 230 / 730;
const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#09090b"/>
      <stop offset="65%" stop-color="#111115"/>
      <stop offset="100%" stop-color="#18181f"/>
    </linearGradient>
    <linearGradient id="blend" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#09090b" stop-opacity="1"/>
      <stop offset="56%" stop-color="#09090b" stop-opacity="0.96"/>
      <stop offset="72%" stop-color="#09090b" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#09090b" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="55%" stop-color="#a1a1aa"/>
      <stop offset="100%" stop-color="#52525b"/>
    </linearGradient>
  </defs>

  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#blend)"/>

  <!-- Official UNIVA wordmark -->
  <g transform="translate(64, 72) scale(${logoScale.toFixed(5)})">
    <path fill="#ffffff" fill-rule="evenodd" d="${logoPath}"/>
  </g>

  <!-- Location pill -->
  <rect x="64" y="182" width="292" height="44" rx="22" fill="#ffffff" fill-opacity="0.1" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1.5"/>
  <text x="210" y="211" text-anchor="middle" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="18" font-weight="600" fill="#e4e4e7" letter-spacing="1.4">HAWASSA &#183; ETHIOPIA</text>

  <!-- Headline -->
  <text x="64" y="308" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="58" font-weight="700" fill="#ffffff" letter-spacing="-1.6">Online</text>
  <text x="64" y="376" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="58" font-weight="700" fill="#ffffff" letter-spacing="-1.6">Marketplace</text>
  <text x="64" y="444" font-family="Sora, Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="58" font-weight="700" fill="#ffffff" letter-spacing="-1.6">in Hawassa</text>

  <!-- Subtitle -->
  <text x="64" y="510" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="22" font-weight="500" fill="#b4b4bf">Fashion &#183; Electronics &#183; Jewelry &#183; Beauty &#183; Home</text>
  <text x="64" y="544" font-family="Inter, Liberation Sans, DejaVu Sans, Noto Sans, sans-serif" font-size="20" font-weight="500" fill="#8b8b96">Delivered straight to your door across Ethiopia</text>

  <rect x="0" y="${H - 6}" width="${W}" height="6" fill="url(#rim)"/>
</svg>`;

await sharp({ create: { width: W, height: H, channels: 4, background: '#09090b' } })
  .composite([
    { input: photo, left: W - 540, top: 0 },
    { input: Buffer.from(overlay), left: 0, top: 0 },
  ])
  .png({ palette: true, quality: 92 })
  .toFile(`${out}og.png`);

console.log('Generated official UNIVA icons and public/og.png (1200x630)');

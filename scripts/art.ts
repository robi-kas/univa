/** Makes the icons, hero photo and share image. Run after changing the brand: node scripts/art.ts */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';

const out = new URL('../public/', import.meta.url).pathname, hero = new URL('./hero.jpg', import.meta.url).pathname;
// The prism mark from the site's logo.
const mark = '<g transform="translate(12 15) scale(1.67)"><path d="M12 1 2 18h6.2L12 11.4 15.8 18H22L12 1Z" fill="#01d7e4"/><path d="M7.2 18 12 9.8l4.8 8.2h-2.5L12 14.1 9.7 18H7.2Z" fill="#eaa700"/><path d="M10.4 18 12 15.2l1.6 2.8h-3.2Z" fill="#f34a60"/></g>';
writeFileSync(`${out}icon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M18 0h28a18 18 0 0 1 18 18v28a18 18 0 0 1-18 18H18A18 18 0 0 1 0 46V18A18 18 0 0 1 18 0z" fill="#151515"/>${mark}</svg>`);
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="512" height="512"><path d="M0 0h64v64H0z" fill="#151515"/>${mark}</svg>`;
for (const s of [180, 192, 512]) await sharp(Buffer.from(tile)).resize(s).png().toFile(`${out}icon-${s}.png`);
for (const [w, h, n] of [[1100, 733, 'hero'], [720, 480, 'hero-s']] as const) await sharp(hero).resize(w, h, { fit: 'cover', position: 'top' }).webp({ quality: 76 }).toFile(`${out}${n}.webp`);
const photo = await sharp(hero).resize(480, 630, { fit: 'cover' }).toBuffer();
const text = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="630"><path d="M0 0h720v630H0z" fill="#ffffff"/><g transform="translate(70 90) scale(1.25)"><path d="M18 0h28a18 18 0 0 1 18 18v28a18 18 0 0 1-18 18H18A18 18 0 0 1 0 46V18A18 18 0 0 1 18 0z" fill="#151515"/>${mark}</g><g font-family="Sora, Inter, Noto Sans, sans-serif" font-weight="500" fill="#151515"><text x="172" y="152" font-size="56">UNIVA</text><g font-size="62"><text x="70" y="330">Clothes picked</text><text x="70" y="410">by hand in</text><text x="70" y="490">Addis Ababa</text></g></g></svg>`;
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#ffffff' } }).composite([{ input: Buffer.from(text), left: 0, top: 0 }, { input: photo, left: 720, top: 0 }]).png({ palette: true }).toFile(`${out}og.png`);
writeFileSync(`${out}manifest.webmanifest`, JSON.stringify({ name: 'UNIVA', short_name: 'UNIVA', start_url: '/', display: 'standalone', background_color: '#ffffff', theme_color: '#ffffff', icons: [192, 512].map((s) => ({ src: `/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })) }, null, 1));
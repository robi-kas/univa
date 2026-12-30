import { readFile } from 'node:fs/promises';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { session } from './auth.ts';
import { loadSaved, readBag, readSaved } from './bag.ts';
import { CATEGORIES } from './catalog.ts';
import { config } from './config.ts';
import type { C, Env } from './context.ts';
import { pick, type Key } from './i18n.ts';
import { readBrandMedia } from './cms.ts';
import { readAvatar, readPhoto } from './photos.ts';
import { account } from './routes/account.ts';
import { owner } from './routes/owner.ts';
import { seller } from './routes/seller.ts';
import { rider } from './routes/rider.ts';
import { files, pub } from './routes/public.ts';
import { rewards } from './routes/rewards.ts';
import { headers, originCheck } from './security.ts';
import { NO_ACCESS } from './roles.ts';
import { icon, page, view } from './views/layout.ts';

export const app = new Hono<Env>();

app.use(headers);
app.use(compress());
app.use(async (c, next) => {
  const p = c.req.path;
  c.set('lang', p === '/am' || p.startsWith('/am/') ? 'am' : 'en');
  c.set('account', null);
  c.set('user', null);
  c.set('access', NO_ACCESS);
  c.set('newOrders', 0);
  c.set('bag', readBag(c));
  c.set('saved', readSaved(c));
  await next();
});

app.get('/healthz', (c) => c.json({ ok: true }, 200, { 'Cache-Control': 'no-store' }));

app.get('/photo/:file', async (c) => {
  const data = await readPhoto(c.req.param('file'));
  if (!data) throw new HTTPException(404);
  return c.body(new Uint8Array(data), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' });
});
app.get('/brand/:file', async (c) => {
  const media = await readBrandMedia(c.req.param('file'));
  if (!media) throw new HTTPException(404);
  const { data, contentType } = media;
  const total = data.length;
  const range = c.req.header('range');
  if (range && contentType.startsWith('video/')) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      const start = m[1] ? Math.min(Number(m[1]), total - 1) : 0;
      const end = m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
      if (start <= end) {
        return c.body(new Uint8Array(data.subarray(start, end + 1)), 206, {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': String(end - start + 1),
          'Cache-Control': 'public, max-age=86400',
        });
      }
    }
  }
  return c.body(new Uint8Array(data), 200, {
    'Content-Type': contentType,
    'Accept-Ranges': contentType.startsWith('video/') ? 'bytes' : 'none',
    'Cache-Control': 'public, max-age=86400',
  });
});
/** Our own map tiles (OpenStreetMap data for the delivery area, built by `npm run map:data`). Read in pieces, so ranges are answered. */
let tiles: Buffer | null | undefined;
app.get('/map/hawassa.pmtiles', async (c) => {
  if (tiles === undefined) tiles = await readFile(`${config.root}/public/map/hawassa.pmtiles`).catch(() => null);
  if (!tiles) throw new HTTPException(404);
  const total = tiles.length, m = /^bytes=(\d+)-(\d*)$/.exec(c.req.header('range') ?? '');
  const head = { 'Content-Type': 'application/vnd.pmtiles', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800' };
  if (!m) return c.body(new Uint8Array(tiles), 200, { ...head, 'Content-Length': String(total) });
  const start = Number(m[1]), end = Math.min(m[2] ? Number(m[2]) : total - 1, total - 1, start + 4 * 1024 * 1024);
  if (start >= total || start > end) return c.body(null, 416, { 'Content-Range': `bytes */${total}` });
  return c.body(new Uint8Array(tiles.subarray(start, end + 1)), 206, { ...head, 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(end - start + 1) });
});
app.get('/avatar/:file', async (c) => {
  const data = await readAvatar(c.req.param('file'));
  if (!data) throw new HTTPException(404);
  return c.body(new Uint8Array(data), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400' });
});
app.route('/', files);
app.use(serveStatic({
  root: `${config.root}/public`,
  onFound: (path, c) => {
    if (path.endsWith('/sw.js')) {
      c.header('Cache-Control', 'no-cache');
      c.header('Service-Worker-Allowed', '/');
      return;
    }
    c.header('Cache-Control', /\.woff2$/.test(path) || path.includes('/banks/') || c.req.query('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
  },
}));

app.use(originCheck);
const tooBig = () => { throw new HTTPException(413); };
const small = bodyLimit({ maxSize: 32 * 1024, onError: tooBig });
const large = bodyLimit({ maxSize: 40 * 1024 * 1024, onError: tooBig });
const shot = bodyLimit({ maxSize: config.maxPhotoBytes + 64 * 1024, onError: tooBig });
const avatarLimit = bodyLimit({ maxSize: 2 * 1024 * 1024 + 64 * 1024, onError: tooBig });
/** The item form may be large for someone who is signed in. A payment screenshot may be one photo large; its route checks the order before reading it. */
app.use(session);
app.use(async (c, next) => {
  const who = c.get('account');
  if (who) c.set('saved', await loadSaved(who.id));
  await next();
});
app.use((c, next) => ((c.get('user') && /^(?:\/am)?\/owner\/(?:items\/\w+|brand(?:\/[\w-]+)*|ads(?:\/[\w-]+)*|categories(?:\/[\w-]+)*)$/.test(c.req.path)) || (c.get('account') && /^(?:\/am)?\/seller\/items\/\w+$/.test(c.req.path)) ? large : /^(?:\/am)?\/order\/\w{22}\/proof$/.test(c.req.path) || (c.get('account') && /^(?:\/am)?\/rider\/\w{22}\/delivered$/.test(c.req.path)) ? shot : /^(?:\/am)?\/account\/avatar$/.test(c.req.path) ? avatarLimit : small)(c, next));

const site = new Hono<Env>();
for (const r of [account, owner, seller, rider, rewards, pub]) site.route('/', r);
app.route('/am', site);
app.route('/', site);
// "/am/" and "/shop/shoes/" have one address each.
app.notFound((c) => {
  const p = c.req.path;
  if (c.req.method === 'GET' && p.length > 1 && p.endsWith('/') && !p.startsWith('//')) return c.redirect(p.replace(/\/+$/, '') || '/', 301);
  return problem(c, 404);
});

function problem(c: C, status: number) {
  const s = ([403, 404, 413, 429, 503] as const).find((x) => x === status) ?? (status < 500 ? 400 : 500);
  const v = view(c), { t, u, lang } = v;
  const k = s === 400 ? 'fixErrors' : (`e${s}` as Key);
  const b = s === 400 ? '' : t(s === 503 ? 'e429b' : (`e${s}b` as Key));
  if (s === 429 || s === 503) c.header('Retry-After', '60');
  const topCats = s === 404 ? CATEGORIES.slice(0, 6) : [];
  return page(c, {
    title: `${s} — ${t(k)}`,
    path: '/error',
    body: html`<section class="wrap err-page">
  <div class="err-card">
    <div class="err-glow" aria-hidden="true"></div>
    <span class="err-code" aria-hidden="true">${s}</span>
    <h1>${t(k)}</h1>
    ${b ? html`<p class="err-sub">${b}</p>` : ''}
    ${s === 404 ? html`<form method="get" action="${u('/shop')}" class="err-search" role="search">
      <input type="search" name="q" placeholder="${t('searchFor')}" maxlength="80" aria-label="${t('search')}">
      <button type="submit" class="btn main">${icon('search')}<span>${t('search')}</span></button>
    </form>` : ''}
    <div class="err-acts">
      <a class="btn main" href="${u('/')}">${icon('home')}<span>${t('home')}</span></a>
      <a class="btn" href="${u('/shop')}">${icon('store')}<span>${t('shopAll')}</span></a>
      <a class="btn" href="${u('/ticket')}">${icon('ticket')}<span>${t('tkTitle')}</span></a>
    </div>
    ${topCats.length ? html`<div class="err-cats" aria-label="${t('categories')}">
      ${topCats.map((cat) => html`<a class="err-cat-pill" href="${u(`/shop/${cat.slug}`)}">${icon(cat.icon)}<span>${pick(lang, cat.name)}</span></a>`)}
    </div>` : ''}
  </div>
</section>`,
  }, s);
}
app.onError((e, c) => {
  if (e instanceof HTTPException) return problem(c, e.status);
  console.error(new Date().toISOString(), c.req.method, c.req.path, e);
  return problem(c, 500);
});

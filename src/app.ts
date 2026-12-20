import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { session } from './auth.ts';
import { loadSaved, readBag, readSaved } from './bag.ts';
import { config } from './config.ts';
import type { C, Env } from './context.ts';
import type { Key } from './i18n.ts';
import { readBrandMedia } from './cms.ts';
import { readAvatar, readPhoto } from './photos.ts';
import { account } from './routes/account.ts';
import { owner } from './routes/owner.ts';
import { files, pub } from './routes/public.ts';
import { rewards } from './routes/rewards.ts';
import { headers, originCheck } from './security.ts';
import { page, view } from './views/layout.ts';

export const app = new Hono<Env>();

app.use(headers);
app.use(compress());
app.use(async (c, next) => {
  const p = c.req.path;
  c.set('lang', p === '/am' || p.startsWith('/am/') ? 'am' : 'en');
  c.set('account', null);
  c.set('user', null);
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
app.get('/avatar/:file', async (c) => {
  const data = await readAvatar(c.req.param('file'));
  if (!data) throw new HTTPException(404);
  return c.body(new Uint8Array(data), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400' });
});
app.route('/', files);
app.use(serveStatic({
  root: `${config.root}/public`,
  onFound: (path, c) => {
    c.header('Cache-Control', /\.woff2$/.test(path) || c.req.query('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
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
app.use((c, next) => (c.get('user') && /^(?:\/am)?\/owner\/(?:items\/\w+|brand(?:\/[\w-]+)*|ads(?:\/[\w-]+)*|categories(?:\/[\w-]+)*)$/.test(c.req.path) ? large : /^(?:\/am)?\/order\/\w{22}\/proof$/.test(c.req.path) ? shot : /^(?:\/am)?\/account\/avatar$/.test(c.req.path) ? avatarLimit : small)(c, next));

const site = new Hono<Env>();
for (const r of [account, owner, rewards, pub]) site.route('/', r);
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
  const v = view(c), k = s === 400 ? 'fixErrors' : (`e${s}` as Key), b = s === 400 ? '' : v.t(s === 503 ? 'e429b' : (`e${s}b` as Key));
  if (s === 429 || s === 503) c.header('Retry-After', '60');
  return page(c, { title: v.t(k), path: '/', body: html`<div class="wrap empty"><h1>${v.t(k)}</h1><p>${b}</p><a class="btn" href="${v.u('/')}">${v.t('home')}</a></div>` }, s);
}
app.onError((e, c) => {
  if (e instanceof HTTPException) return problem(c, e.status);
  console.error(new Date().toISOString(), c.req.method, c.req.path, e);
  return problem(c, 500);
});

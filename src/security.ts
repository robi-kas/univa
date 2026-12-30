import type { Context, MiddlewareHandler } from 'hono';
import { getConnInfo } from '@hono/node-server/conninfo';
import { HTTPException } from 'hono/http-exception';
import { config } from './config.ts';
import type { Env } from './context.ts';
import { GLASS_STYLE } from './glass-hash.ts';

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  `style-src 'self' '${GLASS_STYLE}'`,
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
  "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org",
].join('; ');

export const headers: MiddlewareHandler<Env> = async (c, next) => {
  await next();
  const h = c.res.headers;
  h.set('Content-Security-Policy', CSP);
  h.set('X-Content-Type-Options', 'nosniff');
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Location only for UNIVA's own pages (checkout pin, rider tools); never for sites that embed it.
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self), payment=()');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  const isPublicMedia = /^\/(?:og\.png|og\/|photo\/|brand\/|avatar\/|icon)/.test(c.req.path);
  h.set('Cross-Origin-Resource-Policy', isPublicMedia ? 'cross-origin' : 'same-origin');
  if (config.secure) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
};

const allowedOrigins = new Set([config.origin, ...(config.prod ? [] : [`http://localhost:${config.port}`, `http://127.0.0.1:${config.port}`])]);

/** Anything that can change data must come from our own pages. No origin information means no. */
export const originCheck: MiddlewareHandler<Env> = async (c, next) => {
  if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
  const origin = c.req.header('origin');
  const ok = origin !== undefined ? allowedOrigins.has(origin) : c.req.header('sec-fetch-site') === 'same-origin';
  if (!ok) throw new HTTPException(403, { message: 'cross-origin request refused' });
  return next();
};

/** Socket address, or the hop our own proxy appended. Earlier hops are written by the client, so they are never used. */
export function clientIp(c: Context): string {
  if (config.trustProxy) {
    const last = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim();
    if (last) return bucket(last);
  }
  return bucket(getConnInfo(c).remote.address ?? 'unknown');
}

/** One IPv6 customer holds a whole /64, so count that as one address. */
export function bucket(ip: string): string {
  const v4 = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4) return v4[1]!;
  if (!ip.includes(':')) return ip;
  const [head = '', tail] = ip.toLowerCase().split('::');
  const a = head.split(':').filter(Boolean);
  const b = (tail ?? '').split(':').filter(Boolean);
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

const hits = new Map<string, { n: number; reset: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
}, 60_000).unref();

/** Counts one use. Returns false once the limit for the window is passed. */
export function allow(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  let h = hits.get(key);
  if (!h || h.reset <= now) {
    if (hits.size > 200_000) hits.delete(hits.keys().next().value!);
    hits.set(key, (h = { n: 0, reset: now + windowMs }));
  }
  h.n++;
  return h.n <= max;
}
export const clearLimit = (key: string) => hits.delete(key);

export function limit(key: string, max: number, windowMs: number) {
  if (!allow(key, max, windowMs)) throw new HTTPException(429, { message: 'rate limited' });
}

/** Runs at most `size` jobs at once and refuses when too many wait. */
export function pool(size: number, maxWaiting: number) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async <T>(job: () => Promise<T>): Promise<T> => {
    if (active >= size) {
      if (waiting.length >= maxWaiting) throw new HTTPException(503, { message: 'busy' });
      await new Promise<void>((r) => waiting.push(r)); // the finished job hands its slot over
    } else active++;
    try {
      return await job();
    } finally {
      const nextJob = waiting.shift();
      if (nextJob) nextJob();
      else active--;
    }
  };
}

/** Only paths on this site. Blocks //host, /\host and control characters. */
export function localPath(p: string | undefined, fallback: string): string {
  if (!p || !/^\/(?![/\\])[^\\\x00-\x1f\x7f]*$/.test(p)) return fallback;
  return p;
}
export const MIN = 60_000;
export const HOUR = 3_600_000;

import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { config } from './config.ts';
import type { C, Env, User } from './context.ts';
import { one, run } from './db.ts';
import { href } from './i18n.ts';
import { NO_ACCESS, loadAccess } from './roles.ts';
import { pool } from './security.ts';

const COOKIE = config.secure ? '__Host-sid' : 'sid';
const DAYS = 30;
const N = 32768;
const hashing = pool(3, 60);

export const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ALPHA = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
export function randomId(len = 12): string {
  let out = '';
  while (out.length < len) for (const b of randomBytes(len * 2)) if (b < 216 && out.length < len) out += ALPHA[b % 54];
  return out;
}

const derive = (pw: string, salt: Buffer) =>
  hashing(() => new Promise<Buffer>((ok, no) =>
    scrypt(pw.normalize('NFKC'), salt, 32, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k)))));

export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${N}$${salt.toString('base64url')}$${(await derive(pw, salt)).toString('base64url')}`;
}
const decoySalt = randomBytes(16);
/** Does the same work when there is no such user, so timing does not tell them apart. */
export async function checkPassword(pw: string, stored: string | undefined): Promise<boolean> {
  const [kind, , salt, key] = stored?.split('$') ?? [];
  if (kind !== 'scrypt' || !salt || !key) {
    await derive(pw, decoySalt);
    return false;
  }
  return timingSafeEqual(await derive(pw, Buffer.from(salt, 'base64url')), Buffer.from(key, 'base64url'));
}

const COMMON = ['password', '1234567890', '0123456789', 'qwertyuiop', '1111111111', '9876543210', 'abcdefghijkl', 'abcd1234', 'ethiopia', 'addisababa', 'iloveyou', config.name.toLowerCase()];
/** Customers may use 8 characters; people who run the shop need 10. */
export function weakPassword(pw: string, personal: (string | null)[], min = 10): boolean {
  const p = pw.toLowerCase();
  if (pw.length < min || pw.length > 200 || new Set(p).size < 5) return true;
  // Little more than a common word, or only a piece of one.
  const rest = (w: string) => w.includes(p) || (p.includes(w) && p.length - w.length < min / 2);
  return [...COMMON, ...personal.filter((x): x is string => !!x && x.length > 3).map((x) => x.toLowerCase())].some(rest);
}

export function phoneNumber(s: string): string | null {
  const m = s.replace(/[\s()-]/g, '').match(/^(?:\+?251|0)?([79]\d{8})$/);
  return m ? `+251${m[1]}` : null;
}

export async function signIn(c: C, userId: number) {
  await signOut(c);
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  await run('INSERT INTO sessions VALUES (?,?,?,?)', sha(token), userId, now, now + DAYS * 864e5);
  setCookie(c, COOKIE, token, { httpOnly: true, secure: config.secure, sameSite: 'Lax', path: '/', maxAge: DAYS * 86400 });
}
export async function signOut(c: C) {
  const old = getCookie(c, COOKIE);
  if (old) await run('DELETE FROM sessions WHERE token_hash = ?', sha(old));
  deleteCookie(c, COOKIE, { path: '/', secure: config.secure });
}
export const endSessions = (userId: number) => run('DELETE FROM sessions WHERE user_id = ?', userId);

export const session: MiddlewareHandler<Env> = async (c, next) => {
  const token = getCookie(c, COOKIE);
  const account = (token ? await one<User>("SELECT u.id, u.role, u.name, u.phone, u.contact, u.reach, u.email, u.tg_chat, u.phone_verified_at, u.email_verified_at, u.persona, u.source, u.shop_pref, u.onboarded_at, u.status, u.coins, u.ref_code, u.avatar, u.verified_buyer FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.status = 'active'", sha(token), Date.now()) : undefined) ?? null;
  const user = account?.role === 'staff' ? account : null;
  c.set('account', account);
  c.set('user', user);
  c.set('access', user ? await loadAccess(user.id) : NO_ACCESS);
  if (user) c.set('newOrders', (await one<{ n: number }>("SELECT count(*) AS n FROM orders WHERE status = 'new' AND proof_at IS NOT NULL"))!.n);
  await next();
  // Pages show the visitor's own bag, so no shared cache may keep them.
  if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', account ? 'private, no-store' : 'private, no-cache');
};

export const needUser: MiddlewareHandler<Env> = async (c, next) => {
  if (c.get('user')) return next();
  if (c.get('account')) throw new HTTPException(404); // a customer has no business here
  const back = c.req.method === 'GET' ? c.req.path : href(c.get('lang'), '/owner');
  return c.redirect(href(c.get('lang'), '/sign-in') + '?next=' + encodeURIComponent(back), 303);
};
/** Pages of somebody's own account. */
export const needAccount: MiddlewareHandler<Env> = async (c, next) => (c.get('account') ? next() : c.redirect(`${href(c.get('lang'), '/sign-in')}?next=${encodeURIComponent(c.req.method === 'GET' ? c.req.path : href(c.get('lang'), '/account'))}`, 303));
export const me = (c: C): User => {
  const u = c.get('account');
  if (!u) throw new HTTPException(401);
  return u;
};

setInterval(() => {
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now()).catch(() => {});
}, 3_600_000).unref();

import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { config } from './config.ts';
import type { C } from './context.ts';
import { all, run } from './db.ts';

/** The bag lives in a cookie; saved items live in PostgreSQL when signed in (synced across PC & phone) or a cookie for guests. */
export type BagLine = { pid: string; size: number; qty: number };
export const MAX_LINES = 12, MAX_QTY = 5, MAX_SAVED = 60;
const opts = { httpOnly: true, secure: config.secure, sameSite: 'Lax', path: '/', maxAge: 60 * 86400 } as const;

export function readBag(c: C): BagLine[] {
  const out: BagLine[] = [];
  for (const part of (getCookie(c, 'bag') ?? '').slice(0, 600).split('_')) {
    const m = part.match(/^([2-9a-zA-Z]{12})\.(\d{1,2})\.([1-5])$/);
    if (m && out.length < MAX_LINES && !out.some((x) => x.pid === m[1] && x.size === +m[2]!)) out.push({ pid: m[1]!, size: +m[2]!, qty: +m[3]! });
  }
  return out;
}
export function writeBag(c: C, bag: BagLine[]) {
  if (bag.length) setCookie(c, 'bag', bag.map((x) => `${x.pid}.${x.size}.${x.qty}`).join('_'), opts);
  else deleteCookie(c, 'bag', { path: '/', secure: config.secure });
}
export const readSaved = (c: C) => [...new Set((getCookie(c, 'saved') ?? '').slice(0, 900).split('_').filter((x) => /^[2-9a-zA-Z]{12}$/.test(x)))].slice(0, MAX_SAVED);
export function writeSaved(c: C, ids: string[]) {
  if (ids.length) setCookie(c, 'saved', ids.slice(0, MAX_SAVED).join('_'), opts);
  else deleteCookie(c, 'saved', { path: '/', secure: config.secure });
}

export const loadSaved = async (userId: number): Promise<string[]> =>
  (await all<{ pid: string }>('SELECT pid FROM saved_items WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', userId, MAX_SAVED)).map((r) => r.pid);

export async function setSavedItem(userId: number, pid: string, save: boolean) {
  if (save) {
    await run('INSERT INTO saved_items (user_id, pid, created_at) VALUES (?,?,?) ON CONFLICT (user_id, pid) DO UPDATE SET created_at = excluded.created_at', userId, pid, Date.now());
  } else {
    await run('DELETE FROM saved_items WHERE user_id = ? AND pid = ?', userId, pid);
  }
}

export const clearUserSaved = (userId: number) => run('DELETE FROM saved_items WHERE user_id = ?', userId);

/** Merges any items saved while browsing as a guest into the signed-in account. */
export async function mergeSaved(userId: number, pids: string[]) {
  const now = Date.now();
  for (let i = 0; i < pids.length && i < MAX_SAVED; i++) {
    const pid = pids[i]!;
    if (!/^[2-9a-zA-Z]{12}$/.test(pid)) continue;
    await run('INSERT INTO saved_items (user_id, pid, created_at) VALUES (?,?,?) ON CONFLICT (user_id, pid) DO NOTHING', userId, pid, now - i);
  }
}

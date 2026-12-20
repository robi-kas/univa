/** Short marks that change when a page would look different. Open pages ask for them and update themselves. */
import { createHash } from 'node:crypto';
import { one } from './db.ts';

const mark = async (o: Promise<object | undefined>) => createHash('sha256').update(JSON.stringify((await o) ?? null)).digest('base64url').slice(0, 16);
export const orderMark = (pid: string) => mark(one('SELECT status, check_state, check_why, held, proof_at, refused, tg_chat IS NULL AS t, deliver_on, deliver_time, updated_at FROM orders WHERE pid = ?', pid));
export const ordersMark = () => mark(one("SELECT count(*) AS n, max(id) AS i, max(updated_at) AS u, sum(held) AS h, count(proof_at) AS p, sum(tg_due) AS d, count(*) FILTER (WHERE told <> '') AS w, count(tg_chat) AS t FROM orders"));
export const shopMark = () => mark(one("SELECT (SELECT count(*) FROM items) AS n, (SELECT max(updated_at) FROM items) AS u, (SELECT sum(hidden) FROM items) AS h, (SELECT md5(string_agg(item_id || size || ':' || qty, ',' ORDER BY item_id, size)) FROM stock) AS s"));
/** The customer's own page: their orders, and whether Telegram is connected. */
export const accountMark = (id: number) => mark(one("SELECT u.contact, u.reach, u.email, u.tg_chat IS NULL AS t, (SELECT string_agg(o.id || o.status || o.check_state || coalesce(o.proof_at, 0) || o.refused || o.deliver_on, ',' ORDER BY o.id) FROM orders o WHERE o.user_id = u.id) AS o FROM users u WHERE u.id = ?", id));

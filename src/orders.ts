import { randomBytes, randomInt } from 'node:crypto';
import type { BagLine } from './bag.ts';
import { config } from './config.ts';
import { cat } from './catalog.ts';
import type { Lang } from './i18n.ts';
import { all, one, run, tx } from './db.ts';
import { bookDelivery, bookSales } from './money.ts';
import { FOOD_HOLD_MIN, KITCHEN_MIN, type Kitchen } from './food.ts';
import type { Why } from './telebirr.ts';
import { byPids, itemOptions, settings, stockOf, type Card } from './shop.ts';

export type Status = 'new' | 'confirmed' | 'done' | 'cancelled';
export const CONTACTS = ['telegram', 'whatsapp'] as const;
export type Contact = (typeof CONTACTS)[number];
export type Order = { id: number; pid: string; ticket_code: string | null; name: string; phone: string; method: 'pickup' | 'delivery'; address: string; note: string; total: number; status: Status; held: number; hold_until: number; txn: string | null; proof: string | null; proof_at: number | null; refused: number; check_state: '' | 'waiting' | 'pending' | 'ok'; check_why: Why | ''; check_note: string; check_at: number; check_n: number; told: '' | 'telegram' | 'whatsapp' | 'email'; email: string; deliver_on: string; deliver_time: string; user_id: number | null; contact: Contact; reach: string; lang: Lang; tg_chat: number | null; tg_due: number; bank_id: number | null; provider: string; delivery_zone_id: number | null; delivery_fee: number; promo_code: string; promo_discount: number; coins_used: number; coin_discount: number; refund_amount: number; refund_ref: string; refund_note: string; refunded_at: number; refunded_by: number | null; rider_id: number | null; rider_share_bp: number; vehicle_id: number | null; vehicle_fee: number; lat: number | null; lng: number | null; food: number; kitchen: Kitchen; kitchen_at: number; kitchen_due: number; delivery_pin: string; pin_tries: number; delivery_photo: string; assigned_at: number; picked_at: number; delivered_at: number; created_at: number; updated_at: number };
export type Line = { id: number; item_id: number | null; title: string; size: string; price: number; qty: number; merchant_id: number | null; commission_bp: number; ready_at: number };
export type BagRow = BagLine & { item: Card; sizeName: string; left: number };

/** Looks the bag up again: current price, current stock. Lines for things that are gone are dropped. */
export async function fillBag(bag: BagLine[]): Promise<BagRow[]> {
  const items = await byPids([...new Set(bag.map((b) => b.pid))]), stock = new Map<string, Record<string, number>>();
  for (const i of items) stock.set(i.pid, await stockOf(i.id));
  return bag.flatMap((b) => {
    const item = items.find((i) => i.pid === b.pid), stk = item ? (stock.get(item.pid) ?? {}) : {}, sizeName = item && itemOptions(item.category, stk)[b.size];
    return item && sizeName ? [{ ...b, item, sizeName, left: stock.get(item.pid)?.[sizeName] ?? 0 }] : [];
  });
}
export const totalOf = (rows: BagRow[]) => rows.reduce((s, r) => s + r.item.price * r.qty, 0);

export const orderBy = (pid: string) => one<Order>('SELECT * FROM orders WHERE pid = ?', pid);
export const orderByTicket = (code: string) => one<Order>('SELECT * FROM orders WHERE UPPER(ticket_code) = ?', code.trim().toUpperCase());

const T_ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const makeTicketCode = () => {
  const b = randomBytes(8);
  const s = [...b].map((x) => T_ALPHA[x % T_ALPHA.length]).join('');
  return `UNV-${s.slice(0, 4)}-${s.slice(4, 8)}`;
};
/** Assigns a unique printable ticket code (UNV-XXXX-XXXX) to a paid/confirmed order if it does not yet have one. */
export async function ensureTicketCode(orderId: number): Promise<string> {
  const cur = await one<{ ticket_code: string | null }>('SELECT ticket_code FROM orders WHERE id = ?', orderId);
  if (cur?.ticket_code) return cur.ticket_code;
  for (let i = 0; i < 6; i++) {
    const code = makeTicketCode();
    const r = await one<{ ticket_code: string }>('UPDATE orders SET ticket_code = ? WHERE id = ? AND ticket_code IS NULL RETURNING ticket_code', code, orderId).catch(() => undefined);
    if (r?.ticket_code) return r.ticket_code;
    const again = await one<{ ticket_code: string | null }>('SELECT ticket_code FROM orders WHERE id = ?', orderId);
    if (again?.ticket_code) return again.ticket_code;
  }
  return `UNV-${String(orderId).padStart(6, '0')}`;
}
export const linesOf = (id: number) => all<Line>('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id', id);
/** The lines of many orders at once, by order number. */
export async function linesOfAll(ids: number[]): Promise<Map<number, Line[]>> {
  const out = new Map<number, Line[]>(ids.map((id) => [id, []]));
  for (const l of await all<Line & { order_id: number }>('SELECT * FROM order_lines WHERE order_id = ANY(?) ORDER BY id', ids)) out.get(l.order_id)!.push(l);
  return out;
}
export const ordersOf = (userId: number, n = 30) => all<Order>('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', userId, n);
export const staffRecentOrders = (n = 6) => all<Order>("SELECT * FROM orders WHERE status IN ('new','confirmed') ORDER BY updated_at DESC LIMIT ?", n);
export async function notifState(userId: number): Promise<{ seenAt: number; readIds: Set<number> }> {
  const [u, rows] = await Promise.all([
    one<{ notif_seen_at: number }>('SELECT notif_seen_at FROM users WHERE id = ?', userId),
    all<{ order_id: number }>('SELECT order_id FROM notif_reads WHERE user_id = ?', userId),
  ]);
  return { seenAt: Number(u?.notif_seen_at ?? 0), readIds: new Set(rows.map((r) => r.order_id)) };
}
export const markOrderRead = async (userId: number, orderId: number) => {
  await run('INSERT INTO notif_reads (user_id, order_id, read_at) VALUES (?,?,?) ON CONFLICT DO NOTHING', userId, orderId, Date.now());
};
export const markAllNotifsRead = async (userId: number) => {
  await run('UPDATE users SET notif_seen_at = ? WHERE id = ?', Date.now(), userId);
};

export const HOLD_MIN = 60;
class Short extends Error {}
/** Takes or returns the stock of an order. Call these inside a transaction. */
async function take(id: number) {
  for (const l of await linesOf(id)) if (l.item_id !== null && !(await run('UPDATE stock SET qty = qty - ?1 WHERE item_id = ?2 AND size = ?3 AND qty >= ?1', l.qty, l.item_id, l.size)).changes) throw new Short();
}
async function giveBack(id: number) {
  for (const l of await linesOf(id)) if (l.item_id !== null) await run('INSERT INTO stock VALUES (?,?,?) ON CONFLICT (item_id, size) DO UPDATE SET qty = stock.qty + excluded.qty', l.item_id, l.size, l.qty);
}
async function attempt<T>(fn: () => Promise<T>): Promise<T | 'short'> {
  try { return await tx(fn); } catch (e) { if (e instanceof Short) return 'short'; throw e; }
}

type New = Pick<Order, 'tg_chat' | 'pid' | 'name' | 'phone' | 'method' | 'address' | 'note' | 'contact' | 'reach' | 'email' | 'lang'> & { user_id: number; bank_id?: number | null; provider?: string; delivery_zone_id?: number | null; delivery_fee?: number; vehicle_id?: number | null; vehicle_fee?: number; lat?: number | null; lng?: number | null; food?: boolean; promo_code?: string; promo_discount?: number; coins_used?: number; coin_discount?: number };
const MAX_OPEN = 3;
/** The pieces are held for an hour while the customer pays, so nobody pays for something that is gone. */
export async function placeOrder(o: New, bag: BagLine[], seenTotal: number): Promise<'ok' | 'changed' | 'demo' | 'many'> {
  const r = await attempt(async () => {
    if (await orderBy(o.pid)) return 'ok'; // the same form sent twice is one order
    if ((await one<{ n: number }>("SELECT count(*) AS n FROM orders WHERE user_id = ? AND status = 'new'", o.user_id))!.n >= MAX_OPEN) return 'many';
    const rows = await fillBag(bag), itemsTotal = totalOf(rows), fee = o.method === 'delivery' ? Math.max(0, o.delivery_fee ?? 0) : 0;
    const pDisc = Math.max(0, Math.min(itemsTotal, o.promo_discount ?? 0));
    const cDisc = Math.max(0, Math.min(itemsTotal - pDisc, o.coin_discount ?? 0));
    const total = Math.max(0, itemsTotal - pDisc - cDisc + fee), now = Date.now();
    if (config.prod && rows.some((x) => x.item.demo)) {
      console.warn(new Date().toISOString(), 'order rejected: demo_item', { pid: o.pid, user: o.user_id });
      return 'demo';
    }
    if (!rows.length || rows.length !== bag.length || itemsTotal !== seenTotal || rows.some((x) => x.qty > x.left)) {
      console.warn(new Date().toISOString(), 'order rejected: bag_changed', {
        pid: o.pid,
        bagLen: bag.length,
        rowsLen: rows.length,
        itemsTotal,
        seenTotal,
        short: rows.filter((x) => x.qty > x.left).map((x) => ({ pid: x.pid, qty: x.qty, left: x.left })),
      });
      return 'changed';
    }
    const { id } = (await one<{ id: number }>('INSERT INTO orders (pid, user_id, tg_chat, tg_due, name, phone, method, address, note, contact, reach, email, lang, held, hold_until, total, bank_id, provider, delivery_zone_id, delivery_fee, promo_code, promo_discount, coins_used, coin_discount, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id',
      o.pid, o.user_id, o.tg_chat, o.tg_chat === null ? 0 : 1, o.name, o.phone, o.method, o.address, o.note, o.contact, o.reach, o.email, o.lang, 1, now + (o.food ? FOOD_HOLD_MIN : HOLD_MIN) * 60_000, total, o.bank_id ?? null, o.provider ?? 'telebirr', o.method === 'delivery' ? (o.delivery_zone_id ?? null) : null, fee, o.promo_code ?? '', pDisc, o.coins_used ?? 0, cDisc, now, now))!;
    if (o.vehicle_id) await run('UPDATE orders SET vehicle_id = ?, vehicle_fee = ? WHERE id = ?', o.vehicle_id, o.vehicle_fee ?? 0, id); // its fee is already inside delivery_fee
    if (o.lat != null && o.lng != null) await run('UPDATE orders SET lat = ?, lng = ? WHERE id = ?', o.lat, o.lng, id); // the customer's map pin
    if (o.food) await run('UPDATE orders SET food = 1 WHERE id = ?', id); // a restaurant order: a short hold, then the kitchen
    // A merchant's product: remember whose it is and the commission today, so later changes to the rate never touch this order.
    const shops = [...new Set(rows.map((r) => r.item.merchant_id).filter((x): x is number => !!x))];
    const rates = new Map((shops.length ? await all<{ id: number; commission_bp: number }>('SELECT id, commission_bp FROM merchants WHERE id = ANY(?)', shops) : []).map((m) => [m.id, m.commission_bp]));
    for (const r of rows) await run('INSERT INTO order_lines (order_id, item_id, title, size, price, qty, merchant_id, commission_bp) VALUES (?,?,?,?,?,?,?,?)', id, r.item.id, r.item.title, r.sizeName, r.item.price, r.qty, r.item.merchant_id ?? null, r.item.merchant_id ? rates.get(r.item.merchant_id) ?? 0 : 0);
    await take(id);
    return 'ok';
  });
  return r === 'short' ? 'changed' : r;
}
export const setOrderBank = (orderId: number, bankId: number, provider: string) =>
  run("UPDATE orders SET bank_id = ?, provider = ?, updated_at = ? WHERE id = ? AND status = 'new' AND proof_at IS NULL", bankId, provider, Date.now(), orderId);

/** Lets go of pieces nobody paid for. An order without payment is closed after two days. */
export async function sweepHolds() {
  const now = Date.now();
  for (const { id } of await all<{ id: number }>("SELECT id FROM orders WHERE status = 'new' AND held = 1 AND proof_at IS NULL AND hold_until < ?", now))
    await tx(async () => { if ((await run("UPDATE orders SET held = 0 WHERE id = ? AND status = 'new' AND held = 1 AND proof_at IS NULL AND hold_until < ?", id, now)).changes) await giveBack(id); });
  await run("UPDATE orders SET status = 'cancelled', updated_at = ?, tg_due = 1, told = '' WHERE status = 'new' AND held = 0 AND proof_at IS NULL AND created_at < ?", now, now - 48 * 3_600_000);
}
/** The hour ran out and the customer still wants it: hold again if the pieces are still there. */
export const holdAgain = (o: Order) => attempt(async () => {
  if (!(await run("UPDATE orders SET held = 1, hold_until = ? WHERE id = ? AND status = 'new' AND held = 0 AND proof_at IS NULL", Date.now() + HOLD_MIN * 60_000, o.id)).changes) return 'stale';
  await take(o.id);
  return 'ok';
});
/** Somebody who has paid is never turned away: if the hold ran out, the proof is kept and the shop sees that the pieces are not held. */
export async function addProof(o: Order, txn: string, proof: string): Promise<boolean> {
  const now = Date.now();
  if (!(await run("UPDATE orders SET txn = ?, proof = ?, proof_at = ?, refused = 0, notified = 0, check_state = 'waiting', check_why = '', check_note = '', check_at = ?, check_n = 0, updated_at = ? WHERE id = ? AND status = 'new' AND proof_at IS NULL", txn, proof, now, now, now, o.id)).changes) return false;
  await ensureTicketCode(o.id);
  await attempt(async () => { if ((await run('UPDATE orders SET held = 1 WHERE id = ? AND held = 0', o.id)).changes) await take(o.id); });
  return true;
}
/** telebirr does not know the number, most likely a typing mistake: the customer may correct it. */
export const canFix = (o: Order) => o.status === 'new' && o.proof_at !== null && o.check_state === 'pending' && o.check_why === 'notfound';
export const fixTxn = async (o: Order, txn: string) => (await run("UPDATE orders SET txn = ?1, proof_at = ?2, notified = 0, check_state = 'waiting', check_why = '', check_note = '', check_at = ?2, check_n = 0, updated_at = ?2 WHERE id = ?3 AND status = 'new' AND check_state = 'pending' AND check_why = 'notfound' AND proof_at = ?4", txn, Date.now(), o.id, o.proof_at)).changes > 0;
/** The shop asks telebirr again, now. */
export const checkAgain = async (o: Order) => (await run("UPDATE orders SET check_state = 'waiting', check_at = ? WHERE id = ? AND status = 'new' AND proof_at IS NOT NULL", Date.now(), o.id)).changes > 0;
/** The payment could not be found. The customer is told and gets a new hour to send the right details. */
export const refuseProof = async (o: Order) => (await run("UPDATE orders SET txn = NULL, proof = NULL, proof_at = NULL, check_state = '', check_why = '', check_note = '', check_at = 0, check_n = 0, refused = 1, hold_until = ?, tg_due = 1, told = '', updated_at = ? WHERE id = ? AND status = 'new' AND proof_at = ?", Date.now() + HOLD_MIN * 60_000, Date.now(), o.id, o.proof_at)).changes > 0;
export const sameTxn = async (o: Order) => (o.txn ? (await all<{ id: number }>('SELECT id FROM orders WHERE txn = ? AND id <> ? LIMIT 5', o.txn, o.id)).map((r) => r.id) : []);

export const addisDay = (ms: number) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10);
/** When the customer gets it. They are told every time it changes. */
export const setDelivery = async (o: Order, on: string, time: string) => (await run("UPDATE orders SET deliver_on = ?1, deliver_time = ?2, tg_due = 1, told = '', updated_at = ?3 WHERE id = ?4 AND status = 'confirmed' AND (deliver_on <> ?1 OR deliver_time <> ?2)", on, time, Date.now(), o.id)).changes > 0;
export const NEXT: Record<Status, Status[]> = { new: ['confirmed', 'cancelled'], confirmed: ['done', 'cancelled'], done: [], cancelled: [] };
/**
 * Confirming needs the stock, cancelling puts it back. All of it happens or none of it.
 * `paid` means telebirr itself confirmed the number in `o`: it must still be that number, and it must not have paid for anything before.
 */
export async function moveOrder(o: Order, from: Status, to: Status, paid = false): Promise<'ok' | 'short' | 'stale' | 'used'> {
  if (!NEXT[from].includes(to)) return 'stale';
  return attempt(async () => {
    const was = await one<Pick<Order, 'held' | 'txn' | 'proof_at'>>('SELECT held, txn, proof_at FROM orders WHERE id = ? AND status = ? FOR UPDATE', o.id, from), now = Date.now();
    if (!was || (paid && (was.txn !== o.txn || was.proof_at !== o.proof_at))) return 'stale';
    if (to === 'confirmed' && was.txn && !(await run('INSERT INTO used_txns VALUES (?,?,?) ON CONFLICT DO NOTHING', was.txn, o.pid, now)).changes && paid) return 'used';
    // An automatic confirmation is news for the shop; one made by hand is not.
    await run("UPDATE orders SET status = ?, held = ?, tg_due = 1, told = '', notified = ?, check_at = 0, updated_at = ? WHERE id = ?", to, to === 'cancelled' ? 0 : 1, paid ? 0 : 1, now, o.id);
    const days = (await settings()).deliveryDays;
    if (to === 'confirmed' && o.method === 'delivery' && days) await run("UPDATE orders SET deliver_on = ? WHERE id = ? AND deliver_on = ''", addisDay(now + Number(days) * 86_400_000), o.id);
    if (paid) await run("UPDATE orders SET check_state = 'ok', check_why = '', check_note = '' WHERE id = ?", o.id);
    if (to === 'confirmed' && !was.held) await take(o.id);
    // A paid food order goes to the kitchen, which has a few minutes to accept it.
    if (to === 'confirmed') await run("UPDATE orders SET kitchen = 'waiting', kitchen_at = ?, kitchen_due = ?, kitchen_told = 0 WHERE id = ? AND food = 1 AND kitchen = ''", now, now + KITCHEN_MIN * 60_000, o.id);
    // Paid: the customer gets the PIN they give the rider at the door.
    if (to === 'confirmed') await run("UPDATE orders SET delivery_pin = ? WHERE id = ? AND delivery_pin = ''", String(randomInt(0, 10_000)).padStart(4, '0'), o.id);
    if (to === 'confirmed') {
      await ensureTicketCode(o.id);
      if (o.user_id) await run('UPDATE users SET verified_buyer = 1 WHERE id = ?', o.user_id);
    }
    if (to === 'cancelled' && was.held) await giveBack(o.id);
    if (to === 'done') {
      await run('UPDATE orders SET delivered_at = ? WHERE id = ? AND delivered_at = 0', now, o.id);
      await bookSales(o.id, now); // delivered: merchants have earned their share
      await bookDelivery(o.id, now); // and the rider theirs of the delivery fee
    }
    return 'ok';
  });
}

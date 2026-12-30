/** Riders: freelancers who deliver orders. The delivery team adds them and assigns orders; riders mark pick-up and delivery. */
import { config } from './config.ts';
import { all, one, run, tx } from './db.ts';
import { t, type Lang } from './i18n.ts';
import { escTg, readLink, sendTgHtml } from './notify.ts';
import { FRESH_MS, km } from './geo.ts';

/** Vehicles are managed by the delivery team; customers choose one at checkout and pay its extra fee. */
export type Vehicle = { id: number; key: string; name_en: string; name_am: string; fee: number; active: number; pos: number };
export const allVehicles = () => all<Vehicle>('SELECT * FROM delivery_vehicles ORDER BY pos, id');
export const activeVehicles = () => all<Vehicle>('SELECT * FROM delivery_vehicles WHERE active = 1 ORDER BY pos, id');
export const vehicleName = (v: Pick<Vehicle, 'name_en' | 'name_am'> | undefined, lang: Lang) => (v ? (lang === 'am' && v.name_am ? v.name_am : v.name_en) : '—');
export type Rider = { id: number; user_id: number; vehicle_id: number; last_lat: number | null; last_lng: number | null; last_seen_at: number; status: 'active' | 'paused' | 'removed'; share_bp: number; note: string; created_by: number | null; created_at: number };
export type RiderRow = Rider & { name: string; phone: string; tg_chat: number | null; load: number; done_today: number; last_delivered: number };
/** The default share of the delivery fee a rider earns (8000 = 80%). */
export const DEFAULT_SHARE_BP = 8000;

export const riderOf = (userId: number) => one<Rider>('SELECT * FROM riders WHERE user_id = ?', userId);
export const riderById = (id: number) => one<Rider>('SELECT * FROM riders WHERE id = ?', id);
const dayStart = () => { const d = new Date(Date.now() + 3 * 3_600_000); d.setUTCHours(0, 0, 0, 0); return d.getTime() - 3 * 3_600_000; };
export const riderBoard = () => all<RiderRow>(
  `SELECT r.*, u.name, u.phone, u.tg_chat,
    (SELECT count(*) FROM orders o WHERE o.rider_id = r.id AND o.status = 'confirmed')::int AS load,
    (SELECT count(*) FROM orders o WHERE o.rider_id = r.id AND o.delivered_at >= ?)::int AS done_today,
    (SELECT COALESCE(MAX(o.delivered_at), 0) FROM orders o WHERE o.rider_id = r.id)::bigint AS last_delivered
   FROM riders r JOIN users u ON u.id = r.user_id WHERE r.status <> 'removed' ORDER BY r.status, u.name`, dayStart());

/**
 * Who should take the next order: an active rider with the fewest open deliveries; on a tie, the one waiting longest since
 * their last delivery, so work is spread fairly. Distance to the pickup joins this score once riders share their location.
 */
export const suggestRider = (rows: RiderRow[], vehicleId?: number | null, pickup?: { lat: number; lng: number } | null) => {
  const active = rows.filter((r) => r.status === 'active'), fit = vehicleId ? active.filter((r) => r.vehicle_id === vehicleId) : active;
  // How far from the pickup point, for riders whose live location is fresh; unknown counts as far away.
  const away = (r: RiderRow) => (pickup && r.last_lat != null && r.last_lng != null && r.last_seen_at > Date.now() - FRESH_MS ? km({ lat: r.last_lat, lng: r.last_lng }, pickup) : Infinity);
  // The vehicle the customer chose comes first (if nobody has it, anyone active); then the fewest open deliveries,
  // then the nearest to the pickup (in whole kilometres, so a few metres never beat fairness), then whoever waited longest.
  return (fit.length ? fit : active).sort((a, b) => a.load - b.load || Math.floor(away(a)) - Math.floor(away(b)) || (away(a) === away(b) ? 0 : away(a) - away(b)) || a.last_delivered - b.last_delivered)[0];
};

/** Give a paid, not yet picked-up order to an active rider. Their share is copied onto the order now. */
export async function assignRider(orderId: number, riderId: number): Promise<'ok' | 'stale' | 'rider'> {
  return tx(async () => {
    const r = await one<{ share_bp: number }>("SELECT share_bp FROM riders WHERE id = ? AND status = 'active' FOR UPDATE", riderId);
    if (!r) return 'rider';
    const now = Date.now();
    const ok = (await run("UPDATE orders SET rider_id = ?, rider_share_bp = ?, assigned_at = ?, updated_at = ? WHERE id = ? AND status = 'confirmed' AND picked_at = 0", riderId, r.share_bp, now, now, orderId)).changes > 0;
    return ok ? 'ok' : 'stale';
  });
}
export const unassignRider = async (orderId: number) =>
  (await run("UPDATE orders SET rider_id = NULL, rider_share_bp = 0, assigned_at = 0, updated_at = ? WHERE id = ? AND status = 'confirmed' AND picked_at = 0", Date.now(), orderId)).changes > 0;

/** Tell the rider on Telegram, if they connected it. Best effort: the rider page always shows the same list. */
export async function tellRider(orderId: number, lang: Lang = 'en') {
  const link = readLink();
  if (!link) return;
  const o = await one<{ id: number; address: string; deliver_on: string; tg_chat: number | null; n: number }>(
    `SELECT o.id, o.address, o.deliver_on, u.tg_chat, (SELECT COALESCE(SUM(qty), 0) FROM order_lines l WHERE l.order_id = o.id)::int AS n
     FROM orders o JOIN riders r ON r.id = o.rider_id JOIN users u ON u.id = r.user_id WHERE o.id = ?`, orderId);
  if (!o?.tg_chat) return;
  const text = `🛵 <b>${escTg(t(lang, 'rdTgNew', { n: o.id }))}</b>\n<blockquote>${escTg(o.address)}${o.deliver_on ? `\n${escTg(t(lang, 'toDay'))}: ${escTg(o.deliver_on)}` : ''}\n${escTg(t(lang, 'rdTgItems', { n: o.n }))}</blockquote>`;
  await sendTgHtml(link.token, o.tg_chat, text, { reply_markup: { inline_keyboard: [[{ text: t(lang, 'rdTgOpen'), url: `${config.origin}/rider` }]] } }).catch(() => {});
}

/** Where riders collect orders (set on the Riders page); none until it is set. */
export async function shopPoint(): Promise<{ lat: number; lng: number } | null> {
  const rows = await all<{ key: string; value: string }>("SELECT key, value FROM settings WHERE key IN ('shop_lat', 'shop_lng')");
  const lat = Number(rows.find((r) => r.key === 'shop_lat')?.value), lng = Number(rows.find((r) => r.key === 'shop_lng')?.value);
  return rows.length === 2 && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

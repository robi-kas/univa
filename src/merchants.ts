/** Merchants: outside sellers. An ordinary signed-in account becomes one by applying; the shop approves, rejects or suspends. */
import { randomBytes } from 'node:crypto';
import { all, one, run } from './db.ts';

export const MERCHANT_STATUSES = ['pending', 'approved', 'rejected', 'suspended'] as const;
export type MerchantStatus = (typeof MERCHANT_STATUSES)[number];
export type Merchant = {
  id: number; user_id: number; shop_name: string; slug: string; phone: string; city: string; address: string; about: string;
  status: MerchantStatus; commission_bp: number; payout_provider: string; payout_name: string; payout_account: string;
  admin_note: string; created_at: number; decided_at: number; decided_by: number | null; lat: number | null; lng: number | null; delivery_km: number; kind: 'shop' | 'restaurant'; open_from: string; open_to: string; busy: number; prep_min: number;
};
/** The default commission for new merchants, in basis points (1000 = 10%). */
export const DEFAULT_COMMISSION_BP = 1000;

export const merchantOf = (userId: number) => one<Merchant>('SELECT * FROM merchants WHERE user_id = ?', userId);
export const merchantById = (id: number) => one<Merchant>('SELECT * FROM merchants WHERE id = ?', id);
export const merchantNames = async (ids: number[]) =>
  new Map((ids.length ? await all<{ id: number; shop_name: string }>('SELECT id, shop_name FROM merchants WHERE id = ANY(?)', ids) : []).map((m) => [m.id, m.shop_name]));

/** A readable, unique address part for the shop, e.g. "selam-fashion-4k2q". Ethiopic names fall back to "shop". */
export function shopSlug(name: string): string {
  const base = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'shop';
  const tail = randomBytes(3).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, 'x').slice(0, 4);
  return `${base}-${tail}`;
}

/** Suspending a merchant takes all of their products off the shop at once. */
export async function setMerchantStatus(id: number, status: MerchantStatus, by: number, note = '') {
  await run('UPDATE merchants SET status = ?, admin_note = ?, decided_at = ?, decided_by = ? WHERE id = ?', status, note, Date.now(), by, id);
  if (status === 'suspended' || status === 'rejected') await run('UPDATE items SET hidden = 1, updated_at = ? WHERE merchant_id = ?', Date.now(), id);
}

/** Shops the public can see: approved, with at least one product on show. */
export type PublicShop = Pick<Merchant, 'id' | 'shop_name' | 'slug' | 'city' | 'about' | 'lat' | 'lng' | 'delivery_km' | 'kind' | 'open_from' | 'open_to' | 'busy' | 'prep_min'> & { live_n: number; fresh_at: number; fast_n: number };
export const publicShops = (kind: 'shop' | 'restaurant' = 'shop') => all<PublicShop>(
  `SELECT m.id, m.shop_name, m.slug, m.city, m.about, m.lat, m.lng, m.delivery_km, m.kind, m.open_from, m.open_to, m.busy, m.prep_min,
    count(i.id)::int AS live_n, COALESCE(MAX(i.updated_at), 0)::bigint AS fresh_at, count(i.id) FILTER (WHERE i.fasting = 1)::int AS fast_n
   FROM merchants m JOIN items i ON i.merchant_id = m.id AND i.hidden = 0 AND i.review = ''
   WHERE m.status = 'approved' AND m.kind = ? GROUP BY m.id ORDER BY live_n DESC, m.shop_name LIMIT 500`, kind);
export const shopBySlug = (slug: string) => one<Merchant>("SELECT * FROM merchants WHERE slug = ? AND status = 'approved'", slug);

/**
 * "Near me" ranking: closeness matters most (a shop 3 km away scores half of one next door), then how much the shop
 * has on show and how recently it changed. Without the visitor's location, distance counts the same for every shop.
 */
export function rankShops(shops: PublicShop[], at: { lat: number; lng: number } | null, km: (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => number) {
  const now = Date.now();
  return shops.map((s) => {
    const dist = at && s.lat != null && s.lng != null ? km(at, { lat: s.lat, lng: s.lng }) : null;
    const near = dist === null ? 0.5 : 1 / (1 + dist / 3);
    const size = Math.min(1, s.live_n / 20), fresh = s.fresh_at > now - 30 * 86_400_000 ? 1 : 0;
    return { ...s, dist, reaches: dist !== null && dist <= s.delivery_km, score: near * 0.6 + size * 0.25 + fresh * 0.15 };
  }).sort((a, b) => b.score - a.score || a.shop_name.localeCompare(b.shop_name));
}

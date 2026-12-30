/** Merchants: outside sellers. An ordinary signed-in account becomes one by applying; the shop approves, rejects or suspends. */
import { randomBytes } from 'node:crypto';
import { all, one, run } from './db.ts';

export const MERCHANT_STATUSES = ['pending', 'approved', 'rejected', 'suspended'] as const;
export type MerchantStatus = (typeof MERCHANT_STATUSES)[number];
export type Merchant = {
  id: number; user_id: number; shop_name: string; slug: string; phone: string; city: string; address: string; about: string;
  status: MerchantStatus; commission_bp: number; payout_provider: string; payout_name: string; payout_account: string;
  admin_note: string; created_at: number; decided_at: number; decided_by: number | null;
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

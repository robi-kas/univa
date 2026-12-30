/**
 * What UNIVA owes each merchant. The customer pays UNIVA once; each order line of a merchant's product is split on paper:
 * the merchant earns the line price minus commission (the rate saved on the line when the order was placed).
 * Promo and coin discounts and the delivery fee are UNIVA's, so merchants always get their full price minus commission.
 * Earnings are booked in the ledger only when the order is delivered; until then they show as "pending".
 * Ledger rows are never changed (a database trigger refuses): refunds and payouts are new rows.
 */
import { all, one, run, tx } from './db.ts';

export const commissionOf = (gross: number, bp: number) => Math.round((gross * bp) / 10_000);

type BookLine = { id: number; merchant_id: number; price: number; qty: number; commission_bp: number };
const merchantLines = (orderId: number) =>
  all<BookLine>('SELECT id, merchant_id, price, qty, commission_bp FROM order_lines WHERE order_id = ? AND merchant_id IS NOT NULL', orderId);

/** Called inside the transaction that marks an order delivered. Safe to call twice: one sale and one commission row per line. */
export async function bookSales(orderId: number, now = Date.now()) {
  for (const l of await merchantLines(orderId)) {
    const gross = l.price * l.qty, fee = commissionOf(gross, l.commission_bp);
    await run("INSERT INTO ledger (merchant_id, kind, amount, order_id, line_id, created_at) VALUES (?, 'sale', ?, ?, ?, ?) ON CONFLICT DO NOTHING", l.merchant_id, gross, orderId, l.id, now);
    if (fee) await run("INSERT INTO ledger (merchant_id, kind, amount, order_id, line_id, created_at) VALUES (?, 'commission', ?, ?, ?, ?) ON CONFLICT DO NOTHING", l.merchant_id, -fee, orderId, l.id, now);
  }
}
/** A delivered order is refunded: take back what each merchant earned on it, and give back the commission. */
export async function reverseSales(orderId: number, by: number, note: string, now = Date.now()) {
  for (const l of await merchantLines(orderId)) {
    if (!(await one("SELECT 1 FROM ledger WHERE line_id = ? AND kind = 'sale'", l.id))) continue; // never booked: nothing to take back
    const gross = l.price * l.qty, fee = commissionOf(gross, l.commission_bp);
    await run("INSERT INTO ledger (merchant_id, kind, amount, order_id, line_id, note, created_by, created_at) VALUES (?, 'refund', ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING", l.merchant_id, -gross, orderId, l.id, note, by, now);
    if (fee) await run("INSERT INTO ledger (merchant_id, kind, amount, order_id, line_id, note, created_by, created_at) VALUES (?, 'refund_commission', ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING", l.merchant_id, fee, orderId, l.id, note, by, now);
  }
}

/** Paid and confirmed but not yet delivered: what the merchant will earn once these are delivered. */
const PENDING = `SELECT COALESCE(SUM(l.price * l.qty - ROUND(l.price * l.qty * l.commission_bp / 10000.0)), 0)::int AS n
  FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE l.merchant_id = ? AND o.status = 'confirmed' AND o.refunded_at = 0`;
export const balanceOf = async (merchantId: number) => (await one<{ n: number }>('SELECT COALESCE(SUM(amount), 0)::int AS n FROM ledger WHERE merchant_id = ?', merchantId))?.n ?? 0;
export const pendingOf = async (merchantId: number) => (await one<{ n: number }>(PENDING, merchantId))?.n ?? 0;

export type Balance = { id: number; shop_name: string; status: string; payout_provider: string; payout_name: string; payout_account: string; balance: number; pending: number; paid: number; last_paid: number };
export const balances = () => all<Balance>(
  `SELECT m.id, m.shop_name, m.status, m.payout_provider, m.payout_name, m.payout_account,
    COALESCE((SELECT SUM(amount) FROM ledger g WHERE g.merchant_id = m.id), 0)::int AS balance,
    COALESCE((SELECT SUM(l.price * l.qty - ROUND(l.price * l.qty * l.commission_bp / 10000.0)) FROM order_lines l JOIN orders o ON o.id = l.order_id
      WHERE l.merchant_id = m.id AND o.status = 'confirmed' AND o.refunded_at = 0), 0)::int AS pending,
    COALESCE((SELECT SUM(amount) FROM payouts p WHERE p.merchant_id = m.id), 0)::int AS paid,
    COALESCE((SELECT MAX(created_at) FROM payouts p WHERE p.merchant_id = m.id), 0)::bigint AS last_paid
   FROM merchants m WHERE m.status IN ('approved', 'suspended') OR EXISTS (SELECT 1 FROM ledger g WHERE g.merchant_id = m.id)
   ORDER BY balance DESC, m.shop_name`);

/** Finance sent money to a merchant. Never more than they are owed; two payouts at once cannot both pass. */
export async function recordPayout(merchantId: number, amount: number, reference: string, by: number): Promise<'ok' | 'over' | 'gone' | 'noaccount'> {
  return tx(async () => {
    const m = await one<{ payout_provider: string; payout_name: string; payout_account: string }>('SELECT payout_provider, payout_name, payout_account FROM merchants WHERE id = ? FOR UPDATE', merchantId);
    if (!m) return 'gone';
    if (!m.payout_provider || !m.payout_account) return 'noaccount';
    if (amount > (await balanceOf(merchantId))) return 'over';
    const now = Date.now();
    const p = (await one<{ id: number }>('INSERT INTO payouts (merchant_id, amount, provider, account_name, account_last4, reference, created_by, created_at) VALUES (?,?,?,?,?,?,?,?) RETURNING id',
      merchantId, amount, m.payout_provider, m.payout_name, m.payout_account.slice(-4), reference, by, now))!;
    await run("INSERT INTO ledger (merchant_id, kind, amount, payout_id, note, created_by, created_at) VALUES (?, 'payout', ?, ?, ?, ?, ?)", merchantId, -amount, p.id, reference, by, now);
    return 'ok';
  });
}

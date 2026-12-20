/** Checks sent payments with the selected bank/wallet (telebirr, CBE, BoA, Awash, Dashen, Ebirr, Amhara, ZamZam, Abay). */
import { paymentAccountById, verifyBankReceipt, type ProviderId } from './banks.ts';
import { one, run } from './db.ts';
import { notify, tellCustomers } from './notify.ts';
import { moveOrder, sameTxn, type Order } from './orders.ts';
import { onOrderConfirmedRewards } from './rewards.ts';
import { settings } from './shop.ts';
import { NoReceipt, type Receipt, type Why } from './telebirr.ts';

const MIN = 60_000, GAP = Number(process.env.TELEBIRR_GAP ?? 1500); // telebirr slows down those who ask too quickly
/** Minutes until the next try. After the last one only a person can settle it. */
const AGAIN: Partial<Record<Why, number[]>> = { unreachable: [0.5, 1, 2, 5, 10, 20, 30, 60, 60, 120, 240, 480], notfound: [1, 3, 10, 30, 120], unreadable: [5, 60], status: [2, 10, 60] };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pending(o: Order, why: Why, r?: Receipt) {
  const wait = AGAIN[why]?.[o.check_n], now = Date.now();
  // The customer hears it once. The shop hears it again only when the reason changes. An answer about an older number is dropped.
  await run(`UPDATE orders SET check_state = 'pending', check_why = ?1, check_note = ?2, check_at = ?3, check_n = check_n + 1,
    notified = CASE WHEN check_why = ?1 THEN notified ELSE 0 END, tg_due = CASE WHEN check_n = 0 THEN 1 ELSE tg_due END, told = CASE WHEN check_n = 0 THEN '' ELSE told END, updated_at = ?4
    WHERE id = ?5 AND status = 'new' AND proof_at = ?6 AND txn = ?7`, why, r ? JSON.stringify({ cents: r.cents, to: r.to.slice(0, 80), account: r.account.slice(0, 30), payer: r.payer.slice(0, 30), at: r.paidAt }) : '', wait ? now + wait * MIN : 0, now, o.id, o.proof_at, o.txn);
}
async function check(o: Order) {
  const s = await settings();
  if ((await one('SELECT 1 FROM used_txns WHERE txn = ?', o.txn)) || (await sameTxn(o)).length) return pending(o, 'used');
  const bank = o.bank_id ? await paymentAccountById(o.bank_id) : undefined;
  const provider = (bank?.provider ?? o.provider ?? 'telebirr') as ProviderId;
  if (bank && !bank.auto_verify) return pending(o, 'unreadable');
  let r: Receipt, why: Why | null;
  try {
    const out = await verifyBankReceipt(provider, o.txn!, {
      accountName: bank?.account_name || s.telebirrName || '',
      accountNumber: bank?.account_number || '',
      phone: bank?.phone_or_merchant || s.telebirr || '',
      digits8: bank?.digits_8 || (bank?.account_number || '').replace(/\D/g, '').slice(-8),
      birr: o.total,
      since: o.created_at,
    });
    r = out.receipt;
    why = out.why;
  } catch (e) {
    if (!(e instanceof NoReceipt)) throw e;
    return pending(o, e.why);
  }
  if (why) return pending(o, why, r);
  if ((await sameTxn(o)).length) return pending(o, 'used', r); // sent on another order while bank was answering
  const done = await moveOrder(o, 'new', 'confirmed', true);
  if (done === 'ok') await onOrderConfirmedRewards(o).catch(() => {});
  if (done === 'short' || done === 'used') await pending(o, done, r);
}

let running: Promise<void> | null = null;
async function work() {
  for (;;) {
    const o = await one<Order>("SELECT * FROM orders WHERE status = 'new' AND proof_at IS NOT NULL AND check_at > 0 AND check_at <= ? ORDER BY check_state = 'waiting' DESC, check_at LIMIT 1", Date.now());
    if (!o) return;
    // Moved on first, so an unexpected error cannot make it ask in a tight loop.
    await run('UPDATE orders SET check_at = ? WHERE id = ?', Date.now() + 5 * MIN, o.id);
    try { await check(o); } catch (e) { console.error(new Date().toISOString(), 'payment check failed', e); await pending(o, 'unreachable'); }
    void notify(); void tellCustomers();
    if (await one("SELECT 1 FROM orders WHERE status = 'new' AND check_at > 0 AND check_at <= ? LIMIT 1", Date.now())) await sleep(GAP);
  }
}
/** One at a time. Waits for the answer for a few seconds at most; the check goes on after that. */
export function checkPayments(wait = 8000): Promise<unknown> {
  running ??= work().catch((e) => console.error(new Date().toISOString(), 'payment check failed', e)).finally(() => { running = null; });
  return Promise.race([running, sleep(wait)]);
}
export function startChecks() {
  void checkPayments(0);
  setInterval(() => void checkPayments(0), Number(process.env.NOTIFY_EVERY ?? 10_000)).unref();
}

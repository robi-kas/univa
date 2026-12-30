/**
 * UNIVA Food. A restaurant is a merchant of kind 'restaurant'. Its menu items use the (inactive) 'food' category.
 * Once a food order is paid, the kitchen has KITCHEN_MIN minutes to accept it on Telegram or in the seller portal;
 * if nobody does, the shop's admin chat is alerted to call them. Rejected orders are flagged for a refund.
 */
import { config } from './config.ts';
import { all, one, run } from './db.ts';
import { t, type Lang } from './i18n.ts';
import { escTg, readLink, sendTgHtml, telegram } from './notify.ts';

export const FOOD = 'food';
/** How long a paid food order may wait for the kitchen, and how long a customer has to pay one. */
export const KITCHEN_MIN = 5, FOOD_HOLD_MIN = 15;
export type Kitchen = '' | 'waiting' | 'accepted' | 'rejected' | 'ready';

const hm = (s: string) => { const m = /^(\d{2}):(\d{2})$/.exec(s); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };
export const validHm = (s: string) => hm(s) >= 0 && hm(s) < 24 * 60;
/** Open right now, in Addis Ababa time; hours may run past midnight (e.g. 18:00 to 02:00). */
export function isOpen(r: { open_from: string; open_to: string; busy: number }, now = Date.now()) {
  if (r.busy) return false;
  const d = new Date(now + 3 * 3_600_000), mins = d.getUTCHours() * 60 + d.getUTCMinutes(), from = hm(r.open_from), to = hm(r.open_to);
  if (from < 0 || to < 0 || from === to) return false;
  return from < to ? mins >= from && mins < to : mins >= from || mins < to;
}

type Owner = { order_id: number; merchant_id: number; shop_name: string; tg_chat: number | null; lang: Lang };
/** The restaurant behind a food order (every line of a food order belongs to one restaurant). */
const ownerOf = (orderId: number) => one<Owner>(
  `SELECT o.id AS order_id, m.id AS merchant_id, m.shop_name, u.tg_chat, o.lang FROM orders o
   JOIN order_lines l ON l.order_id = o.id JOIN merchants m ON m.id = l.merchant_id JOIN users u ON u.id = m.user_id
   WHERE o.id = ? AND o.food = 1 LIMIT 1`, orderId);

const NEXT: Record<'accept' | 'reject' | 'ready', { from: Kitchen[]; to: Kitchen }> = {
  accept: { from: ['waiting'], to: 'accepted' }, reject: { from: ['waiting'], to: 'rejected' }, ready: { from: ['accepted'], to: 'ready' },
};
/** A kitchen step, only by the restaurant that owns the order, only from the right state, only while the order is paid. */
export async function kitchenStep(orderId: number, merchantId: number, act: keyof typeof NEXT): Promise<boolean> {
  const own = await ownerOf(orderId);
  if (!own || own.merchant_id !== merchantId) return false;
  const step = NEXT[act];
  const ok = (await run(`UPDATE orders SET kitchen = ?, kitchen_at = ?, updated_at = ? WHERE id = ? AND food = 1 AND status = 'confirmed' AND kitchen = ANY(?)`,
    step.to, Date.now(), Date.now(), orderId, step.from)).changes > 0;
  if (ok) void tellKitchenNews(orderId, step.to).catch(() => {});
  return ok;
}
/** The customer hears what the kitchen did (if they connected Telegram); when the food is ready, so does the rider. */
async function tellKitchenNews(orderId: number, state: Kitchen) {
  const link = readLink();
  if (!link) return;
  const o = await one<{ pid: string; lang: Lang; tg_chat: number | null; rider_chat: number | null; shop: string }>(
    `SELECT o.pid, o.lang, o.tg_chat, ru.tg_chat AS rider_chat, (SELECT m.shop_name FROM order_lines l JOIN merchants m ON m.id = l.merchant_id WHERE l.order_id = o.id LIMIT 1) AS shop
     FROM orders o LEFT JOIN riders r ON r.id = o.rider_id LEFT JOIN users ru ON ru.id = r.user_id WHERE o.id = ?`, orderId);
  if (!o) return;
  const url = `${config.origin}${o.lang === 'am' ? '/am' : ''}/order/${o.pid}`;
  if (o.tg_chat) await sendTgHtml(link.token, o.tg_chat, `🍽 <b>${escTg(t(o.lang, `ordKit_${state}` as never))}</b>\n${escTg(t(o.lang, 'orderNo', { n: orderId }))} · <a href="${escTg(url)}">${escTg(t(o.lang, 'seeOrder'))}</a>`).catch(() => {});
  if (state === 'ready' && o.rider_chat) await sendTgHtml(link.token, o.rider_chat, `🛵 <b>${escTg(t(o.lang, 'kitTgRiderGo', { n: orderId, shop: o.shop }))}</b>`, { reply_markup: { inline_keyboard: [[{ text: t(o.lang, 'rdTgOpen'), url: `${config.origin}/rider` }]] } }).catch(() => {});
}

const buttons = (id: number, lang: Lang) => ({ inline_keyboard: [[
  { text: `✅ ${t(lang, 'kitAccept')}`, callback_data: `k:${id}:accept` }, { text: `✖️ ${t(lang, 'kitReject')}`, callback_data: `k:${id}:reject` },
]] });

/** Runs with the notifier: tells kitchens about new paid orders, and the shop about kitchens that do not answer. */
export async function kitchenTick() {
  const link = readLink();
  for (const o of await all<{ id: number; lang: Lang; n: number; total: number }>(
    "SELECT o.id, o.lang, (SELECT COALESCE(SUM(qty), 0) FROM order_lines l WHERE l.order_id = o.id)::int AS n, o.total FROM orders o WHERE o.food = 1 AND o.status = 'confirmed' AND o.kitchen = 'waiting' AND o.kitchen_told = 0 LIMIT 50")) {
    await run('UPDATE orders SET kitchen_told = 1 WHERE id = ?', o.id); // once, even if Telegram is down: the portal shows it too
    const own = await ownerOf(o.id);
    if (!link || !own?.tg_chat) continue;
    const lines = await all<{ title: string; size: string; qty: number }>('SELECT title, size, qty FROM order_lines WHERE order_id = ?', o.id);
    const text = `🍽 <b>${escTg(t(own.lang, 'kitTgNew', { n: o.id }))}</b>\n<blockquote>${lines.map((l) => `${l.qty}× ${escTg(l.title)} (${escTg(l.size)})`).join('\n')}</blockquote>\n${escTg(t(own.lang, 'kitTgAnswer', { n: KITCHEN_MIN }))}`;
    await sendTgHtml(link.token, own.tg_chat, text, { reply_markup: buttons(o.id, own.lang) }).catch(() => {});
  }
  for (const o of await all<{ id: number }>("SELECT id FROM orders WHERE food = 1 AND status = 'confirmed' AND kitchen = 'waiting' AND kitchen_due < ? AND kitchen_alerted = 0 LIMIT 50", Date.now())) {
    await run('UPDATE orders SET kitchen_alerted = 1 WHERE id = ?', o.id);
    const own = await ownerOf(o.id);
    if (link) await sendTgHtml(link.token, link.chat, `⏰ <b>${escTg(t('en', 'kitTgLate', { n: o.id, shop: own?.shop_name ?? '?' }))}</b>\n${config.origin}/owner/dispatch`).catch(() => {});
  }
}

type Callback = { id: string; from?: { id: number }; data?: string };
/** A button tapped under a kitchen message. It counts only from the restaurant owner's own Telegram chat. */
export async function onKitchenButton(token: string, q: Callback) {
  const m = /^k:(\d+):(accept|reject|ready)$/.exec(q.data ?? '');
  let answer = '';
  if (m && q.from) {
    const r = await one<{ merchant_id: number }>(
      `SELECT m.id AS merchant_id FROM orders o JOIN order_lines l ON l.order_id = o.id JOIN merchants m ON m.id = l.merchant_id JOIN users u ON u.id = m.user_id
       WHERE o.id = ? AND u.tg_chat = ? LIMIT 1`, Number(m[1]), q.from.id);
    const ok = r ? await kitchenStep(Number(m[1]), r.merchant_id, m[2] as 'accept' | 'reject' | 'ready') : false;
    answer = ok ? t('en', m[2] === 'accept' ? 'kitTgAccepted' : m[2] === 'reject' ? 'kitTgRejected' : 'kitTgReady') : t('en', 'kitTgStale');
    if (ok && m[2] === 'accept') await sendTgHtml(token, q.from.id, `👨‍🍳 ${escTg(t('en', 'kitTgCook', { n: Number(m[1]) }))}`, { reply_markup: { inline_keyboard: [[{ text: `🛵 ${t('en', 'kitReady')}`, callback_data: `k:${m[1]}:ready` }]] } }).catch(() => {});
  }
  await telegram(token, 'answerCallbackQuery', { callback_query_id: q.id, text: answer.slice(0, 190) }).catch(() => {});
}

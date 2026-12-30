import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { config } from './config.ts';
import { providerInfo } from './banks.ts';
import { all, one, run } from './db.ts';
import { dayText, href, money, num, sizeName, t, type Key } from './i18n.ts';
import { linesOf, linesOfAll, orderBy, sweepHolds, type Line, type Order } from './orders.ts';
import { qualifyReferral } from './rewards.ts';
import { HOUR, allow } from './security.ts';
import { localPhone, settings, type Settings } from './shop.ts';
import { MailError, readMail, sendMail, type MailLink } from './mail.ts';
import { WaError, readWa, sendWa, type WaLink } from './whatsapp.ts';
import { html } from 'hono/html';
import { kitchenTick, onKitchenButton } from './food.ts';

/** Tells the shop about new orders, and customers about theirs, on Telegram. The token is a secret: it is never logged and never shown on a page. */
export type Link = { token: string; chat: number; bot: string; since: number };
const file = `${config.dataDir}/telegram.json`;
const API = process.env.TELEGRAM_API ?? 'https://api.telegram.org';

export function readLink(): Link | null {
  try { return JSON.parse(readFileSync(file, 'utf8')) as Link; } catch { /* fall through to env */ }
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const chat = Number(process.env.TELEGRAM_CHAT_ID || 0);
  if (token && Number.isFinite(chat) && chat !== 0) {
    return { token, chat, bot: (process.env.TELEGRAM_BOT_NAME ?? '').trim().replace(/^@/, ''), since: Number(process.env.TELEGRAM_SINCE ?? 0) || 0 };
  }
  return null;
}
export const saveLink = (l: Link) => { rmSync(file, { force: true }); writeFileSync(file, JSON.stringify(l), { mode: 0o600 }); };
export const dropLink = () => rmSync(file, { force: true });

export class TelegramError extends Error {
  wait: number; status: number;
  constructor(message: string, wait: number, status = 0) { super(message); this.wait = wait; this.status = status; }
}
export async function telegram<T>(token: string, method: string, body: object = {}, seconds = 10): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${API}/bot${token}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(seconds * 1000) });
  } catch { throw new TelegramError('Telegram could not be reached', 30); }
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; result?: T; description?: string; parameters?: { retry_after?: number } };
  if (j.ok) return j.result as T;
  // 401 and 403 mean a revoked token or a blocked bot. Asking again every few seconds would not help.
  throw new TelegramError(`Telegram said ${r.status}: ${String(j.description ?? '').slice(0, 120)}`, j.parameters?.retry_after ?? (r.status === 409 ? 10 : r.status < 500 ? 600 : 30), r.status);
}

export const escTg = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
/** Owner's Telegram Premium custom emoji IDs (shared by message <tg-emoji> tags and button icon_custom_emoji_id). */
export const TG_EMOJI_ID = {
  bag: '5377660214096974712',
  pickup: '5278702045883292456',
  ok: '5398001711786762757',
  warn: '5447644880824181073',
  pending: '5039665997506675838',
  wait: '5386367538735104399',
  done: '5039529134078821602',
  cancel: '5210952531676504517',
  info: '5334544901428229844',
  money: '5224257782013769471',
  moneyAdmin: '5039789890133296083',
  delivery: '5316848390628187649',
  truck: '5370610519201830185',
  receipt: '5444856076954520455',
  pin: '5391032818111363540',
  clock: '5388689007213293945',
  cal: '5413879192267805083',
  phone: '5436206493856707442',
  link: '5271604874419647061',
  wave: '5343984088493599366',
  lock: '5389073544225234387',
  reset: '5296369303661067030',
} as const;
const ce = (id: string, fallback: string) => `<tg-emoji emoji-id="${id}">${fallback}</tg-emoji>`;
/** Owner's Telegram Premium custom emoji map (with exact registered fallback emojis). */
export const TG_EMOJI = {
  bag: ce(TG_EMOJI_ID.bag, '🛍'),
  pickup: ce(TG_EMOJI_ID.pickup, '🛍'),
  ok: ce(TG_EMOJI_ID.ok, '✅'),
  warn: ce(TG_EMOJI_ID.warn, '⚠️'),
  pending: ce(TG_EMOJI_ID.pending, '⚠️'),
  wait: ce(TG_EMOJI_ID.wait, '⌛'),
  done: ce(TG_EMOJI_ID.done, '🎉'),
  cancel: ce(TG_EMOJI_ID.cancel, '❌'),
  info: ce(TG_EMOJI_ID.info, 'ℹ️'),
  money: ce(TG_EMOJI_ID.money, '💰'),
  moneyAdmin: ce(TG_EMOJI_ID.moneyAdmin, '💰'),
  delivery: ce(TG_EMOJI_ID.delivery, '🚴‍♂️'),
  truck: ce(TG_EMOJI_ID.truck, '🚚'),
  receipt: ce(TG_EMOJI_ID.receipt, '🧾'),
  pin: ce(TG_EMOJI_ID.pin, '📍'),
  clock: ce(TG_EMOJI_ID.clock, '🕒'),
  cal: ce(TG_EMOJI_ID.cal, '🗓'),
  phone: ce(TG_EMOJI_ID.phone, '📞'),
  link: ce(TG_EMOJI_ID.link, '🔗'),
  wave: ce(TG_EMOJI_ID.wave, '👋'),
  lock: ce(TG_EMOJI_ID.lock, '🔒'),
  reset: ce(TG_EMOJI_ID.reset, '🔒'),
} as const;
const stripTgHtml = (s: string) => s.replace(/<[^>]+>/g, '').replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
const stripBtnExtras = (extra: Record<string, unknown>): Record<string, unknown> => {
  const rm = extra.reply_markup as Record<string, unknown> | undefined;
  if (!rm) return extra;
  const cleanBtn = (b: Record<string, unknown>) => {
    const { icon_custom_emoji_id: _i, style: _s, ...rest } = b;
    return rest;
  };
  const next: Record<string, unknown> = { ...rm };
  if (Array.isArray(rm.inline_keyboard)) next.inline_keyboard = rm.inline_keyboard.map((row) => (Array.isArray(row) ? row.map((b) => cleanBtn(b as Record<string, unknown>)) : row));
  if (Array.isArray(rm.keyboard)) next.keyboard = rm.keyboard.map((row) => (Array.isArray(row) ? row.map((b) => cleanBtn(b as Record<string, unknown>)) : row));
  return { ...extra, reply_markup: next };
};
const tgLinkCard = (rawUrl: string, label: string) => {
  const u = escTg(rawUrl);
  return `<blockquote>${TG_EMOJI.link} <a href="${u}"><b>${escTg(label)}</b></a>\n<code>${u}</code></blockquote>`;
};
/** Sends an HTML Telegram message (supports custom emojis, quotes, and styled buttons), falling back safely if Telegram rejects markup or button extras. */
export async function sendTgHtml(token: string, chatId: number, htmlText: string, extra: object = {}): Promise<void> {
  const ex = extra as Record<string, unknown>;
  try {
    await telegram(token, 'sendMessage', { chat_id: chatId, text: htmlText, parse_mode: 'HTML', ...ex });
  } catch (e) {
    if (e instanceof TelegramError && e.status === 400) {
      const noBtn = stripBtnExtras(ex);
      const changedBtn = JSON.stringify(noBtn) !== JSON.stringify(ex);
      if (changedBtn && /icon|button|style|reply_markup|keyboard|emoji/i.test(e.message)) {
        try {
          await telegram(token, 'sendMessage', { chat_id: chatId, text: htmlText, parse_mode: 'HTML', ...noBtn });
          return;
        } catch (e2) {
          if (e2 instanceof TelegramError && e2.status === 400 && /parse|entit|emoji|markup|tag/i.test(e2.message)) {
            await telegram(token, 'sendMessage', { chat_id: chatId, text: stripTgHtml(htmlText), ...noBtn });
            return;
          }
          throw e2;
        }
      }
      if (/parse|entit|emoji|markup|tag/i.test(e.message)) {
        await telegram(token, 'sendMessage', { chat_id: chatId, text: stripTgHtml(htmlText), ...noBtn });
        return;
      }
    }
    throw e;
  }
}

/** No name, phone, address or note: those stay on our own site. Dynamic text is HTML-escaped. */
function text(orders: Order[], lines: Map<number, Line[]>): string {
  const linkCard = tgLinkCard(`${config.origin}/owner`, 'Open Admin Console');
  const bad = orders.filter((o) => o.status === 'new').length;
  const paid = orders.length - bad;
  if (orders.length > 3) {
    return `${TG_EMOJI.bag} <b>UNIVA · Order Summary</b>\n<blockquote>${TG_EMOJI.ok} <b>${paid} paid</b> orders ready\n${TG_EMOJI.warn} <b>${bad} pending</b> payments to check\n${TG_EMOJI.ok} <b>${paid} የተከፈሉ</b> · ${TG_EMOJI.pending} <b>${bad} የሚታዩ</b> ክፍያዎች</blockquote>\n\n${linkCard}`;
  }
  return orders.map((o) => {
    const bankName = providerInfo(o.provider).name;
    const bank = escTg(bankName);
    const head = o.status === 'new'
      ? `${TG_EMOJI.pending} <b>PENDING · Order <code>#${o.id}</code></b> / ያልተረጋገጠ ክፍያ${o.check_why ? `\n<blockquote>${TG_EMOJI.info} ${escTg(t('en', `why_${o.check_why}`, { bank: bankName }))}\n${TG_EMOJI.info} ${escTg(t('am', `why_${o.check_why}`, { bank: bankName }))}</blockquote>` : ''}`
      : `${TG_EMOJI.ok} <b>PAID · Order <code>#${o.id}</code></b> · ${bank} / ተከፍሏል`;
    const items = lines.get(o.id)!.map((l) => `• <b>${l.qty}×</b> ${escTg(l.title)} <i>(${escTg(l.size)})</i>`).join('\n');
    const ship = o.method === 'delivery' ? `${TG_EMOJI.delivery} <b>Delivery</b>` : `${TG_EMOJI.pickup} <b>Pickup</b>`;
    const ref = o.txn ? `<code>${escTg(o.txn)}</code>` : '—';
    const ticket = o.ticket_code ? `\n${TG_EMOJI.receipt} <b>Ticket:</b> <code>${escTg(o.ticket_code)}</code>` : '';
    return `${head}\n<blockquote>${items}</blockquote>\n${TG_EMOJI.moneyAdmin} <b>Total: ETB ${num(o.total)}</b>  ·  ${ship}\n${TG_EMOJI.receipt} <b>${bank} Ref:</b> ${ref}${ticket}`;
  }).join('\n\n') + `\n\n${linkCard}`;
}

let busy = false, pause = 0;
export let lastError = '';
type TgBtnStyle = 'primary' | 'success' | 'danger';
type MiniBtn = { text: string; path: string; icon?: keyof typeof TG_EMOJI_ID; style?: TgBtnStyle };
const webAppOrigin = () => (config.origin.startsWith('https://') ? config.origin : '');
const webAppBtn = (b: MiniBtn) => {
  const base = webAppOrigin();
  const url = `${base || config.origin}${b.path}`;
  return {
    text: b.text,
    ...(base ? { web_app: { url } } : { url }),
    ...(b.icon ? { icon_custom_emoji_id: TG_EMOJI_ID[b.icon] } : {}),
    ...(b.style ? { style: b.style } : {}),
  };
};
const miniAppKeyboard = (rows: MiniBtn[][]) =>
  rows.length ? { inline_keyboard: rows.map((row) => row.map((b) => webAppBtn(b))) } : undefined;

/** Configures Telegram's bot menu button & slash commands (Mini App launch inside Telegram). */
export async function syncMiniAppMenu(l: Link): Promise<void> {
  const base = webAppOrigin();
  if (!base) return;
  await telegram(l.token, 'setMyCommands', {
    commands: [
      { command: 'start', description: 'Open UNIVA Mini App' },
      { command: 'shop', description: 'Browse products' },
      { command: 'orders', description: 'Track my orders' },
      { command: 'rewards', description: 'Coins & invites' },
      { command: 'admin', description: 'Admin console (staff)' },
    ],
  }).catch(() => {});
  await telegram(l.token, 'setChatMenuButton', {
    menu_button: { type: 'web_app', text: 'Open Shop', web_app: { url: `${base}/shop` } },
  }).catch(() => {});
  await telegram(l.token, 'setChatMenuButton', {
    chat_id: l.chat,
    menu_button: { type: 'web_app', text: 'Admin Orders', web_app: { url: `${base}/owner` } },
  }).catch(() => {});
}

/** Sends what has not been sent yet. An order is marked only after Telegram accepts it, so a failure is tried again. */
export async function notify(): Promise<void> {
  const l = readLink(), now = Date.now();
  if (!l || busy || now < pause) return;
  busy = true;
  try {
    const orders = await all<Order>("SELECT * FROM orders WHERE notified = 0 AND status IN ('new', 'confirmed') AND check_state <> 'waiting' AND proof_at > ? ORDER BY id LIMIT 50", Math.max(l.since, now - 24 * 3_600_000));
    if (!orders.length) return;
    await sendTgHtml(l.token, l.chat, text(orders, await linesOfAll(orders.map((o) => o.id))), {
      link_preview_options: { is_disabled: true },
      ...(webAppOrigin() ? { reply_markup: miniAppKeyboard([[{ text: 'Open Admin Orders', path: '/owner', icon: 'receipt', style: 'primary' }, { text: 'Open Shop', path: '/shop', icon: 'bag', style: 'success' }]]) } : {}),
    });
    for (const o of orders) await run('UPDATE orders SET notified = 1 WHERE id = ? AND status = ? AND check_why = ?', o.id, o.status, o.check_why); // newer news is sent next
    lastError = '';
  } catch (e) {
    const wait = e instanceof TelegramError ? e.wait : 60;
    lastError = e instanceof TelegramError ? e.message : 'Unexpected error';
    pause = Date.now() + wait * 1000;
    console.error(new Date().toISOString(), 'order message not sent:', lastError);
  } finally { busy = false; }
}

/** What the customer reads, in their language. Also used for the ready-written WhatsApp message. */
export const stateKey = (o: Order): Key => (o.status === 'new' ? (o.proof_at ? (o.check_state === 'pending' ? 'os_pending' : 'os_checking') : o.refused ? 'os_refused' : 'os_unpaid') : `os_${o.status}`);
/** Where and when. Only for a confirmed order: before that, what a stranger typed as an address is not repeated in a message. */
const statusEmoji = (o: Order) => (o.status === 'confirmed' ? '✅' : o.status === 'done' ? '🎉' : o.status === 'cancelled' ? '❌' : o.proof_at ? (o.check_state === 'pending' ? '⚠️' : '⏳') : o.refused ? '⚠️' : '⏳');
export function handover(o: Order, s: Settings): string[] {
  if (o.status !== 'confirmed') return [];
  const l = o.lang, where = l === 'am' ? s.addressAm || s.address : s.address, hours = l === 'am' ? s.hoursAm || s.hours : s.hours;
  const cleanTime = o.deliver_time && !/^(n\/?a|none|-+)$/i.test(o.deliver_time.trim()) ? o.deliver_time.trim() : '';
  const when = o.deliver_on ? [dayText(l, o.deliver_on), cleanTime].filter(Boolean).join(', ') : '';
  return o.method === 'delivery' ? [`📍 ${t(l, 'toAddress')}: ${o.address}`, when ? `📅 ${t(l, 'toDay')}: ${when}` : `📅 ${t(l, 'toDayLater')}`]
    : [...(where ? [`📍 ${t(l, 'pickAt')}: ${where}`] : []), ...(hours ? [`🕒 ${t(l, 'pickHours')}: ${hours}`] : []), ...(when ? [`📅 ${t(l, 'pickDay')}: ${when}`] : [])];
}
export function orderText(o: Order, lines: Line[], s: Settings): string {
  const l = o.lang;
  return [
    `🛍️ ${l === 'am' ? config.nameAm : config.name}: ${t(l, 'orderNo', { n: o.id })}`,
    `${statusEmoji(o)} ${t(l, stateKey(o))}`,
    '',
    ...lines.map((x) => `• ${x.qty} × ${x.title}, ${sizeName(l, x.size)}: ${money(l, x.price * x.qty)}`),
    `💰 ${t(l, 'total')}: ${money(l, o.total)}`,
    '',
    `${o.method === 'delivery' ? '🚚' : '🏬'} ${t(l, `m_${o.method}`)}`,
    ...handover(o, s),
    ...(s.phone ? [`📞 ${localPhone(s.phone)}`] : []),
    '',
    `🔗 ${config.origin + href(l, `/order/${o.pid}`)}`,
  ].join('\n');
}
function orderHtml(o: Order, lines: Line[], s: Settings): string {
  const l = o.lang, cell = 'padding:8px 0;border-bottom:1px solid #e3dee0', link = config.origin + href(l, `/order/${o.pid}`);
  return String(html`<!doctype html><html lang="${l}"><body style="margin:0;padding:24px;background:#f0eef0;font-family:Arial,sans-serif;color:#1c1518"><div style="max-width:520px;margin:auto;padding:28px;background:#fff;border-radius:14px">
<p style="margin:0 0 4px;color:#655c60">${l === 'am' ? config.nameAm : config.name}, ${t(l, 'orderNo', { n: o.id })}</p><h1 style="margin:0 0 18px;font-size:24px">${t(l, stateKey(o))}</h1>
<table role="presentation" width="100%" style="border-collapse:collapse">${lines.map((x) => html`<tr><td style="${cell}">${x.qty} × ${x.title}, ${sizeName(l, x.size)}</td><td align="right" style="${cell}">${money(l, x.price * x.qty)}</td></tr>`)}<tr><td style="padding:10px 0"><b>${t(l, 'total')}</b></td><td align="right"><b>${money(l, o.total)}</b></td></tr></table>
<p style="margin:16px 0 4px"><b>${t(l, `m_${o.method}`)}</b></p>${handover(o, s).map((x) => html`<p style="margin:4px 0">${x}</p>`)}${s.phone ? html`<p style="margin:4px 0">${localPhone(s.phone)}</p>` : ''}
<p style="margin:22px 0 0"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:99px;background:#7b1733;color:#fff;text-decoration:none">${t(l, 'seeOrder')}</a></p></div></body></html>`);
}

type Way = 'telegram' | 'whatsapp' | 'email';
/** Problems with the shop's own accounts, shown under Settings. */
export const wayError: Record<Way, string> = { telegram: '', whatsapp: '', email: '' };
const paused: Record<Way, number> = { telegram: 0, whatsapp: 0, email: 0 };
/** The customer's own chat first, email when that is not possible. */
function ways(o: Order, tg: Link | null, wa: WaLink | null, mail: MailLink | null): Way[] {
  const w: Way[] = [];
  if (tg && o.tg_chat !== null) w.push('telegram');
  if (wa && o.contact === 'whatsapp' && o.reach && o.updated_at > wa.since) w.push('whatsapp');
  if (mail && o.email && o.updated_at > mail.since) w.push('email');
  return w;
}
const statusCustomEmoji = (o: Order) => (o.status === 'confirmed' ? TG_EMOJI.ok : o.status === 'done' ? TG_EMOJI.done : o.status === 'cancelled' ? TG_EMOJI.cancel : o.proof_at ? (o.check_state === 'pending' ? TG_EMOJI.pending : TG_EMOJI.wait) : o.refused ? TG_EMOJI.pending : TG_EMOJI.wait);
export function orderTextTg(o: Order, lines: Line[], s: Settings): string {
  const l = o.lang;
  const where = l === 'am' ? s.addressAm || s.address : s.address;
  const hours = l === 'am' ? s.hoursAm || s.hours : s.hours;
  const cleanTime = o.deliver_time && !/^(n\/?a|none|-+)$/i.test(o.deliver_time.trim()) ? o.deliver_time.trim() : '';
  const when = o.deliver_on ? [dayText(l, o.deliver_on), cleanTime].filter(Boolean).join(', ') : '';
  const handLines = o.status !== 'confirmed' ? [] : o.method === 'delivery'
    ? [`${TG_EMOJI.pin} <b>${escTg(t(l, 'toAddress'))}:</b> ${escTg(o.address)}`, when ? `${TG_EMOJI.cal} <b>${escTg(t(l, 'toDay'))}:</b> ${escTg(when)}` : `${TG_EMOJI.cal} ${escTg(t(l, 'toDayLater'))}`]
    : [...(where ? [`${TG_EMOJI.pin} <b>${escTg(t(l, 'pickAt'))}:</b> ${escTg(where)}`] : []), ...(hours ? [`${TG_EMOJI.clock} <b>${escTg(t(l, 'pickHours'))}:</b> ${escTg(hours)}`] : []), ...(when ? [`${TG_EMOJI.cal} <b>${escTg(t(l, 'pickDay'))}:</b> ${escTg(when)}`] : [])];
  const itemRows = lines.map((x) => `• <b>${x.qty}×</b> ${escTg(x.title)} <i>(${escTg(sizeName(l, x.size))})</i> — <b>${escTg(money(l, x.price * x.qty))}</b>`);
  const shipBlock = [
    `${o.method === 'delivery' ? TG_EMOJI.delivery : TG_EMOJI.pickup} <b>${escTg(t(l, `m_${o.method}`))}</b>`,
    ...handLines,
    ...(s.phone ? [`${TG_EMOJI.phone} <code>${escTg(localPhone(s.phone))}</code>`] : []),
  ].join('\n');
  const orderUrl = config.origin + href(l, `/order/${o.pid}`);
  return [
    `${TG_EMOJI.bag} <b>${escTg(l === 'am' ? config.nameAm : config.name)} · <code>#${o.id}</code></b>`,
    `${statusCustomEmoji(o)} <b>${escTg(t(l, stateKey(o)))}</b>`,
    ...(o.ticket_code ? [`${TG_EMOJI.receipt} <b>${l === 'am' ? 'ቲኬት' : 'Ticket'}:</b> <code>${escTg(o.ticket_code)}</code>`] : []),
    '',
    `<blockquote>${itemRows.join('\n')}\n${TG_EMOJI.money} <b>${escTg(t(l, 'total'))}: ${escTg(money(l, o.total))}</b></blockquote>`,
    '',
    `<blockquote>${shipBlock}</blockquote>`,
    '',
    tgLinkCard(orderUrl, l === 'am' ? 'ትዕዛዝና ቲኬት ይዩ' : 'Open Order & Ticket'),
  ].join('\n');
}
async function send(way: Way, o: Order, tg: Link | null, wa: WaLink | null, mail: MailLink | null) {
  const lines = await linesOf(o.id), s = await settings();
  if (way === 'telegram') await sendTgHtml(tg!.token, o.tg_chat!, orderTextTg(o, lines, s), {
    link_preview_options: { is_disabled: true },
    ...(webAppOrigin() ? { reply_markup: miniAppKeyboard([[{ text: o.lang === 'am' ? 'ትዕዛዝና ቲኬት ይዩ' : 'View Order & Ticket', path: href(o.lang, `/order/${o.pid}`), icon: 'receipt', style: 'primary' }], [{ text: o.lang === 'am' ? 'ሱቅ ክፈት' : 'Open Shop', path: href(o.lang, '/shop'), icon: 'bag', style: 'success' }]]) } : {}),
  });
  else if (way === 'whatsapp') await sendWa(wa!, o.reach, [String(o.id), t(o.lang, stateKey(o)), lines.map((x) => `${x.qty} × ${x.title}, ${sizeName(o.lang, x.size)}`).join('; '), money(o.lang, o.total), handover(o, s).join('. '), config.origin + href(o.lang, `/order/${o.pid}`)]);
  // Anybody can type an address, so one address gets only so many emails from us a day.
  else if (allow(`mail:${o.email.toLowerCase()}`, 12, 24 * HOUR)) await sendMail(mail!, o.email, `${o.lang === 'am' ? config.nameAm : config.name}, ${t(o.lang, 'orderNo', { n: o.id })}: ${t(o.lang, stateKey(o))}`, orderText(o, lines, s), orderHtml(o, lines, s));
  else throw new MailError('too many to one address', true);
}
const LATE = 10 * 60_000;
let telling = false, again = false;
/** Tells customers what changed. If their chat refuses, the next way is tried at once; if our own connection is down, email takes over after ten minutes. */
export async function tellCustomers(): Promise<void> {
  if (telling) { again = true; return; }
  telling = true;
  try {
    do {
      again = false;
      const tg = readLink(), wa = readWa(), mail = readMail();
      for (const o of await all<Order>("SELECT * FROM orders WHERE tg_due = 1 AND updated_at > ? AND (tg_chat IS NOT NULL OR contact = 'whatsapp' OR email <> '') ORDER BY updated_at LIMIT 300", Date.now() - 48 * HOUR)) {
        const able = ways(o, tg, wa, mail);
        for (const way of able) {
          if (way === 'email' && able.length > 1 && able.some((w) => w !== 'email' && wayError[w]) && Date.now() - o.updated_at < LATE) break; // give the chat a little time to come back
          if (Date.now() < paused[way]) continue;
          try {
            await send(way, o, tg, wa, mail);
            // Only if nothing changed while it was being sent; otherwise the newer state goes out next.
            await run('UPDATE orders SET tg_due = 0, told = ? WHERE id = ? AND updated_at = ?', way, o.id, o.updated_at);
            wayError[way] = '';
            break;
          } catch (e) {
            const person = e instanceof TelegramError ? e.status === 403 || e.status === 400 : (e instanceof WaError || e instanceof MailError) && e.person;
            if (person) {
              if (way === 'telegram') await forgetChat(o.tg_chat!); // they blocked the bot
              if (way === able.at(-1)) await run('UPDATE orders SET tg_due = 0 WHERE id = ? AND updated_at = ?', o.id, o.updated_at); // the shop sees that nobody was told
            } else {
              wayError[way] = e instanceof Error ? e.message.slice(0, 160) : 'Unexpected error';
              paused[way] = Date.now() + (e instanceof TelegramError || e instanceof WaError ? e.wait : 300) * 1000;
              console.error(new Date().toISOString(), `${way} message to a customer not sent:`, wayError[way]);
            }
          }
        }
      }
    } while (again);
  } catch (e) { console.error(new Date().toISOString(), 'telling customers failed', e); } finally { telling = false; }
}

type Msg = { text?: string; contact?: { phone_number?: string; user_id?: number }; location?: { latitude: number; longitude: number; live_period?: number }; from?: { id: number }; chat?: { id: number; type: string } };
type Update = { update_id: number; message?: Msg; edited_message?: Msg; callback_query?: { id: string; from?: { id: number }; data?: string } };
async function forgetChat(chat: number) {
  await run('UPDATE orders SET tg_chat = NULL WHERE tg_chat = ?', chat);
  await run('UPDATE users SET tg_chat = NULL WHERE tg_chat = ?', chat);
}
/**
 * Pressing Start sends a secret code. The one from the account page links this chat to the account, so every order of that person arrives here.
 * The one from an order page links only that order. Each works once.
 */
/** Saves where an active rider is, only inside Ethiopia; anyone else's location is ignored. */
async function riderSeen(chat: number, lat: number, lng: number) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 3 || lat > 15 || lng < 33 || lng > 48) return false;
  return (await run("UPDATE riders r SET last_lat = ?, last_lng = ?, last_seen_at = ? FROM users u WHERE u.id = r.user_id AND u.tg_chat = ? AND u.role = 'rider' AND r.status = 'active'", lat, lng, Date.now(), chat)).changes > 0;
}
export async function onMessage(x: Update): Promise<{ chat: number; text: string; reply_markup?: object } | null> {
  // A rider sharing their (live) location: Telegram sends the first point as a message and every move as an edit.
  const where = (x.message ?? x.edited_message)?.location, from = (x.message ?? x.edited_message)?.chat;
  if (where && from?.type === 'private') {
    const saved = await riderSeen(from.id, where.latitude, where.longitude);
    return saved && x.message && allow(`tg-loc:${from.id}`, 6, HOUR) ? { chat: from.id, text: `📍 <b>${escTg(t('en', 'rdTgLocOk'))}</b>` } : null;
  }
  if (x.edited_message) return null;
  const chat = x.message?.chat;
  if (chat?.type !== 'private' || !allow(`tg:${chat.id}`, 20, HOUR)) return null;
  // Free Telegram phone verification: when a linked user taps "Share phone number", verify ownership!
  const shared = x.message?.contact;
  if (shared?.phone_number && shared.user_id && shared.user_id === x.message?.from?.id) {
    const cleanPhone = '+' + shared.phone_number.replace(/\D/g, '');
    const hit = await one<{ id: number }>('UPDATE users SET phone_verified_at = ? WHERE tg_chat = ? AND phone = ? RETURNING id', Date.now(), chat.id, cleanPhone);
    if (hit) {
      await qualifyReferral(hit.id).catch(() => {});
      return { chat: chat.id, text: `${TG_EMOJI.ok} <b>Phone Verified!</b>\n<blockquote>Your phone number is verified — rewards &amp; invites are now unlocked.\nስልክ ቁጥርዎ ተረጋግጧል!</blockquote>`, reply_markup: { remove_keyboard: true } };
    }
    return { chat: chat.id, text: `${TG_EMOJI.warn} <b>Phone Number Mismatch</b>\n<blockquote>That Telegram phone number does not match your UNIVA account phone. Please check your profile or try again.</blockquote>`, reply_markup: { remove_keyboard: true } };
  }
  const key = x.message?.text?.match(/^\/start ([2-9a-zA-Z]{22})$/)?.[1], who = key ? await one<{ id: number; phone_verified_at: number }>('UPDATE users SET tg_chat = ?, tg_key = NULL WHERE tg_key = ? RETURNING id, phone_verified_at', chat.id, key) : undefined;
  if (who) {
    const n = await run("UPDATE orders SET tg_chat = ?, tg_due = 1 WHERE user_id = ? AND tg_chat IS NULL AND contact = 'telegram' AND status IN ('new', 'confirmed')", chat.id, who.id);
    const askPhone = !who.phone_verified_at;
    return {
      chat: chat.id,
      text: `${TG_EMOJI.ok} <b>Account Connected</b>\n<blockquote>${escTg(t('en', 'tgJoined'))}\n${escTg(t('am', 'tgJoined'))}</blockquote>${askPhone ? `\n\n${TG_EMOJI.phone} <b>Verify your phone for free</b> to unlock rewards &amp; invites — tap the button below.` : ''}${n.changes ? '' : `\n\n${tgLinkCard(`${config.origin}/shop`, 'Open UNIVA Shop')}`}`,
      ...(askPhone
        ? { reply_markup: { keyboard: [[{ text: 'Share phone number', request_contact: true, icon_custom_emoji_id: TG_EMOJI_ID.phone, style: 'primary' }]], resize_keyboard: true, one_time_keyboard: true } }
        : webAppOrigin()
          ? { reply_markup: miniAppKeyboard([[{ text: 'Open Shop', path: '/shop', icon: 'bag', style: 'success' }, { text: 'My Orders', path: '/account/orders', icon: 'receipt', style: 'primary' }], [{ text: 'Rewards', path: '/rewards', icon: 'done' }]]) }
          : {}),
    };
  }
  const cmd = (x.message?.text ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const shopLink = readLink();
  const isAdminChat = !!shopLink && chat.id === shopLink.chat;
  if (cmd === '/shop') {
    return {
      chat: chat.id,
      text: `${TG_EMOJI.bag} <b>UNIVA Shop</b>\n<blockquote>Browse the latest drops right inside Telegram!\nዩኒቫን በቴሌግራም ውስጥ ይሸምቱ!</blockquote>\n\n${tgLinkCard(`${config.origin}/shop`, 'Open UNIVA Shop')}`,
      ...(webAppOrigin() ? { reply_markup: miniAppKeyboard([[{ text: 'Open UNIVA Shop', path: '/shop', icon: 'bag', style: 'success' }], [{ text: 'My Bag', path: '/bag', icon: 'pickup' }, { text: 'Rewards', path: '/rewards', icon: 'done' }]]) } : {}),
    };
  }
  if (cmd === '/orders') {
    return {
      chat: chat.id,
      text: `${TG_EMOJI.receipt} <b>Your Orders &amp; Tickets</b>\n<blockquote>Track every order and view your delivery ticket inside Telegram.\nትዕዛዞችዎንና ቲኬትዎን ይከታተሉ።</blockquote>\n\n${tgLinkCard(`${config.origin}/account/orders`, 'Open My Orders')}`,
      ...(webAppOrigin() ? { reply_markup: miniAppKeyboard([[{ text: 'My Orders', path: '/account/orders', icon: 'receipt', style: 'primary' }, { text: 'Ticket Lookup', path: '/ticket', icon: 'info' }]]) } : {}),
    };
  }
  if (cmd === '/admin') {
    return {
      chat: chat.id,
      text: isAdminChat
        ? `${TG_EMOJI.lock} <b>UNIVA Admin Console</b>\n<blockquote>Manage orders, payments, and store analytics.\nየዩኒቫ አድሚን ፓነልን ይክፈቱ።</blockquote>\n\n${tgLinkCard(`${config.origin}/owner`, 'Open Admin Console')}`
        : `${TG_EMOJI.bag} <b>UNIVA Shop</b>\n<blockquote>Browse the latest drops right inside Telegram!</blockquote>\n\n${tgLinkCard(`${config.origin}/shop`, 'Open UNIVA Shop')}`,
      ...(webAppOrigin()
        ? { reply_markup: miniAppKeyboard(isAdminChat ? [[{ text: 'Admin Orders', path: '/owner', icon: 'receipt', style: 'primary' }, { text: 'Dashboard', path: '/owner/dashboard', icon: 'lock' }], [{ text: 'Open Shop', path: '/shop', icon: 'bag', style: 'success' }]] : [[{ text: 'Open Shop', path: '/shop', icon: 'bag', style: 'success' }]]) }
        : {}),
    };
  }
  const o = key ? await orderBy(key) : undefined;
  if (!o) {
    return {
      chat: chat.id,
      text: `${TG_EMOJI.wave} <b>Welcome to UNIVA · ዩኒቫ</b>\n<blockquote>${escTg(t('en', 'tgHello'))}\n\n${escTg(t('am', 'tgHello'))}</blockquote>`,
      ...(webAppOrigin() ? { reply_markup: miniAppKeyboard(isAdminChat
        ? [[{ text: 'Open UNIVA Shop', path: '/shop', icon: 'bag', style: 'success' }], [{ text: 'Admin Orders', path: '/owner', icon: 'receipt', style: 'primary' }, { text: 'Dashboard', path: '/owner/dashboard', icon: 'lock' }]]
        : [[{ text: 'Open UNIVA Shop', path: '/shop', icon: 'bag', style: 'success' }], [{ text: 'My Orders', path: '/account/orders', icon: 'receipt', style: 'primary' }, { text: 'Rewards', path: '/rewards', icon: 'done' }]]) } : {}),
    };
  }
  if (o.tg_chat !== null && o.tg_chat !== chat.id) return { chat: chat.id, text: `${TG_EMOJI.lock} <b>Order Unavailable</b>\n<blockquote>${escTg(t(o.lang, 'tgTaken'))}</blockquote>` };
  await run('UPDATE orders SET tg_chat = ?, tg_due = 1 WHERE id = ?', chat.id, o.id);
  return null;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms).unref());
async function listen() {
  for (let offset = 0, token = ''; ; ) {
    const l = readLink();
    if (!l) { await sleep(5000); continue; }
    if (l.token !== token) { token = l.token; offset = 0; }
    try {
      const got = await telegram<Update[]>(token, 'getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'edited_message', 'callback_query'] }, 35);
      for (const x of Array.isArray(got) ? got : []) {
        offset = x.update_id + 1;
        if (x.callback_query) { await onKitchenButton(token, x.callback_query); continue; } // a kitchen tapped Accept / Reject / Ready
        const reply = await onMessage(x);
        if (reply) await sendTgHtml(token, reply.chat, reply.text, {
          link_preview_options: { is_disabled: true },
          ...(reply.reply_markup ? { reply_markup: reply.reply_markup } : {}),
        }).catch(() => {});
      }
      if (got?.length) void tellCustomers(); else await sleep(Number(process.env.NOTIFY_EVERY ?? 1000));
    } catch (e) { await sleep((e instanceof TelegramError ? Math.min(e.wait, 60) : 30) * 1000); }
  }
}
export function startNotify() {
  const l = readLink();
  if (l) void syncMiniAppMenu(l);
  void listen();
  let sweeping = false;
  setInterval(() => {
    if (!sweeping) { sweeping = true; sweepHolds().catch((e) => console.error(new Date().toISOString(), 'releasing held pieces failed', e)).finally(() => { sweeping = false; }); }
    void notify(); void tellCustomers(); void kitchenTick().catch((e) => console.error(new Date().toISOString(), 'kitchen check failed', e));
  }, Number(process.env.NOTIFY_EVERY ?? 20_000)).unref();
}

/**
 * Asks telebirr itself whether a payment is real. Taken from the owner's et-verify project (its telebirr part only).
 * Nothing the customer sends is proof: the transaction number only says which receipt to fetch from telebirr.
 */
import { parse, type DefaultTreeAdapterTypes } from 'parse5';
import { config } from './config.ts';

const OFFICIAL = 'https://transactioninfo.ethiotelecom.et';
const HOST = config.prod ? OFFICIAL : (process.env.TELEBIRR_API ?? OFFICIAL); // only tests point it elsewhere
export type Receipt = { reference: string; status: string; cents: number; paidAt: number; payer: string; to: string; account: string };
/** unreachable and notfound can change by themselves and are asked again. The rest needs a person. */
export type Why = 'unreachable' | 'notfound' | 'unreadable' | 'status' | 'receiver' | 'name' | 'amount' | 'early' | 'future' | 'used' | 'short';
export class NoReceipt extends Error {
  why: Why;
  constructor(why: Why) { super(why); this.why = why; }
}

type Node = DefaultTreeAdapterTypes.ChildNode;
const kids = (n: Node) => ('childNodes' in n ? n.childNodes : []);
const textOf = (n: Node): string => (n.nodeName === '#text' ? (n as DefaultTreeAdapterTypes.TextNode).value : n.nodeName === 'table' || n.nodeName === 'script' || n.nodeName === 'style' ? '' : kids(n).map(textOf).join(''));
/** Every table row as the text of its cells. Tables inside a cell are rows of their own. */
function rowsOf(page: string): string[][] {
  const rows: string[][] = [];
  const walk = (n: Node) => {
    if (n.nodeName === 'tr') {
      const cells = kids(n).filter((x) => x.nodeName === 'td').map((x) => textOf(x).replace(/\s+/g, ' ').trim());
      if (cells.some(Boolean)) rows.push(cells);
    }
    kids(n).forEach(walk);
  };
  parse(page).childNodes.forEach(walk);
  return rows;
}
/** "1,250.50 Birr" as whole cents. Anything unexpected is not guessed at. */
export function cents(s: string): number | null {
  const m = /^(\d{1,3}(?:,\d{3})+|\d{1,9})(?:\.(\d{1,2}))?\s*(?:birr|etb|ብር)?$/i.exec(s.trim());
  return m ? Number(m[1]!.replaceAll(',', '')) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : null;
}
export function parseReceipt(page: string): Receipt {
  if (/This request is not correct/i.test(page) && !/Invoice No/i.test(page)) throw new NoReceipt('notfound');
  const rows = rowsOf(page), beside = (label: RegExp) => { for (const r of rows) { const i = r.findIndex((c) => label.test(c)); if (i >= 0 && i + 1 < r.length) return r[i + 1]!; } return ''; };
  const head = rows.findIndex((r) => /Invoice No\./i.test(r[0] ?? '')), [reference = '', date = '', settled = ''] = head < 0 ? [] : (rows[head + 1] ?? []);
  const d = /^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/.exec(date), amount = cents(settled), status = beside(/\/\s*transaction status$/i);
  const paidAt = d ? Date.parse(`${d[3]}-${d[2]}-${d[1]}T${d[4]}:${d[5]}:${d[6]}+03:00`) : NaN;
  if (!/^[A-Z0-9]{8,20}$/i.test(reference) || amount === null || !status || Number.isNaN(paidAt)) throw new NoReceipt('unreadable');
  // Money sent on to a bank names the bank as receiver. The real one is in the bank account row.
  const bank = /^(\d{6,20})\s*(.*)$/.exec(beside(/\/\s*Bank account number$/i));
  return { reference: reference.toUpperCase(), status: status.toLowerCase(), cents: amount, paidAt, payer: beside(/\/\s*Payer telebirr no\.$/i), to: bank ? bank[2]! : beside(/\/\s*Credited Party name$/i), account: bank ? bank[1]! : beside(/\/\s*Credited party account no$/i) };
}

const MAX = 1024 * 1024;
async function load(txn: string): Promise<string> {
  const r = await fetch(`${HOST}/receipt/${encodeURIComponent(txn)}`, { redirect: 'error', signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en', Accept: 'text/html' } });
  if (!r.ok || !r.body) { await r.body?.cancel(); throw new Error(`telebirr said ${r.status}`); }
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const p of r.body) { if ((size += p.length) > MAX) throw new Error('answer too large'); parts.push(p); }
  return Buffer.concat(parts).toString('utf8');
}
/** telebirr's site sometimes leaves a call hanging and answers the next one at once, so it is tried twice. */
export async function fetchReceipt(txn: string): Promise<Receipt> {
  let page: string;
  try { page = await load(txn); } catch {
    try { page = await load(txn); } catch { throw new NoReceipt('unreachable'); }
  }
  const r = parseReceipt(page);
  if (r.reference !== txn) throw new NoReceipt('unreadable');
  return r;
}

/** 0911333333, 911333333 and 251911333333 are one number. Keeps * for hidden digits. */
const plain = (s: string) => { const d = s.replace(/[^\d*xX•●#]/g, '').replace(/[xX•●#]/g, '*'); return /^251[79*]/.test(d) && d.length === 12 ? `0${d.slice(3)}` : /^[79]/.test(d) && d.length === 9 ? `0${d}` : d; };
/** telebirr hides the middle of the number. All digits it shows must fit, and the last four must be shown. */
export function sameAccount(ours: string, shown: string): boolean {
  const a = plain(ours), b = plain(shown);
  if (a.length < 4) return false;
  if (!b.includes('*')) return a === b;
  return /\d{4}$/.test(b) && a.length === b.length && [...b].every((ch, i) => ch === '*' || ch === a[i]);
}
const words = (s: string) => s.normalize('NFC').toLowerCase().replace(/\./g, '').split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean);
/** Every word of the name in Settings must be on the receipt. */
export const sameName = (ours: string, shown: string) => { const want = words(ours), have = words(shown); return want.length > 0 && want.every((w) => have.includes(w)); };

const MIN = 60_000;
/** The first thing that is wrong with this receipt for this order, or null when the payment is good. */
export function judge(r: Receipt, want: { number: string; name: string; birr: number; since: number }, now = Date.now()): Why | null {
  if (r.status !== 'completed') return 'status';
  if (!sameAccount(want.number, r.account)) return 'receiver';
  if (!sameName(want.name, r.to)) return 'name';
  if (r.cents < want.birr * 100) return 'amount';
  if (r.paidAt < want.since - 5 * MIN) return 'early'; // an older payment, perhaps somebody else's
  if (r.paidAt > now + 10 * MIN) return 'future';
  return null;
}

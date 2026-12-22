import { randomUUID } from 'node:crypto';
import { extractText, getDocumentProxy } from 'unpdf';
import { all, one, run } from './db.ts';
import { settings } from './shop.ts';
import { NoReceipt, fetchReceipt as fetchTelebirr, judge as judgeTelebirr, type Receipt, type Why } from './telebirr.ts';

export type ProviderId =
  | 'telebirr' | 'cbe' | 'cbebirr' | 'boa' | 'zemen' | 'awash' | 'dashen' | 'dashensuper'
  | 'mpesa' | 'coopay' | 'kaafi' | 'amhara' | 'abay' | 'berhan' | 'oromia' | 'ahadu' | 'siinqee' | 'zamzam' | 'hulubeje';

export type ProviderInfo = {
  id: ProviderId;
  name: string;
  source: string;
  tier: 1 | 2 | 3; // 1 = direct JSON/HTML ready now, 2 = PDF parser (Phase 3), 3 = QR/POS manual review
  logo: string;
  color: string;
  hosts: string[];
  hintEn: string;
  hintAm: string;
  usesPhone?: boolean;
  needsDigits8?: boolean;
};

export const PROVIDERS: ProviderInfo[] = [
  { id: 'telebirr', name: 'telebirr', source: 'telebirr-html', tier: 1, logo: '/banks/telebirr.svg', color: '#0072bc', hosts: ['transactioninfo.ethiotelecom.et'], usesPhone: true, hintEn: '10-character transaction number (e.g. CHQ0FJ403O)', hintAm: '10 ፊደላት/ቁጥሮች ያለው የግብይት ቁጥር (ምሳሌ CHQ0FJ403O)' },
  { id: 'cbe', name: 'Commercial Bank of Ethiopia', source: 'mb-json', tier: 1, logo: '/banks/cbe.webp', color: '#7c2d96', hosts: ['mb.cbe.com.et', 'mbreciept.cbe.com.et', 'apps.cbe.com.et'], needsDigits8: true, hintEn: 'CBE Receipt ID (v2-…), mbreciept link, or FT… reference', hintAm: 'የCBE ደረሰኝ መለያ (v2-…)፣ mbreciept ሊንክ ወይም FT… ቁጥር' },
  { id: 'boa', name: 'Bank of Abyssinia', source: 'boa-json', tier: 1, logo: '/banks/boa.webp', color: '#eab308', hosts: ['cs.bankofabyssinia.com'], hintEn: 'Paste the BoA slip link (?trx=FT…) — 17-character token', hintAm: 'የአቢሲኒያ ባንክ ስሊፕ ሊንክ (?trx=FT…) ይለጥፉ' },
  { id: 'awash', name: 'Awash Bank', source: 'awash-html', tier: 1, logo: '/banks/awash.svg', color: '#1d4ed8', hosts: ['awashpay.awashbank.com'], hintEn: 'Paste the awashpay.awashbank.com:8225/-… receipt link', hintAm: 'የአዋሽ ባንክ ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'dashen', name: 'Dashen Bank', source: 'dashen-html', tier: 1, logo: '/banks/dashen.svg', color: '#1e3a8a', hosts: ['receipts.dashenbanksc.com'], hintEn: 'Paste the receipts.dashenbanksc.com receipt link', hintAm: 'የዳሽን ባንክ ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'cbebirr', name: 'CBE Birr', source: 'cbebirr-pdf', tier: 2, logo: '/banks/cbebirr.svg', color: '#6b21a8', hosts: ['cbepay1.cbe.com.et', 'cbepay2.cbe.com.et'], usesPhone: true, hintEn: 'Paste the cbepay1/2.cbe.com.et PDF receipt link', hintAm: 'የCBE Birr PDF ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'zemen', name: 'Zemen Bank', source: 'zemen-pdf', tier: 2, logo: '/banks/zemen.svg', color: '#dc2626', hosts: ['share.zemenbank.com'], hintEn: 'Paste the share.zemenbank.com PDF receipt link', hintAm: 'የዘመን ባንክ PDF ሊንክ ይለጥፉ' },
  { id: 'coopay', name: 'COOPay Ebirr', source: 'ebirr-html', tier: 1, logo: '/banks/coopay.webp', color: '#0ea5e9', hosts: ['receipt.ebirr.com'], usesPhone: true, hintEn: 'Paste the receipt.ebirr.com/coopay/… link', hintAm: 'የCOOPay Ebirr ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'kaafi', name: 'Kaafi Ebirr', source: 'ebirr-html', tier: 1, logo: '/banks/coopay.webp', color: '#0284c7', hosts: ['receipt.ebirr.com'], usesPhone: true, hintEn: 'Paste the receipt.ebirr.com/kaafimf/… link', hintAm: 'የKaafi Ebirr ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'amhara', name: 'Amhara Bank', source: 'amhara-json', tier: 1, logo: '/banks/amhara.svg', color: '#0369a1', hosts: ['receipt.amharabank.com.et', 'transaction.amharabank.com.et'], hintEn: 'Paste the Amhara Bank receipt link or reference', hintAm: 'የአማራ ባንክ ደረሰኝ ሊንክ ወይም ቁጥር' },
  { id: 'oromia', name: 'Oromia Bank', source: 'oromia-pdf', tier: 2, logo: '/banks/oromia.webp', color: '#15803d', hosts: ['obinfo.oromiabank.com'], hintEn: 'Paste the obinfo.oromiabank.com PDF receipt link', hintAm: 'የኦሮሚያ ባንክ PDF ሊንክ ይለጥፉ' },
  { id: 'mpesa', name: 'M-PESA', source: 'mpesa-pdf', tier: 2, logo: '', color: '#16a34a', hosts: ['m-pesabusiness.safaricom.et'], usesPhone: true, hintEn: 'Paste the M-PESA PDF receipt link or transaction code', hintAm: 'የM-PESA PDF ሊንክ ወይም የግብይት ኮድ' },
  { id: 'dashensuper', name: 'Dashen Super App', source: 'dashen-pdf', tier: 2, logo: '/banks/dashen.svg', color: '#1d4ed8', hosts: ['receipt.dashensuperapp.com', 'api.dashensuperapp.com'], hintEn: 'Paste the Dashen Super App PDF receipt link', hintAm: 'የዳሽን ሱፐር አፕ PDF ሊንክ ይለጥፉ' },
  { id: 'abay', name: 'Abay Bank', source: 'abay-html', tier: 1, logo: '', color: '#0f766e', hosts: ['abaymobile.com.et'], hintEn: 'Paste the abaymobile.com.et receipt link', hintAm: 'የአባይ ባንክ ደረሰኝ ሊንክ ይለጥፉ' },
  { id: 'berhan', name: 'Berhan Bank', source: 'berhan-pdf', tier: 2, logo: '', color: '#ca8a04', hosts: ['transactioninfo.berhanonline.et'], hintEn: 'Paste the Berhan Bank PDF receipt link', hintAm: 'የብርሃን ባንክ PDF ሊንክ ይለጥፉ' },
  { id: 'ahadu', name: 'Ahadu Bank', source: 'ahadu-pdf', tier: 2, logo: '', color: '#991b1b', hosts: ['receipt.ahadubank.com'], hintEn: 'Paste the Ahadu Bank PDF receipt link', hintAm: 'የአሐዱ ባንክ PDF ሊንክ ይለጥፉ' },
  { id: 'siinqee', name: 'Siinqee Bank', source: 'siinqee-pdf', tier: 2, logo: '', color: '#166534', hosts: ['receipts.siinqeebank.com'], hintEn: 'Siinqee Bank PDF receipt link (fetched once only!)', hintAm: 'የሲንቄ ባንክ PDF ሊንክ' },
  { id: 'zamzam', name: 'ZamZam Bank', source: 'zamzam-json', tier: 1, logo: '', color: '#059669', hosts: ['receipt.zamzambank.com.et'], hintEn: 'Paste the receipt.zamzambank.com.et link', hintAm: 'የዘምዘም ባንክ ደረሰኝ ሊንክ' },
  { id: 'hulubeje', name: 'HuluBeje', source: 'hulubeje-dxxrdv', tier: 3, logo: '', color: '#ea580c', hosts: ['et.hulubeje.com'], hintEn: 'HuluBeje reference number (manual review)', hintAm: 'የHuluBeje የግብይት ቁጥር' },
];

export const providerInfo = (id: string | null | undefined) =>
  PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0]!;

export type PaymentAccount = {
  id: number;
  provider: ProviderId;
  display_name: string;
  account_name: string;
  account_number: string;
  digits_8: string;
  phone_or_merchant: string;
  instructions_en: string;
  instructions_am: string;
  auto_verify: number;
  active: number;
  pos: number;
  created_at: number;
};

export const allPaymentAccounts = () => all<PaymentAccount>('SELECT * FROM payment_accounts ORDER BY pos, id');
export const activePaymentAccounts = () => all<PaymentAccount>('SELECT * FROM payment_accounts WHERE active = 1 ORDER BY pos, id');
export const paymentAccountById = (id: number) => one<PaymentAccount>('SELECT * FROM payment_accounts WHERE id = ?', id);

/** Seeds existing settings.telebirr into payment_accounts once so upgrades stay 100% seamless. */
export async function ensureDefaultPaymentAccount() {
  const existing = await one<{ n: number }>('SELECT count(*) AS n FROM payment_accounts');
  if (existing && existing.n > 0) return;
  const s = await settings();
  if (!s.telebirr) return;
  await run(
    'INSERT INTO payment_accounts (provider, display_name, account_name, account_number, phone_or_merchant, auto_verify, active, pos, created_at) VALUES (?,?,?,?,?,1,1,0,?)',
    'telebirr',
    'telebirr',
    s.telebirrName ?? '',
    '',
    s.telebirr,
    Date.now(),
  );
}

/* ---------- Strict SSRF-Safe Fetch Helper ---------- */
function assertAllowedUrl(rawUrl: string, allowedHosts: string[]): URL {
  let u: URL;
  try { u = new URL(rawUrl.trim()); } catch { throw new NoReceipt('notfound'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new NoReceipt('notfound');
  if (!allowedHosts.includes(u.hostname.toLowerCase())) throw new NoReceipt('notfound');
  return u;
}

async function safeGet(url: URL, headers: Record<string, string> = {}, ms = 10_000): Promise<Response> {
  try {
    return await fetch(url, {
      method: 'GET',
      redirect: 'error',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
        Accept: 'application/json, text/html;q=0.9, */*;q=0.1',
        ...headers,
      },
      signal: AbortSignal.timeout(ms),
    });
  } catch {
    throw new NoReceipt('unreachable');
  }
}

const normName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const amountCents = (v: unknown): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v * 100);
  if (typeof v === 'string') {
    const m = v.replace(/,/g, '').match(/(\d+(?:\.\d{1,2})?)/);
    if (m) return Math.round(Number(m[1]) * 100);
  }
  return 0;
};
const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const htmlField = (html: string, label: RegExp): string => {
  const m = html.match(new RegExp(`${label.source}\\s*<\\/t[dh]>\\s*<t[dh][^>]*>([\\s\\S]*?)<\\/t[dh]>`, 'i'));
  return m ? stripHtml(m[1]!) : '';
};

/* ---------- Immutable Receipt Cache (protects Siinqee 5-view limit & bank rate limits) ---------- */
async function cachedFetch(provider: string, ref: string, fetcher: () => Promise<Receipt>): Promise<Receipt> {
  const hit = await one<{ ok: number; why: string; payload_json: string; expires_at: number }>(
    'SELECT ok, why, payload_json, expires_at FROM receipt_cache WHERE provider = ? AND ref = ?',
    provider, ref,
  );
  if (hit && (hit.ok === 1 || hit.expires_at === 0 || hit.expires_at > Date.now())) {
    if (hit.ok === 1 && hit.payload_json) return JSON.parse(hit.payload_json) as Receipt;
    throw new NoReceipt((hit.why as Why) || 'unreachable');
  }
  try {
    const r = await fetcher();
    await run(
      'INSERT INTO receipt_cache (provider, ref, ok, why, payload_json, fetched_at, expires_at) VALUES (?,?,1,\'\',?,?,0) ON CONFLICT (provider, ref) DO UPDATE SET ok = 1, why = \'\', payload_json = excluded.payload_json, fetched_at = excluded.fetched_at, expires_at = 0',
      provider, ref, JSON.stringify(r), Date.now(),
    );
    return r;
  } catch (e) {
    const why: Why = e instanceof NoReceipt ? e.why : 'unreachable';
    // Siinqee allows ~5 views globally — cache failures for 24h! Others for 60s.
    const ttl = provider === 'siinqee' ? 24 * 3600_000 : 60_000;
    await run(
      'INSERT INTO receipt_cache (provider, ref, ok, why, payload_json, fetched_at, expires_at) VALUES (?,?,0,?,?,?,?) ON CONFLICT (provider, ref) DO UPDATE SET ok = 0, why = excluded.why, fetched_at = excluded.fetched_at, expires_at = excluded.expires_at',
      provider, ref, why, '', Date.now(), Date.now() + ttl,
    );
    throw e;
  }
}

/* ---------- Tier-1 Direct Adapters ---------- */
async function fetchBoa(raw: string): Promise<Receipt> {
  const token = raw.match(/trx=([A-Za-z0-9]{15,24})/i)?.[1] ?? raw.match(/^(FT[A-Za-z0-9]{15})$/i)?.[1];
  if (!token) throw new NoReceipt('notfound'); // 12-char ref alone cannot resolve upstream (QR-only slip)
  const url = assertAllowedUrl(`https://cs.bankofabyssinia.com/api/onlineSlip/getDetails/?id=${encodeURIComponent(token)}`, ['cs.bankofabyssinia.com']);
  const res = await safeGet(url, { Referer: `https://cs.bankofabyssinia.com/slip/?trx=${encodeURIComponent(token)}` });
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const json = (await res.json().catch(() => null)) as { header?: { status?: string }; body?: Record<string, string>[] } | null;
  const body = json?.body?.[0];
  if (!body) throw new NoReceipt('unreadable');
  const status = String(json?.header?.status ?? '').toLowerCase();
  return {
    reference: String(body["Transaction Reference"] ?? body.transactionReference ?? token),
    status: status === 'success' ? 'Completed' : status,
    cents: amountCents(body["Transferred Amount"] ?? body.transferredAmount ?? body["Total Amount"]),
    to: String(body["Receiver's Name"] ?? body.receiverName ?? ''),
    account: String(body["Receiver's Account"] ?? body.receiverAccount ?? ''),
    payer: String(body["Source Account Name"] ?? body.payerName ?? ''),
    paidAt: 0,
  };
}

async function fetchCbeJson(raw: string): Promise<Receipt> {
  const cleaned = raw.trim();
  const token = cleaned.match(/mbreciept\.cbe\.com\.et\/([A-Za-z0-9_-]{12,100})/i)?.[1]
    ?? cleaned.match(/transaction-detail\/([A-Za-z0-9_-]{12,100})/i)?.[1]
    ?? (/^(?:v2-|[A-Za-z0-9_-]{16,100})$/i.test(cleaned) && !/^FT[A-Z0-9]{10,16}$/i.test(cleaned) ? cleaned : '');
  if (!token) throw new NoReceipt('notfound');
  const url = assertAllowedUrl(`https://mb.cbe.com.et/api/v1/transactions/public/transaction-detail/${encodeURIComponent(token)}`, ['mb.cbe.com.et']);
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const appId = process.env.CBE_APP_ID && uuidRe.test(process.env.CBE_APP_ID) ? process.env.CBE_APP_ID : randomUUID();
  const appVer = process.env.CBE_APP_VERSION && uuidRe.test(process.env.CBE_APP_VERSION) ? process.env.CBE_APP_VERSION : randomUUID();
  const res = await safeGet(url, {
    Accept: 'application/json',
    Origin: 'https://mbreciept.cbe.com.et',
    Referer: 'https://mbreciept.cbe.com.et/',
    'X-App-ID': appId,
    'X-App-Version': appVer,
  }, 15_000);
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const rawJson = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!rawJson) throw new NoReceipt('unreadable');
  const j = (rawJson.data && typeof rawJson.data === 'object' ? rawJson.data : rawJson) as Record<string, unknown>;
  const status = String(j.status ?? '').toUpperCase();
  const statusDesc = String(j.statusDesc ?? '').toUpperCase();
  const thirdParty = j.thirdPartyStatus ? String(j.thirdPartyStatus).toUpperCase() : '';
  const failed = thirdParty ? thirdParty !== 'SUCCESS' : (status === 'FAILED' || statusDesc === 'FAILURE');
  const amt = amountCents(j.transferredAmount ?? j.creditAmount ?? j.totalAmount ?? j.amount ?? j.settledAmount);
  if (!amt) throw new NoReceipt('unreadable');
  return {
    reference: String(j.reference ?? j.transactionReference ?? token),
    status: failed ? 'Failed' : 'Completed',
    cents: amt,
    to: String(j.receiverName ?? j.receiver_name ?? j.beneficiaryName ?? ''),
    account: String(j.receiverAccount ?? j.receiver_account ?? j.beneficiaryAccount ?? ''),
    payer: String(j.payerName ?? j.payer_name ?? j.senderName ?? ''),
    paidAt: j.paymentDate ? (Date.parse(String(j.paymentDate)) || 0) : 0,
  };
}

async function fetchAwash(raw: string): Promise<Receipt> {
  const url = assertAllowedUrl(raw.startsWith('http') ? raw : `https://awashpay.awashbank.com:8225/${raw.replace(/^\/?/, '')}`, ['awashpay.awashbank.com']);
  const res = await safeGet(url);
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const h = await res.text();
  const tables = h.split(/<table[^>]*class=["'][^"']*info-table/i);
  const body = tables[2] ?? h;
  const txId = htmlField(body, /Transaction\s*ID/i);
  const amt = htmlField(body, /Amount/i);
  const sender = htmlField(body, /Sender\s*Name|Customer\s*Name/i);
  if (!txId || !amt || !sender) throw new NoReceipt('unreadable');
  return {
    reference: txId,
    status: 'Completed',
    cents: amountCents(amt),
    to: htmlField(body, /Beneficiary\s*Name|Recipient/i),
    account: htmlField(body, /Beneficiary\s*Account|Phone\s*Number/i),
    payer: sender,
    paidAt: 0,
  };
}

async function fetchSimpleHtml(raw: string, allowedHosts: string[]): Promise<Receipt> {
  const url = assertAllowedUrl(raw, allowedHosts);
  const res = await safeGet(url);
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const h = await res.text();
  const amt = htmlField(h, /Amount|Total\s*Paid|Transferred/i);
  if (!amt) throw new NoReceipt('unreadable');
  return {
    reference: htmlField(h, /Reference|Transaction\s*(?:ID|No|Ref)/i) || raw.slice(-20),
    status: /fail|cancel|pending/i.test(htmlField(h, /Status/i)) ? 'Failed' : 'Completed',
    cents: amountCents(amt),
    to: htmlField(h, /Receiver|Beneficiary|Recipient|To/i),
    account: htmlField(h, /Receiver\s*Account|Beneficiary\s*Account|Account\s*No/i),
    payer: htmlField(h, /Sender|Payer|From|Customer/i),
    paidAt: 0,
  };
}

async function fetchSimpleJson(raw: string, allowedHosts: string[]): Promise<Receipt> {
  const url = assertAllowedUrl(raw, allowedHosts);
  const res = await safeGet(url);
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const j = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!j) throw new NoReceipt('unreadable');
  const d = (j.data && typeof j.data === 'object' ? j.data : j) as Record<string, unknown>;
  const amt = amountCents(d.amount ?? d.transferredAmount ?? d.totalAmount ?? d.settledAmount);
  if (!amt) throw new NoReceipt('unreadable');
  const st = String(d.status ?? d.transactionStatus ?? 'COMPLETED').toLowerCase();
  return {
    reference: String(d.reference ?? d.transactionReference ?? d.receiptNo ?? raw.slice(-20)),
    status: /fail|cancel/.test(st) ? 'Failed' : 'Completed',
    cents: amt,
    to: String(d.receiverName ?? d.beneficiaryName ?? d.recipientName ?? d.creditedPartyName ?? ''),
    account: String(d.receiverAccount ?? d.beneficiaryAccount ?? d.recipientAccount ?? ''),
    payer: String(d.payerName ?? d.senderName ?? ''),
    paidAt: 0,
  };
}

/* ---------- Tier-2 PDF Adapters (unpdf — Node 24 native, zero native binaries) ---------- */
async function readPdfText(url: URL, ms = 18_000): Promise<string> {
  const res = await safeGet(url, { Accept: 'application/pdf, */*;q=0.1' }, ms);
  if (!res.ok) throw new NoReceipt(res.status === 404 ? 'notfound' : 'unreachable');
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.length < 100 || (ct.includes('json') || (buf[0] !== 0x25 /* % */ && ct.includes('html')))) {
    throw new NoReceipt('notfound');
  }
  try {
    const pdf = await getDocumentProxy(buf);
    const { text } = await extractText(pdf, { mergePages: true });
    return String(text || '');
  } catch {
    throw new NoReceipt('unreadable');
  }
}

const pdfLine = (txt: string, re: RegExp) => txt.match(re)?.[1]?.replace(/\s+/g, ' ').trim() ?? '';

function parseGenericPdf(txt: string, fallbackRef: string): Receipt {
  // Accept both ASCII ':' and Amharic colon '፡' (U+1361), tight cell joins (Zemen), and ETB/Birr amounts.
  const amtRaw = pdfLine(txt, /(?:Transferred\s*Amount|Settled\s*Amount|Total\s*Amount(?:\s*Paid)?|Amount\s*Paid|Amount)[ \t]*[:፡]?[ \t]*(?:ETB|Birr)?[ \t]*([\d,]+(?:\.\d{1,2})?)/i);
  const cents = amountCents(amtRaw);
  if (!cents) throw new NoReceipt('unreadable');
  const st = pdfLine(txt, /(?:Transaction\s*Status|Status)[ \t]*[:፡]?[ \t]*([A-Za-z]+)/i);
  const ref = pdfLine(txt, /(?:Reference(?:\s*No\.?)?|Transaction\s*(?:ID|Ref(?:erence)?)|Receipt\s*No\.?)[ \t]*[:፡]?[ \t]*([A-Z0-9-]{6,32})/i) || fallbackRef;
  const to = pdfLine(txt, /(?:Receiver(?:'s)?\s*Name|Recipient\s*Name|Beneficiary\s*Name|Credited\s*Party\s*Name|Paid\s*To)[ \t]*[:፡]?[ \t]*([^\n\r]{2,80})/i);
  const account = pdfLine(txt, /(?:Receiver(?:'s)?\s*Account|Recipient\s*Account|Beneficiary\s*Account|Credited\s*Party\s*Account)[ \t]*[:፡]?[ \t]*([0-9X*]{4,32})/i);
  const payer = pdfLine(txt, /(?:Payer(?:\s*Name)?|Sender\s*Name|Customer\s*Name)[ \t]*[:፡]?[ \t]*([^\n\r]{2,80})/i);
  return {
    reference: ref,
    status: st && /fail|cancel|reject|pending/i.test(st) ? 'Failed' : 'Completed',
    cents,
    to,
    account,
    payer,
    paidAt: 0,
  };
}

async function fetchCbePdf(raw: string, digits8: string): Promise<Receipt> {
  const cleaned = raw.trim();
  const dashed = cleaned.match(/mbreciept\.cbe\.com\.et\/(FT[A-Z0-9]+)-(\d{8})/i);
  const queryId = cleaned.match(/apps\.cbe\.com\.et(?::\d+)?\/?\?id=(FT[A-Z0-9]{8,16})(\d{8})?/i);
  const branch = cleaned.match(/apps\.cbe\.com\.et(?::\d+)?\/(?:BranchReceipt\/)?(FT[A-Z0-9]{8,16})[&/](\d{8})/i);
  const bareFt = cleaned.match(/^(FT[A-Z0-9]{8,16})(?:-?(\d{8}))?$/i);
  let targetUrl = '';
  let ref = cleaned.slice(-20);
  if (dashed) {
    ref = dashed[1]!;
    targetUrl = `https://apps.cbe.com.et:100/?id=${encodeURIComponent(dashed[1]! + dashed[2]!)}`;
  } else if (queryId) {
    const tail = queryId[2] || digits8;
    if (!tail || tail.length !== 8) throw new NoReceipt('notfound');
    ref = queryId[1]!;
    targetUrl = `https://apps.cbe.com.et:100/?id=${encodeURIComponent(queryId[1]! + tail)}`;
  } else if (branch) {
    ref = branch[1]!;
    targetUrl = `https://apps.cbe.com.et:100/BranchReceipt/${encodeURIComponent(branch[1]!)}&${encodeURIComponent(branch[2]!)}`;
  } else if (bareFt) {
    const tail = bareFt[2] || digits8;
    if (!tail || tail.length !== 8) throw new NoReceipt('notfound');
    ref = bareFt[1]!;
    targetUrl = `https://apps.cbe.com.et:100/?id=${encodeURIComponent(bareFt[1]! + tail)}`;
  } else {
    throw new NoReceipt('notfound');
  }
  const url = assertAllowedUrl(targetUrl, ['apps.cbe.com.et']);
  const txt = await readPdfText(url);
  return parseGenericPdf(txt, ref);
}

async function fetchPdfProvider(raw: string, allowedHosts: string[], timeoutMs = 18_000): Promise<Receipt> {
  const url = assertAllowedUrl(raw, allowedHosts);
  const txt = await readPdfText(url, timeoutMs);
  return parseGenericPdf(txt, url.pathname.split('/').filter(Boolean).pop() ?? raw.slice(-20));
}

export async function verifyBankReceipt(
  provider: ProviderId,
  rawRef: string,
  expect: { accountName: string; accountNumber: string; phone: string; digits8?: string; birr: number; since: number },
): Promise<{ receipt: Receipt; why: Why | null }> {
  const info = providerInfo(provider);
  const cleanRef = rawRef.trim();

  // Tier 3 (HuluBeje POS / QR-only) stays in manual review.
  if (info.tier === 3) throw new NoReceipt('unreadable');

  const receipt = await cachedFetch(provider, cleanRef.toUpperCase(), async () => {
    switch (provider) {
      case 'telebirr': return fetchTelebirr(cleanRef.replace(/\s/g, '').toUpperCase());
      case 'boa': return fetchBoa(cleanRef);
      case 'cbe': {
        // Route apps.cbe.com.et links, dashed FT-8digits, BranchReceipt, and bare FT refs to CBE PDF; v2-/token links to CBE JSON.
        if (/apps\.cbe\.com\.et|FT[A-Z0-9]{8,16}-\d{8}|^FT[A-Z0-9]{8,16}(\d{8})?$/i.test(cleanRef)) {
          return fetchCbePdf(cleanRef, expect.digits8 ?? '');
        }
        return fetchCbeJson(cleanRef);
      }
      case 'awash': return fetchAwash(cleanRef);
      case 'dashen':
      case 'coopay':
      case 'kaafi':
      case 'abay': return fetchSimpleHtml(cleanRef, info.hosts);
      case 'amhara':
      case 'zamzam': return fetchSimpleJson(cleanRef, info.hosts);
      case 'cbebirr':
      case 'zemen':
      case 'dashensuper':
      case 'mpesa':
      case 'berhan':
      case 'oromia':
      case 'ahadu': return fetchPdfProvider(cleanRef, info.hosts, provider === 'zemen' ? 22_000 : 18_000);
      // Siinqee allows ~5 views globally — single strict shot with 24h failure caching handled in cachedFetch().
      case 'siinqee': return fetchPdfProvider(cleanRef, info.hosts, 15_000);
      default: throw new NoReceipt('unreadable');
    }
  });

  if (provider === 'telebirr') {
    return {
      receipt,
      why: judgeTelebirr(receipt, { number: expect.phone, name: expect.accountName, birr: expect.birr, since: expect.since }),
    };
  }

  // Unified strict guardrails for all other Tier-1 banks:
  if (receipt.status && !/completed|success/i.test(receipt.status)) return { receipt, why: 'status' };
  if (receipt.cents < expect.birr * 100) return { receipt, why: 'amount' };
  if (receipt.paidAt > 0) {
    if (receipt.paidAt < expect.since - 5 * 60_000) return { receipt, why: 'early' };
    if (receipt.paidAt > Date.now() + 10 * 60_000) return { receipt, why: 'future' };
  }
  const wantName = normName(expect.accountName);
  const gotName = normName(receipt.to);
  const wantNum = (expect.accountNumber || expect.phone).replace(/\D/g, '').slice(-4);
  const gotNum = receipt.account.replace(/\D/g, '').slice(-4);
  const numOk = !!wantNum && !!gotNum && wantNum === gotNum;
  const nameOk = !!wantName && !!gotName && (gotName.includes(wantName) || wantName.includes(gotName));
  if (wantName && !nameOk && !numOk) return { receipt, why: 'name' };
  return { receipt, why: null };
}

import { ALL_SIZES, CONDITIONS, cat } from './catalog.ts';
import { config } from './config.ts';
import { all, one, run } from './db.ts';

export type Item = { id: number; pid: string; category: string; title: string; description: string; price: number; condition: string; option_label: string; hidden: number; demo: number; merchant_id: number | null; review: '' | 'pending' | 'rejected'; review_note: string; fasting: number; created_at: number; updated_at: number };
export type Card = Item & { photo: string | null; sizes: string | null; stock_total?: number | null };
export type Filters = { category?: string; q?: string; min?: number; max?: number; condition?: string; size?: string; sort: string; page: number };

const SORTS: Record<string, string> = { new: 'i.created_at DESC, i.id DESC', low: 'i.price, i.id DESC', high: 'i.price DESC, i.id DESC' };
export const sortKeys = Object.keys(SORTS);
const IN_STOCK = 'EXISTS (SELECT 1 FROM stock s WHERE s.item_id = i.id AND s.qty > 0)';
const COLS = 'i.id, i.pid, i.category, i.title, i.description, i.price, i.condition, i.option_label, i.hidden, i.demo, i.merchant_id, i.review, i.review_note, i.fasting, i.created_at, i.updated_at';
const CARD = `${COLS}, (SELECT p.id FROM photos p WHERE p.item_id = i.id ORDER BY p.pos LIMIT 1) AS photo, (SELECT string_agg(s.size, '|') FROM stock s WHERE s.item_id = i.id AND s.qty > 0) AS sizes, (SELECT COALESCE(SUM(s.qty), 0)::int FROM stock s WHERE s.item_id = i.id AND s.qty > 0) AS stock_total`;
const int = (s: string | undefined, max = 1e9) => (s && /^\d{1,10}$/.test(s.trim()) ? Math.min(Number(s), max) : undefined);

export function readFilters(q: Record<string, string | undefined>, category?: string): Filters {
  const f: Filters = { category, sort: 'new', page: Math.min(int(q.page) || 1, 500), min: int(q.min), max: int(q.max) };
  if (q.q?.trim()) f.q = q.q.trim().slice(0, 80);
  if (q.condition && Object.hasOwn(CONDITIONS, q.condition)) f.condition = q.condition;
  if (q.size && (category ? cat(category)!.sizes : ALL_SIZES).includes(q.size)) f.size = q.size;
  if (q.sort && Object.hasOwn(SORTS, q.sort)) f.sort = q.sort;
  return f;
}
/** Letters and digits only, the same way for items and for searches, so it works alike in both languages. */
const words = (s: string) => (s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map((w) => w.slice(0, 60));
export const itemWords = (title: string, description: string) => [...new Set(words(`${title} ${description}`))];
/** Words become quoted prefixes, so nothing typed in is read as search syntax. */
export const searchQuery = (q: string) => words(q).slice(0, 8).map((w) => `'${w}':*`).join(' & ');

function where(f: Filters, skip?: string): [string, (string | number)[]] {
  // Menus live on /food: the ordinary shop and its search leave them out.
  const sql = ["i.hidden = 0", ...(f.category === 'food' ? [] : ["i.category <> 'food'"])], p: (string | number)[] = [];
  const add = (s: string, ...v: (string | number)[]) => { sql.push(s); p.push(...v); };
  if (f.category) add('i.category = ?', f.category);
  if (f.min !== undefined) add('i.price >= ?', f.min);
  if (f.max !== undefined) add('i.price <= ?', f.max);
  if (f.condition && skip !== 'condition') add('i.condition = ?', f.condition);
  if (f.size && skip !== 'size') add('EXISTS (SELECT 1 FROM stock s WHERE s.item_id = i.id AND s.size = ? AND s.qty > 0)', f.size);
  else add(IN_STOCK);
  if (f.q) {
    const m = searchQuery(f.q);
    if (m) add('i.words @@ ?::tsquery', m);
    else add('false');
  }
  return [sql.join(' AND '), p];
}
export async function search(f: Filters): Promise<{ items: Card[]; total: number }> {
  const [w, p] = where(f);
  return {
    total: (await one<{ n: number }>(`SELECT count(*) AS n FROM items i WHERE ${w}`, ...p))!.n,
    items: await all<Card>(`SELECT ${CARD} FROM items i WHERE ${w} ORDER BY ${SORTS[f.sort]} LIMIT ? OFFSET ?`, ...p, config.pageSize, (f.page - 1) * config.pageSize),
  };
}
/** How many items each choice of one filter would give, with the other filters kept. */
export async function counts(f: Filters, key: 'size' | 'condition'): Promise<Record<string, number>> {
  const [w, p] = where(f, key);
  const rows = key === 'condition'
    ? await all<{ v: string; n: number }>(`SELECT i.condition AS v, count(*) AS n FROM items i WHERE ${w} GROUP BY 1`, ...p)
    : await all<{ v: string; n: number }>(`SELECT x.size AS v, count(*) AS n FROM items i JOIN stock x ON x.item_id = i.id AND x.qty > 0 WHERE ${w} GROUP BY 1`, ...p);
  return Object.fromEntries(rows.map((r) => [r.v, r.n]));
}
export const categoryCounts = async () => Object.fromEntries((await all<{ v: string; n: number }>(`SELECT i.category AS v, count(*) AS n FROM items i WHERE i.hidden = 0 AND ${IN_STOCK} GROUP BY 1`)).map((r) => [r.v, r.n]));

export const anyItem = (pid: string) => one<Item>(`SELECT ${COLS} FROM items i WHERE i.pid = ?`, pid);
/** What the sitemap lists: everything on show that is not a sample. */
export const publicItems = () => all<Item>(`SELECT ${COLS} FROM items i WHERE i.hidden = 0 AND i.demo = 0 ORDER BY i.updated_at DESC LIMIT 20000`);
export const stockOf = async (id: number): Promise<Record<string, number>> => Object.fromEntries((await all<{ size: string; qty: number }>('SELECT size, qty FROM stock WHERE item_id = ?', id)).map((r) => [r.size, r.qty]));
export const similar = (i: Item) => all<Card>(`SELECT ${CARD} FROM items i WHERE i.hidden = 0 AND ${IN_STOCK} AND i.category = ? AND i.id <> ? ORDER BY i.created_at DESC LIMIT 4`, i.category, i.id);
export const everyItem = () => all<Card>(`SELECT ${CARD} FROM items i ORDER BY i.created_at DESC LIMIT 1000`);
/** One merchant's products, hidden and pending ones included. */
export const itemsOfMerchant = (merchantId: number) => all<Card>(`SELECT ${CARD} FROM items i WHERE i.merchant_id = ? ORDER BY i.created_at DESC LIMIT 1000`, merchantId);
export async function byPids(pids: string[]): Promise<Card[]> {
  if (!pids.length) return [];
  const rows = await all<Card>(`SELECT ${CARD} FROM items i WHERE i.hidden = 0 AND i.pid = ANY(?)`, pids);
  return pids.map((p) => rows.find((r) => r.pid === p)).filter((x): x is Card => !!x);
}
/** Deterministic ordered list of options for an item: category presets first, then any custom options saved on the product. */
export function itemOptions(category: string, stock: Record<string, number>): string[] {
  const preset = cat(category)?.sizes ?? [];
  const custom = Object.keys(stock).filter((k) => !preset.includes(k)).sort();
  return [...preset, ...custom];
}
/** In-stock options of a card: presets in category order, followed by any custom options (e.g. "Dark 100g", "Box of 6"). */
export const sizesOf = (i: Card) => {
  const has = (i.sizes ?? '').split('|').filter(Boolean);
  const preset = (cat(i.category)?.sizes ?? []).filter((s) => has.includes(s));
  const custom = has.filter((s) => !preset.includes(s)).sort();
  return [...preset, ...custom];
};

export async function setStock(id: number, stock: Record<string, number>) {
  await run('DELETE FROM stock WHERE item_id = ?', id);
  for (const [size, qty] of Object.entries(stock)) await run('INSERT INTO stock VALUES (?,?,?)', id, size, qty);
}

export const str = (f: FormData, k: string, max = 200) => { const v = f.get(k); return typeof v === 'string' ? v.slice(0, max) : ''; };
/** Drops control characters and the ones that flip text direction. */
export const clean = (t: string) => t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\r\n/g, '\n').trim();
export const oneLine = (t: string) => clean(t).replace(/\s+/g, ' ');

export type Draft = { category: string; title: string; description: string; price: number | string; condition: string; optionLabel: string; stock: Record<string, number> };
/** Picks known fields one by one. Extra fields in the request are ignored. */
export function readDraft(form: FormData): { draft: Draft; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const category = str(form, 'category'), title = oneLine(str(form, 'title', 200)), description = clean(str(form, 'description', 5000)), condition = str(form, 'condition');
  const optionLabel = oneLine(str(form, 'option_label', 40));
  const raw = str(form, 'price', 20).replace(/[,\s]/g, ''), price = int(raw);
  if (!cat(category)) errors.category = 'errChoose';
  if (title.length < 3 || title.length > 80) errors.title = 'errTitle';
  if (description.length > 2000) errors.description = 'errDescription';
  if (!price || price > 10_000_000) errors.price = 'errPrice';
  if (!Object.hasOwn(CONDITIONS, condition)) errors.condition = 'errChoose';
  const stock: Record<string, number> = {};
  for (const [i, size] of (cat(category)?.sizes ?? []).entries()) {
    const v = str(form, `s${i}`, 10).trim();
    if (!v) continue;
    const n = int(v);
    if (n === undefined || n > 999) errors.stock = 'errStock';
    else stock[size] = n;
  }
  // Custom per-product options (e.g. "Dark 100g", "Box of 12", "Strawberry", "256GB")
  const names = form.getAll('opt_name').slice(0, 40);
  const qtys = form.getAll('opt_qty').slice(0, 40);
  for (let i = 0; i < names.length; i++) {
    const rn = names[i], rq = qtys[i];
    const nm = typeof rn === 'string' ? oneLine(rn.slice(0, 40)) : '';
    const qv = typeof rq === 'string' ? rq.trim().slice(0, 10) : '';
    if (!nm && !qv) continue;
    if (!nm) continue;
    const n = int(qv || '0');
    if (n === undefined || n > 999) errors.stock = 'errStock';
    else if (n > 0) stock[nm] = n;
  }
  if (!errors.stock && !Object.keys(stock).length) errors.stock = 'errStock';
  return { draft: { category, title, description, price: price ?? raw, condition, optionLabel, stock }, errors };
}
export function slugOf(i: { title: string; category: string; pid: string }) {
  const t = i.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  return `${t.length > 2 ? t : i.category}-${i.pid}`;
}

export const SETTINGS = ['phone', 'telegram', 'telegramChannel', 'instagram', 'tiktok', 'address', 'addressAm', 'hours', 'hoursAm', 'deliveryDays'] as const;
/** Branding, Top Announcement Banner & CMS fields managed under /owner/brand. */
export const BRAND_KEYS = ['siteName', 'siteNameAm', 'taglineEn', 'taglineAm', 'logoLight', 'logoDark', 'bannerActive', 'bannerTextEn', 'bannerTextAm', 'bannerCtaEn', 'bannerCtaAm', 'bannerUrl', 'bannerEndsAt', 'bannerImage'] as const;
/** Where the money goes. Without it nobody can order. Changed on its own form, which asks for the password. */
export const MONEY = ['telebirr', 'telebirrName'] as const;
export type Settings = Partial<Record<(typeof SETTINGS)[number] | (typeof BRAND_KEYS)[number] | (typeof MONEY)[number], string>>;
export const saveSetting = (k: string, v: string) => run('INSERT INTO settings VALUES (?,?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', k, v);
export const settings = async (): Promise<Settings> => Object.fromEntries((await all<{ key: string; value: string }>('SELECT key, value FROM settings')).map((r) => [r.key, r.value]));
export const localPhone = (p: string) => p.replace(/^\+251(\d{3})(\d{2})(\d{2})(\d{2})$/, '0$1 $2 $3 $4').replace(/^\+251/, '0');
/** The newest photo in each category, for the tiles on the home page. */
export const categoryPhotos = async () => Object.fromEntries((await all<{ category: string; photo: string }>(`SELECT category, photo FROM (SELECT i.category, p.id AS photo, row_number() OVER (PARTITION BY i.category ORDER BY i.created_at DESC) AS n
  FROM items i JOIN photos p ON p.item_id = i.id AND p.pos = 0 WHERE i.hidden = 0) AS newest WHERE n = 1`)).map((r) => [r.category, r.photo])) as Partial<Record<string, string>>;

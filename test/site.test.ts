/** Runs the real server on a throwaway database and attacks it. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createServer as createNet } from 'node:net';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { spareDb } from './db.ts';

const PORT = 4699, ORIGIN = `http://localhost:${PORT}`, dir = mkdtempSync(`${tmpdir()}/medeb-test-`);
let server: ChildProcess, nextIp = 1;
const spare = await spareDb();
process.env.DATA_DIR = dir; process.env.DATABASE_URL = spare.url; // before the imports below, which open the database
const { hashPassword, randomId, sha } = await import('../src/auth.ts');
const { all, db, one, run } = await import('../src/db.ts');
const PW = 'korean-teff-71-lamp';
type Opt = { body?: Record<string, string | string[] | Blob | Blob[]>; cookie?: string; ip?: string; headers?: Record<string, string>; multipart?: boolean };

async function http(method: string, path: string, o: Opt = {}) {
  let body: FormData | URLSearchParams | undefined;
  if (o.body) {
    body = o.multipart ? new FormData() : new URLSearchParams();
    for (const [k, v] of Object.entries(o.body)) for (const x of Array.isArray(v) ? v : [v]) (body as FormData).append(k, x as string);
  }
  const r = await fetch(ORIGIN + path, { method, body, redirect: 'manual', headers: { ...(method === 'GET' ? {} : { origin: ORIGIN }), 'x-forwarded-for': o.ip ?? `10.9.${nextIp >> 8}.${nextIp++ & 255}`, ...(o.cookie ? { cookie: o.cookie } : {}), ...o.headers } });
  return { status: r.status, headers: r.headers, loc: r.headers.get('location') ?? '', text: await r.text() };
}
const get = (p: string, o?: Opt) => http('GET', p, o), post = (p: string, o?: Opt) => http('POST', p, { body: {}, ...o });
const sid = (r: { headers: Headers }) => r.headers.getSetCookie().filter((c) => !/Max-Age=0/i.test(c)).map((c) => c.split(';')[0]).join('; ');
type Row = Record<string, number | string | null>;
const row = async (sql: string, ...p: (string | number)[]) => (await one<Row>(sql, ...p)) as Row;
/** A staff member with the given roles (a super admin unless told otherwise), signed in. */
async function staff(phone: string, roles: string[] = ['super']) {
  const u = await one<{ id: number }>("INSERT INTO users (role, name, phone, password, created_at) VALUES ('staff',?,?,?,?) RETURNING id", 'Owner', `+251${phone.slice(1)}`, await hashPassword(PW), Date.now());
  for (const r of roles) await run('INSERT INTO staff_roles (user_id, role, granted_at) VALUES (?,?,?)', u!.id, r, Date.now());
  return sid(await post('/sign-in', { body: { id: phone, password: PW } }));
}
const photo = () => sharp({ create: { width: 300, height: 200, channels: 3, background: '#a33' } }).withExif({ IFD0: { Copyright: 'SECRETMARK' }, IFD3: { GPSLatitude: '9/1 1/1 0/1' } }).jpeg().toBuffer();
const blob = async () => new Blob([new Uint8Array(await photo())]);
const draft = { category: 'shoes', title: 'Blue canvas shoes', description: 'Worn twice.', price: '900', condition: 'used', s0: '2', s3: '1' };
/**
 * Product managers that tests take turns with when adding products: the admin limit (120 actions a minute per person)
 * is real and stays, so the suite spreads its many product uploads over several accounts instead of one.
 */
const adders: string[] = [];
let nextAdder = 0;
async function adder() {
  if (adders.length < 6) adders.push(await staff(`09117771${String(adders.length).padStart(2, '0')}`, ['product']));
  return adders[nextAdder++ % adders.length]!;
}
async function add(over: Record<string, string> = {}, cookie?: string) {
  cookie ??= await adder();
  const r = await post('/owner/items/new', { cookie, multipart: true, body: { ...draft, ...over, photos: await blob() } });
  assert.equal(r.loc, '/owner/items?ok=changed', r.text.slice(0, 500));
  return (await row('SELECT * FROM items ORDER BY id DESC LIMIT 1')) as { id: number; pid: string; title: string };
}
const left = async (id: number, size = '35') => (await row('SELECT qty FROM stock WHERE item_id = ? AND size = ?', id, size))?.qty;
let nextPhone = 12000000, buyerCookie = '';
/** A customer who has done both steps of signing up, put straight into the database. The forms themselves have their own tests. */
async function buyer(over: Record<string, string> = {}) {
  const contact = over.contact ?? 'telegram', reach = over.reach ?? 'selam_t', token = randomId(40), now = Date.now();
  const { id } = (await one<{ id: number }>('INSERT INTO users (name, phone, password, contact, reach, email, created_at) VALUES (?,?,?,?,?,?,?) RETURNING id', over.name ?? 'Selam', `+251${(over.phone ?? `09${nextPhone++}`).slice(1)}`, 'none', contact, contact === 'whatsapp' ? `+251${reach.replace(/\s/g, '').slice(1)}` : reach, over.email ?? '', now))!;
  await run('INSERT INTO sessions VALUES (?,?,?,?)', sha(token), id, now, now + 3_600_000);
  return `sid=${token}`;
}
const order = async (bag: string, total: number, over: Record<string, string> = {}, ip?: string, who?: string) => {
  buyerCookie = who ?? (await buyer(over));
  return post('/order', { cookie: `${buyerCookie}; bag=${bag}`, ip, body: { method: 'delivery', region: 'sidama', city: 'hawassa', address: 'Piassa, near the church', note: '', key: randomId(22), total: String(total), ...over } });
};
const move = (pid: string, from: string, to: string, cookie = boss) => post(`/owner/orders/${pid}`, { cookie, body: { from, to } });
const lastOrder = async () => (await row('SELECT * FROM orders ORDER BY id DESC LIMIT 1')) as Row & { pid: string };

let boss = '';
// Stands in for Telegram.
const told: { url: string; body: string }[] = [];
let tgStatus = 200, chats: unknown[] = [];
const tg = createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => {
  if (q.url!.endsWith('/getUpdates')) return r.end(JSON.stringify({ ok: true, result: chats.splice(0) }));
  told.push({ url: q.url!, body: b });
  r.writeHead(tgStatus, { 'content-type': 'application/json' }).end(JSON.stringify(tgStatus === 200 ? { ok: true, result: {} } : { ok: false, description: 'busy', parameters: { retry_after: 1 } }));
}); });
// Stands in for telebirr: a real receipt page with the details changed. A number that is not listed gets telebirr's own "not correct" page.
type Paper = { birr?: string; to?: string; account?: string; at?: number; status?: string; ref?: string; http?: number };
const papers = new Map<string, Paper>(), asked: string[] = [], page1 = readFileSync('test/fixtures/telebirr-receipt.html', 'utf8'), page0 = readFileSync('test/fixtures/telebirr-not-found.html', 'utf8');
const stamp = (ms: number) => { const d = new Date(ms + 3 * 3_600_000).toISOString(); return `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)} ${d.slice(11, 19)}`; };
const paper = (ref: string, p: Paper) => page1.replaceAll('CFA1BC2D3E', p.ref ?? ref).replace('20-09-2026 07:44:22', stamp(p.at ?? Date.now())).replace(/\b150(\s*)Birr/, `${p.birr ?? '900'} Birr`).replace('>Completed<', `>${p.status ?? 'Completed'}<`)
  .replace('Commercial Bank of Ethiopia', p.to ?? 'Medeb Shop PLC').replace(/>(\s*)0003(\s*)</, `>${p.account ?? '2519****3333'}<`).replace(/Bank account number/, 'Something else');
const telebirr = createServer((q, r) => { const ref = q.url!.split('/').pop()!, p = papers.get(ref); asked.push(ref); r.writeHead(p?.http ?? 200, { 'content-type': 'text/html' }).end(p ? paper(ref, p) : page0); });
// Stands in for WhatsApp.
const wrote: { auth: string; url: string; body: { to: string; template: { name: string; components: { parameters: { text: string }[] }[] } } }[] = [];
let waAnswer: [number, object] = [200, { messages: [{ id: 'x' }] }];
const wa = createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)).on('end', () => { wrote.push({ auth: q.headers.authorization!, url: q.url!, body: JSON.parse(b) }); r.writeHead(waAnswer[0], { 'content-type': 'application/json' }).end(JSON.stringify(waAnswer[1])); }); });
// Stands in for a mail server.
const mails: { to: string; data: string }[] = []; let refuse = false;
const post25 = createNet((s) => {
  let data = '', to = '', inData = false, buf = ''; s.on('error', () => {}); s.write('220 test\r\n');
  s.on('data', (d) => { buf += d; for (let i; (i = buf.indexOf('\r\n')) >= 0;) {
    const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (inData) { if (l === '.') { inData = false; mails.push({ to, data }); data = ''; s.write('250 ok\r\n'); } else data += l + '\n'; continue; }
    if (/^EHLO/.test(l)) s.write('250-test\r\n250 AUTH PLAIN\r\n'); else if (/^AUTH/.test(l)) s.write('235 ok\r\n');
    else if (/^RCPT/.test(l)) { to = l.match(/<(.*)>/)![1]!; s.write(refuse ? '550 no such person\r\n' : '250 ok\r\n'); }
    else if (l === 'DATA') { inData = true; s.write('354 go\r\n'); } else if (l === 'QUIT') s.end('221 bye\r\n'); else s.write('250 ok\r\n');
  } });
});
const body = (m: { data: string }) => m.data.split(/\n--[^\n]+\n/).slice(1, 3).map((p) => { const [h, ...b] = p.split('\n\n'), x = b.join('\n\n'); return /base64/i.test(h!) ? Buffer.from(x, 'base64').toString() : Buffer.from(x.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, n) => String.fromCharCode(parseInt(n, 16))), 'latin1').toString(); });
const until = async (f: () => unknown) => { for (let n = 0; n < 60 && !(await f()); n++) await new Promise((r) => setTimeout(r, 100)); assert.ok(await f()); };
before(async () => {
  await Promise.all(([[tg, 4698], [telebirr, 4697], [wa, 4696], [post25, 4695]] as const).map(([s, p]) => new Promise<void>((r) => s.listen(p, '127.0.0.1', r))));
  server = spawn(process.execPath, ['src/server.ts'], { env: { ...process.env, DATABASE_URL: spare.url, PORT: String(PORT), TELEGRAM_API: 'http://127.0.0.1:4698', TELEBIRR_API: 'http://127.0.0.1:4697', WHATSAPP_API: 'http://127.0.0.1:4696', TELEBIRR_GAP: '1', MAIL_PLAIN: '1', NOTIFY_EVERY: '200', DATA_DIR: dir, TRUST_PROXY: '1', NODE_ENV: 'test', SITE_ORIGIN: ORIGIN }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => server.stdout!.once('data', r));
  boss = await staff('0911999999');
  assert.match((await order(`${(await add()).pid}.0.1`, 900)).text, /has to add a payment account/, 'no number, no order');
  assert.equal((await row('SELECT count(*) AS n FROM orders')).n, 0);
  assert.equal((await money('0911333333')).status, 303);
});
after(async () => { server.kill(); await db.end(); await spare.drop(); tg.close(); telebirr.close(); wa.close(); post25.close(); rmSync(dir, { recursive: true }); });

test('security headers are on every kind of answer', async () => {
  for (const p of ['/', '/style.css', '/nope', '/am', '/photo/x.webp', '/robots.txt']) {
    const { headers: h } = await get(p);
    const csp = h.get('content-security-policy') ?? '';
    assert.match(csp, /default-src 'none'/, p);
    // The only wildcard allowed is the Telegram Mini App host in frame-ancestors (see src/security.ts).
    assert.doesNotMatch(csp.replace('https://*.telegram.org', ''), /unsafe|\*/, p);
    assert.match(csp, /frame-ancestors 'self' https:\/\/web\.telegram\.org https:\/\/\*\.telegram\.org/, p);
    assert.equal(h.get('x-content-type-options'), 'nosniff', p);
    assert.equal(h.get('x-frame-options'), null, p); // left out on purpose: frame-ancestors lets Telegram embed the Mini App
  }
});
test('pages have no inline script or style that the policy would block', async () => {
  const i = await add();
  for (const p of ['/', '/shop', '/shop/shoes', '/shop?q=blue', `/item/blue-canvas-shoes-${i.pid}`, '/bag', '/owner', '/owner/items', `/owner/items/${i.pid}`, '/owner/settings', '/ordering', '/account', '/account/notify']) {
    const r = await get(p, { cookie: `${boss}; bag=${i.pid}.0.1` });
    assert.equal(r.status, 200, p);
    assert.doesNotMatch(r.text, /<script(?![^>]*(src=|ld\+json))|\sstyle=|\son\w+="|javascript:/i, p);
  }
});
test('requests from other sites are refused', async () => {
  for (const origin of ['https://evil.example', 'null', `http://localhost:${PORT}.evil.example`, 'http://localhost:1']) for (const p of ['/sign-in', '/order', '/bag', '/owner/settings']) assert.equal((await post(p, { cookie: boss, headers: { origin } })).status, 403, origin + p);
  assert.equal((await http('DELETE', '/owner', { cookie: boss, headers: { origin: 'https://evil.example' } })).status, 403);
});

test('staff roles: each role opens only its pages, payments need finance, and the team is guarded', async () => {
  const product = await staff('0911555001', ['product']), finance = await staff('0911555002', ['finance']), support = await staff('0911555003', ['support']);
  const business = await staff('0911555004', ['business']), both = await staff('0911555005', ['product', 'marketing']), none = await staff('0911555006', []);
  const st = async (p: string, cookie: string) => (await get(p, { cookie })).status;
  // Pages: allowed ones open, the rest look like they do not exist.
  for (const p of ['/owner/items', '/owner/categories', '/owner/compressor', '/owner/reviews', '/owner/dashboard']) assert.equal(await st(p, product), 200, `product ${p}`);
  for (const p of ['/owner/banks', '/owner/settings', '/owner/team', '/owner/audit', '/owner/users', '/owner/rewards', '/owner/orders/export.csv']) assert.equal(await st(p, product), 404, `product ${p}`);
  assert.equal((await get('/owner', { cookie: product })).loc, '/owner/dashboard', 'no orders: sent to a page they can open');
  for (const p of ['/owner', '/owner/banks', '/owner/audit', '/owner/orders/export.csv']) assert.equal(await st(p, finance), 200, `finance ${p}`);
  for (const p of ['/owner/items/new', '/owner/settings', '/owner/team']) assert.equal(await st(p, finance), 404, `finance ${p}`);
  for (const p of ['/owner/rewards', '/owner/ads', '/owner/items']) assert.equal(await st(p, both), 200, `product+marketing ${p}`);
  assert.equal(await st('/owner/banks', both), 404);
  for (const p of ['/owner', '/owner/dashboard', '/owner/items']) assert.notEqual(await st(p, none), 200, 'staff with no roles open nothing');
  assert.ok((await get('/owner/items', { cookie: business })).text.includes('View only'), 'view-only pages say so');
  // The menu lists only what the role opens.
  const menu = (await get('/owner/dashboard', { cookie: product })).text;
  assert.ok(menu.includes('href="/owner/items"') && !menu.includes('href="/owner/banks"') && !menu.includes('href="/owner/team"'));
  // Writes follow the same rules.
  assert.equal((await post('/owner/money', { cookie: finance, body: { telebirr: '0911222222', telebirrName: 'X', confirm: PW } })).status, 404);
  assert.equal((await post('/owner/items/new', { cookie: business, multipart: true, body: { ...draft, photos: await blob() } })).status, 404, 'business managers change nothing');
  assert.equal((await add({ s0: '5' }, product)).title, draft.title, 'product managers add products');
  // Confirming an order is a payment decision: finance yes, support no; support may still move delivery along.
  const i = await add({ s0: '5' }, product), a = await paying(i.pid), b = await paying(i.pid);
  assert.equal((await move(a, 'new', 'confirmed', support)).status, 404); assert.equal((await by(a)).status, 'new');
  assert.equal((await post(`/owner/orders/${a}/refuse`, { cookie: support })).status, 404);
  assert.equal((await move(a, 'new', 'confirmed', finance)).status, 303); assert.equal((await by(a)).status, 'confirmed');
  assert.equal((await move(a, 'confirmed', 'done', support)).status, 303); assert.equal((await by(a)).status, 'done');
  assert.equal((await post(`/owner/orders/${b}/delete`, { cookie: finance })).status, 404, 'only super admins delete orders');
});
test('the team page: super admins only, password every time, roles take effect, one super admin always stays', async () => {
  const other = await staff('0911555101', ['admin']), boss2 = await staff('0911555102');
  const team = (p: string, body: Record<string, string | string[]>, cookie = boss2) => post(`/owner/team${p}`, { cookie, body });
  assert.equal((await get('/owner/team', { cookie: other })).status, 404, 'admins cannot manage the team');
  assert.equal((await team('/add', { name: 'New Person', phone: '0911555103', password: 'long-enough-pass-1', roles: ['support'], confirm: PW }, other)).status, 404);
  assert.equal((await team('/add', { name: 'New Person', phone: '0911555103', password: 'long-enough-pass-1', roles: ['support'], confirm: 'wrong-password' })).loc, '/owner/team?ok=teamBadConfirm');
  assert.equal((await team('/add', { name: 'New Person', phone: '0911555103', password: 'short-pw1', roles: ['support'], confirm: PW })).loc, '/owner/team?ok=teamWeakPw', 'staff need 10 characters');
  assert.equal((await team('/add', { name: 'New Person', phone: '0911555103', password: 'long-enough-pass-1', confirm: PW })).loc, '/owner/team?ok=teamPickRole');
  assert.equal((await team('/add', { name: 'New Person', phone: '0911555103', password: 'long-enough-pass-1', roles: ['support', 'nonsense'], confirm: PW })).loc, '/owner/team?ok=teamAdded');
  const added = await row("SELECT u.id, u.role, string_agg(r.role, ',') AS roles FROM users u JOIN staff_roles r ON r.user_id = u.id WHERE u.phone = '+251911555103' GROUP BY u.id");
  assert.deepEqual([added.role, added.roles], ['staff', 'support']);
  assert.equal((await row("SELECT count(*) AS n FROM audit_log WHERE action = 'team.add'")).n, 1);
  // Changing roles signs the person out, and the new roles apply at the next sign-in.
  const theirs = sid(await post('/sign-in', { body: { id: '0911555103', password: 'long-enough-pass-1' } }));
  assert.equal((await get('/owner/items', { cookie: theirs })).status, 200);
  assert.equal((await team(`/${added.id}/roles`, { roles: ['finance'], confirm: PW })).loc, '/owner/team?ok=teamSaved');
  assert.equal((await get('/owner/items', { cookie: theirs })).status, 303, 'old session is gone');
  // Making a customer staff: only customers, with a new strong password; Google sign-in is blocked for staff elsewhere.
  const cust = await buyer({ phone: '0911555104' });
  assert.equal((await team('/promote', { phone: '0911555104', password: 'another-long-pass-2', roles: ['marketing'], confirm: PW })).loc, '/owner/team?ok=teamAdded');
  assert.equal((await get('/account', { cookie: cust })).status, 303, 'their old customer session ended');
  assert.equal((await team('/promote', { phone: '0911555102', password: 'another-long-pass-2', roles: ['marketing'], confirm: PW })).loc, '/owner/team?ok=teamNotCustomer');
  // Nobody changes their own roles, and the last super admin cannot be removed.
  const self = await row("SELECT id FROM users WHERE phone = '+251911555102'");
  assert.equal((await team(`/${self.id}/roles`, { roles: ['admin'], confirm: PW })).loc, '/owner/team?ok=teamSelf');
  await run("DELETE FROM staff_roles WHERE role = 'super' AND user_id <> ?", self.id as number);
  const otherId = await row("SELECT id FROM users WHERE phone = '+251911555101'");
  await run("INSERT INTO staff_roles (user_id, role, granted_at) VALUES (?, 'super', ?)", otherId.id as number, Date.now());
  const otherSid = sid(await post('/sign-in', { body: { id: '0911555101', password: PW } }));
  assert.equal((await team(`/${self.id}/remove`, { confirm: PW }, otherSid)).loc, '/owner/team?ok=teamRemoved', 'one of two supers can go');
  assert.equal((await team(`/${otherId.id}/remove`, { confirm: PW }, otherSid)).loc, '/owner/team?ok=teamSelf');
  // Put the main test account back as a super admin for the tests that follow.
  await run("INSERT INTO staff_roles (user_id, role, granted_at) SELECT id, 'super', ? FROM users WHERE phone = '+251911999999' ON CONFLICT DO NOTHING", Date.now());
});
/** A customer with a real password (merchants confirm payout changes with it), signed in. */
async function customer(phone: string) {
  await run('INSERT INTO users (name, phone, password, contact, reach, created_at) VALUES (?,?,?,?,?,?)', 'Selam Shop', `+251${phone.slice(1)}`, await hashPassword(PW), 'telegram', 'selam_s', Date.now());
  return sid(await post('/sign-in', { body: { id: phone, password: PW } }));
}
const apply = (cookie: string, over: Record<string, string> = {}) => post('/seller/apply', { cookie, body: { shop_name: 'Selam Fashion', phone: '0911600001', city: 'Hawassa', address: 'Piassa, near the bank', about: 'Dresses', rights: '1', ...over } });
const sellerAdd = async (cookie: string, over: Record<string, string> = {}) => post('/seller/items/new', { cookie, multipart: true, body: { ...draft, ...over, photos: await blob() } });
test('merchants: apply, get approved, and their products stay hidden until the shop reviews them', async () => {
  const selam = await customer('0911600001'), other = await customer('0911600002');
  const biz = await staff('0911600101', ['business']), prod = await staff('0911600102', ['product']);
  // Applying: checked, rights confirmed, staff cannot.
  assert.match((await get('/seller', { cookie: selam })).text, /Sell on UNIVA/);
  assert.equal((await apply(selam, { rights: '' })).status, 400);
  assert.equal((await apply(selam, { shop_name: 'x' })).status, 400);
  assert.equal((await post('/seller/apply', { cookie: prod, body: { shop_name: 'Staff Shop', phone: '0911600102', city: 'Hawassa', address: 'Somewhere 1', rights: '1' } })).status, 404, 'staff do not sell');
  assert.equal((await apply(selam)).loc, '/seller?ok=sellerApplied');
  const m = await row("SELECT m.* FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251911600001'");
  assert.deepEqual([m.status, m.commission_bp], ['pending', 1000]);
  assert.equal((await get('/seller/items', { cookie: selam })).status, 404, 'nothing to manage before approval');
  // Approval: business managers yes, product managers no.
  assert.equal((await post(`/owner/merchants/${m.id}/approve`, { cookie: prod })).status, 404);
  assert.equal((await post(`/owner/merchants/${m.id}/approve`, { cookie: biz })).status, 303);
  assert.equal((await by2(m.id as number)).status, 'approved');
  // A new product waits, hidden from the shop and the bag.
  assert.equal((await sellerAdd(selam, { title: 'Selam green dress' })).loc, '/seller/items?ok=sentReview');
  const it = await row("SELECT * FROM items WHERE title = 'Selam green dress'");
  assert.deepEqual([it.merchant_id, it.hidden, it.review], [m.id, 1, 'pending']);
  assert.ok(!(await get('/shop?q=selam')).text.includes('Selam green dress'), 'not in the shop yet');
  assert.equal((await get(`/item/x-${it.pid}`)).status, 404);
  assert.equal((await post(`/seller/items/${it.pid}/show`, { cookie: selam })).loc, '/seller/items?ok=revNotLive', 'cannot skip the review');
  assert.equal((await post(`/owner/items/${it.pid}/show`, { cookie: boss })).loc, '/owner/items?ok=revNotLive', 'nor can the shop by the side door');
  // Review: a reason is needed to reject; approving puts it on show.
  assert.equal((await post(`/owner/items/${it.pid}/review`, { cookie: prod, body: { decision: 'reject', note: '' } })).loc, '/owner/items?review=pending&ok=revNeedWhy');
  assert.equal((await post(`/owner/items/${it.pid}/review`, { cookie: biz, body: { decision: 'approve' } })).status, 404, 'business managers do not edit products');
  assert.equal((await post(`/owner/items/${it.pid}/review`, { cookie: prod, body: { decision: 'approve' } })).loc, '/owner/items?review=pending&ok=revApproved');
  assert.ok((await get('/shop?q=selam')).text.includes('Selam green dress'), 'on show after approval');
  // Changing it sends it back for review.
  assert.equal((await post(`/seller/items/${it.pid}`, { cookie: selam, multipart: true, body: { ...draft, title: 'Selam green dress v2' } })).loc, '/seller/items?ok=sentReview');
  assert.deepEqual([(await row('SELECT hidden, review FROM items WHERE id = ?', it.id as number)).hidden, (await row('SELECT review FROM items WHERE id = ?', it.id as number)).review], [1, 'pending']);
  // Other people's products do not exist for a merchant, and /owner stays closed.
  assert.equal((await apply(other, { shop_name: 'Other Shop', phone: '0911600002' })).status, 303);
  const m2 = await row("SELECT m.id FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251911600002'");
  await post(`/owner/merchants/${m2.id}/approve`, { cookie: biz });
  for (const [method, path] of [['GET', `/seller/items/${it.pid}`], ['POST', `/seller/items/${it.pid}`], ['POST', `/seller/items/${it.pid}/delete`], ['POST', `/seller/items/${it.pid}/hide`]] as const)
    assert.equal((await http(method, path, { cookie: other, body: method === 'POST' ? {} : undefined })).status, 404, `${method} ${path}`);
  assert.equal((await row('SELECT count(*) AS n FROM items WHERE id = ?', it.id as number)).n, 1);
  for (const p of ['/owner', '/owner/items', '/owner/merchants']) assert.equal((await get(p, { cookie: selam })).status, 404, p);
  // Payout account: changing where the money goes needs the password.
  const prof = { shop_name: 'Selam Fashion', phone: '0911600001', city: 'Hawassa', address: 'Piassa, near the bank', about: '', payout_provider: 'telebirr', payout_name: 'Selam T', payout_account: '0911600001' };
  assert.equal((await post('/seller/profile', { cookie: selam, body: { ...prof, confirm: 'wrong-password' } })).status, 400);
  assert.equal((await post('/seller/profile', { cookie: selam, body: { ...prof, confirm: PW } })).loc, '/seller/profile?ok=changed');
  assert.equal((await by2(m.id as number)).payout_account, '0911600001');
  // Suspending takes everything off the shop and closes the tools.
  assert.equal((await post(`/owner/merchants/${m.id}/suspend`, { cookie: biz, body: { note: 'Fake brand' } })).status, 303);
  assert.equal((await row('SELECT count(*) AS n FROM items WHERE merchant_id = ? AND hidden = 0', m.id as number)).n, 0);
  assert.equal((await get('/seller/items', { cookie: selam })).status, 404);
  assert.match((await get('/seller', { cookie: selam })).text, /paused/);
  // A merchant's account cannot be deleted from the users page.
  assert.equal((await post(`/owner/users/${m.user_id}/delete`, { cookie: boss })).loc, '/owner/users?ok=merchUserDelete');
});
const by2 = async (id: number) => (await row('SELECT * FROM merchants WHERE id = ?', id));
test('merchant money: commission is fixed per order, earnings book on delivery, payouts and refunds keep the ledger right', async () => {
  const shopA = await customer('0911600201'), shopB = await customer('0911600202');
  const biz = await staff('0911600211', ['business']), prod = await staff('0911600212', ['product']), fin = await staff('0911600213', ['finance']), sup = await staff('0911600214', ['support']);
  const mid = async (phone: string) => (await row(`SELECT m.id FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251${phone.slice(1)}'`)).id as number;
  await apply(shopA, { shop_name: 'Shop A', phone: '0911600201' }); await apply(shopB, { shop_name: 'Shop B', phone: '0911600202' });
  const a = await mid('0911600201'), b = await mid('0911600202');
  for (const m of [a, b]) await post(`/owner/merchants/${m}/approve`, { cookie: biz });
  await sellerAdd(shopA, { title: 'Shop A scarf', s0: '5' });
  const it = await row("SELECT * FROM items WHERE title = 'Shop A scarf'");
  await post(`/owner/items/${it.pid}/review`, { cookie: prod, body: { decision: 'approve' } });
  const bal = async () => (await row('SELECT COALESCE(SUM(amount), 0)::int AS n FROM ledger WHERE merchant_id = ?', a)).n;
  // The line remembers whose it is and today's commission; a later change does not touch it.
  const o1 = await paying(it.pid as string);
  await post(`/owner/merchants/${a}/commission`, { cookie: biz, body: { percent: '20' } });
  const line = await row('SELECT l.* FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE o.pid = ?', o1);
  assert.deepEqual([line.merchant_id, line.commission_bp], [a, 1000]);
  // Paid: pending for the merchant. They see the line (without the customer's details) and mark it handed over; the other shop cannot.
  assert.equal((await move(o1, 'new', 'confirmed', fin)).status, 303);
  assert.match((await get('/seller/earnings', { cookie: shopA })).text, /ETB 810/);
  const ords = (await get('/seller/orders', { cookie: shopA })).text;
  assert.ok(ords.includes('Shop A scarf') && !ords.includes('Piassa, near the church') && !ords.includes('+251'), 'no customer details for merchants');
  assert.ok(!(await get('/seller/orders', { cookie: shopB })).text.includes('Shop A scarf'));
  assert.equal((await post(`/seller/orders/${line.id}/ready`, { cookie: shopB })).status, 404);
  assert.equal((await post(`/seller/orders/${line.id}/ready`, { cookie: shopA })).status, 303);
  assert.notEqual((await row('SELECT ready_at FROM order_lines WHERE id = ?', line.id as number)).ready_at, 0);
  assert.equal(await bal(), 0, 'nothing booked before delivery');
  // Delivered: sale and commission are booked once.
  assert.equal((await move(o1, 'confirmed', 'done', sup)).status, 303);
  assert.deepEqual((await all<Row>('SELECT kind, amount FROM ledger WHERE merchant_id = ? ORDER BY id', a)).map((r) => [r.kind, r.amount]), [['sale', 900], ['commission', -90]]);
  assert.equal(await bal(), 810);
  await assert.rejects(run('UPDATE ledger SET amount = 1 WHERE merchant_id = ?', a), /never changed/);
  await assert.rejects(run('DELETE FROM ledger WHERE merchant_id = ?', a), /never changed/);
  assert.equal((await post(`/owner/orders/${o1}/delete`, { cookie: boss })).status, 404, 'orders with merchant money are kept');
  // Payouts: finance only, password, a payout account, never more than owed.
  const pay = (cookie: string, amount: string, confirm = PW) => post(`/owner/payouts/${a}`, { cookie, body: { amount, reference: 'TX-PAY-001', confirm } });
  assert.equal((await get('/owner/payouts', { cookie: biz })).status, 200);
  assert.equal((await pay(biz, '100')).status, 404, 'business managers look, they do not pay');
  assert.equal((await pay(sup, '100')).status, 404);
  assert.equal((await pay(fin, '100')).loc, '/owner/payouts?ok=payNoAccount');
  await post('/seller/profile', { cookie: shopA, body: { shop_name: 'Shop A', phone: '0911600201', city: 'Hawassa', address: 'Piassa, near the bank', about: '', payout_provider: 'telebirr', payout_name: 'Shop A', payout_account: '0911600201', confirm: PW } });
  assert.equal((await pay(fin, '100', 'wrong-password')).loc, '/owner/payouts?ok=teamBadConfirm');
  assert.equal((await pay(fin, '811')).loc, '/owner/payouts?ok=payOver');
  const both = await Promise.all([pay(fin, '500'), pay(fin, '500')]);
  assert.deepEqual(both.map((r) => r.loc).sort(), ['/owner/payouts?ok=payDone', '/owner/payouts?ok=payOver'], 'two payouts at once: only one passes');
  assert.equal(await bal(), 310);
  assert.match((await get('/seller/earnings', { cookie: shopA })).text, /Paid to you/);
  // Refund after delivery takes the merchant's earnings back (they may end up owing); a second refund is refused.
  const refund = (pid: string, cookie = fin) => post(`/owner/orders/${pid}/refund`, { cookie, body: { amount: '900', reference: 'RF-0001', note: 'Wrong colour', confirm: PW } });
  assert.equal((await refund(o1, sup)).status, 404, 'support cannot refund');
  assert.equal((await refund(o1)).loc, '/owner?status=done&ok=refundedOk');
  assert.equal(await bal(), 310 - 900 + 90);
  assert.equal((await refund(o1)).loc, '/owner?status=done&ok=stale');
  // Refund before delivery cancels the order and puts the piece back; nothing was booked.
  const before = await left(it.id as number), o2 = await paying(it.pid as string);
  await move(o2, 'new', 'confirmed', fin);
  assert.equal((await refund(o2)).loc, '/owner?status=cancelled&ok=refundedOk');
  assert.deepEqual([(await by(o2)).status, await left(it.id as number)], ['cancelled', before]);
  assert.equal(await bal(), 310 - 900 + 90);
});
test('riders: the delivery team adds and dispatches, riders see only their own deliveries and mark them done', async () => {
  const dm = await staff('0911600301', ['delivery']), sup = await staff('0911600302', ['support']), prod = await staff('0911600303', ['product']);
  const add = (body: Record<string, string>) => post('/owner/riders/add', { cookie: dm, body: { vehicle: 'motorbike', confirm: PW, ...body } });
  assert.equal((await add({ name: 'Rider One', phone: '0911600311', password: 'short-pw1' })).loc, '/owner/riders?ok=teamWeakPw');
  assert.equal((await add({ name: 'Rider One', phone: '0911600311', password: 'rider-pass-0001', confirm: 'wrong-password' })).loc, '/owner/riders?ok=teamBadConfirm');
  assert.equal((await add({ name: 'Rider One', phone: '0911600311', password: 'rider-pass-0001' })).loc, '/owner/riders?ok=riderAdded');
  assert.equal((await add({ name: 'Rider Two', phone: '0911600312', password: 'rider-pass-0002' })).loc, '/owner/riders?ok=riderAdded');
  assert.equal((await post('/owner/riders/add', { cookie: sup, body: { name: 'X', phone: '0911600313', password: 'rider-pass-0003', confirm: PW } })).status, 404, 'support looks, does not add');
  assert.equal((await get('/owner/dispatch', { cookie: sup })).status, 200);
  assert.equal((await get('/owner/dispatch', { cookie: prod })).status, 404);
  const rid = async (phone: string) => (await row(`SELECT r.id FROM riders r JOIN users u ON u.id = r.user_id WHERE u.phone = '+251${phone.slice(1)}'`)).id as number;
  const r1 = await rid('0911600311'), r2 = await rid('0911600312');
  const one1 = await post('/sign-in', { body: { id: '0911600311', password: 'rider-pass-0001' } }), rider1 = sid(one1);
  assert.equal(one1.loc, '/rider', 'riders land on their page');
  const rider2 = sid(await post('/sign-in', { body: { id: '0911600312', password: 'rider-pass-0002' } }));
  assert.equal((await get('/owner', { cookie: rider1 })).status, 404);
  assert.equal((await get('/rider', { cookie: buyerCookie || (await buyer()) })).status, 404, 'customers are not riders');
  // A paid order: dispatch suggests the least busy rider and assigns.
  const i = await add2(), key = await paying(i.pid); await move(key, 'new', 'confirmed');
  assert.match((await get('/owner/dispatch', { cookie: dm })).text, /suggested/);
  assert.equal((await post(`/owner/dispatch/${key}/assign`, { cookie: sup, body: { rider: String(r1) } })).status, 404);
  await post(`/owner/riders/${r2}/pause`, { cookie: dm });
  assert.equal((await post(`/owner/dispatch/${key}/assign`, { cookie: dm, body: { rider: String(r2) } })).loc, '/owner/dispatch?ok=dispBadRider', 'paused riders get nothing');
  assert.equal((await post(`/owner/dispatch/${key}/assign`, { cookie: dm, body: { rider: String(r1) } })).loc, '/owner/dispatch?ok=dispAssigned');
  assert.match((await get(`/order/${key}`)).text, /will bring your order/);
  // The rider sees the customer's details they need; the other rider sees nothing and can do nothing.
  const page1 = (await get('/rider', { cookie: rider1 })).text;
  assert.ok(!page1.includes('cb-viewonly'), 'the rider page is never view-only: its forms must stay visible');
  assert.ok(page1.includes('Piassa, near the church') && page1.includes('google.com/maps/search'));
  assert.ok(!(await get('/rider', { cookie: rider2 })).text.includes('Piassa, near the church'));
  for (const act of ['picked', 'delivered']) assert.equal((await post(`/rider/${key}/${act}`, { cookie: rider2 })).status, 404);
  // Picked up first, then delivered; delivering makes the order done.
  assert.equal((await post(`/rider/${key}/delivered`, { cookie: rider1 })).loc, '/rider?ok=rdPickFirst');
  assert.equal((await post(`/owner/riders/${r1}/remove`, { cookie: dm })).loc, '/owner/riders?ok=riderBusy', 'open deliveries first');
  await post(`/rider/${key}/picked`, { cookie: rider1 });
  assert.equal((await post(`/owner/dispatch/${key}/unassign`, { cookie: dm })).loc, '/owner/dispatch?ok=stale', 'cannot take back once picked up');
  assert.match((await get(`/order/${key}`)).text, /On the way with Rider/);
  // Proof of delivery: the customer's PIN, shown on their order page; wrong ones are counted and five lock it.
  const pin = (await by(key)).delivery_pin as string;
  assert.match(pin, /^\d{4}$/); assert.ok((await get(`/order/${key}`)).text.includes(`>${pin}<`), 'the customer sees their PIN');
  const wrong = pin === '0000' ? '1111' : '0000';
  assert.equal((await post(`/rider/${key}/delivered`, { cookie: rider1, multipart: true, body: { pin: wrong } })).loc, '/rider?ok=rdPinBad');
  assert.equal((await by(key)).status, 'confirmed');
  assert.equal((await post(`/rider/${key}/delivered`, { cookie: rider1, multipart: true, body: { pin, photo: await blob() } })).loc, '/rider?ok=rdDoneOk');
  assert.notEqual((await by(key)).delivery_photo, '', 'the photo is kept');
  assert.equal((await get(`/owner/orders/${key}/delivery-photo`, { cookie: dm })).status, 200, 'the delivery team sees it');
  assert.equal((await get(`/owner/orders/${key}/delivery-photo`)).status, 303, 'nobody else');
  const o = await by(key); assert.equal(o.status, 'done'); assert.notEqual(o.delivered_at, 0);
  assert.match((await get('/rider/history', { cookie: rider1 })).text, new RegExp(`Order ${o.id}`));
  // Removing a rider makes the account a customer again and ends their sessions.
  assert.equal((await post(`/owner/riders/${r1}/remove`, { cookie: dm })).loc, '/owner/riders?ok=changed');
  assert.equal((await row("SELECT role FROM users WHERE phone = '+251911600311'")).role, 'customer');
  assert.equal((await get('/rider', { cookie: rider1 })).status, 303);
});
test('delivery vehicles: the delivery team sets them, customers pick one at checkout, dispatch matches the rider', async () => {
  const dm = await staff('0911600401', ['delivery']), sup = await staff('0911600402', ['support']);
  const veh = async (key: string) => (await row('SELECT * FROM delivery_vehicles WHERE key = ?', key));
  const car = await veh('car'), bike = await veh('bike'), motor = await veh('motor');
  const edit = (id: number, body: Record<string, string>, cookie = dm) => post(`/owner/riders/vehicles/${id}`, { cookie, body: { name_en: 'Car', name_am: 'መኪና', fee: '100', pos: '3', active: '1', ...body } });
  assert.equal((await edit(car.id as number, {}, sup)).status, 404, 'support cannot change vehicles');
  assert.equal((await edit(car.id as number, {})).status, 303);
  assert.equal((await veh('car')).fee, 100);
  assert.equal((await edit(car.id as number, { fee: '-5' })).loc, '/owner/riders?ok=vehBad#vehicles');
  // One vehicle always stays on.
  await edit(bike.id as number, { name_en: 'Bike', active: '0' }); await edit(motor.id as number, { name_en: 'Motor', active: '0' });
  assert.equal((await edit(car.id as number, { active: '0' })).loc, '/owner/riders?ok=vehLast#vehicles');
  await edit(bike.id as number, { name_en: 'Bike', fee: '0', active: '1' }); await edit(motor.id as number, { name_en: 'Motor', fee: '0', active: '1' });
  // Checkout: the fee comes from the list; a made-up vehicle falls back to the first one.
  const i = await add2();
  const bagPage = (await get('/bag', { cookie: `${await buyer()}; bag=${i.pid}.0.1` })).text;
  assert.match(bagPage, /Delivery by/);
  assert.match(bagPage, /data-map-pick[^>]*data-places="\/map\/places\.json\?v=/, 'the checkout pin has place search');
  const a = await paying(i.pid, 1, { vehicle_id: String(car.id) }), oa = await by(a);
  assert.deepEqual([oa.vehicle_id, oa.vehicle_fee, oa.delivery_fee, oa.total], [car.id, 100, 100, 1000]);
  const b = await paying(i.pid, 1, { vehicle_id: '999999' }), ob = await by(b);
  assert.deepEqual([ob.vehicle_id, ob.vehicle_fee], [bike.id, 0]);
  // Dispatch suggests a rider with the vehicle the customer chose.
  const mk = async (name: string, phone: string, vid: number) => post('/owner/riders/add', { cookie: dm, body: { name, phone, password: 'rider-pass-0099', vehicle: String(vid), confirm: PW } });
  await mk('Bike Rider', '0911600411', bike.id as number); await mk('Car Rider', '0911600412', car.id as number);
  await move(a, 'new', 'confirmed');
  const board = (await get('/owner/dispatch', { cookie: dm })).text, card = board.slice(board.indexOf(`Order ${oa.id} `));
  assert.match(card.slice(0, card.indexOf('</li>')), /selected>Car Rider[^<]*suggested/);
});
test('rider pay: earned on delivery, paid by finance, never more than owed, and a refund does not take it back', async () => {
  const dm = await staff('0911600501', ['delivery']), fin = await staff('0911600502', ['finance']);
  const car = await row("SELECT * FROM delivery_vehicles WHERE key = 'car'");
  await post(`/owner/riders/vehicles/${car.id}`, { cookie: dm, body: { name_en: 'Car', name_am: 'መኪና', fee: '50', pos: '3', active: '1' } });
  await post('/owner/riders/add', { cookie: dm, body: { name: 'Pay Rider', phone: '0911600511', password: 'rider-pass-0511', vehicle: String(car.id), confirm: PW } });
  const rid = (await row("SELECT r.id FROM riders r JOIN users u ON u.id = r.user_id WHERE u.phone = '+251911600511'")).id as number;
  const rc = sid(await post('/sign-in', { body: { id: '0911600511', password: 'rider-pass-0511' } }));
  const i = await add2(), key = await paying(i.pid, 1, { vehicle_id: String(car.id) });
  await move(key, 'new', 'confirmed'); await post(`/owner/dispatch/${key}/assign`, { cookie: dm, body: { rider: String(rid) } });
  const bal = async () => (await row('SELECT COALESCE(SUM(amount), 0)::int AS n FROM rider_ledger WHERE rider_id = ?', rid)).n;
  await post(`/rider/${key}/picked`, { cookie: rc });
  assert.equal(await bal(), 0, 'nothing before delivery');
  await post(`/rider/${key}/delivered`, { cookie: rc, multipart: true, body: { pin: (await by(key)).delivery_pin as string } });
  assert.equal(await bal(), 40, '80% of the 50 birr vehicle fee');
  await assert.rejects(run('UPDATE rider_ledger SET amount = 999 WHERE rider_id = ?', rid), /never changed/);
  assert.match((await get('/rider/history', { cookie: rc })).text, /ETB 40/);
  // Paying: finance only, with the password, never more than owed, two at once cannot both pass.
  const pay = (amount: string, cookie = fin, confirm = PW) => post(`/owner/payouts/riders/${rid}`, { cookie, body: { amount, reference: 'TB-RIDER-1', confirm } });
  assert.equal((await pay('10', dm)).status, 404);
  assert.equal((await pay('10', fin, 'wrong-password')).loc, '/owner/payouts?ok=teamBadConfirm#riders');
  assert.equal((await pay('41')).loc, '/owner/payouts?ok=payOver#riders');
  const both = await Promise.all([pay('30'), pay('30')]);
  assert.deepEqual(both.map((r) => r.loc).sort(), ['/owner/payouts?ok=payDone#riders', '/owner/payouts?ok=payOver#riders']);
  assert.equal(await bal(), 10);
  // A refund after delivery is about the product: the rider keeps what they earned.
  await post(`/owner/orders/${key}/refund`, { cookie: fin, body: { amount: '950', reference: 'RF-RIDER', note: 'Damaged', confirm: PW } });
  assert.equal(await bal(), 10);
  assert.match((await get('/owner/payouts', { cookie: fin })).text, /Pay Rider/);
});
test('maps: checkout pins, live rider location from Telegram, tracking only while on the way, pickup point', async () => {
  assert.match((await get('/')).headers.get('permissions-policy') ?? '', /geolocation=\(self\)/, 'location for our own pages only');
  const dm = await staff('0911600601', ['delivery']), sup = await staff('0911600602', ['support']);
  const i = await add2();
  // Pins: stored when inside the area, ignored outside or when junk.
  const a = await paying(i.pid, 1, { lat: '7.05123', lng: '38.49511' }), b = await paying(i.pid, 1, { lat: '9.03', lng: '38.74' }), d = await paying(i.pid, 1, { lat: '7.05; DROP', lng: 'x' });
  assert.deepEqual([(await by(a)).lat, (await by(a)).lng], [7.05123, 38.49511]);
  assert.deepEqual([(await by(b)).lat, (await by(d)).lat], [null, null], 'Addis is outside the area; junk is no pin');
  // Pickup point: delivery team only, inside the area.
  assert.equal((await post('/owner/riders/pickup', { cookie: sup, body: { lat: '7.05', lng: '38.48' } })).status, 404);
  assert.equal((await post('/owner/riders/pickup', { cookie: dm, body: { lat: '1', lng: '1' } })).loc, '/owner/riders?ok=pinBad#pickup');
  assert.equal((await post('/owner/riders/pickup', { cookie: dm, body: { lat: '7.0504', lng: '38.4955' } })).loc, '/owner/riders?ok=changed#pickup');
  // A rider shares live location in Telegram: saved only for active riders.
  await post('/owner/riders/add', { cookie: dm, body: { name: 'Map Rider', phone: '0911600611', password: 'rider-pass-0611', confirm: PW } });
  const rid = (await row("SELECT r.id FROM riders r JOIN users u ON u.id = r.user_id WHERE u.phone = '+251911600611'")).id as number;
  await run("UPDATE users SET tg_chat = 6611 WHERE phone = '+251911600611'");
  const token = '12345:' + 'M'.repeat(35);
  writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token, chat: 7, bot: 'medeb_bot', since: Date.now() }), { mode: 0o600 });
  const loc = (chat: number, lat: number, lng: number, edited = false) => chats.push({ update_id: Date.now() + Math.random(), [edited ? 'edited_message' : 'message']: { location: { latitude: lat, longitude: lng, live_period: 3600 }, chat: { id: chat, type: 'private' }, from: { id: chat } } });
  loc(6611, 7.06, 38.47); loc(9999, 7.06, 38.47);
  await until(async () => (await row('SELECT last_lat FROM riders WHERE id = ?', rid)).last_lat === 7.06);
  await until(() => told.some((x) => JSON.parse(x.body).chat_id === 6611));
  assert.ok(!told.some((x) => JSON.parse(x.body).chat_id === 9999), 'strangers get nothing and are not saved');
  const n = told.length; loc(6611, 7.055, 38.48, true);
  await until(async () => (await row('SELECT last_lat FROM riders WHERE id = ?', rid)).last_lat === 7.055);
  await new Promise((r) => setTimeout(r, 400)); assert.equal(told.length, n, 'moving updates get no reply');
  loc(6611, 51.5, -0.12, true); await new Promise((r) => setTimeout(r, 600));
  assert.equal((await row('SELECT last_lat FROM riders WHERE id = ?', rid)).last_lat, 7.055, 'a point outside Ethiopia is not kept');
  rmSync(`${dir}/telegram.json`); told.splice(0); // later tests start with no Telegram messages
  // Tracking: nothing until picked up; then the rider's fresh position and the pin.
  await move(a, 'new', 'confirmed'); await post(`/owner/dispatch/${a}/assign`, { cookie: dm, body: { rider: String(rid) } });
  assert.deepEqual(JSON.parse((await get(`/order/${a}/where`)).text), { rider: null, dest: { lat: 7.05123, lng: 38.49511 } });
  assert.ok(!(await get(`/order/${a}`)).text.includes('data-map-track'));
  const rc = sid(await post('/sign-in', { body: { id: '0911600611', password: 'rider-pass-0611' } }));
  await post(`/rider/${a}/picked`, { cookie: rc });
  assert.ok((await get(`/order/${a}`)).text.includes('data-map-track'));
  assert.deepEqual(JSON.parse((await get(`/order/${a}/where`)).text).rider, { lat: 7.055, lng: 38.48 });
  assert.ok((await get('/rider', { cookie: rc })).text.includes('google.com/maps/dir/?api=1&amp;destination=7.05123,38.49511'), 'route to the pin');
  await run('UPDATE riders SET last_seen_at = 1 WHERE id = ?', rid);
  assert.equal(JSON.parse((await get(`/order/${a}/where`)).text).rider, null, 'an old position is not shown');
  assert.match((await get('/owner/dispatch', { cookie: dm })).text, /data-map-points/);
  assert.equal((await get(`/order/${randomId(22)}/where`)).status, 404);
  // The map file answers ranges.
  const r = await get('/map/hawassa.pmtiles', { headers: { range: 'bytes=0-15' } });
  assert.ok(r.status === 206 || r.status === 404, String(r.status));  // Pin maps carry the place search: our own list, served from here, with Amharic names.
  const places = await get('/map/places.json');
  assert.equal(places.status, 200);
  const list = JSON.parse(places.text) as [string, string, string, number, number, number][];
  assert.ok(list.length > 300 && list.some((p) => p[0] === 'Piassa' && p[1] === 'ፒያሳ'), 'Piassa, with its Amharic name');
  assert.ok(list.every((p) => p[3] > 6.6 && p[3] < 7.35 && p[4] > 38.2 && p[4] < 38.8), 'every place is inside the delivery area');
});
test('discovery: shops near you, shop pages, sold by — only approved shops with products on show', async () => {
  const biz = await staff('0911600701', ['business']), prod = await staff('0911600702', ['product']);
  const mk = async (phone: string, name: string, lat: string, lng: string, km = '5') => {
    const ck = await customer(phone);
    await apply(ck, { shop_name: name, phone });
    const m = await row(`SELECT m.id, m.slug FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251${phone.slice(1)}'`);
    await post(`/owner/merchants/${m.id}/approve`, { cookie: biz });
    await post('/seller/profile', { cookie: ck, body: { shop_name: name, phone, city: 'Hawassa', address: 'Somewhere 12', about: `${name} about`, lat, lng, delivery_km: km, payout_provider: '' } });
    await sellerAdd(ck, { title: `${name} item` });
    const it = await row('SELECT pid FROM items WHERE title = ?', `${name} item`);
    await post(`/owner/items/${it.pid}/review`, { cookie: prod, body: { decision: 'approve' } });
    return { ck, id: m.id as number, slug: m.slug as string, pid: it.pid as string };
  };
  const near = await mk('0911600711', 'Piassa Corner', '7.0510', '38.4800'), far = await mk('0911600712', 'Shashe Goods', '7.2000', '38.5900', '3');
  const pending = await customer('0911600713'); await apply(pending, { shop_name: 'Not Yet Shop', phone: '0911600713' });
  // Radius and pin are checked.
  assert.equal((await post('/seller/profile', { cookie: near.ck, body: { shop_name: 'Piassa Corner', phone: '0911600711', city: 'Hawassa', address: 'Somewhere 12', delivery_km: '500' } })).status, 400);
  assert.deepEqual([(await by2(near.id)).lat, (await by2(near.id)).delivery_km], [7.051, 5]);
  // The directory: only approved shops with products on show.
  const list = (await get('/shops')).text;
  assert.ok(list.includes('Piassa Corner') && list.includes('Shashe Goods') && !list.includes('Not Yet Shop'));
  // Near me: closest first, and only shops whose radius reaches you say so.
  const sorted = (await get('/shops?near=7.0500,38.4810')).text;
  assert.ok(sorted.indexOf('Piassa Corner') < sorted.indexOf('Shashe Goods'), 'closest first');
  const card = sorted.slice(sorted.indexOf('Piassa Corner'), sorted.indexOf('Shashe Goods'));
  assert.match(card, /Delivers to you/); assert.match(sorted.slice(sorted.indexOf('Shashe Goods')), /km/);
  assert.ok(!sorted.slice(sorted.indexOf('Shashe Goods')).split('</li>')[0]!.includes('Delivers to you'), 'out of its 3 km radius');
  for (const junk of ['abc', '91,500', '7.05', "7.05,38.48'--"]) assert.equal((await get(`/shops?near=${encodeURIComponent(junk)}`)).status, 200, junk);
  // Shop pages and "Sold by".
  const shopPage = (await get(`/shops/${near.slug}`)).text;
  assert.ok(shopPage.includes('Piassa Corner item'));
  assert.equal((await get('/shops/no-such-shop')).status, 404);
  const pslug = (await row("SELECT m.slug FROM merchants m WHERE shop_name = 'Not Yet Shop'")).slug;
  assert.equal((await get(`/shops/${pslug}`)).status, 404, 'not approved: no page');
  const itemUrl = (await get(`/item/x-${near.pid}`)).loc; assert.match((await get(itemUrl)).text, new RegExp(`Sold by <a href="/shops/${near.slug}">Piassa Corner</a>`));
  assert.ok((await get('/sitemap.xml')).text.includes(`/shops/${near.slug}`));
  // Suspended: gone from the directory and its page.
  await post(`/owner/merchants/${far.id}/suspend`, { cookie: biz, body: { note: 'Paused for checks' } });
  assert.ok(!(await get('/shops')).text.includes('Shashe Goods'));
  assert.equal((await get(`/shops/${far.slug}`)).status, 404);
});
test('UNIVA Food: restaurants, menus, one kitchen per order, Telegram accept/reject, late alerts', async () => {
  const biz = await staff('0911600801', ['business']), prod = await staff('0911600802', ['product']), fin = await staff('0911600803', ['finance']);
  const ck = await customer('0911600811');
  assert.equal((await apply(ck, { shop_name: 'Lake Kitchen', phone: '0911600811', kind: 'restaurant' })).status, 303);
  const m = await row("SELECT m.* FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251911600811'");
  assert.equal(m.kind, 'restaurant');
  await post(`/owner/merchants/${m.id}/approve`, { cookie: biz });
  // Always open for the test (hours past midnight are allowed); then menu items, food category only.
  const prof = { shop_name: 'Lake Kitchen', phone: '0911600811', city: 'Hawassa', address: 'Lake side road', about: 'Fish and tibs', delivery_km: '8', payout_provider: '', open_from: '00:00', open_to: '23:59', prep_min: '25' };
  assert.equal((await post('/seller/profile', { cookie: ck, body: { ...prof, open_from: '25:00' } })).status, 400);
  assert.equal((await post('/seller/profile', { cookie: ck, body: prof })).loc, '/seller/profile?ok=changed');
  assert.equal((await sellerAdd(ck, { title: 'Grilled tilapia' })).status, 400, 'restaurants post menu items only');
  assert.equal((await sellerAdd(ck, { category: 'food', title: 'Grilled tilapia', s0: '20' })).loc, '/seller/items?ok=sentReview');
  const dish = await row("SELECT * FROM items WHERE title = 'Grilled tilapia'");
  await post(`/owner/items/${dish.pid}/review`, { cookie: prod, body: { decision: 'approve' } });
  // Food pages; menus stay out of the ordinary shop.
  assert.match((await get('/food')).text, /Lake Kitchen[\s\S]*Open now/);
  assert.ok((await get(`/food/${m.slug}`)).text.includes('Grilled tilapia'));
  assert.ok(!(await get('/shop?q=tilapia')).text.includes('Grilled tilapia'));
  assert.ok(!(await get('/shops')).text.includes('Lake Kitchen'), 'restaurants are not in the shops list');
  // One kitchen per order, nothing mixed in, and only while open.
  const shopItem = await add2();
  assert.match((await order(`${dish.pid}.0.1_${shopItem.pid}.0.1`, 1800)).text, /Food orders are separate/);
  await post('/seller/busy', { cookie: ck });
  assert.match((await order(`${dish.pid}.0.1`, 900)).text, /closed or busy/);
  await post('/seller/busy', { cookie: ck });
  // A food order: short hold, then the kitchen gets it on Telegram with buttons.
  const token = '12345:' + 'F'.repeat(35);
  writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token, chat: 7, bot: 'medeb_bot', since: Date.now() }), { mode: 0o600 });
  await run("UPDATE users SET tg_chat = 8811 WHERE phone = '+251911600811'");
  const a = await paying(dish.pid as string), oa = await by(a);
  assert.equal(oa.food, 1); assert.ok(Math.abs((oa.hold_until as number) - (oa.created_at as number) - 15 * 60_000) < 5000, '15-minute hold for food');
  await move(a, 'new', 'confirmed', fin);
  assert.equal((await by(a)).kitchen, 'waiting');
  const toK = () => told.filter((x) => JSON.parse(x.body).chat_id === 8811);
  await until(() => toK().length);
  assert.match(JSON.stringify(JSON.parse(toK()[0]!.body).reply_markup), new RegExp(`k:${oa.id}:accept`));
  // A tap from someone else's chat does nothing; the owner's tap accepts.
  const tap = (from: number, act: string) => chats.push({ update_id: Date.now() + Math.random(), callback_query: { id: `q${Math.random()}`, from: { id: from }, data: `k:${oa.id}:${act}` } });
  tap(9999, 'accept'); await new Promise((r) => setTimeout(r, 600));
  assert.equal((await by(a)).kitchen, 'waiting', 'strangers cannot accept');
  await run('UPDATE orders SET tg_chat = 8812 WHERE pid = ?', a); // the customer connected Telegram
  assert.ok(!(await get('/owner/dispatch', { cookie: boss })).text.includes(`Order ${oa.id} `), 'no rider before the kitchen accepts');
  tap(8811, 'accept'); await until(async () => (await by(a)).kitchen === 'accepted');
  await until(() => told.some((x) => JSON.parse(x.body).chat_id === 8812 && JSON.parse(x.body).text.includes('cooking')));
  assert.match((await get(`/order/${a}`)).text, /cooking your order/);
  assert.equal((await post(`/seller/kitchen/${oa.id}/ready`, { cookie: ck })).loc, '/seller/orders?ok=changed');
  assert.equal((await by(a)).kitchen, 'ready');
  await until(() => told.some((x) => JSON.parse(x.body).chat_id === 8812 && JSON.parse(x.body).text.includes('ready')));
  assert.ok((await get('/owner/dispatch', { cookie: boss })).text.includes(`Order ${oa.id} `), 'ready food shows on dispatch');
  // Rejected: flagged for a refund. Late: the shop's chat hears about it once.
  const b = await paying(dish.pid as string); await move(b, 'new', 'confirmed', fin);
  const ob = await by(b);
  assert.equal((await post(`/seller/kitchen/${ob.id}/reject`, { cookie: ck })).status, 303);
  assert.match((await get('/owner?status=confirmed', { cookie: fin })).text, /refund the customer/);
  const d = await paying(dish.pid as string); await move(d, 'new', 'confirmed', fin);
  await run('UPDATE orders SET kitchen_due = 1 WHERE pid = ?', d);
  await until(() => told.some((x) => JSON.parse(x.body).chat_id === 7 && JSON.parse(x.body).text.includes('has not accepted')));
  rmSync(`${dir}/telegram.json`); told.splice(0);
});
test("UNIVA's own dishes: posted from the admin, shown on /food, no condition, ordered like any product", async () => {
  const food = (await row("SELECT id, active FROM categories WHERE slug = 'food'")) as { id: number; active: number };
  if (!food.active) await post(`/owner/categories/${food.id}/toggle`, { cookie: boss });
  try {
    assert.doesNotMatch((await get('/owner/items/new?category=food', { cookie: boss })).text, /name="condition"[^>]*>\s*<option/, 'no condition to pick for a dish');
    const dish = await add({ category: 'food', title: 'Egna egna platter', description: 'Fresh every day.', price: '450', condition: 'vintage', s0: '5', s3: '' });
    assert.equal((await row('SELECT condition FROM items WHERE id = ?', dish.id)).condition, 'new');
    const page = (await get('/food')).text;
    assert.ok(page.includes('From UNIVA') && page.includes('Egna egna platter'), 'on the Food page');
    assert.doesNotMatch((await get(`/item/${(await row('SELECT pid FROM items WHERE id = ?', dish.id)).pid}`)).text, /pd-chip">(Vintage|Brand new|Pre-loved|Like new)/);
    assert.doesNotMatch((await get('/shop/food')).text, /name="condition"/, 'no condition filter for food');
    const r = await order(`${dish.pid}.0.1`, 450);
    assert.doesNotMatch(r.text ?? '', /One restaurant per order/);
    const o = await lastOrder();
    assert.equal(o.total, 450); assert.equal(o.food, 0, 'no kitchen step: UNIVA prepares it');
  } finally {
    if (!food.active) await post(`/owner/categories/${food.id}/toggle`, { cookie: boss });
  }
});
test('receipt: only on paid orders, with the real lines and total, never before the money is in', async () => {
  const i = await add2(), key = await paying(i.pid);
  assert.ok(!(await get(`/order/${key}`)).text.includes('data-receipt'), 'not before payment');
  await move(key, 'new', 'confirmed');
  const page = (await get(`/order/${key}`)).text, o = await by(key);
  assert.ok(page.includes('data-receipt') && page.includes(i.title) && page.includes(String(o.ticket_code)));
  assert.match(page, /rp-line is-total[\s\S]*ETB 900/);
});
test('delivery PIN: five wrong tries lock it, and staff can still finish the order', async () => {
  const dm = await staff('0911600901', ['delivery']);
  await post('/owner/riders/add', { cookie: dm, body: { name: 'Pin Rider', phone: '0911600911', password: 'rider-pass-0911', confirm: PW } });
  const rid = (await row("SELECT r.id FROM riders r JOIN users u ON u.id = r.user_id WHERE u.phone = '+251911600911'")).id as number;
  const rc = sid(await post('/sign-in', { body: { id: '0911600911', password: 'rider-pass-0911' } }));
  const i = await add2(), key = await paying(i.pid); await move(key, 'new', 'confirmed');
  await post(`/owner/dispatch/${key}/assign`, { cookie: dm, body: { rider: String(rid) } }); await post(`/rider/${key}/picked`, { cookie: rc });
  const pin = (await by(key)).delivery_pin as string, wrong = pin === '0000' ? '1111' : '0000', codes: string[] = [];
  for (let n = 0; n < 6; n++) codes.push((await post(`/rider/${key}/delivered`, { cookie: rc, multipart: true, body: { pin: wrong } })).loc);
  assert.deepEqual(codes, ['/rider?ok=rdPinBad', '/rider?ok=rdPinBad', '/rider?ok=rdPinBad', '/rider?ok=rdPinBad', '/rider?ok=rdPinLocked', '/rider?ok=rdPinLocked']);
  assert.equal((await post(`/rider/${key}/delivered`, { cookie: rc, multipart: true, body: { pin } })).loc, '/rider?ok=rdPinLocked', 'even the right one, once locked');
  assert.equal((await by(key)).status, 'confirmed');
  assert.equal((await move(key, 'confirmed', 'done', dm)).status, 303, 'staff finish it after checking with the customer');
  assert.equal((await by(key)).status, 'done');
});
test('Ethiopian calendar: Fasika, feasts and fasting days match known dates', async () => {
  const { fasika, holidays, isFastingDay, holidayNear } = await import('../src/ethio.ts');
  assert.deepEqual([2024, 2025, 2026, 2027].map(fasika), ['2024-05-05', '2025-04-20', '2026-04-12', '2027-05-02']);
  assert.deepEqual(holidays(2023).filter((h) => h.key !== 'fasika').map((h) => h.date), ['2023-01-07', '2023-01-19', '2023-09-12', '2023-09-28']);
  assert.deepEqual(holidays(2024).filter((h) => h.key !== 'fasika').map((h) => h.date), ['2024-01-07', '2024-01-20', '2024-09-11', '2024-09-27']);
  const fast = { '2026-10-07': true, '2026-10-08': false, '2026-04-15': false, '2026-03-10': true, '2026-08-10': true, '2026-12-30': true, '2027-01-07': false, '2026-05-27': false, '2026-06-03': true };
  for (const [d, want] of Object.entries(fast)) assert.equal(isFastingDay(d), want, d);
  assert.deepEqual(holidayNear('2026-09-22'), { key: 'meskel', date: '2026-09-27', inDays: 5 });
  assert.equal(holidayNear('2026-10-15'), null);
});
test('fasting menu: restaurants mark dishes, /food can show only fasting food, shops cannot mark products', async () => {
  const biz = await staff('0911601001', ['business']), prod = await staff('0911601002', ['product']);
  const ck = await customer('0911601011');
  await apply(ck, { shop_name: 'Abebe Bayaynetu', phone: '0911601011', kind: 'restaurant' });
  const m = await row("SELECT m.* FROM merchants m JOIN users u ON u.id = m.user_id WHERE u.phone = '+251911601011'");
  await post(`/owner/merchants/${m.id}/approve`, { cookie: biz });
  await post('/seller/profile', { cookie: ck, body: { shop_name: 'Abebe Bayaynetu', phone: '0911601011', city: 'Hawassa', address: 'Piassa road', delivery_km: '8', payout_provider: '', open_from: '00:00', open_to: '23:59', prep_min: '20' } });
  await sellerAdd(ck, { category: 'food', title: 'Beyaynetu platter', s0: '20', fasting: '1' });
  await sellerAdd(ck, { category: 'food', title: 'Doro wat', s0: '20' });
  for (const title of ['Beyaynetu platter', 'Doro wat']) await post(`/owner/items/${(await row('SELECT pid FROM items WHERE title = ?', title)).pid}/review`, { cookie: prod, body: { decision: 'approve' } });
  assert.deepEqual([(await row("SELECT fasting FROM items WHERE title = 'Beyaynetu platter'")).fasting, (await row("SELECT fasting FROM items WHERE title = 'Doro wat'")).fasting], [1, 0]);
  const menuAll = (await get(`/food/${m.slug}`)).text, menuFast = (await get(`/food/${m.slug}?fasting=1`)).text;
  assert.ok(menuAll.includes('Beyaynetu platter') && menuAll.includes('Doro wat'));
  assert.ok(menuFast.includes('Beyaynetu platter') && !menuFast.includes('Doro wat'), 'only fasting dishes');
  assert.ok((await get('/food?fasting=1')).text.includes('Abebe Bayaynetu'));
  assert.ok(!(await get('/food?fasting=1')).text.includes('Lake Kitchen'), 'restaurants without fasting dishes are left out');
  // A shop product is never marked fasting, whatever the form says.
  const i = await add({ fasting: '1' });
  assert.equal((await row('SELECT fasting FROM items WHERE pid = ?', i.pid)).fasting, 0);
});
let itemsStaff = '';
/** Adds a product with its own product manager, so busy tests do not use up the main account's 120 admin actions a minute. */
const add2 = async () => add({ s0: '9' }, itemsStaff ||= await staff('0911777003', ['product']));
test('the shop tools need a sign-in, every one of them', async () => {
  const i = await add(); await order(`${i.pid}.0.1`, 900); const o = (await lastOrder());
  for (const l of ['', '/am']) {
    for (const p of ['/owner', '/owner/items', '/owner/items/new', `/owner/items/${i.pid}`, '/owner/settings', `/owner/orders/${o.pid}/proof`, '/OWNER', '/owner/', '//owner']) assert.notEqual((await get(l + p)).status, 200, l + p);
    for (const p of ['/owner/items/new', `/owner/items/${i.pid}`, `/owner/items/${i.pid}/hide`, `/owner/items/${i.pid}/delete`, '/owner/settings', '/owner/password', '/owner/money', `/owner/orders/${o.pid}/refuse`, `/owner/orders/${o.pid}`, `/owner/orders/${o.pid}/delete`]) for (const cookie of [undefined, 'sid=made-up'])
      assert.match((await post(l + p, { cookie, body: { ...draft, from: 'new', to: 'cancelled', phone: '0911222333' } })).loc, /sign-in/, l + p);
  }
  assert.equal((await lastOrder()).status, 'new'); assert.ok((await row('SELECT 1 FROM items WHERE id = ? AND hidden = 0', i.id))); assert.equal((await row("SELECT 1 FROM settings WHERE key = 'phone'")), undefined);
  for (const p of ['/join', '/register', '/reset/x', '/admin']) assert.equal((await get(p)).status, 404, p);
});
test('session: hashed at rest, renewed at sign-in, gone after sign-out', async () => {
  assert.ok(!(await all<{ t: string }>('SELECT token_hash AS t FROM sessions')).some((x) => boss.includes(x.t)));
  const old = await staff('0911888888'), r = await post('/sign-in', { cookie: old, body: { id: '0911888888', password: PW } }), fresh = sid(r);
  assert.notEqual(fresh, old); assert.equal((await get('/owner', { cookie: old })).status, 303, 'old token must be dead');
  assert.match(r.headers.getSetCookie().join(), /HttpOnly/); assert.match(r.headers.getSetCookie().join(), /SameSite=Lax/);
  await post('/sign-out', { cookie: fresh }); assert.equal((await get('/owner', { cookie: fresh })).status, 303);
});
test('sign-in: same answer for unknown phone and wrong password, and guessing is limited per account across addresses', async () => {
  await staff('0911777777');
  const a = await post('/sign-in', { body: { id: '0911777777', password: 'wrong-wrong-1' } }), b = await post('/sign-in', { body: { id: '0999999999', password: 'wrong-wrong-1' } });
  assert.equal(a.status, 401); assert.equal(b.status, 401); assert.equal(a.text.replaceAll('0911777777', ''), b.text.replaceAll('0999999999', ''));
  const codes: number[] = [];
  for (let i = 0; i < 10; i++) codes.push((await post('/sign-in', { body: { id: i % 2 ? '+251 911 777 777' : '0911777777', password: 'nope-nope-' + i } })).status);
  assert.deepEqual(codes.slice(-2), [429, 429]);
});
test('a forged forwarded address does not escape the address limit', async () => {
  let last = 0;
  for (let i = 0; i < 32; i++) last = (await post('/sign-in', { body: { id: `nobody${i}`, password: 'a' }, ip: `1.2.3.${i}, 10.200.0.1` })).status;
  assert.equal(last, 429);
});
test('sign-in does not send people to other sites', async () => {
  await staff('0911666666');
  for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'javascript:alert(1)']) assert.equal((await post('/sign-in', { body: { id: '0911666666', password: PW, next } })).loc, '/owner', next);
});
test('a password change needs the old one, refuses weak ones and ends every session', async () => {
  const c = await staff('0911555555'), second = sid(await post('/sign-in', { body: { id: '0911555555', password: PW } }));
  assert.equal((await post('/account/password', { cookie: second, body: { current: 'wrong', password: 'another-good-one-9' } })).status, 400);
  for (const password of ['short', 'aaaaaaaaaaaa', '1234567890', 'password12']) assert.equal((await post('/account/password', { cookie: second, body: { current: PW, password } })).status, 400, password);
  assert.equal((await post('/account/password', { cookie: second, body: { current: PW, password: 'another-good-one-9' } })).status, 303);
  for (const cookie of [c, second]) assert.equal((await get('/owner', { cookie })).status, 303);
});

test('script in items, orders and settings is shown as text', async () => {
  const x = `</script><img src=x onerror=alert(1)>"'`, i = await add({ title: `Shoe ${x}`, description: `Text ${x}` });
  const page = (await get((await get(`/item/x-${i.pid}`)).loc)).text;
  assert.ok(!page.includes('<img src=x')); assert.ok(page.includes('&lt;img src=x'));
  const ld = [...page.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => JSON.parse(m[1]!));
  assert.ok(ld.some((o) => o['@type'] === 'Product' && o.name.includes('<img src=x')), 'data stays correct inside JSON');
  const sent = await order(`${i.pid}.0.1`, 900, { name: 'S <img src=x>', note: x, method: 'delivery', address: `Bole ${x}` });
  assert.match(sent.loc, /^\/order\//);
  await post('/owner/settings', { cookie: boss, body: { address: x, hours: x } });
  for (const p of ['/owner', '/owner/items', '/owner/settings', sent.loc, '/', '/about', `/shop?q=${encodeURIComponent(x)}`]) assert.ok(!(await get(p, { cookie: boss })).text.includes('<img src=x'), p);
  assert.equal((await post('/owner/settings', { cookie: boss, body: { telegram: 'x/../../evil' } })).status, 400);
  await post('/owner/settings', { cookie: boss, body: {} });
});
test('search input is never read as SQL or search syntax', async () => {
  for (const q of [`' OR 1=1 --`, `"`, `" OR title:*`, 'NEAR(a b)', '*', 'a" AND "b', '\u0000', '%', 'x'.repeat(3000)]) for (const p of ['/shop?q=', '/shop/shoes?size=', '/shop/shoes?sort=', '/shop?min=', '/shop?page=', '/shop?category='])
    assert.ok([200, 302].includes((await get(p + encodeURIComponent(q))).status), p + q.slice(0, 20));
  for (const p of ['/shop/constructor', '/shop/__proto__', '/shop/shoes?condition=constructor', '/shop?sort=__proto__', '/photo/..%2f..%2fshop.db', '/%2e%2e/package.json', '/..%2fpackage.json', '/style.css%00', '/item/%E0%A4%A']) assert.ok((await get(p)).status < 500, p);
  assert.ok(!(await get('/..%2fpackage.json')).text.includes('"dependencies"'));
});

test('a broken or made-up bag cookie does no harm', async () => {
  const i = await add();
  for (const b of ['x', `${i.pid}.99.1`, `${i.pid}.0.9`, `${i.pid}.0.-1`, 'constructor1.0.1', '%00', '_'.repeat(5000), `${i.pid}.0.1_`.repeat(300)]) assert.equal((await get('/bag', { cookie: `bag=${b}; saved=${b}` })).status, 200, b.slice(0, 30));
  for (const size of ['99', '-1', 'x', '1']) assert.equal((await post('/bag', { body: { pid: i.pid, size } })).status === 303, size === '1', size);
  assert.equal((await post('/bag', { body: { pid: i.pid, size: '1' } })).loc, '/bag?ok=gone', 'a size the shop does not have');
});
test('several pieces at once: good ones go in, bad ones are left out and reported', async () => {
  const a = await add(), b = await add({ s3: '' }), hid = await add(); await post(`/owner/items/${hid.pid}/hide`, { cookie: boss });
  const many = (body: Record<string, string>, picks: string[], cookie?: string) => { const p = new URLSearchParams(body); for (const x of picks) p.append('pick', x); return fetch(`${ORIGIN}/bag/many`, { method: 'POST', body: p, redirect: 'manual', headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}) } }); };
  const bagOf = (r: Response) => r.headers.getSetCookie().find((x) => x.startsWith('bag='))?.split(';')[0];
  const ok = await many({ [`size-${a.pid}`]: '3' }, [a.pid, b.pid, b.pid]);
  assert.equal(ok.headers.get('location'), '/bag?ok=added'); assert.equal(bagOf(ok), `bag=${a.pid}.3.1_${b.pid}.0.1`, 'a single size needs no choice, and a repeat counts once');
  const some = await many({ [`size-${hid.pid}`]: '0' }, [a.pid, b.pid, hid.pid, 'made-up', '__proto__']);
  assert.equal(some.headers.get('location'), '/bag?ok=some'); assert.equal(bagOf(some), `bag=${b.pid}.0.1`);
  for (const size of ['99', '-1', '1', 'x']) assert.equal((await many({ [`size-${a.pid}`]: size }, [a.pid])).headers.get('location'), '/bag?ok=some', size);
  assert.equal((await many({}, [])).headers.get('location'), '/shop');
  assert.ok((await many({}, Array.from({ length: 900 }, () => randomId()))).status < 500);
  const full = await Promise.all(Array.from({ length: 13 }, () => add({ s3: '' }))), r = await many({}, full.map((x) => x.pid));
  assert.equal(r.headers.get('location'), '/bag?ok=some'); assert.equal(bagOf(r)!.split('_').length, 12);
});
test('prices and stock come from the shop, not from the customer', async () => {
  const i = await add(), n = async () => (await row('SELECT count(*) AS n FROM orders')).n, before = await n();
  assert.equal((await order(`${i.pid}.0.1`, 1)).status, 400, 'made-up total');
  assert.equal((await order(`${i.pid}.0.3`, 2700)).status, 400, 'more than there is');
  assert.equal((await order(`${i.pid}.1.1`, 900)).status, 400, 'size not in stock');
  assert.equal((await order('', 0)).status, 400, 'empty bag');
  await post(`/owner/items/${i.pid}/hide`, { cookie: boss });
  assert.equal((await order(`${i.pid}.0.1`, 900)).status, 400, 'hidden item');
  assert.equal(await n(), before);
  await post(`/owner/items/${i.pid}/show`, { cookie: boss });
  assert.equal((await order(`${i.pid}.0.2`, 1800, { status: 'done', id: '1', price: '1' })).status, 303);
  assert.equal((await lastOrder()).total, 1800); assert.equal((await lastOrder()).status, 'new');
});
test('orders: bad details refused, the same form twice is one order, three waiting per account', async () => {
  const i = await add({ s0: '20' }), bag = `${i.pid}.0.1`, key = randomId(22);
  // Checkout is delivery-only now, so a made-up method is simply ignored rather than refused.
  for (const over of [{ method: 'delivery', address: '' }, { method: 'delivery', address: 'abc' }, { key: 'short' }] as Record<string, string>[]) assert.equal((await order(bag, 900, over)).status, 400, JSON.stringify(over));
  const who = await buyer(), twice = await Promise.all([1, 2].map(() => order(bag, 900, { key }, undefined, who)));
  assert.deepEqual([...new Set(twice.map((r) => r.loc))], [`/order/${key}`]);
  assert.equal((await row('SELECT count(*) AS n FROM orders WHERE pid = ?', key)).n, 1);
  const codes = (await Promise.all([1, 2, 3, 4].map(() => order(bag, 900, {}, undefined, who)))).map((r) => r.status);
  assert.deepEqual(codes.sort(), [303, 303, 400, 400], 'three open orders at most, also when they are sent at the same moment');
  let last = 0;
  for (let n = 0; n < 31; n++) last = (await order(bag, 900, { method: 'x' }, '10.77.0.1')).status;
  assert.equal(last, 429);
});
test('an order page shows no phone or address, is not cached, and cannot be guessed by number', async () => {
  const i = await add(), r = await order(`${i.pid}.0.1`, 900, { phone: '0914123456', method: 'delivery', address: 'Secret Street 7', note: 'secret note' }), p = await get(r.loc);
  assert.equal(p.status, 200);
  for (const x of ['selam_t', '0914123456', '914123456', 'Secret Street', 'secret note', 'Selam']) assert.ok(!p.text.includes(x), x);
  assert.equal(p.headers.get('cache-control'), 'no-store'); assert.equal(p.headers.get('referrer-policy'), 'same-origin', 'private from other sites, while browsers still send Origin with the forms on it'); assert.match(p.text, /noindex/);
  assert.equal((await get(`/order/${(await lastOrder()).id}`)).status, 404);
});
test('stock: taken once on confirm, never below zero, put back on cancel', async () => {
  // Orders whose hour has passed, so the stock is free again.
  const i = await add(), mk = async (q: number) => { await order(`${i.pid}.0.${q}`, 900 * q); const p = (await lastOrder()).pid; await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', p); await until(async () => (await left(i.id)) === 2); return p; };
  const [a, b] = [await mk(2), await mk(1)];
  assert.equal((await left(i.id)), 2, 'an order that ran out takes nothing');
  await Promise.all([move(a, 'new', 'confirmed'), move(a, 'new', 'confirmed')]);
  assert.equal((await left(i.id)), 0);
  assert.match((await move(b, 'new', 'confirmed')).loc, /ok=short/);
  assert.equal((await row('SELECT status AS s FROM orders WHERE pid = ?', b)).s, 'new'); assert.equal((await left(i.id)), 0);
  await Promise.all([move(a, 'confirmed', 'cancelled'), move(a, 'confirmed', 'cancelled')]);
  assert.equal((await left(i.id)), 2, 'put back once');
  assert.match((await move(a, 'cancelled', 'confirmed')).loc, /ok=stale/);
  assert.equal((await post(`/owner/orders/${b}/delete`, { cookie: boss })).status, 404, 'an open order cannot be deleted');
});
test('a deleted item leaves old orders readable and its photo file gone', async () => {
  const i = await add(), ph = (await row('SELECT id FROM photos WHERE item_id = ?', i.id)).id as string;
  const r = await order(`${i.pid}.0.1`, 900);
  assert.equal((await post(`/owner/items/${i.pid}/delete`, { cookie: boss })).status, 303);
  assert.ok((await get(r.loc)).text.includes('Blue canvas shoes')); assert.equal((await get('/owner', { cookie: boss })).status, 200);
  assert.ok(!readdirSync(`${dir}/photos`).some((f) => f.startsWith(ph)));
});
test('hidden items are not public anywhere', async () => {
  const i = await add({ title: 'Zebra boots' }); await post(`/owner/items/${i.pid}/hide`, { cookie: boss });
  assert.equal((await get(`/item/zebra-boots-${i.pid}`)).status, 404);
  for (const p of ['/', '/shop', '/shop/shoes', '/shop?q=zebra', '/sitemap.xml', '/saved']) assert.ok(!(await get(p, { cookie: `saved=${i.pid}` })).text.includes(i.pid + '"') , p);
  assert.equal((await get(`/item/zebra-boots-${i.pid}`, { cookie: boss })).status, 200);
});

test('photos: only real images, metadata removed, safe type', async () => {
  const ad = await add(), ph = (await (await row('SELECT id FROM photos WHERE item_id = ?', ad.id))) as { id: string };
  const file = readFileSync(`${dir}/photos/${ph.id}.webp`);
  assert.ok((await photo()).includes('SECRETMARK'), 'the test photo does carry metadata');
  assert.ok(!file.includes('SECRETMARK')); assert.equal((await sharp(file).metadata()).exif, undefined);
  assert.equal((await get(`/photo/${ph.id}.webp`)).headers.get('content-type'), 'image/webp');
  const bomb = await sharp({ create: { width: 12000, height: 12000, channels: 3, background: '#000' } }).png().toBuffer();
  const bad: [string, Buffer][] = [['svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')], ['html', Buffer.from('<script>alert(1)</script>')], ['fake jpeg', Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('<script>')])], ['pixel bomb', bomb], ['tiny', await sharp({ create: { width: 5, height: 5, channels: 3, background: '#000' } }).png().toBuffer()]];
  const n = readdirSync(`${dir}/photos`).length;
  for (const [name, b] of bad) assert.equal((await post('/owner/items/new', { cookie: boss, multipart: true, body: { ...draft, photos: [new Blob([new Uint8Array(await photo())]), new Blob([new Uint8Array(b)], { type: 'image/png' })] } })).status, 400, name);
  assert.equal(readdirSync(`${dir}/photos`).length, n, 'nothing left behind after a refused upload');
});
test('large bodies are refused without sign-in', async () => {
  assert.equal((await post('/sign-in', { body: { id: 'a', password: 'x'.repeat(60_000) } })).status, 413);
  assert.equal((await post('/owner/items/new', { body: { title: 'x'.repeat(60_000) } })).status, 413);
});
test('item form: bad input refused, extra fields ignored, photo required', async () => {
  for (const over of [{ price: '0' }, { price: '-5' }, { price: '1e9' }, { s0: '-1', s3: '' }, { s0: '', s3: '' }, { s0: '1000' }, { condition: 'constructor' }, { title: 'x' }, { category: '__proto__' }] as Record<string, string>[])
    assert.equal((await post('/owner/items/new', { cookie: boss, multipart: true, body: { ...draft, ...over, photos: await blob() } })).status, 400, JSON.stringify(over));
  assert.equal((await post('/owner/items/new', { cookie: boss, multipart: true, body: draft })).status, 400);
  const i = await add({ demo: '1', hidden: '1', pid: 'x', s99: '5' });
  assert.deepEqual({ ...(await row('SELECT demo, hidden FROM items WHERE id = ?', i.id)) }, { demo: 0, hidden: 0 });
});
test('order messages: sent once, retried after a failure, no personal details, token never shown', async () => {
  const i = await add({ title: 'Told shoes' }), token = '12345:' + 'S'.repeat(35), who = { name: 'Private Person', phone: '0915123456', method: 'delivery', address: 'Hidden Road 9', note: 'quiet note' };
  assert.equal(told.length, 0, 'nothing is sent before it is connected');
  writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token, chat: 7, bot: 'medeb_bot', since: Date.now() - 1 }), { mode: 0o600 });
  tgStatus = 500;
  assert.equal((await order(`${i.pid}.0.1`, 900, who)).status, 303, 'the order works while Telegram is down');
  const key = (await lastOrder()).pid; assert.equal((await prove(key, 'TOLD123456')).status, 303);
  const id = (await lastOrder()).id as number, sent = async () => (await row('SELECT notified AS n FROM orders WHERE id = ?', id)).n;
  await until(() => told.length); assert.equal(await sent(), 0);
  const bad = (await get('/owner/settings', { cookie: boss })).text;
  assert.ok(bad.includes('medeb_bot') && bad.includes('busy') && !bad.includes(token));
  tgStatus = 200; await until(sent);
  const n = told.length; await new Promise((r) => setTimeout(r, 700)); assert.equal(told.length, n, 'not sent twice');
  assert.equal(told.at(-1)!.url, `/bot${token}/sendMessage`); assert.equal(JSON.parse(told.at(-1)!.body).chat_id, 7); assert.ok(told.at(-1)!.body.includes('Told shoes'));
  for (const t of told) for (const x of ['selam_t', 'Private Person', '915123456', 'Hidden Road', 'quiet note']) assert.ok(!t.body.includes(x), x);
  rmSync(`${dir}/telegram.json`);
});
const money = (telebirr: string, confirm = PW, cookie = boss) => post('/owner/money', { cookie, body: { telebirr, telebirrName: telebirr ? 'Medeb Shop' : '', confirm } });
const prove = async (key: string, txn: string, shot?: Blob | null, ip?: string) => post(`/order/${key}/proof`, { ip, multipart: true, body: { txn, ...(shot === null ? {} : { shot: shot ?? (await blob()) }) } });
const by = async (pid: string) => (await row('SELECT * FROM orders WHERE pid = ?', pid));
const proofs = () => readdirSync(`${dir}/proofs`);
async function paying(id: string, q = 1, over: Record<string, string> = {}) { const r = await order(`${id}.0.${q}`, 900 * q, over); assert.equal(r.status, 303, r.text.slice(0, 300)); return r.loc.slice(7); }
test('telebirr number: needs the password, is checked, and guessing is limited', async () => {
  const now = async () => (await row("SELECT value AS v FROM settings WHERE key = 'telebirr'")).v;
  assert.equal((await money('0911222222', 'wrong-wrong-1')).status, 400); assert.equal(await now(), '0911333333');
  for (const x of ['', 'abc', '12', '<b>1</b>', '1234567890123']) assert.equal((await money(x)).status, 400, x);
  await post('/owner/settings', { cookie: boss, body: { telebirr: '0900000000' } }); assert.equal(await now(), '0911333333', 'the ordinary form cannot set it');
  const other = await staff('0911444444'); let last = 0;
  for (let n = 0; n < 9; n++) last = (await money('0911333333', `guess-${n}`, other)).status;
  assert.equal(last, 429);
});
test('paying first: pieces are held, let go when the hour is over, and can be held again', async () => {
  const i = await add(), a = await paying(i.pid, 2);
  assert.equal((await left(i.id)), 0, 'held at once'); assert.equal((await order(`${i.pid}.0.1`, 900)).status, 400, 'nobody else can pay for it');
  const p = (await get(`/order/${a}`)).text; assert.ok(p.includes('0911333333') && p.includes('Medeb Shop') && p.includes('1,800'));
  await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', a); await until(async () => (await left(i.id)) === 2);
  assert.ok(!(await get(`/order/${a}`)).text.includes('0911333333'), 'no number to pay to while nothing is held');
  await Promise.all([post(`/order/${a}/hold`), post(`/order/${a}/hold`)]); assert.equal((await left(i.id)), 0, 'held once');
  await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', a); await until(async () => (await left(i.id)) === 2);
  await paying(i.pid, 1); assert.match((await post(`/order/${a}/hold`)).loc, /ok=soldout/); assert.equal((await left(i.id)), 1);
  await run('UPDATE orders SET created_at = 1 WHERE pid = ?', a); await until(async () => (await by(a)).status === 'cancelled'); assert.equal((await left(i.id)), 1, 'closing it returns nothing twice');
});
test('payment proof: private, checked, sent once, and stock is right to the end', async () => {
  const i = await add(), a = await paying(i.pid, 2), before = proofs().length;
  for (const x of ['', 'short', "A'; DROP TABLE orders", 'A'.repeat(81)]) assert.equal((await prove(a, x)).status, 400, x);
  assert.equal((await prove(a, 'CHQ0FJ403X', null)).status, 400);
  for (const b of ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', '\xff\xd8\xff']) assert.equal((await prove(a, 'CHQ0FJ403X', new Blob([b], { type: 'image/png' }))).status, 400);
  assert.equal((await prove(a, 'CHQ0FJ403X', new Blob([new Uint8Array(9 * 1024 * 1024)]))).status, 413);
  assert.equal((await prove(randomId(22), 'CHQ0FJ403X')).status, 404); assert.equal(proofs().length, before);
  await Promise.all([prove(a, ' chq0fj403x '), prove(a, 'ZZZZ999999')]); assert.equal(proofs().length, before + 1, 'one file kept');
  const o = (await by(a)), pic = `/owner/orders/${a}/proof`; assert.ok(['CHQ0FJ403X', 'ZZZZ999999'].includes(String(o.txn)));
  await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', a); await new Promise((r) => setTimeout(r, 500)); assert.equal((await left(i.id)), 0, 'a paid order keeps its pieces');
  const page = await get(`/order/${a}`); assert.ok(!page.text.includes(String(o.proof)) && !page.text.includes(String(o.txn)));
  assert.notEqual((await get(pic)).status, 200); assert.equal((await get(`/photo/${o.proof}.webp`)).status, 404);
  const seen = await get(pic, { cookie: boss }); assert.equal(seen.status, 200); assert.match(seen.headers.get('cache-control')!, /no-store/);
  assert.ok(!readFileSync(`${dir}/proofs/${o.proof}.webp`).includes('SECRETMARK'));
  const j = await add(), b = await paying(j.pid); await prove(b, String(o.txn)); assert.ok((await get('/owner', { cookie: boss })).text.includes(`also used in order ${o.id}`));
  await move(a, 'new', 'confirmed'); assert.equal((await left(i.id)), 0, 'not taken twice');
  await move(a, 'confirmed', 'cancelled'); assert.equal((await left(i.id)), 2);
  await post(`/owner/orders/${a}/delete`, { cookie: boss }); assert.ok(!proofs().includes(`${o.proof}.webp`));
});
test('a refused payment can be sent again, and an old page cannot refuse the new one', async () => {
  const i = await add(), a = await paying(i.pid); await prove(a, 'AAAA111111');
  const first = String((await by(a)).proof_at), refuse = (seen: string) => post(`/owner/orders/${a}/refuse`, { cookie: boss, body: { seen } }), n = proofs().length;
  assert.match((await refuse(first)).loc, /changed/); assert.equal((await by(a)).proof, null); assert.equal(proofs().length, n - 1); assert.equal((await left(i.id)), 1, 'still held');
  assert.match((await get(`/order/${a}`)).text, /could not find your payment/);
  await prove(a, 'BBBB222222'); assert.match((await refuse(first)).loc, /stale/); assert.equal((await by(a)).txn, 'BBBB222222');
});
test('money that arrives after the hold is kept, and the shop is told the pieces are gone', async () => {
  const i = await add({ s0: '1' }), a = await paying(i.pid);
  await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', a); await until(async () => (await left(i.id)) === 1);
  await paying(i.pid); assert.equal((await prove(a, 'LATE000001')).status, 303);
  assert.deepEqual([(await by(a)).held, (await by(a)).txn, (await left(i.id))], [0, 'LATE000001', 0]);
  assert.ok((await get('/owner', { cookie: boss })).text.includes('not kept for this order')); assert.match((await move(a, 'new', 'confirmed')).loc, /ok=short/);
});
test('one address cannot hold the whole shop', async () => {
  const i = await add({ s0: '50' }), codes: number[] = [];
  for (let n = 0; n < 11; n++) codes.push((await order(`${i.pid}.0.1`, 900, {}, '10.78.0.1')).status);
  assert.deepEqual(codes.slice(-2), [303, 429]); assert.equal((await left(i.id)), 40);
});
test('customer messages on Telegram: only to the chat that opened the link, once per change', async () => {
  const token = '12345:' + 'S'.repeat(35), i = await add({ title: 'Inbox shoes' }), a = await paying(i.pid, 1, { name: 'Private Person', phone: '0915123457', contact: 'telegram', method: 'delivery', address: 'Hidden Road 9', note: 'quiet note' });
  const to = (chat: number) => told.filter((x) => JSON.parse(x.body).chat_id === chat).map((x) => JSON.parse(x.body).text as string), say = (chat: number, text: string, type = 'private') => chats.push({ update_id: Date.now(), message: { text, chat: { id: chat, type } } });
  writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token, chat: 7, bot: 'medeb_bot', since: Date.now() }), { mode: 0o600 });
  assert.ok((await get(`/order/${a}`)).text.includes(`https://t.me/medeb_bot?start=${a}`));
  say(60, `/start ${a}`, 'group'); say(61, `/start ${randomId(22)}`); say(62, `/start ${(await by(a)).id}`); say(50, `/start ${a}`);
  await until(() => to(50).length && to(61).length && to(62).length);
  assert.ok(to(50)[0]!.includes('Inbox shoes') && to(50)[0]!.includes('Waiting for your payment'));
  assert.ok(![...to(60), ...to(61), ...to(62)].some((x) => x.includes('Inbox'))); assert.equal(to(60).length, 0);
  say(51, `/start ${a}`); await until(() => to(51).length); assert.ok(!to(51)[0]!.includes('Inbox')); assert.equal((await by(a)).tg_chat, 50, 'nobody can take it over');
  await new Promise((r) => setTimeout(r, 500)); assert.ok(!to(7).some((x) => x.includes('Inbox')), 'the shop hears about it once it is paid');
  await prove(a, 'PAID123456'); await until(() => to(7).some((x) => x.includes('Inbox') && x.includes('PAID123456')));
  await until(() => to(50).some((x) => x.includes('Payment pending')));
  const n = to(50).length; await move(a, 'new', 'confirmed'); await until(() => to(50).length > n); await new Promise((r) => setTimeout(r, 600));
  assert.equal(to(50).length, n + 1); assert.match(to(50).at(-1)!, /Confirmed/);
  for (const x of told) for (const s of ['Private Person', '915123457', 'quiet note']) assert.ok(!x.body.includes(s), s);
  assert.ok(to(50).at(-1)!.includes('Delivery to') && to(50).at(-1)!.includes('Hidden Road 9')); assert.ok(!to(50).slice(0, -1).some((x) => x.includes('Hidden Road')), 'the address only once it is confirmed'); assert.ok(!to(7).some((x) => x.includes('Hidden Road')), 'not to the shop chat');
  rmSync(`${dir}/telegram.json`);
});
test('the ready-written WhatsApp message goes to the customer of that order', async () => {
  const i = await add({ title: 'Wa & shoes' }), a = await paying(i.pid, 1, { phone: '0915777000', contact: 'whatsapp', reach: '0915 777 888' }); await prove(a, 'WAWA123456');
  assert.match((await move(a, 'new', 'confirmed')).loc, /status=confirmed/);
  const href = (await get('/owner?status=confirmed', { cookie: boss })).text.match(/https:\/\/wa\.me\/251915777888\?text=([^"]+)"/);
  assert.ok(href && decodeURIComponent(href[1]!).includes('Wa & shoes') && decodeURIComponent(href[1]!).includes(a));
  for (const p of ['/', '/about', '/ordering', '/faq', '/terms', '/privacy', '/bag']) for (const l of ['', '/am']) assert.equal((await get(l + p === '/am/' ? '/am' : l + p, { cookie: `${buyerCookie}; bag=${i.pid}.3.1` })).status, 200);
  assert.ok((await get('/bag', { cookie: buyerCookie })).text.includes(`/order/${a}`)); assert.match((await get('/ordering')).text, /Pay with your bank or wallet/);
  const t = await paying(i.pid, 1, { reach: 'Selam_T' }); await prove(t, 'TGTG123456');
  assert.ok((await get('/owner', { cookie: boss })).text.includes('https://t.me/Selam_T?text='));
});
const ago5 = () => Date.now() - 1000;
test('a payment telebirr confirms is confirmed by itself, once, and the stock is right', async () => {
  const i = await add({ title: 'Auto shoes' }), a = await paying(i.pid, 2); papers.set('GOOD000001', { birr: '1,800.00', at: ago5() });
  assert.match((await prove(a, ' good000001 ')).loc, /ok=proof/);
  assert.deepEqual([(await by(a)).status, (await by(a)).check_state, (await by(a)).held, (await left(i.id))], ['confirmed', 'ok', 1, 0]);
  assert.match((await get(`/order/${a}`)).text, /<h1>Confirmed<\/h1>/); assert.match((await get('/owner?status=confirmed', { cookie: boss })).text, /telebirr confirmed this payment/);
  await move(a, 'confirmed', 'cancelled'); assert.equal((await left(i.id)), 2);
});
test('anything telebirr does not fully confirm stays pending, with the reason for the shop and never for the customer', async () => {
  const bad: [string, Paper | null, string, RegExp][] = [
    ['BADNOTF001', null, 'notfound', /does not know this transaction/], ['BADAMNT001', { birr: '899.99' }, 'amount', /paid less/], ['BADACCT001', { account: '2519****3334' }, 'receiver', /another account/],
    ['BADACCT002', { account: '2519****333' }, 'receiver', /another account/], ['BADNAME001', { to: 'Medeb Abebe' }, 'name', /not the name/], ['BADSTAT001', { status: 'Processing' }, 'status', /not show this payment as completed/],
    ['BADSTAT002', { status: 'Reversed' }, 'status', /completed/], ['BADOLD0001', { at: Date.now() - 3_600_000 }, 'early', /before the order/], ['BADFUTR001', { at: Date.now() + 7_200_000 }, 'future', /in the future/],
    ['BADREFR001', { ref: 'OTHER00001' }, 'unreadable', /could not be read/], ['BADBIRR001', { birr: '-900' }, 'unreadable', /could not be read/], ['BADDOWN001', { http: 500 }, 'unreachable', /did not answer/],
  ];
  const i = await add({ s0: '50' });
  for (const [txn, p, why, says] of bad) {
    if (p) papers.set(txn, p);
    const a = await paying(i.pid); await prove(a, txn);
    const o = (await by(a)); assert.deepEqual([o.status, o.check_state, o.check_why, o.held], ['new', 'pending', why, 1], txn);
    const seen = await get(`/order/${a}`); assert.match(seen.text, /<h1>Payment pending<\/h1>/, txn);
    if (why !== 'notfound') assert.doesNotMatch(seen.text, says, txn);
    const own = (await get('/owner', { cookie: boss })).text; assert.match(own, /Pending payments <span class="ord-tab-n">\d+<\/span>/); assert.match(own, says, txn); assert.ok(own.includes(txn), 'the pending list opens first');
    assert.equal(Number(o.check_at) > 0, ['notfound', 'unreachable', 'unreadable', 'status'].includes(why), `${why}: asked again by itself only if that can help`);
  }
});
test('one payment never pays for two orders, not at once, not later, not after the order is deleted', async () => {
  const i = await add({ s0: '50' }); papers.set('TWICE00001', { at: Date.now() + 60_000 });
  const [a, b, c] = [await paying(i.pid), await paying(i.pid), await paying(i.pid)];
  await Promise.all([prove(a, 'TWICE00001'), prove(b, 'TWICE00001')]); await new Promise((r) => setTimeout(r, 500));
  assert.ok((await all("SELECT 1 FROM orders WHERE pid = ANY(?) AND status = 'confirmed'", [a, b])).length <= 1);
  papers.set('ONCE000001', { at: Date.now() + 60_000 }); const d = await paying(i.pid); await prove(d, 'ONCE000001'); assert.equal((await by(d)).status, 'confirmed');
  await move(d, 'confirmed', 'cancelled'); await post(`/owner/orders/${d}/delete`, { cookie: boss }); assert.equal((await by(d)), undefined);
  await prove(c, 'ONCE000001'); assert.deepEqual([(await by(c)).status, (await by(c)).check_why], ['new', 'used']);
  // Confirmed by hand counts as used too.
  const e = await paying(i.pid), f = await paying(i.pid); await prove(e, 'HAND000001'); await move(e, 'new', 'confirmed'); papers.set('HAND000001', { at: Date.now() }); await prove(f, 'HAND000001'); assert.equal((await by(f)).check_why, 'used');
});
test('a pending payment is asked about again, and the customer can correct a wrong number', async () => {
  const i = await add({ s0: '9' }), a = await paying(i.pid); await prove(a, 'LATER00001'); assert.equal((await by(a)).check_why, 'notfound');
  // Failed lookups are cached for 60 s to spare the banks (src/banks.ts); a real re-check comes minutes later, so skip the wait here.
  papers.set('LATER00001', {}); await run('DELETE FROM receipt_cache WHERE ref = ?', 'LATER00001'); await run('UPDATE orders SET check_at = 1 WHERE pid = ?', a); await until(async () => (await by(a)).status === 'confirmed');
  const b = await paying(i.pid); await prove(b, 'TYPO000001'); papers.set('RIGHT00001', {});
  assert.match((await get(`/order/${b}`)).text, /Check this reference/); assert.equal((await post(`/order/${b}/txn`, { body: { txn: '<b>' } })).status, 400);
  await post(`/order/${b}/txn`, { body: { txn: 'right00001' } }); assert.deepEqual([(await by(b)).status, (await by(b)).txn], ['confirmed', 'RIGHT00001']);
  await post(`/order/${b}/txn`, { body: { txn: 'TYPO000002' } }); assert.equal((await by(b)).txn, 'RIGHT00001', 'nothing to correct any more');
  const c = await paying(i.pid); papers.set('LOW0000001', { birr: '1' }); await prove(c, 'LOW0000001'); await post(`/order/${c}/txn`, { body: { txn: 'RIGHT00002' } }); assert.equal((await by(c)).txn, 'LOW0000001', 'only an unknown number can be changed');
  // Found receipts are cached for good (a real receipt never changes); this test rewrites one, so drop the cached copy.
  papers.set('LOW0000001', {}); await run('DELETE FROM receipt_cache WHERE ref = ?', 'LOW0000001'); const other = await post(`/owner/orders/${c}/check`); assert.ok(other.loc.includes('sign-in') || other.status >= 400); assert.equal((await by(c)).status, 'new', 'customers cannot use the shop button');
  assert.match((await post(`/owner/orders/${c}/check`, { cookie: boss })).loc, /status=confirmed/); assert.equal((await by(c)).status, 'confirmed');
});
test('a good payment for a piece that is gone is pending, not confirmed', async () => {
  const i = await add({ s0: '1' }), a = await paying(i.pid); await run('UPDATE orders SET hold_until = 1 WHERE pid = ?', a); await until(async () => (await left(i.id)) === 1); await paying(i.pid);
  papers.set('GONE000001', {}); await prove(a, 'GONE000001'); assert.deepEqual([(await by(a)).status, (await by(a)).check_why, (await by(a)).held, (await left(i.id))], ['new', 'short', 0, 0]);
  assert.equal((await row("SELECT count(*) AS n FROM used_txns WHERE txn = 'GONE000001'")).n, 0);
});
test('the shop and the customer are told by themselves, on Telegram and on WhatsApp', async () => {
  writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token: '12345:' + 'S'.repeat(35), chat: 7, bot: 'medeb_bot', since: Date.now() - 1 }), { mode: 0o600 });
  writeFileSync(`${dir}/whatsapp.json`, JSON.stringify({ id: '1234567', token: 'W'.repeat(60), template: 'medeb_order', lang: 'en', number: '+251 900', since: Date.now() - 1 }), { mode: 0o600 });
  const shop = () => told.map((x) => JSON.parse(x.body)).filter((x) => x.chat_id === 7).map((x) => x.text as string), i = await add({ title: 'News shoes', s0: '9' });
  const a = await paying(i.pid, 1, { name: 'Private Person', contact: 'whatsapp', reach: '0915 777 999' }); papers.set('NEWS000001', {}); await prove(a, 'NEWS000001');
  await until(() => wrote.length && shop().some((x) => x.includes('NEWS000001'))); await new Promise((r) => setTimeout(r, 600));
  assert.equal(wrote.length, 1, 'written once'); const m = wrote[0]!; assert.deepEqual([m.url, m.auth, m.body.to, m.body.template.name], ['/1234567/messages', `Bearer ${'W'.repeat(60)}`, '251915777999', 'medeb_order']);
  const v = m.body.template.components[0]!.parameters.map((x) => x.text); assert.equal(v[1], 'Confirmed'); assert.ok(v[2]!.includes('News shoes') && v[5]!.endsWith(`/order/${a}`)); assert.ok(v.every((x) => !/[\n\t]/.test(x)));
  assert.match(shop().at(-1)!, /PAID · Order/); assert.equal((await by(a)).told, 'whatsapp'); assert.match((await get('/owner?status=confirmed', { cookie: boss })).text, /Sent automatically on WhatsApp/);
  const b = await paying(i.pid, 1, { contact: 'whatsapp', reach: '0915777998' }); papers.set('NEWS000002', { birr: '5' }); await prove(b, 'NEWS000002');
  await until(() => shop().some((x) => x.includes('NEWS000002') && x.includes('PENDING') && x.includes('paid less')) && wrote.length === 2); assert.equal(wrote[1]!.body.template.components[0]!.parameters[1]!.text, 'Payment pending');
  // Somebody without WhatsApp: the shop gets the button to write by hand, and others still get theirs.
  waAnswer = [400, { error: { code: 131026, message: 'undeliverable' } }]; await move(b, 'new', 'confirmed'); await until(async () => (await by(b)).tg_due === 0); assert.equal((await by(b)).told, '');
  assert.ok((await get('/owner?status=confirmed', { cookie: boss })).text.includes('https://wa.me/251915777998?text='));
  waAnswer = [401, { error: { code: 190, message: 'expired' } }]; await move(b, 'confirmed', 'done'); await until(() => wrote.length === 4); await new Promise((r) => setTimeout(r, 500)); assert.equal((await by(b)).tg_due, 1, 'kept for later'); assert.equal(wrote.length, 4, 'no hammering');
  const set = (await get('/owner/settings', { cookie: boss })).text; assert.match(set, /WhatsApp said 190/); assert.ok(!set.includes('WWWWWW'));
  for (const x of wrote) assert.ok(!JSON.stringify(x.body).includes('Private Person')); rmSync(`${dir}/telegram.json`); rmSync(`${dir}/whatsapp.json`);
});
const mailOn = () => writeFileSync(`${dir}/email.json`, JSON.stringify({ host: '127.0.0.1', port: 4695, user: 'shop@example.com', pass: 'P'.repeat(16), since: Date.now() - 1 }), { mode: 0o600 });
test('email: the order, the address and the day reach a customer whose chat does not work', async () => {
  mailOn(); await post('/owner/settings', { cookie: boss, body: { deliveryDays: '2', address: 'Bole, Test Building', hours: '9 to 6' } });
  const i = await add({ title: 'Mail & <b>shoes', s0: '9' }), a = await paying(i.pid, 1, { email: 'selam@example.com', method: 'delivery', address: 'Bole <i>Edna Mall', name: 'Private Person' });
  papers.set('MAIL000001', {}); await prove(a, 'MAIL000001'); await until(() => mails.length === 1); const [text, page] = body(mails[0]!), day = new Date(Date.now() + 2 * 86_400_000 + 3 * 3_600_000).toISOString().slice(0, 10);
  assert.equal(mails[0]!.to, 'selam@example.com'); assert.match(mails[0]!.data, /Subject: UNIVA, Order \d+: Confirmed/); assert.equal((await by(a)).deliver_on, day); assert.equal((await by(a)).told, 'email');
  assert.ok(text!.includes('Delivery to: ') && text!.includes('Bole <i>Edna Mall') && text!.includes('Delivery day: ') && text!.includes(String(Number(day.slice(8)))) && text!.includes(`/order/${a}`)); assert.ok(page!.includes('Mail &amp; &lt;b&gt;shoes') && page!.includes('Bole &lt;i&gt;Edna') && !page!.includes('<i>'));
  // A new day is told again; the same day twice is not.
  const set = (on: string, time = '', cookie = boss) => post(`/owner/orders/${a}/delivery`, { cookie, body: { on, time } }), later = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  assert.notEqual((await set(later, '', '')).loc.includes('changed'), true); assert.equal((await by(a)).deliver_on, day);
  for (const x of ['', '2020-01-01', '2026-02-31', '9999-01-01', 'x']) assert.match((await set(x)).loc, /badday/, x);
  await set(later, 'afternoon'); await until(() => mails.length === 2); assert.ok(body(mails[1]!)[0]!.includes(', afternoon')); await set(later, 'afternoon'); await new Promise((r) => setTimeout(r, 500)); assert.equal(mails.length, 2);
  assert.ok((await get(`/order/${a}`)).text.includes('afternoon')); assert.ok(!(await get(`/order/${a}`)).text.includes('Edna Mall'));
  assert.match((await get('/owner?status=confirmed', { cookie: boss })).text, /Sent automatically by email/); assert.ok(!(await get('/owner/settings', { cookie: boss })).text.includes('PPPP'));
  // Not confirmed: what was typed as an address is not repeated. Pickup: the shop's address and hours.
  const b = await paying(i.pid, 1, { email: 'b@example.com', method: 'delivery', address: 'Visit evil.example now' }); await prove(b, 'NOSUCH0001'); await until(() => mails.length === 3); assert.ok(!body(mails[2]!).join().includes('evil.example')); assert.match(mails[2]!.data, /Payment pending/);
  const c = await paying(i.pid, 1, { email: 'c@example.com' }); papers.set('MAIL000003', {}); await prove(c, 'MAIL000003'); await until(() => mails.length === 4); assert.ok(body(mails[3]!)[0]!.includes('Delivery to: ') && body(mails[3]!)[0]!.includes('Piassa, near the church')); // delivery-only: no pickup address any more
});
test('email takes over when WhatsApp or Telegram refuses, and not when the chat works', async () => {
  mailOn(); const n = mails.length, i = await add({ s0: '9' });
  writeFileSync(`${dir}/whatsapp.json`, JSON.stringify({ id: '7654321', token: 'W'.repeat(60), template: 'medeb_order', lang: 'en', number: '', since: Date.now() - 1 }));
  await post('/owner/settings', { cookie: boss, body: {} });
  // The last test left WhatsApp resting after an expired token. Email waits ten minutes for it, then takes over.
  const a = await paying(i.pid, 1, { contact: 'whatsapp', reach: '0915700001', email: 'w@example.com' }); papers.set('FALL000001', {}); await prove(a, 'FALL000001'); await new Promise((r) => setTimeout(r, 600)); assert.equal(mails.length, n, 'WhatsApp gets time to come back'); assert.match((await get('/owner?status=confirmed', { cookie: boss })).text, /has not been told yet/);
  await run("UPDATE orders SET updated_at = updated_at - 700000 WHERE pid = ?", a); const w = JSON.parse(readFileSync(`${dir}/whatsapp.json`, 'utf8')); writeFileSync(`${dir}/whatsapp.json`, JSON.stringify({ ...w, since: 1 })); writeFileSync(`${dir}/email.json`, JSON.stringify({ ...JSON.parse(readFileSync(`${dir}/email.json`, 'utf8')), since: 1 }));
  await until(() => mails.length === n + 1); assert.equal((await by(a)).told, 'email'); rmSync(`${dir}/whatsapp.json`);
  // Telegram: works, then the customer blocks the bot.
  mailOn(); writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token: '12345:' + 'S'.repeat(35), chat: 7, bot: 'medeb_bot', since: Date.now() }));
  const b = await paying(i.pid, 1, { email: 't@example.com' }); await run('UPDATE orders SET tg_chat = 88 WHERE pid = ?', b); papers.set('FALL000002', {}); const m = mails.length; await prove(b, 'FALL000002'); await until(async () => (await by(b)).told === 'telegram'); assert.equal(mails.length, m, 'no email when Telegram worked');
  tgStatus = 403; await move(b, 'confirmed', 'done'); await until(() => mails.length === m + 1); tgStatus = 200; assert.equal((await by(b)).told, 'email'); assert.equal((await by(b)).tg_chat, null);
  // An address that does not exist ends the matter; the shop sees it.
  rmSync(`${dir}/telegram.json`); refuse = true; const c = await paying(i.pid, 1, { email: 'nobody@example.com' }); papers.set('FALL000003', {}); await prove(c, 'FALL000003'); await until(async () => (await by(c)).tg_due === 0); refuse = false; assert.equal((await by(c)).told, '');
  rmSync(`${dir}/email.json`);
});
test('open pages can ask whether something changed, and learn nothing else', async () => {
  const i = await add({ s0: '5' }), a = await paying(i.pid), ask = async (p: string, cookie?: string) => get(p, { cookie });
  const [o, w, s] = [(await ask(`/live/order/${a}`)).text, (await ask('/owner/live', boss)).text, (await ask('/live/shop')).text]; assert.match(o, /^[\w-]{16}$/);
  assert.ok((await ask(`/order/${a}`)).text.includes(`data-v="${o}"`)); assert.ok((await ask('/owner', boss)).text.includes(`data-v="${w}"`)); assert.ok((await ask('/shop')).text.includes(`data-v="${s}"`));
  papers.set('LIVE000001', {}); await prove(a, 'LIVE000001'); assert.notEqual((await ask(`/live/order/${a}`)).text, o); assert.notEqual((await ask('/owner/live', boss)).text, w);
  await paying(i.pid); assert.notEqual((await ask('/live/shop')).text, s, 'stock');
  assert.equal((await ask('/owner/live')).status, 303); assert.equal((await ask(`/live/order/${randomId(22)}`)).status, 404); assert.match((await ask('/live/shop')).headers.get('cache-control')!, /no-store/);
});

const up = (over: Record<string, string> = {}, o: Opt = {}) => post('/sign-up', { ...o, body: { name: 'Selam', phone: `09${nextPhone++}`, password: 'blue-teff-9', ...over } });
test('signing up: checked, never staff, one account per phone, then the place for the news, then the order', async () => {
  const n = async () => (await row('SELECT count(*) AS n FROM users')).n, before = await n();
  for (const over of [{ name: 'x' }, { phone: '+14155550100' }, { phone: '' }, { password: 'short' }, { password: '12345678' }, { password: '87654321' }, { password: 'abcdefgh' }, { phone: '0916000001', password: '916000001' }, { password: 'password1' }] as Record<string, string>[]) assert.equal((await up(over)).status, 400, JSON.stringify(over));
  assert.equal(await n(), before);
  const r = await up({ phone: '0916000002', role: 'staff', id: '1', tg_chat: '5', next: '/bag' }), c = sid(r); assert.equal(r.loc, '/welcome?next=%2Fbag'); // new accounts see the welcome step first
  const u = await row("SELECT * FROM users WHERE phone = '+251916000002'"); assert.deepEqual([u.role, u.tg_chat, u.contact], ['customer', null, '']); assert.ok(!String(u.password).includes('blue-teff'));
  for (const phone of ['0916000002', '+251 916 000 002', '0911999999']) { const again = await up({ phone, password: 'other-pass-77' }); assert.equal(again.status, 400); assert.match(again.text, /already has an account/); assert.deepEqual(again.headers.getSetCookie().filter((x) => x.startsWith('sid=')), []); }
  const both = await Promise.all([up({ phone: '0916000003' }), up({ phone: '0916000003' })]); assert.deepEqual(both.map((x) => x.status).sort(), [303, 400]);
  for (const next of ['https://evil.example', '//evil.example']) assert.equal((await up({ next })).loc, '/welcome');
  // No account: sent to sign up. No place for news: sent there. Only then an order.
  const i = await add({ s0: '9' }), bag = `bag=${i.pid}.0.1`, body = { method: 'delivery', region: 'sidama', city: 'hawassa', address: 'Piassa, near the church', key: randomId(22), total: '900' };
  assert.match((await get('/bag', { cookie: bag })).text, /\/sign-up\?next=%2Fbag/); assert.equal((await post('/order', { cookie: bag, body })).loc, '/sign-up?next=%2Fbag');
  assert.match((await get('/bag', { cookie: `${c}; ${bag}` })).text, /\/account\/notify\?next=%2Fbag/); assert.equal((await post('/order', { cookie: `${c}; ${bag}`, body })).loc, '/account/notify?next=%2Fbag');
  const news = (b: Record<string, string>, cookie = c) => post('/account/notify', { cookie, body: b });
  for (const b of [{ contact: 'fax', reach: '@selam_t' }, { contact: 'call', reach: '1' }, { contact: 'telegram', reach: '' }, { contact: 'telegram', reach: 'a b' }, { contact: 'telegram', reach: 'x/../evil?y' }, { contact: 'telegram', reach: 'https://evil.example/selam' }, { contact: 'whatsapp', reach: '@selam_t' }, { contact: 'whatsapp', reach: '12' }, ...['a@b', 'a@b.com, c@d.com', 'a@b.com\nBcc: c@d.com', '<a@b.com>', 'a b@c.com', "a'@b.com"].map((email) => ({ contact: 'telegram', reach: '@selam_t', email }))]) assert.equal((await news(b)).status, 400, JSON.stringify(b));
  assert.equal((await news({ contact: 'telegram', reach: 'https://t.me/Selam_T', email: 'selam@example.com', next: '/bag', role: 'staff' })).loc, '/bag');
  assert.deepEqual([(await row("SELECT role, contact, reach, email FROM users WHERE phone = '+251916000002'"))], [{ role: 'customer', contact: 'telegram', reach: 'Selam_T', email: 'selam@example.com' }]);
  const done = await post('/order', { cookie: `${c}; ${bag}`, body: { ...body, name: 'Somebody Else', phone: '0900000000', user_id: '1', reach: 'other_one' } }); assert.equal(done.loc, `/order/${body.key}`);
  const o = await by(body.key); assert.deepEqual([o.name, o.phone, o.reach, o.email, o.user_id], ['Selam', '+251916000002', 'Selam_T', 'selam@example.com', u.id], 'from the account, not from the request');
  assert.ok((await get('/account', { cookie: c })).text.includes(`/order/${body.key}`));
  // A change of mind reaches the open order too.
  await news({ contact: 'whatsapp', reach: '0915 777 123', email: '' }); assert.deepEqual([(await by(body.key)).contact, (await by(body.key)).reach], ['whatsapp', '+251915777123']);
});
test('a customer account opens nothing of the shop and nothing of other customers', async () => {
  const i = await add({ s0: '9' }), a = await paying(i.pid), mine = buyerCookie, other = sid(await up()); await prove(a, 'PEEK000001');
  for (const l of ['', '/am']) {
    for (const p of ['/owner', '/owner/live', '/owner/items', '/owner/items/new', `/owner/items/${i.pid}`, '/owner/settings', `/owner/orders/${a}/proof`]) assert.equal((await get(l + p, { cookie: mine })).status, 404, l + p);
    for (const p of ['/owner/items/new', `/owner/items/${i.pid}`, `/owner/items/${i.pid}/delete`, '/owner/settings', '/owner/money', `/owner/orders/${a}`, `/owner/orders/${a}/check`, `/owner/orders/${a}/refuse`, `/owner/orders/${a}/delete`, `/owner/orders/${a}/delivery`]) assert.equal((await post(l + p, { cookie: mine, body: { ...draft, from: 'new', to: 'confirmed', confirm: PW } })).status, 404, l + p);
  }
  assert.equal((await by(a)).status, 'new'); assert.equal((await post('/owner/items/new', { cookie: mine, body: { title: 'x'.repeat(60_000) } })).status, 413, 'no large uploads either');
  await post(`/owner/items/${i.pid}/hide`, { cookie: boss }); assert.equal((await get(`/item/x-${i.pid}`, { cookie: mine })).status, 404);
  assert.ok((await get('/account', { cookie: mine })).text.includes(a)); assert.ok(!(await get('/account', { cookie: other })).text.includes(a)); assert.ok(!(await get('/bag', { cookie: other })).text.includes(a));
  assert.match((await get('/account', { cookie: mine })).headers.get('cache-control')!, /no-store/);
  for (const p of ['/account', '/account/notify', '/account/live']) assert.match((await get(p)).loc, /^\/sign-in\?next=/); for (const p of ['/account/notify', '/account/password', '/account/telegram/off']) assert.match((await post(p)).loc, /^\/sign-in\?next=/);
  // Signing in with a wish to open the shop tools ends on the own page, not in a circle.
  await up({ phone: '0916000010' }); assert.equal((await post('/sign-in', { body: { id: '0916000010', password: 'blue-teff-9', next: '/owner' } })).loc, '/account'); assert.equal((await post('/sign-in', { body: { id: '0916000010', password: 'blue-teff-9', next: '/bag' } })).loc, '/bag');
});
test('connecting Telegram to the account: later orders arrive by themselves, only there, and it can be undone', async () => {
  const link = () => writeFileSync(`${dir}/telegram.json`, JSON.stringify({ token: '12345:' + 'S'.repeat(35), chat: 7, bot: 'medeb_bot', since: Date.now() }), { mode: 0o600 });
  const to = (chat: number) => told.map((x) => JSON.parse(x.body)).filter((x) => x.chat_id === chat).map((x) => x.text as string), say = (chat: number, text: string) => chats.push({ update_id: Date.now() + Math.random(), message: { text, chat: { id: chat, type: 'private' } } });
  link(); const i = await add({ title: 'Trace shoes', s0: '9' }), c = sid(await up({ phone: '0916000020' })), other = sid(await up());
  assert.equal((await post('/account/notify', { cookie: c, body: { contact: 'telegram', reach: '@trace_me', next: '/bag' } })).loc, '/account/notify?next=%2Fbag', 'one more press first');
  const code = (x: string) => x.match(/medeb_bot\?start=([2-9a-zA-Z]{22})/)?.[1], page = (await get('/account', { cookie: c })).text, key = code(page)!; assert.ok(key); assert.equal(code((await get('/account/notify', { cookie: c })).text), key); assert.notEqual(code((await get('/account', { cookie: other })).text), key);
  const first = (await order(`${i.pid}.0.1`, 900, {}, undefined, c)).loc.slice(7); assert.equal(code((await get(`/order/${first}`, { cookie: c })).text), key, 'the owner connects the account'); assert.equal(code((await get(`/order/${first}`)).text), first, 'somebody who only has the address does not see the account code');
  const mark = (await get('/account/live', { cookie: c })).text; say(70, `/start ${key}`); await until(() => to(70).some((x) => x.includes('Connected')) && to(70).some((x) => x.includes('Trace shoes')));
  assert.notEqual((await get('/account/live', { cookie: c })).text, mark); assert.match((await get('/account', { cookie: c })).text, /Telegram is connected/);
  say(71, `/start ${key}`); await until(() => to(71).length); assert.ok(!to(71)[0]!.includes('Connected'), 'the code works once'); assert.equal((await row("SELECT tg_chat AS t FROM users WHERE phone = '+251916000020'")).t, 70);
  const second = (await order(`${i.pid}.0.1`, 900, {}, undefined, c)).loc.slice(7); await until(() => to(70).some((x) => x.includes('Waiting for your payment') && x.includes(second))); papers.set('TRACE00001', {}); await prove(second, 'TRACE00001'); await until(async () => to(70).some((x) => x.includes('Confirmed') && x.includes(second)) && (await by(second)).told === 'telegram');
  // A lost password: the link goes to that chat only, works once, and ends every session.
  const says = async (phone: string) => { const r = await post('/forgot', { body: { phone } }); return [r.status, r.loc]; }; assert.deepEqual(await says('0916000020'), await says('0999999998')); assert.deepEqual(await says('0911999999'), [303, '/sign-in?ok=forgot']);
  await until(() => to(70).some((x) => x.includes('/reset/'))); const reset = to(70).find((x) => x.includes('/reset/'))!.match(/\/reset\/[\w-]{43}/)![0]; assert.equal(told.filter((x) => x.body.includes('/reset/')).length, 1, 'nothing for strangers or staff');
  assert.equal((await get(reset)).status, 200); assert.ok(!(await all<{ h: string | null }>('SELECT reset_hash AS h FROM users')).some((x) => x.h && reset.includes(x.h)), 'hashed at rest');
  assert.equal((await post(reset, { body: { password: '12345678' } })).status, 400); const used = await Promise.all([1, 2].map(() => post(reset, { body: { password: 'green-teff-8' } }))); assert.equal(used.filter((x) => x.loc.includes('ok=password')).length, 1);
  assert.match((await get(reset)).loc, /oldlink/); assert.match((await get(`/reset/${'A'.repeat(43)}`)).loc, /oldlink/); assert.equal((await get('/account', { cookie: c })).status, 303);
  const fresh = sid(await post('/sign-in', { body: { id: '0916000020', password: 'green-teff-8' } })); assert.equal((await get('/account', { cookie: fresh })).status, 200);
  await post('/account/telegram/off', { cookie: fresh }); const n = to(70).length; await move(second, 'confirmed', 'done'); await new Promise((r) => setTimeout(r, 700)); assert.equal(to(70).length, n, 'silent after disconnecting');
  // Too old a link is dead.
  await run("UPDATE users SET tg_chat = 72 WHERE phone = '+251916000020'"); await post('/forgot', { body: { phone: '0916000020' } }); await until(() => to(72).some((x) => x.includes('/reset/'))); await run("UPDATE users SET reset_until = 1 WHERE phone = '+251916000020'"); assert.match((await get(to(72).at(-1)!.match(/\/reset\/[\w-]{43}/)![0])).loc, /oldlink/);
  rmSync(`${dir}/telegram.json`);
});
test('two customers, one last piece: only one gets it', async () => {
  const ed = await staff('0911777002', ['product']); // its own account: the 120 admin actions a minute are per person
  for (let round = 0; round < 5; round++) {
    const i = await add({ s0: '1', s3: '' }, ed), who = await Promise.all(Array.from({ length: 8 }, () => buyer())), got = await Promise.all(who.map((c) => order(`${i.pid}.0.1`, 900, {}, undefined, c)));
    assert.deepEqual([got.filter((r) => r.status === 303).length, await left(i.id)], [1, 0]);
  }
});
test('search finds words in both languages, parts of words and any order', async () => {
  // Its own staff account: by now the main one has used up its 120 admin actions a minute (the limiter is meant to stop that).
  await add({ title: 'Wool/linen Coat ÉCRU', description: 'የሐበሻ ቀሚስ፣ ጥጥ' }, await staff('0911777001'));
  for (const q of ['linen', 'wool', 'lin', 'coat wool', 'COAT', 'écru', 'ቀሚስ', 'የሐበሻ', 'ጥጥ']) assert.ok((await get(`/shop?q=${encodeURIComponent(q)}`)).text.includes('Wool/linen Coat'), q);
  for (const q of ['inen', 'coat silk', "'", '\\', "coat' | 'shoes", ':*', '!coat']) { const r = await get(`/shop?q=${encodeURIComponent(q)}`); assert.equal(r.status, 200, q); if (q !== '!coat') assert.ok(!r.text.includes('Wool/linen Coat'), q); }
});
test('every page works in both languages', async () => {
  for (const l of ['', '/am']) for (const p of ['/shop', '/shop/women', '/shop/shoes', '/bag', '/saved', '/about', '/ordering', '/faq', '/terms', '/privacy', '/sign-in', '/sign-up', '/forgot', '/account', '/account/notify', '/account/orders', '/account/payments', '/account/security', '/account/preferences', '/owner', '/owner?status=done', '/owner/items', '/owner/items/new', '/owner/items/new?category=bags', '/owner/settings']) {
    const r = await get(l + p, { cookie: /^\/(owner|account)/.test(p) ? boss : undefined });
    assert.equal(r.status, 200, l + p);
    assert.match(r.text, l ? /<html lang="am"(?: data-theme="(?:light|dark)")?>/ : /<html lang="en"(?: data-theme="(?:light|dark)")?>/);
  }
});

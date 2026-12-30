import { readFile } from 'node:fs/promises';
import { Hono } from 'hono';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { checkPassword, endSessions, hashPassword, me, needUser, phoneNumber, randomId, weakPassword } from '../auth.ts';
import { CATEGORIES, CATEGORY_ICONS, CONDITIONS, allCategoryRows, cat, loadCategories } from '../catalog.ts';
import { PROVIDERS, activePaymentAccounts, allPaymentAccounts, ensureDefaultPaymentAccount, paymentAccountById, providerInfo, type ProviderId } from '../banks.ts';
import { CONTENT_KEYS, adById, allAds, allDeliveryZones, allHeroSlides, allSiteContent, dropBrandImage, heroSlideById, isVideoFile, logAudit, recentAudit, saveSiteContent, storeAdMedia, storeBrandImage } from '../cms.ts';
import { config } from '../config.ts';
import type { C, Env } from '../context.ts';
import { all, one, run, tx } from '../db.ts';
import { ago, isKey, money, num, pick, sizeName, type Key } from '../i18n.ts';
import { dropLink, lastError, orderText, readLink, saveLink, stateKey, telegram, tellCustomers, wayError } from '../notify.ts';
import { NEXT, addisDay, checkAgain, linesOfAll, moveOrder, orderBy, refuseProof, sameTxn, setDelivery, type Line, type Order, type Status } from '../orders.ts';
import { BadPhoto, addPhoto, dropAvatar, dropFiles, dropProof, photosOf, readPhoto, readProof, storePhoto, type Photo } from '../photos.ts';
import { MIN, limit } from '../security.ts';
import { SETTINGS, anyItem, everyItem, itemWords, oneLine, readDraft, readFilters, saveSetting, search, setStock, settings, sizesOf, slugOf, stockOf, str, type Draft, type Item, type Settings } from '../shop.ts';
import { checkPayments } from '../verify.ts';
import { allPromoCodes, allTasks, awardCoins, ensureStarterTasks, onOrderConfirmedRewards, rewardConfig, saveRewardConfig } from '../rewards.ts';
import { taskSocialIcon } from './rewards.ts';
import { ordersMark, shopMark } from '../live.ts';
import { checkMail, dropMail, emailAddress, readMail, saveMail } from '../mail.ts';
import { dropWa, readWa, saveWa, waNumber } from '../whatsapp.ts';
import { eyebrow, field, icon, localPhone, page, uploadZone, verifiedBadge, view, type V } from '../views/layout.ts';
import { HELP } from '../views/help.ts';
import { STAFF_ROLES, can, canOpen, guard, isStaffRole, type Perm, type StaffRole } from '../roles.ts';
import { MERCHANT_STATUSES, merchantById, merchantNames, setMerchantStatus, type Merchant, type MerchantStatus } from '../merchants.ts';
import { balances, recordPayout, recordRiderPayout, reverseSales, riderBalances } from '../money.ts';
import { FRESH_MS, km, readPin } from '../geo.ts';
import { DEFAULT_SHARE_BP, shopPoint, activeVehicles, allVehicles, assignRider, riderBoard, riderById, suggestRider, tellRider, unassignRider, vehicleName } from '../riders.ts';

/** Everything the shop does. Staff accounts are made on the command line only: signing up on the site never gives access here. */
export const owner = new Hono<Env>();

owner.use('/owner', needUser);
owner.use('/owner/*', needUser);
owner.use('/owner', guard);
owner.use('/owner/*', guard);
owner.use('/owner/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') limit(`adm-write:${me(c).id}`, 120, MIN);
  return next();
});
/** Pages that can be seen with a view permission; changing anything there needs one of these. */
const EDIT_PERMS: Record<string, Perm[]> = {
  '/owner': ['orders.pay', 'orders.manage'], '/owner/items': ['items.edit'], '/owner/categories': ['items.edit'], '/owner/reviews': ['reviews.edit'],
  '/owner/rewards': ['growth.edit'], '/owner/ads': ['growth.edit'], '/owner/brand': ['brand.edit', 'delivery.edit'], '/owner/users': ['users.edit'],
  '/owner/banks': ['banks.edit'], '/owner/settings': ['settings.edit', 'money', 'integrations'], '/owner/merchants': ['merchants.manage'],
};
const roleList = (c: C) => c.get('access').roles.map((r) => view(c).t(`role_${r}` as Key)).join(' · ') || 'Staff';
const tabs = (c: C, on: string) => {
  const { t, u } = view(c);
  const who = c.get('user');
  const due = can(c, 'orders.view') ? c.get('newOrders') : 0;
  const init = (who?.name || 'A').trim().slice(0, 2).toUpperCase();
  const groups: { label: Key; items: { p: string; k: Key; ico: string; badge?: number }[] }[] = [
    { label: 'adminGrpOverview', items: [
      { p: '/owner/dashboard', k: 'dashTab', ico: 'dashboard' },
      { p: '/owner', k: 'orders', ico: 'box', badge: due || undefined },
    ] },
    { label: 'adminGrpDelivery', items: [
      { p: '/owner/dispatch', k: 'dispTab', ico: 'pin' },
      { p: '/owner/riders', k: 'ridersTab', ico: 'users' },
    ] },
    { label: 'adminGrpCatalog', items: [
      { p: '/owner/items', k: 'myItems', ico: 'shirt' },
      { p: '/owner/categories', k: 'catsTab', ico: 'dashboard' },
      { p: '/owner/merchants', k: 'merchTab', ico: 'store' },
      { p: '/owner/payouts', k: 'payoutsTab', ico: 'card' },
      { p: '/owner/compressor', k: 'compTab', ico: 'sliders' },
      { p: '/owner/banks', k: 'banksTab', ico: 'card' },
    ] },
    { label: 'adminGrpGrowth', items: [
      { p: '/owner/rewards', k: 'rwTab', ico: 'star' },
      { p: '/owner/ads', k: 'adsTab', ico: 'megaphone' },
    ] },
    { label: 'adminGrpSystem', items: [
      { p: '/owner/users', k: 'usersTab', ico: 'users' },
      { p: '/owner/team', k: 'teamTab', ico: 'shield' },
      { p: '/owner/reviews', k: 'revTab', ico: 'star' },
      { p: '/owner/brand', k: 'cmsTabBrand', ico: 'sliders' },
      { p: '/owner/audit', k: 'cmsTabAudit', ico: 'shield' },
      { p: '/owner/settings', k: 'settings', ico: 'lock' },
    ] },
  ];
  // Everybody sees only the pages their roles open.
  for (const g of groups) g.items = g.items.filter((it) => canOpen(c, it.p));
  const shown = groups.filter((g) => g.items.length);
  const activeItem = shown.flatMap((g) => g.items).find((it) => it.p === on);
  const activeGroup = shown.find((g) => g.items.some((it) => it.p === on));
  const edit = EDIT_PERMS[on], viewOnly = !!edit && !can(c, ...edit);
  return html`<div class="cb-mesh" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="adm-mobile-bar">
    <button type="button" class="adm-burger" aria-label="${t('adminToggleSide')}" data-adm-open>${icon('menu')}</button>
    <a class="adm-mobile-title" href="${u(activeItem?.p ?? '/owner/dashboard')}">${activeItem ? t(activeItem.k) : t('shopPanel')}</a>
    ${due ? html`<a class="adm-mobile-badge" href="${u('/owner')}">${due}</a>` : html`<span class="adm-mobile-spacer"></span>`}
  </div>
  <header class="adm-topbar" aria-label="${t('shopPanel')}">
    <div class="adm-topbar-l">
      <button type="button" class="adm-top-icon" aria-label="${t('adminToggleSide')}" data-adm-collapse>${icon('panelLeft')}</button>
      <span class="adm-top-sep" aria-hidden="true"></span>
      <nav class="adm-crumb" aria-label="Breadcrumb">
        <a href="${u('/owner/dashboard')}">UNIVA</a>
        <span class="adm-crumb-slash" aria-hidden="true">/</span>
        <span aria-current="page">${activeItem ? t(activeItem.k) : t('shopPanel')}</span>
      </nav>
    </div>
    <div class="adm-topbar-r">
      ${canOpen(c, '/owner') ? html`<a class="adm-top-pill" href="${u('/owner')}">${icon('search')}<span>${t('orders')}</span>${due ? html`<b class="adm-top-count">${due}</b>` : ''}</a>` : ''}
      <a class="adm-top-store" href="${u('/')}" target="_blank" rel="noopener noreferrer">${icon('store')}<span>Live store</span></a>
      <button type="button" class="adm-top-icon" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
      <a class="adm-top-user" href="${u('/account')}" title="${who?.name ?? 'Admin'}">
        ${who?.avatar ? html`<img src="/avatar/${who.avatar}" width="26" height="26" alt="">` : html`<span class="adm-top-av">${init}</span>`}
      </a>
    </div>
  </header>
  <div class="adm-backdrop" data-adm-close></div>
  <aside class="adm-side" aria-label="${t('shopPanel')}" data-adm-side>
    <div class="adm-side-head">
      <a class="adm-brand" href="${u('/owner/dashboard')}">
        <span class="adm-brand-mark"><img src="/icon-192.png" width="28" height="28" alt=""></span>
        <span class="adm-brand-txt"><b>UNIVA</b><small>Dashboard</small></span>
      </a>
      <button type="button" class="adm-close-btn" aria-label="${t('adminToggleSide')}" data-adm-close>${icon('x')}</button>
    </div>
    <nav class="adm-nav">
      ${shown.map((g) => html`<div class="adm-group">
        <span class="adm-grp-lbl">${t(g.label)}</span>
        ${g.items.map((it) => html`<a class="adm-link${it.p === on ? ' on' : ''}" href="${u(it.p)}" data-tip="${t(it.k)}" aria-label="${t(it.k)}${it.badge ? ` (${it.badge})` : ''}"${it.p === on ? html` aria-current="page"` : ''}>
          <span class="adm-ico">${icon(it.ico)}</span>
          <span class="adm-lbl">${t(it.k)}</span>
          ${it.badge ? html`<b class="adm-badge">${it.badge}</b>` : ''}
        </a>`)}
      </div>`)}
    </nav>
    <div class="adm-foot">
      <a class="adm-user" href="${u('/account')}">
        ${who?.avatar ? html`<img class="adm-av-img" src="/avatar/${who.avatar}" width="36" height="36" alt="">` : html`<span class="adm-av">${init}</span>`}
        <span class="adm-user-txt"><b>${who?.name ?? 'Admin'}</b><small>${roleList(c)}</small></span>
      </a>
      <div class="adm-foot-acts">
        <button type="button" class="adm-theme-btn" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
        <form method="post" action="${u('/sign-out')}">
          <button type="submit" class="adm-signout" title="${t('signOut')}" aria-label="${t('signOut')}">${icon('logout')}</button>
        </form>
      </div>
    </div>
  </aside>
  ${activeGroup ? html`<nav class="cb-tabs" aria-label="${t(activeGroup.label)}" data-cb-tabs>
    <div class="cb-tabs-track">
      ${activeGroup.items.map((it) => html`<a class="cb-tab${it.p === on ? ' on' : ''}" href="${u(it.p)}"${it.p === on ? html` aria-current="page"` : ''}>${t(it.k)}${it.badge ? html`<b class="cb-tab-n">${it.badge}</b>` : ''}</a>`)}
      <span class="cb-tab-ink" aria-hidden="true"></span>
    </div>
  </nav>` : ''}
  ${viewOnly ? html`<p class="cb-viewonly" role="note">${icon('eye')}<span>${t('viewOnly')}</span></p>` : ''}
  <nav class="cb-dock" aria-label="${t('shopPanel')}">
    ${canOpen(c, '/owner/dashboard') ? html`<a class="cb-dock-btn${on === '/owner/dashboard' ? ' on' : ''}" href="${u('/owner/dashboard')}" aria-label="${t('dashTab')}"${on === '/owner/dashboard' ? html` aria-current="page"` : ''}>${icon('dashboard')}</a>` : ''}
    ${canOpen(c, '/owner') ? html`<a class="cb-dock-btn${on === '/owner' ? ' on' : ''}" href="${u('/owner')}" aria-label="${t('orders')}${due ? ` (${due})` : ''}"${on === '/owner' ? html` aria-current="page"` : ''}>${icon('box')}${due ? html`<b class="cb-dock-n">${due}</b>` : ''}</a>` : ''}
    ${canOpen(c, '/owner/items') ? html`<a class="cb-dock-btn${on === '/owner/items' ? ' on' : ''}" href="${u('/owner/items')}" aria-label="${t('myItems')}"${on === '/owner/items' ? html` aria-current="page"` : ''}>${icon('shirt')}</a>` : ''}
    <span class="cb-dock-sep" aria-hidden="true"></span>
    <button type="button" class="cb-dock-btn" data-adm-open aria-label="${t('cbOpenMenu')}">${icon('menu')}</button>
    <button type="button" class="cb-dock-btn" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
  </nav>`;
};

const unpaid = (o: Order) => !o.proof_at;
type Note = { cents: number; to: string; account: string; payer: string; at: number };
const csvCell = (val: unknown) => {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
};
const initialsOf = (name: string) => {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'U') + (parts.length > 1 ? parts.at(-1)?.[0] ?? '' : '')).toUpperCase();
};

/** Compact 4-stage lifecycle progress bar inside each admin order card. */
function orderMiniProgress(v: V, o: Order) {
  const { t } = v;
  if (o.status === 'cancelled') {
    return html`<div class="ord-mini-prog is-cancelled"><span>${icon('x')} ${t('os_cancelled')}</span><small>${ago(v.lang, o.updated_at || o.created_at)}</small></div>`;
  }
  const stage = o.status === 'done' ? 4 : o.status === 'confirmed' ? 3 : o.proof_at ? 2 : 1;
  const steps: [number, string][] = [
    [1, t('ordPlaced')],
    [2, t('tkStepProof')],
    [3, t('os_confirmed')],
    [4, t('os_done')],
  ];
  return html`<ol class="ord-mini-prog" aria-label="${t('ordHistory')}">
    ${steps.map(([n, lbl]) => html`<li class="${stage >= n ? 'is-on' : ''}${stage === n ? ' is-now' : ''}"><span class="omp-dot">${stage > n || (stage === 4 && n === 4) ? icon('check') : n}</span><small>${lbl}</small></li>`)}
  </ol>`;
}

/** Why the selected bank or wallet did not confirm it, and what the receipt says, so the shop can judge. */
function verdict(v: V, o: Order) {
  const { t } = v, bank = providerInfo(o.provider).name;
  if (o.check_state === 'ok') return html`<div class="ord-verdict is-ok">${icon('check')}<b>${t('checkOk', { bank })}</b></div>`;
  if (o.status !== 'new') return '';
  if (o.check_state === 'waiting') return html`<div class="ord-verdict is-wait">${icon('clock')}<b>${t('checkNow', { bank })}</b></div>`;
  const n = o.check_note ? (JSON.parse(o.check_note) as Note) : null, at = n && n.at ? new Date(n.at + 3 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ') : '';
  return html`<div class="ord-verdict is-warn">
    <div class="ord-verdict-head">${icon('info')}<b>${t('os_pending')} · ${bank}</b></div>
    ${o.check_why ? html`<p>${t(`why_${o.check_why}`, { bank })}${o.check_at ? ` ${t('checkMore', { bank })}` : ''}</p>` : ''}
    ${n ? html`<dl class="ord-rc-grid">
      <div><dt>${t('rcAmount')}</dt><dd>${money(v.lang, n.cents / 100)}</dd></div>
      <div><dt>${t('rcTo')}</dt><dd>${n.to || '—'}${n.account ? ` · ${n.account}` : ''}</dd></div>
      <div><dt>${t('rcFrom')}</dt><dd>${n.payer || '—'}</dd></div>
      ${at ? html`<div><dt>${t('rcAt')}</dt><dd>${at}</dd></div>` : ''}
    </dl>` : ''}
  </div>`;
}

/** Right-side payment & receipt verification console for each order card. */
function payLine(v: V, o: Order, twins: number[]) {
  const { t, u } = v;
  const info = providerInfo(o.provider);
  if (!o.proof_at) {
    return html`<div class="ord-pay-box is-unpaid">
      <div class="ord-pay-head">
        <span class="bank-mini">${info.logo ? html`<img src="${info.logo}" alt="" width="18" height="18">` : ''}${info.name}</span>
        <span class="st new">${t(o.refused ? 'do_refuse' : 'of_unpaid')}</span>
      </div>
      <p class="ord-pay-empty">${o.held ? t('heldFor', { n: Math.max(0, Math.ceil((o.hold_until - Date.now()) / MIN)) }) : t('notHeld')}</p>
    </div>`;
  }
  return html`<div class="ord-pay-box${o.check_state === 'ok' ? ' is-verified' : o.status === 'new' ? ' is-pending' : ''}">
    <div class="ord-pay-head">
      <span class="bank-mini">${info.logo ? html`<img src="${info.logo}" alt="" width="18" height="18">` : ''}${info.name}</span>
      ${o.check_state === 'ok' ? html`<span class="ver-pill is-ok">${icon('check')}Verified</span>` : html`<span class="ver-pill">${t(o.status === 'new' ? 'os_pending' : stateKey(o))}</span>`}
    </div>
    <div class="ord-proof-flex">
      <a class="ord-shot-link" href="${u(`/owner/orders/${o.pid}/proof`)}" target="_blank" rel="noopener" aria-label="${t('shot')}">
        <img src="${u(`/owner/orders/${o.pid}/proof`)}" width="84" height="112" alt="${t('shot')}" loading="lazy">
        <span>${icon('search')}</span>
      </a>
      <div class="ord-proof-meta">
        <small>${t('txn')}</small>
        <div class="ord-txn-row">
          <b class="code ord-txn-val">${o.txn}</b>
          ${o.txn ? html`<button type="button" class="btn t-copy ord-copy-sm" hidden data-copy="${o.txn}" data-done="${t('copied')}" aria-label="${t('copy')}: ${t('txn')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>` : ''}
        </div>
        ${twins.length ? html`<p class="ord-fraud-warn">${icon('shield')} ${t('txnUsed', { n: twins.join(', ') })}</p>` : ''}
      </div>
    </div>
    ${verdict(v, o)}
    ${o.status === 'new' ? html`<p class="ord-pay-note">${t('checkPay', { bank: info.name })}</p>${o.held ? '' : html`<p class="ord-fraud-warn">${t('notHeld')}</p>`}` : ''}
    ${o.status === 'cancelled' ? html`<p class="ord-fraud-warn">${t('refundNote', { bank: info.name })}</p>` : ''}
  </div>`;
}

/** Opens a chat with the customer with the order already written. Nothing is sent until the shop presses send there. */
function reachLink(v: V, o: Order, lines: Line[], s: Settings) {
  if (unpaid(o) && o.status === 'new') return '';
  const heard = o.told ? html`<span class="ord-told-pill is-sent">${icon('check')}${v.t(`told_${o.told}`)}</span>` : html`<span class="ord-told-pill">${v.t('toldNot')}</span>`;
  if (o.told === 'telegram') return heard;
  const wa = o.contact === 'whatsapp', who = o.reach || o.phone, text = encodeURIComponent(orderText(o, lines, s));
  return html`${heard}<a class="btn ord-msg-btn" href="https://${wa ? `wa.me/${who.slice(1)}` : `t.me/${who}`}?text=${text}" target="_blank" rel="noopener noreferrer">${icon(wa ? 'whatsapp' : 'telegram')}<span>${v.t(wa ? 'sendWa' : 'sendTg')}</span></a>`;
}

const STATUSES: Status[] = ['new', 'confirmed', 'done', 'cancelled'];
/** Money was reported and the bank has not confirmed it yet. These come first: somebody may have paid. */
const PENDING = "status = 'new' AND proof_at IS NOT NULL AND check_state <> 'waiting'", TABS = ['pending', ...STATUSES, 'all'] as const;
const tabOf = async (pid: string) => (await one<{ tab: string }>(`SELECT CASE WHEN ${PENDING} THEN 'pending' ELSE status END AS tab FROM orders WHERE pid = ?`, pid))?.tab ?? 'new';

owner.get('/owner/orders/export.csv', async (c) => {
  const rows = await all<Order>('SELECT * FROM orders ORDER BY id DESC LIMIT 1000');
  const header = ['ID', 'Ticket', 'Status', 'Provider', 'TxnRef', 'Total_ETB', 'Subtotal_Items', 'PromoCode', 'PromoDiscount', 'CoinsUsed', 'CoinDiscount', 'DeliveryFee', 'Method', 'Customer', 'Phone', 'Contact', 'Reach', 'Email', 'Address', 'CreatedAt', 'UpdatedAt'];
  const lines = [header.map(csvCell).join(',')];
  for (const o of rows) {
    lines.push([
      o.id, o.ticket_code ?? '', o.status, o.provider, o.txn ?? '', o.total,
      o.total + o.promo_discount + o.coin_discount - o.delivery_fee,
      o.promo_code, o.promo_discount, o.coins_used, o.coin_discount, o.delivery_fee,
      o.method, o.name, o.phone, o.contact, o.reach, o.email, o.address,
      new Date(o.created_at).toISOString(), new Date(o.updated_at || o.created_at).toISOString(),
    ].map(csvCell).join(','));
  }
  await logAudit(c, 'orders.export', 'csv', `${rows.length} rows`);
  return c.body(lines.join('\r\n'), 200, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="univa-orders-${addisDay(Date.now())}.csv"`,
    'Cache-Control': 'private, no-store',
  });
});

owner.get('/owner', async (c) => {
  const v = view(c), { t, u } = v, s = await settings();
  const [waitingRow, kpiRow, countsRows, bankRows] = await Promise.all([
    one<{ n: number }>(`SELECT count(*) AS n FROM orders WHERE ${PENDING}`),
    one<{ rev: number; confirmed: number; done: number; unpaid: number }>(`
      SELECT
        COALESCE(SUM(CASE WHEN status IN ('confirmed','done') THEN total ELSE 0 END), 0) AS rev,
        COUNT(*) FILTER (WHERE status = 'confirmed') AS confirmed,
        COUNT(*) FILTER (WHERE status = 'done') AS done,
        COUNT(*) FILTER (WHERE status = 'new' AND proof_at IS NULL) AS unpaid
      FROM orders`),
    all<{ status: string; n: number }>('SELECT status, count(*) AS n FROM orders GROUP BY 1'),
    all<{ provider: string; n: number }>('SELECT provider, count(*) AS n FROM orders GROUP BY 1 ORDER BY 2 DESC'),
  ]);
  const waiting = waitingRow!.n;
  const q = oneLine(c.req.query('q') ?? '').slice(0, 80);
  const bankFilter = oneLine(c.req.query('bank') ?? '').toLowerCase().slice(0, 24);
  const tab = TABS.find((x) => x === c.req.query('status')) ?? (q || bankFilter ? 'all' : (waiting ? 'pending' : 'new'));
  const st: Status = tab === 'pending' || tab === 'all' ? 'new' : tab;
  const params: (string | number)[] = [];
  const clauses: string[] = [];
  if (tab === 'pending') clauses.push(PENDING);
  else if (tab === 'new') { clauses.push('status = ?'); params.push('new'); clauses.push(`NOT (${PENDING})`); }
  else if (tab !== 'all') { clauses.push('status = ?'); params.push(st); }
  if (bankFilter) { clauses.push('LOWER(provider) = ?'); params.push(bankFilter); }
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    clauses.push("(CAST(id AS TEXT) = ? OR name ILIKE ? ESCAPE '\\' OR phone ILIKE ? ESCAPE '\\' OR coalesce(txn, '') ILIKE ? ESCAPE '\\' OR coalesce(ticket_code, '') ILIKE ? ESCAPE '\\')");
    params.push(q.replace(/^#/, ''), like, like, like, like);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const orderSql = tab === 'new' || tab === 'pending' ? 'proof_at IS NULL, created_at' : 'updated_at DESC, id DESC';
  const orders = await all<Order>(`SELECT * FROM orders ${where} ORDER BY ${orderSql} LIMIT 200`, ...params);
  const lines = await linesOfAll(orders.map((o) => o.id)), twins = new Map<number, number[]>();
  const shopNames = await merchantNames([...new Set([...lines.values()].flat().map((l) => l.merchant_id).filter((x): x is number => !!x))]);
  for (const o of orders) if (o.txn) twins.set(o.id, await sameTxn(o));
  const n = Object.fromEntries(countsRows.map((r) => [r.status, r.n - (r.status === 'new' ? waiting : 0)]));
  n.pending = waiting;
  n.all = countsRows.reduce((sum, r) => sum + r.n, 0);
  const hasFilter = !!(q || bankFilter);
  const qSuffix = `${q ? `&q=${encodeURIComponent(q)}` : ''}${bankFilter ? `&bank=${encodeURIComponent(bankFilter)}` : ''}`;
  return page(c, {
    title: `${waiting ? `(${waiting}) ` : ''}${t('orders')}`,
    path: '/owner',
    live: hasFilter ? undefined : ['/owner/live', await ordersMark(), 4],
    body: html`<div class="wrap ord-admin-wrap" data-part>${tabs(c, '/owner')}
      <header class="ord-page-head">
        <div>
          <div class="ord-head-title">
            <h1>${t('orders')}</h1>
            <span class="ord-live-pill" aria-label="Live updates"><i aria-hidden="true"></i>Live</span>
          </div>
          <p class="soft">${t('ordHistory')}</p>
        </div>
        <div class="acts ord-head-acts">
          <a class="btn" href="${u('/owner/orders/export.csv')}">${icon('upload')}<span>Export CSV</span></a>
          <a class="btn main" href="${u('/owner/dashboard')}">${icon('dashboard')}<span>${t('dashTab')}</span></a>
        </div>
      </header>

      ${(await activePaymentAccounts()).length || s.telebirr ? '' : html`<p class="alert"><a href="${u('/owner/banks')}">${t('addTelebirr')}</a></p>`}

      <section class="ord-kpi-strip" aria-label="Order summary">
        <a class="ord-kpi${waiting ? ' is-warn' : ''}" href="${u('/owner')}?status=pending">
          <small>${t('of_pending')}</small>
          <b>${waiting}</b>
          <span>${waiting ? 'Review proofs' : 'All clear'}</span>
        </a>
        <a class="ord-kpi is-info" href="${u('/owner')}?status=confirmed">
          <small>${t('os_confirmed')}</small>
          <b>${kpiRow?.confirmed ?? 0}</b>
          <span>Ready to ship</span>
        </a>
        <a class="ord-kpi" href="${u('/owner')}?status=done">
          <small>${t('os_done')}</small>
          <b>${kpiRow?.done ?? 0}</b>
          <span>${kpiRow?.unpaid ?? 0} unpaid open</span>
        </a>
        <a class="ord-kpi is-ok" href="${u('/owner')}?status=all">
          <small>Confirmed revenue</small>
          <b>${money(v.lang, kpiRow?.rev ?? 0)}</b>
          <span>${n.all} total orders</span>
        </a>
      </section>

      <section class="ord-toolbar">
        <form method="get" action="${u('/owner')}" class="ord-search-bar">
          <input type="hidden" name="status" value="${tab}">
          <div class="ord-search-input">
            ${icon('search')}
            <input type="search" name="q" value="${q}" placeholder="${t('ordSearchPh')}" aria-label="${t('ordSearchPh')}">
          </div>
          <select name="bank" aria-label="Filter by bank">
            <option value="">All banks (${n.all})</option>
            ${bankRows.map((br) => html`<option value="${br.provider}"${bankFilter === br.provider.toLowerCase() ? ' selected' : ''}>${providerInfo(br.provider).name} (${br.n})</option>`)}
          </select>
          <button class="btn main">${t('search')}</button>
          ${hasFilter ? html`<a class="btn" href="${u('/owner')}?status=${tab}">${t('ordClearSearch')}</a>` : ''}
        </form>
        <ul class="chips ord-tabs">${TABS.map((x) => html`<li><a href="${u('/owner')}?status=${x}${qSuffix}"${x === tab ? ' aria-current=true' : ''}${x === 'pending' && waiting ? ' class=due' : ''}>${t(x === 'new' ? 'of_new' : x === 'pending' ? 'of_pending' : x === 'all' ? 'acctFilterAll' : (`os_${x}` as Key))} <span class="ord-tab-n">${n[x] ?? 0}</span></a></li>`)}</ul>
      </section>

      ${orders.length ? html`<ul class="ord-list">${orders.map((o) => {
        const rowSt = o.status;
        const pInfo = providerInfo(o.provider);
        const itemLines = lines.get(o.id) ?? [];
        const itemsSub = itemLines.reduce((sum, l) => sum + l.price * l.qty, 0);
        const qtySum = itemLines.reduce((sum, l) => sum + l.qty, 0);
        return html`<li class="ord-card is-${rowSt}${tab === 'pending' ? ' is-pending' : ''}">
          <div class="ord-card-head">
            <div class="ord-card-id">
              <h2>${t('orderNo', { n: o.id })}</h2>
              <span class="st ${rowSt}">${t(stateKey(o))}</span>
              ${o.ticket_code ? html`<span class="ord-tk-chip"><span class="code">${o.ticket_code}</span><button type="button" class="ord-mini-copy t-copy" hidden data-copy="${o.ticket_code}" data-done="${t('copied')}" aria-label="${t('copy')}: ${o.ticket_code}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span></button></span>` : ''}
            </div>
            <div class="ord-card-total">
              <b>${money(v.lang, o.total)}</b>
              <small>${qtySum} ${qtySum === 1 ? 'item' : 'items'} · ${ago(v.lang, o.created_at)}</small>
            </div>
          </div>

          ${orderMiniProgress(v, o)}

          <div class="ord-card-grid">
            <div class="ord-col-main">
              <div class="ord-cust-card">
                <span class="ord-cust-av" aria-hidden="true">${initialsOf(o.name)}</span>
                <div class="ord-cust-info">
                  <div class="ord-cust-name"><b>${o.name}</b><span class="ord-method-pill">${icon('box')}${t(`m_${o.method}`)}</span></div>
                  <div class="ord-cust-links">
                    <a href="tel:${o.phone}">${icon('phone')}${localPhone(o.phone)}</a>
                    ${o.reach ? html`<a href="${o.contact === 'whatsapp' ? `https://wa.me/${o.reach.replace(/[^\d+]/g, '')}` : `https://t.me/${o.reach}`}" target="_blank" rel="noopener noreferrer">${icon(o.contact)}${o.contact === 'telegram' ? `@${o.reach}` : localPhone(o.reach)}</a>` : ''}
                    ${o.email ? html`<a href="mailto:${o.email}">${o.email}</a>` : ''}
                  </div>
                </div>
              </div>

              ${o.address ? html`<div class="ord-addr-box"><b>${t('toAddress')}</b><span>${o.address}</span></div>` : ''}
              ${o.note ? html`<div class="ord-note-box"><b>Note</b><span>${o.note}</span></div>` : ''}

              <div class="ord-items-box">
                <ul class="ord-items-list">${itemLines.map((l) => html`<li>
                  <span class="ord-qty">${l.qty}×</span>
                  <span class="ord-item-title">${l.title}<small>${sizeName(v.lang, l.size)}</small>${l.merchant_id ? html`<span class="cb-seller-tag">${icon('store')}${shopNames.get(l.merchant_id) ?? '—'}${l.ready_at ? html` · ${icon('check')}${t('lineReady')}` : ''}</span>` : ''}</span>
                  <b>${money(v.lang, l.price * l.qty)}</b>
                </li>`)}</ul>
                ${(o.promo_discount > 0 || o.coin_discount > 0 || o.delivery_fee > 0) ? html`<div class="ord-bd">
                  <div><span>${t('tkSubtotal')}</span><span>${money(v.lang, itemsSub)}</span></div>
                  ${o.promo_discount > 0 ? html`<div class="is-disc"><span>${t('tkDiscount')}${o.promo_code ? ` (${o.promo_code})` : ''}</span><span>−${money(v.lang, o.promo_discount)}</span></div>` : ''}
                  ${o.coin_discount > 0 ? html`<div class="is-disc"><span>${t('tkCoinsUsed')} (${o.coins_used})</span><span>−${money(v.lang, o.coin_discount)}</span></div>` : ''}
                  ${o.delivery_fee > 0 ? html`<div><span>${t('deliveryFeeLbl')}</span><span>+${money(v.lang, o.delivery_fee)}</span></div>` : ''}
                </div>` : ''}
              </div>

              ${rowSt === 'confirmed' ? html`<form method="post" action="${u(`/owner/orders/${o.pid}/delivery`)}" class="ord-delivery-form">
                <div class="ord-del-fields">
                  <div class="field"><label for="d-${o.pid}">${t(o.method === 'delivery' ? 'toDay' : 'pickDay')}</label><input id="d-${o.pid}" type="date" name="on" value="${o.deliver_on}" min="${addisDay(Date.now())}" required></div>
                  <div class="field"><label for="h-${o.pid}">${t('setTime')}</label><input id="h-${o.pid}" name="time" value="${o.deliver_time}" maxlength="40" placeholder="e.g. 2:00 PM"></div>
                </div>
                <button class="btn main">${t('setDayBtn')}</button>
              </form>` : ''}
            </div>

            <div class="ord-col-pay">
              ${payLine(v, o, twins.get(o.id) ?? [])}
              <div class="ord-quick-links">
                ${o.ticket_code ? html`<a class="btn" href="${u(`/order/${o.pid}/ticket`)}" target="_blank">${icon('printer')}<span>${t('tkPrint')}</span></a>` : ''}
                <a class="btn" href="${u(`/order/${o.pid}`)}" target="_blank">${icon('box')}<span>${t('seeOrder')}</span></a>
              </div>
              <small class="ord-updated">${t('ordUpdated')}: ${ago(v.lang, o.updated_at || o.created_at)}</small>
            </div>
          </div>

          ${o.food ? html`<div class="ord-note-box${o.kitchen === 'rejected' && !o.refunded_at ? ' cb-refunded' : ''}"><b>${t('kitHead')}</b><span>${t(o.kitchen ? (`kit_${o.kitchen}` as Key) : 'kit_unpaid')}${o.kitchen === 'rejected' && !o.refunded_at ? ` — ${t('kitRefundNow')}` : ''}</span></div>` : ''}
          ${o.delivery_photo ? html`<div class="ord-note-box"><b>${t('deliveredProof')}</b><span><a href="${u(`/owner/orders/${o.pid}/delivery-photo`)}" target="_blank" rel="noopener">${t('deliveredPhoto')}</a></span></div>` : ''}
          ${o.status === 'confirmed' && o.pin_tries >= 5 ? html`<div class="ord-note-box cb-refunded"><b>${t('rdPin')}</b><span>${t('pinLockedAdmin')}</span></div>` : ''}
          ${o.refunded_at ? html`<div class="ord-note-box cb-refunded"><b>${t('refunded')}</b><span>${money(v.lang, o.refund_amount)} · ${o.refund_ref} · ${o.refund_note} · ${ago(v.lang, o.refunded_at)}</span></div>` : ''}
          ${!o.refunded_at && (rowSt === 'confirmed' || rowSt === 'done') && can(c, 'orders.refund') ? html`<details class="cb-refund"><summary class="btn">${t('refundBtn')}</summary>
            <form method="post" action="${u(`/owner/orders/${o.pid}/refund`)}" class="stack" data-confirm="${t('refundAsk', { n: o.id })}">
              <p class="soft">${t(rowSt === 'done' ? 'refundNoteDone' : 'refundNoteConfirmed')}</p>
              <div class="cms-cols-2">
                ${field(v, { id: `rf-${o.id}-a`, name: 'amount', label: t('refundAmount'), value: String(o.total), required: true, attrs: `inputmode="numeric" maxlength="9"` })}
                ${field(v, { id: `rf-${o.id}-r`, name: 'reference', label: t('refundRef'), required: true, attrs: 'maxlength="80" autocomplete="off"' })}
                ${field(v, { id: `rf-${o.id}-n`, name: 'note', label: t('refundWhy'), required: true, attrs: 'maxlength="200"' })}
                ${field(v, { id: `rf-${o.id}-c`, name: 'confirm', label: t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' })}
              </div>
              <button class="btn danger">${t('refundDo')}</button>
            </form></details>` : ''}
          <footer class="ord-card-foot">
            <div class="ord-foot-l">
              ${reachLink(v, o, itemLines, s)}
            </div>
            <div class="ord-foot-r">
              ${rowSt === 'new' && o.proof_at ? html`<form method="post" action="${u(`/owner/orders/${o.pid}/check`)}"><button class="btn main">${t('checkAgain')}</button></form><form method="post" action="${u(`/owner/orders/${o.pid}/refuse`)}" data-confirm="${t('do_refuse')}: ${t('orderNo', { n: o.id })}"><input type="hidden" name="seen" value="${o.proof_at}"><button class="btn">${t('do_refuse')}</button></form>` : ''}
              ${NEXT[rowSt].map((to) => html`<form method="post" action="${u(`/owner/orders/${o.pid}`)}"${to === 'cancelled' || to === 'confirmed' ? html` data-confirm="${to === 'confirmed' ? `${t(unpaid(o) ? 'of_unpaid' : 'notProved', { bank: pInfo.name })}. ` : ''}${t(`do_${to}` as Key)}: ${t('orderNo', { n: o.id })}"` : ''}><input type="hidden" name="from" value="${rowSt}"><button class="btn ${to === 'cancelled' ? 'danger' : to === 'confirmed' ? '' : 'main'}" name="to" value="${to}">${t(`do_${to}` as Key)}</button></form>`)}
              ${(rowSt === 'done' || rowSt === 'cancelled') && !itemLines.some((l) => l.merchant_id) && !o.refunded_at ? html`<form method="post" action="${u(`/owner/orders/${o.pid}/delete`)}" data-confirm="${t('del')}: ${t('orderNo', { n: o.id })}"><button class="btn ord-del-link">${icon('trash')}<span>${t('del')}</span></button></form>` : ''}
            </div>
          </footer>
        </li>`;
      })}</ul>` : html`<div class="ord-empty-state">
        <span class="ord-empty-ico" aria-hidden="true">${icon('box')}</span>
        <h3>${t('noOrders')}</h3>
        <p class="soft">${hasFilter ? 'Try clearing your search or bank filter.' : 'Orders matching this status will appear here automatically.'}</p>
        ${hasFilter ? html`<a class="btn main" href="${u('/owner')}?status=all">${t('ordClearSearch')}</a>` : ''}
      </div>`}
    </div>`,
  });
});
owner.post('/owner/orders/:pid', async (c) => {
  const f = await c.req.formData(), o = await orderBy(c.req.param('pid')), from = STATUSES.find((s) => s === str(f, 'from')), to = STATUSES.find((s) => s === str(f, 'to'));
  if (!o) throw new HTTPException(404);
  if (!from || !to) throw new HTTPException(400);
  // Confirming an order says it is paid: that is a payment decision, not an ordinary move.
  if (!can(c, to === 'confirmed' ? 'orders.pay' : 'orders.manage')) throw new HTTPException(404);
  const r = await moveOrder(o, from, to);
  if (r === 'ok') {
    if (to === 'confirmed') await onOrderConfirmedRewards(o).catch(() => {});
    await logAudit(c, `order.${to}`, `order:${o.id}`, `${from} -> ${to}`);
    void tellCustomers();
  }
  // After confirming, the next thing to do is to send the order to the customer, so show the list it moved to.
  return c.redirect(view(c).u(`/owner?status=${r === 'ok' ? to : await tabOf(o.pid)}&ok=${r === 'ok' ? 'changed' : r}`), 303);
});
owner.get('/owner/live', async (c) => c.text(await ordersMark(), 200, { 'Cache-Control': 'no-store' }));
owner.post('/owner/orders/:pid/delivery', async (c) => {
  const f = await c.req.formData(), o = await orderBy(c.req.param('pid')), on = str(f, 'on', 10), time = oneLine(str(f, 'time', 60)).slice(0, 40), now = Date.now();
  if (!o) throw new HTTPException(404);
  const real = /^\d{4}-\d{2}-\d{2}$/.test(on) && !Number.isNaN(Date.parse(on)) && new Date(on).toISOString().slice(0, 10) === on && on >= addisDay(now) && on <= addisDay(now + 366 * 86_400_000);
  if (real && await setDelivery(o, on, time)) {
    await logAudit(c, 'order.delivery', `order:${o.id}`, `${on}${time ? ` ${time}` : ''}`);
    void tellCustomers();
  }
  return c.redirect(view(c).u(`/owner?status=${await tabOf(o.pid)}&ok=${real ? 'changed' : 'badday'}`), 303);
});
owner.post('/owner/orders/:pid/check', async (c) => {
  const o = await orderBy(c.req.param('pid'));
  if (!o) throw new HTTPException(404);
  limit(`check:${me(c).id}`, 60, 15 * MIN);
  // Clear any stale cached failure so an admin re-check always hits the bank fresh.
  if (o.txn) await run('DELETE FROM receipt_cache WHERE provider = ? AND ref = ? AND ok = 0', o.provider, o.txn.trim().toUpperCase());
  if (await checkAgain(o)) await checkPayments(15_000);
  return c.redirect(view(c).u(`/owner?status=${await tabOf(o.pid)}`), 303);
});
owner.post('/owner/orders/:pid/refuse', async (c) => {
  const f = await c.req.formData(), o = await orderBy(c.req.param('pid'));
  if (!o) throw new HTTPException(404);
  // `seen` is the proof that was on the screen. A newer one is not refused by an old page.
  const ok = String(o.proof_at) === str(f, 'seen', 20) && await refuseProof(o);
  if (ok) {
    await dropProof(o.proof);
    await logAudit(c, 'order.refuse', `order:${o.id}`, o.txn ?? '');
    void tellCustomers();
  }
  return c.redirect(view(c).u(`/owner?status=new&ok=${ok ? 'changed' : 'stale'}`), 303);
});
owner.get('/owner/orders/:pid/proof', async (c) => {
  const id = (await orderBy(c.req.param('pid')))?.proof, data = id ? await readProof(id) : null;
  if (!data) throw new HTTPException(404);
  return c.body(new Uint8Array(data), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' });
});
/** The rider's photo at the door: private, for staff who look after orders. */
owner.get('/owner/orders/:pid/delivery-photo', async (c) => {
  const id = (await orderBy(c.req.param('pid')))?.delivery_photo, data = id ? await readProof(id) : null;
  if (!data) throw new HTTPException(404);
  return c.body(new Uint8Array(data), 200, { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' });
});
/** For people who ask to have their data removed. */
owner.post('/owner/orders/:pid/delete', async (c) => {
  const existing = await orderBy(c.req.param('pid'));
  // Orders with merchant money or a refund on them are records: they are kept.
  if (!(await run("DELETE FROM orders o WHERE pid = ? AND status IN ('done','cancelled') AND refunded_at = 0 AND NOT EXISTS (SELECT 1 FROM ledger g WHERE g.order_id = o.id) AND NOT EXISTS (SELECT 1 FROM order_lines l WHERE l.order_id = o.id AND l.merchant_id IS NOT NULL)", c.req.param('pid'))).changes) throw new HTTPException(404);
  await dropProof(existing?.proof ?? null);
  if (existing) await logAudit(c, 'order.delete', `order:${existing.id}`, existing.status);
  return c.redirect(view(c).u('/owner?status=done&ok=deleted'), 303);
});

owner.post('/owner/orders/:pid/refund', async (c) => {
  const o = await orderBy(c.req.param('pid')), f = await c.req.formData(), who = me(c);
  if (!o) throw new HTTPException(404);
  const back = (ok: string) => c.redirect(view(c).u(`/owner?status=${o.status}&ok=${ok}`), 303);
  limit(`confirm:${who.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', who.id))?.password))) return back('teamBadConfirm');
  const amount = Math.round(Number(str(f, 'amount', 12))), reference = oneLine(str(f, 'reference', 80)), note = oneLine(str(f, 'note', 200));
  if (o.refunded_at || (o.status !== 'confirmed' && o.status !== 'done')) return back('stale');
  if (!Number.isFinite(amount) || amount < 1 || amount > o.total || reference.length < 4 || note.length < 3) return back('refundBad');
  // Not delivered yet: the order is cancelled too (stock goes back). Delivered: what merchants earned on it is taken back.
  if (o.status === 'confirmed' && (await moveOrder(o, 'confirmed', 'cancelled')) !== 'ok') return back('stale');
  const done = await tx(async () => {
    const claimed = (await run('UPDATE orders SET refund_amount = ?, refund_ref = ?, refund_note = ?, refunded_at = ?, refunded_by = ?, updated_at = ? WHERE id = ? AND refunded_at = 0', amount, reference, note, Date.now(), who.id, Date.now(), o.id)).changes > 0;
    if (claimed && o.status === 'done') await reverseSales(o.id, who.id, note);
    return claimed;
  });
  if (!done) return back('stale');
  await logAudit(c, 'order.refund', `order:${o.id}`, `${amount} ETB, ref ${reference}: ${note}`);
  void tellCustomers();
  return c.redirect(view(c).u(`/owner?status=${o.status === 'done' ? 'done' : 'cancelled'}&ok=refundedOk`), 303);
});

owner.get('/owner/items', async (c) => {
  const v = view(c), { t, u } = v, all0 = await everyItem(), wantReview = c.req.query('review') === 'pending';
  const waiting = all0.filter((i) => i.review === 'pending').length, items = wantReview ? all0.filter((i) => i.review === 'pending') : all0;
  const shops = await merchantNames([...new Set(all0.map((i) => i.merchant_id).filter((x): x is number => !!x))]);
  const demoCount = all0.filter((i) => i.demo === 1).length;
  const reviewActs = (i: (typeof items)[number]) => i.review === 'pending' && can(c, 'items.edit') ? html`<div class="cb-review-acts">
    <form method="post" action="${u(`/owner/items/${i.pid}/review`)}"><input type="hidden" name="decision" value="approve"><button class="btn main">${icon('check')}<span>${t('revApprove')}</span></button></form>
    <form method="post" action="${u(`/owner/items/${i.pid}/review`)}" class="cb-reject"><input type="hidden" name="decision" value="reject"><input name="note" maxlength="200" required placeholder="${t('revRejectWhy')}" aria-label="${t('revRejectWhy')}"><button class="btn danger">${t('revReject')}</button></form>
  </div>` : '';
  return page(c, { title: t('myItems'), path: '/owner/items', live: ['/live/shop', await shopMark(), 8], body: html`<div class="wrap" data-part>${tabs(c, '/owner/items')}<div class="section-heading"><h1>${t('myItems')}</h1><div class="acts"><a class="btn main" href="${u('/owner/items/new')}">${t('addItem')}</a></div></div>
<ul class="chips ord-tabs cb-item-filter"><li><a href="${u('/owner/items')}"${wantReview ? '' : ' aria-current=true'}>${t('acctFilterAll')} <span class="ord-tab-n">${all0.length}</span></a></li><li><a href="${u('/owner/items')}?review=pending"${wantReview ? ' aria-current=true' : ''}${waiting ? ' class=due' : ''}>${t('revWaiting')} <span class="ord-tab-n">${waiting}</span></a></li></ul>
${demoCount ? html`<div class="notice demo-bar">
  <span><b>${demoCount} demo / sample items</b> are in your catalog. Hide or remove them with one click when launching real stock.</span>
  <div class="acts">
    <form method="post" action="${u('/owner/items/demo/hide')}"><button class="btn">Hide demo items</button></form>
    <form method="post" action="${u('/owner/items/demo/delete')}" data-confirm="Permanently delete all ${demoCount} demo items? Real items will NOT be touched."><button class="btn danger">Delete demo items</button></form>
  </div>
</div>` : ''}
${items.length ? html`<ul class="mine">${items.map((i) => html`<li>${i.photo ? html`<img src="/photo/${i.photo}-p.webp" width="96" height="120" alt="" loading="lazy">` : html`<span class="ph"></span>`}<div><h2><a href="${u('/item/' + slugOf(i))}">${i.title}</a>${i.demo ? html` <span class="ver-pill">${t('sample')}</span>` : ''}</h2>
  <p class="meta">${i.review ? html`<span class="st ${i.review === 'rejected' ? 'cancelled' : 'new'}">${t(i.review === 'pending' ? 'revWaitingOne' : 'revRejected')}</span>` : html`<span class="st ${i.hidden || !i.sizes ? 'cancelled' : 'confirmed'}">${t(i.hidden ? 'hidden' : i.sizes ? 'live' : 'soldOut')}</span>`}<span>${money(v.lang, i.price)}</span><span>${sizesOf(i).map((s) => sizeName(v.lang, s)).join(', ')}</span>${i.merchant_id ? html`<span class="cb-seller-tag">${icon('store')}${shops.get(i.merchant_id) ?? '—'}</span>` : ''}</p>${reviewActs(i)}</div>
  <div class="acts"><a class="btn" href="${u(`/owner/items/${i.pid}`)}">${t('edit')}</a>${i.review ? '' : html`<form method="post" action="${u(`/owner/items/${i.pid}/${i.hidden ? 'show' : 'hide'}`)}"><button class="btn">${t(i.hidden ? 'show' : 'hide')}</button></form>`}<form method="post" action="${u(`/owner/items/${i.pid}/delete`)}" data-confirm="${t('del')}: ${i.title}"><button class="link">${t('del')}</button></form></div></li>`)}</ul>` : html`<p class="empty">${t('noItems')}</p>`}</div>` });
});

owner.post('/owner/items/demo/hide', async (c) => {
  await run('UPDATE items SET hidden = 1, updated_at = ? WHERE demo = 1', Date.now());
  await logAudit(c, 'items.demo_hide', 'demo', 'Hid all demo items');
  return c.redirect(view(c).u('/owner/items?ok=changed'), 303);
});

owner.post('/owner/items/demo/delete', async (c) => {
  const demoItems = await all<{ id: number }>('SELECT id FROM items WHERE demo = 1');
  const files: string[] = [];
  for (const d of demoItems) {
    const ps = await photosOf(d.id);
    files.push(...ps.map((p) => p.id));
  }
  await run('DELETE FROM items WHERE demo = 1');
  await dropFiles(files);
  await logAudit(c, 'items.demo_delete', 'demo', `Deleted ${demoItems.length} demo items`);
  return c.redirect(view(c).u('/owner/items?ok=deleted'), 303);
});

/** The product editor serves two places: the shop's own admin, and a merchant's /seller portal (their products only, reviewed before they show). */
export type ItemMode = { base: string; nav: (c: C) => unknown; merchantId: number | null };
const OWNER_ITEMS: ItemMode = { base: '/owner/items', nav: (c) => tabs(c, '/owner/items'), merchantId: null };
export async function itemForm(c: C, d: Partial<Draft>, e: Record<string, string> = {}, item?: Item, mode: ItemMode = OWNER_ITEMS) {
  const v = view(c), { t, u } = v, photos = item ? await photosOf(item.id) : [], k = cat(d.category ?? '');
  const action = u(`${mode.base}/${item ? item.pid : 'new'}`);
  if (!k) return page(c, { title: t('addItem'), path: `${mode.base}/new`, body: html`<div class="wrap">${mode.nav(c)}<h1>${t('addItem')}</h1><ul class="category-grid pick-cat">${CATEGORIES.map((x) => html`<li><a class="category-tile" href="${action}?category=${x.slug}">${x.image ? html`<img class="cat-pick-img" src="/brand/${x.image}" alt="" width="48" height="48">` : icon(x.icon)}<span class="category-name">${pick(v.lang, x.name)}</span></a></li>`)}</ul></div>` });
  const savedStock = d.stock ?? {};
  const customEntries = Object.entries(savedStock).filter(([name]) => !k.sizes.includes(name));
  const optLblVal = d.optionLabel ?? (item ? item.option_label : pick(v.lang, k.optionLabel));
  const customRows = [...customEntries, ['', ''], ['', '']];
  return page(c, { title: t(item ? 'editItem' : 'addItem'), path: mode.base, body: html`<div class="wrap">${mode.nav(c)}</div><div class="panel wide-panel">${eyebrow(pick(v.lang, k.full))}<h1>${t(item ? 'editItem' : 'addItem')}</h1>
${mode.merchantId ? html`<p class="cb-info-note" role="note">${icon('shield')}<span>${t('sellerReviewNote')}</span></p>` : ''}
${item?.review === 'rejected' && item.review_note ? html`<p class="alert" role="alert">${t('sellerRejectedNote', { n: item.review_note })}</p>` : ''}
${Object.keys(e).length ? html`<p class="alert" role="alert">${t('fixErrors')}</p>` : ''}
<form method="post" enctype="multipart/form-data" action="${action}" class="stack" data-photos="${config.maxPhotos}"><input type="hidden" name="category" value="${k.slug}">
${field(v, { name: 'title', label: t('title'), value: d.title, error: e.title, hint: t('titleHint'), required: true, attrs: 'minlength="3" maxlength="80"' })}
${field(v, { name: 'price', label: t('priceBirr'), value: d.price, error: e.price, required: true, attrs: 'inputmode="numeric" maxlength="12"' })}
${field(v, { name: 'condition', label: t('condition'), value: d.condition, error: e.condition, required: true, options: Object.entries(CONDITIONS).map(([x, l]) => [x, pick(v.lang, l)]) })}
${field(v, { name: 'option_label', label: 'Option label (e.g. Size, Weight, Flavor, Pack, Storage)', value: optLblVal, attrs: 'maxlength="40" placeholder="Size / Flavor / Weight / Pack"' })}
<fieldset class="stockset">
  <legend>${optLblVal || t('stock')} — presets &amp; stock</legend>
  <p class="hint">Leave blank for options you do not sell. Add any custom option below (e.g. <b>Dark 100g</b>, <b>Box of 12</b>, <b>Strawberry</b>, <b>256GB</b>).</p>
  <div class="stockgrid">${k.sizes.map((s, n) => html`<label>${sizeName(v.lang, s)}<input name="s${n}" inputmode="numeric" maxlength="3" value="${savedStock[s] ?? ''}"></label>`)}</div>
  <div class="custom-opts" data-custom-opts>
    <b class="custom-opts-head">Custom options (optional)</b>
    <div class="custom-opts-list" data-custom-opts-list>
      ${customRows.map(([name, qty]) => html`<div class="custom-opt-row">
        <input type="text" name="opt_name" value="${name}" placeholder="e.g. Dark Chocolate 100g" maxlength="40" aria-label="Option name">
        <input type="number" name="opt_qty" value="${qty}" placeholder="Qty" min="0" max="999" inputmode="numeric" aria-label="Stock quantity">
      </div>`)}
    </div>
    <button type="button" class="btn custom-opt-add" data-add-opt>+ Add option</button>
  </div>
  ${e.stock ? html`<p class="err">${t('errStock')}</p>` : ''}
</fieldset>
${k.slug === 'food' ? html`<label class="cb-agree"><input type="checkbox" name="fasting" value="1"${item?.fasting || c.req.query('fasting') ? ' checked' : ''}><span><b>${t('fastingDish')}</b> — ${t('fastingDishHint')}</span></label>` : ''}
${field(v, { name: 'description', label: t('descOpt'), value: d.description, error: e.description, hint: t('descHint'), area: true, attrs: 'maxlength="2000"' })}
${uploadZone({
  id: 'f-photos',
  name: 'photos',
  label: t('photos'),
  accept: 'image/jpeg,image/png,image/webp',
  sub: t('photosHint', { n: config.maxPhotos }),
  multiple: true,
  required: !item,
  autoPreview: false,
  current: photos.length ? html`<ul class="now">${photos.map((p) => html`<li><img src="/photo/${p.id}-p.webp" width="72" height="90" alt=""></li>`)}</ul><p class="hint">${t('replacePhotos')}</p>` : undefined,
  error: e.photos ? t('errPhotos') : undefined,
})}
<button class="btn main">${t('saveItem')}</button></form></div>` }, Object.keys(e).length ? 400 : 200);
}
async function readPhotos(f: FormData): Promise<Photo[]> {
  const list = f.getAll('photos').filter((x): x is File => typeof x !== 'string' && x.size > 0), done: Photo[] = [];
  if (list.length > config.maxPhotos) throw new BadPhoto();
  try {
    for (const p of list) done.push(await storePhoto(Buffer.from(await p.arrayBuffer())));
  } catch (err) {
    await dropFiles(done.map((p) => p.id));
    throw err;
  }
  return done;
}
export async function saveItem(c: C, item?: Item, mode: ItemMode = OWNER_ITEMS) {
  const f = await c.req.formData(), { draft: d, errors } = readDraft(f);
  if (!cat(d.category)) throw new HTTPException(400);
  if (Object.keys(errors).length) return itemForm(c, d, errors, item, mode);
  let photos: Photo[];
  try {
    photos = await readPhotos(f);
    if (!item && !photos.length) throw new BadPhoto();
  } catch (e) { if (e instanceof BadPhoto) return itemForm(c, d, { photos: 'errPhotos' }, item, mode); throw e; }
  const now = Date.now(), old = item && photos.length ? await photosOf(item.id) : [], words = itemWords(d.title, d.description);
  try {
    await tx(async () => {
      // A merchant's product (new or changed) waits, hidden, until the shop has looked at it.
      const m = mode.merchantId;
      const id = item ? item.id : (await one<{ id: number }>('INSERT INTO items (pid, category, title, description, words, price, condition, option_label, merchant_id, hidden, review, created_at, updated_at) VALUES (?,?,?,?,array_to_tsvector(?::text[]),?,?,?,?,?,?,?,?) RETURNING id', randomId(), d.category, d.title, d.description, words, d.price, d.condition, d.optionLabel, m, m ? 1 : 0, m ? 'pending' : '', now, now))!.id;
      if (item) await run('UPDATE items SET category = ?, title = ?, description = ?, words = array_to_tsvector(?::text[]), price = ?, condition = ?, option_label = ?, updated_at = ? WHERE id = ?', d.category, d.title, d.description, words, d.price, d.condition, d.optionLabel, now, id);
      if (item && m) await run("UPDATE items SET hidden = 1, review = 'pending', review_note = '' WHERE id = ? AND merchant_id = ?", id, m);
      await run('UPDATE items SET fasting = ? WHERE id = ?', d.category === 'food' && f.get('fasting') === '1' ? 1 : 0, id); // fasting-friendly: menu items only
      await setStock(id, d.stock);
      if (photos.length) await run('DELETE FROM photos WHERE item_id = ?', id);
      for (const [n, p] of photos.entries()) await addPhoto(id, p, n);
    });
  } catch (e) {
    await dropFiles(photos.map((p) => p.id));
    throw e;
  }
  await dropFiles(old.map((p) => p.id));
  return c.redirect(view(c).u(`${mode.base}?ok=${mode.merchantId ? 'sentReview' : 'changed'}`), 303);
}
const item = async (c: C) => {
  const i = await anyItem(c.req.param('pid')!);
  if (!i) throw new HTTPException(404);
  return i;
};
owner.get('/owner/items/new', (c) => itemForm(c, { category: c.req.query('category') }));
owner.post('/owner/items/new', (c) => saveItem(c));
owner.get('/owner/items/:pid', async (c) => { const i = await item(c); return itemForm(c, { ...i, optionLabel: i.option_label, stock: await stockOf(i.id) }, {}, i); });
owner.post('/owner/items/:pid', async (c) => saveItem(c, await item(c)));
owner.post('/owner/items/:pid/review', async (c) => {
  const i = await item(c), f = await c.req.formData(), approve = str(f, 'decision', 10) === 'approve', note = oneLine(str(f, 'note', 200));
  if (i.review !== 'pending' || !i.merchant_id) return c.redirect(view(c).u('/owner/items?review=pending&ok=stale'), 303);
  if (!approve && note.length < 3) return c.redirect(view(c).u('/owner/items?review=pending&ok=revNeedWhy'), 303);
  const m = await merchantById(i.merchant_id);
  // Only a product of an approved merchant can go live.
  const live = approve && m?.status === 'approved';
  await run('UPDATE items SET review = ?, review_note = ?, hidden = ?, updated_at = ? WHERE id = ?', approve ? '' : 'rejected', approve ? '' : note, live ? 0 : 1, Date.now(), i.id);
  await logAudit(c, approve ? 'item.approve' : 'item.reject', `item:${i.pid}`, approve ? i.title : `${i.title}: ${note}`);
  return c.redirect(view(c).u(`/owner/items?review=pending&ok=${approve ? 'revApproved' : 'revRejectedOk'}`), 303);
});
owner.post('/owner/items/:pid/:act{hide|show|delete}', async (c) => {
  const i = await item(c), act = c.req.param('act');
  // A merchant product goes on show through the review, and only while the merchant is approved.
  if (act === 'show' && (i.review || (i.merchant_id && (await merchantById(i.merchant_id))?.status !== 'approved'))) return c.redirect(view(c).u('/owner/items?ok=revNotLive'), 303);
  if (act === 'delete') {
    const files = (await photosOf(i.id)).map((p) => p.id);
    await run('DELETE FROM items WHERE id = ?', i.id);
    await dropFiles(files);
  } else await run('UPDATE items SET hidden = ?, updated_at = ? WHERE id = ?', act === 'hide' ? 1 : 0, Date.now(), i.id);
  return c.redirect(view(c).u(`/owner/items?ok=${act === 'delete' ? 'deleted' : 'changed'}`), 303);
});

function settingsPage(c: C, val: Partial<Record<string, string>>, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v, tg = readLink(), wa = readWa(), mail = readMail();
  return page(c, { title: t('settings'), path: '/owner/settings', body: html`<div class="wrap">${tabs(c, '/owner/settings')}<div class="narrow"><h1>${t('settings')}</h1>
<h2>${t('shopDetails')}</h2><p class="soft">${t('shopDetailsNote')}</p><form method="post" action="${u('/owner/settings')}" class="stack">${SETTINGS.map((k) => field(v, { name: k, label: t(`set_${k}` as Key), value: val[k], error: e[k], attrs: 'maxlength="120"' }))}<button class="btn main">${t('saveChanges')}</button></form>
<h2 id="telebirr">${t('payHeadSet')}</h2><p class="soft">${t('payHeadNote')}</p><form method="post" action="${u('/owner/money')}" class="stack"><input type="hidden" autocomplete="username" value="${me(c).phone}">${field(v, { name: 'telebirr', label: t('set_telebirr'), value: val.telebirr, error: e.telebirr, attrs: 'inputmode="tel" maxlength="20"' })}${field(v, { name: 'telebirrName', label: t('set_telebirrName'), hint: t('payNameHint'), value: val.telebirrName, error: e.telebirrName, attrs: 'maxlength="60"' })}${field(v, { name: 'confirm', label: t('currentPassword'), type: 'password', error: e.confirm, required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}<button class="btn main">${t('saveChanges')}</button></form>
<h2>${t('tgHead')}</h2>
<p>${tg ? t('tgOn', { bot: tg.bot }) : t('tgOff')}</p>
${tg && lastError ? html`<p class="err">${t('tgBad')} (${lastError})</p>` : ''}
<form method="post" action="${u('/owner/telegram')}" class="stack cms-subform">
  <input type="hidden" autocomplete="username" value="${me(c).phone}">
  ${field(v, { id: 'tg-bot', name: 'bot', label: 'Bot username (without @)', value: tg?.bot ?? '', attrs: 'maxlength="40" placeholder="univa_bot"' })}
  ${field(v, { id: 'tg-chat', name: 'chat', label: 'Admin Telegram chat ID', value: tg ? String(tg.chat) : '', attrs: 'inputmode="numeric" maxlength="24" placeholder="123456789"' })}
  ${field(v, { id: 'tg-token', name: 'token', label: 'Bot token (leave empty to keep current)', type: 'password', hint: 'Stored privately on the server (0600) and never shown again.', attrs: 'autocomplete="new-password" maxlength="120"' })}
  ${field(v, { id: 'tg-confirm', name: 'confirm', label: t('currentPassword'), type: 'password', error: e.tgConfirm, required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}
  <button class="btn main">${t('saveChanges')}</button>
</form>
${tg ? html`<form method="post" action="${u('/owner/telegram/off')}" class="cms-inline-act" data-confirm="Disconnect the shop Telegram bot?"><button class="link">Disconnect Telegram bot</button></form>` : ''}
<h2>${t('waHead')}</h2><p>${wa ? t('waOn', { n: wa.number }) : t('waOff')}</p>${wa && wayError.whatsapp ? html`<p class="err">${t('waBad')} (${wayError.whatsapp})</p>` : ''}
<details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${wa ? 'Update WhatsApp API' : 'Connect WhatsApp API'}</span></summary>
  <form method="post" action="${u('/owner/whatsapp')}" class="stack cms-subform">
    <input type="hidden" autocomplete="username" value="${me(c).phone}">
    ${field(v, { id: 'wa-id', name: 'phone_id', label: 'Meta Phone Number ID', value: wa?.id ?? '', required: true, attrs: 'maxlength="40"' })}
    ${field(v, { id: 'wa-tpl', name: 'template', label: 'Approved template name', value: wa?.template ?? 'univa_order_update', required: true, attrs: 'maxlength="60"' })}
    ${field(v, { id: 'wa-lang', name: 'lang', label: 'Template language', value: wa?.lang ?? 'en_US', attrs: 'maxlength="12"' })}
    ${field(v, { id: 'wa-tok', name: 'token', label: 'Cloud API access token (leave blank to keep)', type: 'password', attrs: 'autocomplete="new-password" maxlength="400"' })}
    ${field(v, { id: 'wa-confirm', name: 'confirm', label: t('currentPassword'), type: 'password', required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}
    <button class="btn main">${t('saveChanges')}</button>
  </form>
  ${wa ? html`<form method="post" action="${u('/owner/whatsapp/off')}" class="cms-inline-act" data-confirm="Disconnect WhatsApp API?"><button class="link">Disconnect WhatsApp</button></form>` : ''}
</details>
<h2>${t('mailHead')}</h2><p>${mail ? t('mailOn', { n: mail.user }) : t('mailOff')}</p>${mail && wayError.email ? html`<p class="err">${t('waBad')} (${wayError.email})</p>` : ''}
<details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${mail ? 'Update Email SMTP' : 'Connect Email SMTP'}</span></summary>
  <form method="post" action="${u('/owner/email')}" class="stack cms-subform">
    <input type="hidden" autocomplete="username" value="${me(c).phone}">
    <div class="cms-cols-2">
      ${field(v, { id: 'ml-host', name: 'host', label: 'SMTP host', value: mail?.host ?? 'smtp.gmail.com', required: true, attrs: 'maxlength="100"' })}
      ${field(v, { id: 'ml-port', name: 'port', label: 'SMTP port', type: 'number', value: mail?.port ?? 465, required: true, attrs: 'min="25" max="65535"' })}
    </div>
    ${field(v, { id: 'ml-user', name: 'user', label: 'Email address', type: 'email', value: mail?.user ?? '', required: true, attrs: 'maxlength="120"' })}
    ${field(v, { id: 'ml-pass', name: 'pass', label: 'App password (leave blank to keep)', type: 'password', hint: 'Stored privately on the server (0600) and never shown again.', attrs: 'autocomplete="new-password" maxlength="160"' })}
    ${field(v, { id: 'ml-confirm', name: 'confirm', label: t('currentPassword'), type: 'password', required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}
    <button class="btn main">${t('saveChanges')}</button>
  </form>
  ${mail ? html`<form method="post" action="${u('/owner/email/off')}" class="cms-inline-act" data-confirm="Disconnect email SMTP?"><button class="link">Disconnect Email</button></form>` : ''}
</details>
<h2>${t('changePassword')}</h2><p><a href="${u('/account')}">${t('account')}</a></p></div></div>` }, Object.keys(e).length ? 400 : 200);
}
owner.get('/owner/settings', async (c) => { const s = await settings(); return settingsPage(c, { ...s, phone: s.phone && localPhone(s.phone) }); });
owner.post('/owner/settings', async (c) => {
  const f = await c.req.formData(), val = Object.fromEntries(SETTINGS.map((k) => [k, oneLine(str(f, k, 120))])) as Record<(typeof SETTINGS)[number], string>, e: Record<string, string> = {};
  const phone = val.phone ? phoneNumber(val.phone) : '';
  if (phone === null) e.phone = 'errPhone';
  if (val.deliveryDays && !/^([0-9]|[1-5][0-9]|60)$/.test(val.deliveryDays)) e.deliveryDays = 'errDays';
  if (val.telegram && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(val.telegram)) e.telegram = 'errTelegram';
  if (val.telegramChannel && !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(val.telegramChannel)) e.telegramChannel = 'errTelegram';
  if (val.instagram && !/^[A-Za-z0-9_.]{1,30}$/.test(val.instagram)) e.instagram = 'errSocial';
  if (val.tiktok && !/^[A-Za-z0-9_.]{2,24}$/.test(val.tiktok)) e.tiktok = 'errSocial';
  if (Object.keys(e).length) return settingsPage(c, { ...(await settings()), ...val }, e);
  await tx(async () => { for (const k of SETTINGS) await saveSetting(k, k === 'phone' ? phone! : val[k]); });
  await logAudit(c, 'settings.update', 'settings', 'Shop details & socials updated');
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});
/** Where customers send money. Needs the password, so a borrowed phone or stolen session cannot redirect payments. */
owner.post('/owner/money', async (c) => {
  const f = await c.req.formData(), user = me(c), raw = oneLine(str(f, 'telebirr', 30)), name = oneLine(str(f, 'telebirrName', 60)), e: Record<string, string> = {};
  const phone = phoneNumber(raw), digits = raw.replace(/\s/g, ''), number = phone ? `0${phone.slice(4)}` : /^\d{4,12}$/.test(digits) ? digits : null;
  limit(`confirm:${user.id}`, 8, 15 * MIN);
  if (!number) e.telebirr = 'errTelebirr';
  if (name.length < 2) e.telebirrName = 'errPayName';
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', user.id))?.password))) e.confirm = 'errCurrent';
  if (Object.keys(e).length) return settingsPage(c, { ...(await settings()), telebirr: raw, telebirrName: name }, e);
  await tx(async () => { await saveSetting('telebirr', number!); await saveSetting('telebirrName', name); });
  await logAudit(c, 'money.update', 'telebirr', `Account updated: ${number}`);
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});
/** Admin Telegram bot configuration (password-protected; token is never echoed back or logged). */
owner.post('/owner/telegram', async (c) => {
  const f = await c.req.formData(), user = me(c), existing = readLink();
  limit(`confirm:${user.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', user.id))?.password))) {
    return settingsPage(c, { ...(await settings()) }, { tgConfirm: 'errCurrent' });
  }
  const bot = oneLine(str(f, 'bot', 40)).replace(/^@/, '');
  const chat = Number(str(f, 'chat', 24).trim());
  const rawToken = str(f, 'token', 140).trim();
  const token = rawToken || existing?.token || '';
  if (!token || !bot || !/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(bot) || !Number.isSafeInteger(chat) || chat === 0) {
    return settingsPage(c, { ...(await settings()) }, { tgConfirm: 'fixErrors' });
  }
  // Quickly validate bot token with Telegram getMe when a new token is supplied.
  let botUser = bot;
  if (rawToken) {
    try {
      const info = await telegram<{ username?: string }>(rawToken, 'getMe', {}, 8);
      if (info?.username) botUser = info.username;
    } catch {
      return settingsPage(c, { ...(await settings()) }, { tgConfirm: 'errTgToken' });
    }
  }
  saveLink({ token, chat, bot: botUser, since: existing?.since ?? Date.now() });
  await logAudit(c, 'telegram.update', `@${botUser}`, `Chat ID updated: ${chat}`);
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});
owner.post('/owner/telegram/off', async (c) => {
  dropLink();
  await logAudit(c, 'telegram.disconnect', 'telegram', 'Shop bot disconnected');
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});

owner.post('/owner/whatsapp', async (c) => {
  const f = await c.req.formData(), user = me(c), existing = readWa();
  limit(`confirm:${user.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', user.id))?.password))) {
    return settingsPage(c, { ...(await settings()) }, { tgConfirm: 'errCurrent' });
  }
  const id = oneLine(str(f, 'phone_id', 40)).replace(/\D/g, '');
  const template = oneLine(str(f, 'template', 60)) || 'univa_order_update';
  const lang = oneLine(str(f, 'lang', 12)) || 'en_US';
  const token = str(f, 'token', 400).trim() || existing?.token || '';
  if (!id || !token) return c.redirect(view(c).u('/owner/settings?ok=fix'), 303);
  let num = existing?.number ?? id;
  try {
    const res = await waNumber(id, token);
    if (res.display_phone_number) num = res.display_phone_number;
  } catch { /* save anyway or let shop test later */ }
  saveWa({ id, token, template, lang, number: num, since: existing?.since ?? Date.now() });
  await logAudit(c, 'whatsapp.update', num, template);
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});
owner.post('/owner/whatsapp/off', async (c) => {
  dropWa();
  await logAudit(c, 'whatsapp.disconnect', 'whatsapp');
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});

owner.post('/owner/email', async (c) => {
  const f = await c.req.formData(), user = me(c), existing = readMail();
  limit(`confirm:${user.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', user.id))?.password))) {
    return settingsPage(c, { ...(await settings()) }, { tgConfirm: 'errCurrent' });
  }
  const host = oneLine(str(f, 'host', 100));
  const port = Math.max(25, Math.min(65535, Number(str(f, 'port', 6)) || 465));
  const mailUser = emailAddress(str(f, 'user', 120));
  const pass = str(f, 'pass', 160).trim() || existing?.pass || '';
  if (!host || !mailUser || !pass) return c.redirect(view(c).u('/owner/settings?ok=fix'), 303);
  const link = { host, port, user: mailUser, pass, since: existing?.since ?? Date.now() };
  try { await checkMail(link); } catch { return c.redirect(view(c).u('/owner/settings?ok=fix'), 303); }
  saveMail(link);
  await logAudit(c, 'email.update', mailUser, `${host}:${port}`);
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});
owner.post('/owner/email/off', async (c) => {
  dropMail();
  await logAudit(c, 'email.disconnect', 'email');
  return c.redirect(view(c).u('/owner/settings?ok=changed'), 303);
});

async function seedDefaultHeroSlides(v: V) {
  if ((await allHeroSlides()).length) return;
  const { t } = v;
  const now = Date.now();
  // Slide 1: built-in public/hero.webp banner
  const heroRaw = await readFile(`${config.root}/public/hero.webp`).catch(() => null);
  if (heroRaw) {
    const img = await storeBrandImage(heroRaw, 'hero').catch(() => null);
    if (img) {
      await run(
        'INSERT INTO hero_slides (image, title_en, title_b_en, title_am, title_b_am, sub_en, sub_am, badge_en, badge_am, cta_url, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,0,1,?)',
        img, t('hcT1'), t('hcT1b'), '', '', t('hcS1'), '', t('hcB1'), '', '/shop', now,
      );
    }
  }
  // Slides 2–3: first 2 live product photos (matching the built-in homepage carousel)
  const { items } = await search(readFilters({})).catch(() => ({ items: [] }));
  const featured = items.filter((i) => i.photo).slice(0, 2);
  for (let idx = 0; idx < featured.length; idx++) {
    const it = featured[idx]!;
    const photoRaw = await readPhoto(`${it.photo}.webp`).catch(() => null);
    if (!photoRaw) continue;
    const img = await storeBrandImage(photoRaw, 'hero').catch(() => null);
    if (!img) continue;
    const tk = idx === 0 ? 'hcT2' : 'hcT3', tkb = idx === 0 ? 'hcT2b' : 'hcT3b';
    const sk = idx === 0 ? 'hcS2' : 'hcS3', bk = idx === 0 ? 'hcB2' : 'hcB3';
    await run(
      'INSERT INTO hero_slides (image, title_en, title_b_en, title_am, title_b_am, sub_en, sub_am, badge_en, badge_am, cta_url, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?)',
      img, t(tk), t(tkb), '', '', t(sk), '', t(bk), '', `/item/${slugOf(it)}`, idx + 1, now + idx + 1,
    );
  }
}

/* ---------- Phase 1: Brand, Top Announcement Banner, Hero Slides, Delivery Zones & Legal CMS ---------- */
owner.get('/owner/brand', async (c) => {
  const v = view(c), { t, u } = v;
  await seedDefaultHeroSlides(v);
  const [s, slides, zones, content] = await Promise.all([settings(), allHeroSlides(), allDeliveryZones(), allSiteContent()]);
  const body = html`<div class="wrap">${tabs(c, '/owner/brand')}<div class="cms-wrap">
    <h1>${t('cmsTabBrand')}</h1>

    <section class="cms-card">
      <div class="cms-card-head"><h2>${t('cmsBrandHead')}</h2><p>${t('cmsBrandNote')}</p></div>
      <form method="post" action="${u('/owner/brand')}" enctype="multipart/form-data" class="stack">
        <div class="cms-cols-2">
          ${field(v, { name: 'siteName', label: t('cmsSiteName'), value: s.siteName ?? config.name, attrs: 'maxlength="40"' })}
          ${field(v, { name: 'siteNameAm', label: t('cmsSiteNameAm'), value: s.siteNameAm ?? config.nameAm, attrs: 'maxlength="40"' })}
          ${field(v, { name: 'taglineEn', label: t('cmsTaglineEn'), value: s.taglineEn ?? '', attrs: 'maxlength="120"' })}
          ${field(v, { name: 'taglineAm', label: t('cmsTaglineAm'), value: s.taglineAm ?? '', attrs: 'maxlength="120"' })}
        </div>
        <div class="cms-cols-2">
          ${uploadZone({ id: 'f-logoLight', name: 'logoLight', label: t('cmsLogoLight'), accept: 'image/png,image/webp,image/jpeg', sub: 'PNG, WebP or JPEG (max 8 MB)', compact: true, current: s.logoLight ? html`<img class="cms-logo-prev" src="/brand/${s.logoLight}" alt="Light logo">` : undefined })}
          ${uploadZone({ id: 'f-logoDark', name: 'logoDark', label: t('cmsLogoDark'), accept: 'image/png,image/webp,image/jpeg', sub: 'PNG, WebP or JPEG (max 8 MB)', compact: true, current: s.logoDark ? html`<img class="cms-logo-prev is-dark" src="/brand/${s.logoDark}" alt="Dark logo">` : undefined })}
        </div>
        <div class="acts">
          <button class="btn main">${t('saveChanges')}</button>
        </div>
      </form>
      ${s.logoLight || s.logoDark ? html`<form method="post" action="${u('/owner/brand/reset-logo')}" class="cms-inline-act"><button class="link">${t('cmsResetLogo')}</button></form>` : ''}
    </section>

    <section class="cms-card">
      <div class="cms-card-head"><h2>${t('cmsBannerHead')}</h2><p>${t('cmsBannerNote')}</p></div>
      <form method="post" action="${u('/owner/brand/banner')}" enctype="multipart/form-data" class="stack">
        <label class="check"><input type="checkbox" name="bannerActive" value="1" ${s.bannerActive === '1' ? 'checked' : ''}> <b>${t('cmsBannerActive')}</b></label>
        <div class="cms-cols-2">
          ${field(v, { name: 'bannerTextEn', label: t('cmsBannerTextEn'), value: s.bannerTextEn ?? '', attrs: 'maxlength="160"' })}
          ${field(v, { name: 'bannerTextAm', label: t('cmsBannerTextAm'), value: s.bannerTextAm ?? '', attrs: 'maxlength="160"' })}
          ${field(v, { name: 'bannerCtaEn', label: t('cmsBannerCtaEn'), value: s.bannerCtaEn ?? '', attrs: 'maxlength="40"' })}
          ${field(v, { name: 'bannerCtaAm', label: t('cmsBannerCtaAm'), value: s.bannerCtaAm ?? '', attrs: 'maxlength="40"' })}
          ${field(v, { name: 'bannerUrl', label: t('cmsBannerUrl'), value: s.bannerUrl ?? '', attrs: 'maxlength="240" placeholder="/shop or https://..."' })}
          ${field(v, { name: 'bannerEndsAt', label: t('cmsBannerEnds'), value: s.bannerEndsAt ?? '', type: 'datetime-local' })}
        </div>
        ${uploadZone({ id: 'f-bannerImg', name: 'bannerImage', label: t('cmsBannerImg'), accept: 'image/png,image/webp,image/jpeg', sub: 'PNG, WebP or JPEG (tiny circle icon)', compact: true, current: s.bannerImage ? html`<img class="tb-avatar" src="/brand/${s.bannerImage}" width="32" height="32" alt="Banner icon">` : undefined })}
        <button class="btn main">${t('saveChanges')}</button>
      </form>
    </section>

    <section class="cms-card" id="hero">
      <div class="cms-card-head"><h2>${t('cmsHeroHead')}</h2><p>${t('cmsHeroNote')}</p></div>
      ${slides.length ? html`<ul class="cms-list">${slides.map((sl) => html`<li class="cms-task-item">
        <div class="cms-row">
          <img class="cms-slide-thumb" src="/brand/${sl.image}" alt="" width="88" height="52">
          <div class="cms-row-txt"><b>${sl.title_en} ${sl.title_b_en}</b><small>${sl.cta_url} · ${sl.active ? t('taskActive') : t('taskPaused')}</small></div>
          <div class="acts">
            <form method="post" action="${u(`/owner/brand/hero/${sl.id}/toggle`)}"><button class="btn">${sl.active ? t('hide') : t('show')}</button></form>
            <form method="post" action="${u(`/owner/brand/hero/${sl.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
          </div>
        </div>
        <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('edit')}</span></summary>
          <form method="post" action="${u(`/owner/brand/hero/${sl.id}/edit`)}" enctype="multipart/form-data" class="stack cms-subform">
            ${uploadZone({ id: `hs${sl.id}-img`, name: 'image', label: 'Replace image (optional)', accept: 'image/jpeg,image/png,image/webp', sub: 'JPEG, PNG or WebP (max 8 MB)', compact: true })}
            <div class="cms-cols-2">
              ${field(v, { id: `hs${sl.id}-te`, name: 'title_en', label: 'Title line 1 (EN)', value: sl.title_en, required: true, attrs: 'maxlength="40"' })}
              ${field(v, { id: `hs${sl.id}-tbe`, name: 'title_b_en', label: 'Title line 2 (EN)', value: sl.title_b_en, attrs: 'maxlength="40"' })}
              ${field(v, { id: `hs${sl.id}-ta`, name: 'title_am', label: 'Title line 1 (AM)', value: sl.title_am, attrs: 'maxlength="40"' })}
              ${field(v, { id: `hs${sl.id}-tba`, name: 'title_b_am', label: 'Title line 2 (AM)', value: sl.title_b_am, attrs: 'maxlength="40"' })}
              ${field(v, { id: `hs${sl.id}-se`, name: 'sub_en', label: 'Subtitle (EN)', value: sl.sub_en, attrs: 'maxlength="80"' })}
              ${field(v, { id: `hs${sl.id}-sa`, name: 'sub_am', label: 'Subtitle (AM)', value: sl.sub_am, attrs: 'maxlength="80"' })}
              ${field(v, { id: `hs${sl.id}-be`, name: 'badge_en', label: 'Tag badge (EN)', value: sl.badge_en, attrs: 'maxlength="32"' })}
              ${field(v, { id: `hs${sl.id}-url`, name: 'cta_url', label: 'Button link', value: sl.cta_url, attrs: 'maxlength="200"' })}
            </div>
            <button class="btn main">${t('saveChanges')}</button>
          </form>
        </details>
      </li>`)}</ul>` : html`<div class="notice cms-seed-box">
        <div>
          <b>Built-in hero banner is currently active on the homepage</b>
          <p class="soft">Load the current default slide into the editor so you can edit its text, badge, link, or replace the image.</p>
        </div>
        <form method="post" action="${u('/owner/brand/hero/seed')}"><button class="btn main">Load current hero to edit</button></form>
      </div>`}
      <form method="post" action="${u('/owner/brand/hero')}" enctype="multipart/form-data" class="stack cms-subform">
        <h3>${t('cmsHeroAdd')}</h3>
        ${uploadZone({ id: 'f-heroImg', name: 'image', label: 'Hero banner image', accept: 'image/jpeg,image/png,image/webp', sub: 'Landscape JPEG, PNG or WebP (max 8 MB)', required: true })}
        <div class="cms-cols-2">
          ${field(v, { id: 'hs-new-te', name: 'title_en', label: 'Title line 1 (EN)', required: true, attrs: 'maxlength="40"' })}
          ${field(v, { id: 'hs-new-tbe', name: 'title_b_en', label: 'Title line 2 (EN)', attrs: 'maxlength="40"' })}
          ${field(v, { id: 'hs-new-ta', name: 'title_am', label: 'Title line 1 (AM)', attrs: 'maxlength="40"' })}
          ${field(v, { id: 'hs-new-tba', name: 'title_b_am', label: 'Title line 2 (AM)', attrs: 'maxlength="40"' })}
          ${field(v, { id: 'hs-new-se', name: 'sub_en', label: 'Subtitle (EN)', attrs: 'maxlength="80"' })}
          ${field(v, { id: 'hs-new-sa', name: 'sub_am', label: 'Subtitle (AM)', attrs: 'maxlength="80"' })}
          ${field(v, { id: 'hs-new-be', name: 'badge_en', label: 'Tag badge (EN)', attrs: 'maxlength="32"' })}
          ${field(v, { id: 'hs-new-url', name: 'cta_url', label: 'Button link', value: '/shop', attrs: 'maxlength="200"' })}
        </div>
        <button class="btn main">${t('cmsHeroAdd')}</button>
      </form>
    </section>

    <section class="cms-card">
      <div class="cms-card-head"><h2>${t('cmsZonesHead')}</h2><p>${t('cmsZonesNote')}</p></div>
      ${zones.length ? html`<ul class="cms-list">${zones.map((z) => html`<li class="cms-task-item">
        <div class="cms-row">
          <div class="cms-row-txt"><b>${z.name_en}${z.name_am ? ` / ${z.name_am}` : ''}</b><small>${money(v.lang, z.fee)} · ${z.active ? t('taskActive') : t('taskPaused')}</small></div>
          <div class="acts">
            <form method="post" action="${u(`/owner/brand/zone/${z.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
          </div>
        </div>
        <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('edit')}</span></summary>
          <form method="post" action="${u(`/owner/brand/zone/${z.id}/edit`)}" class="stack cms-subform">
            <div class="cms-cols-3">
              ${field(v, { id: `zn${z.id}-en`, name: 'name_en', label: 'Area (EN)', value: z.name_en, required: true, attrs: 'maxlength="60"' })}
              ${field(v, { id: `zn${z.id}-am`, name: 'name_am', label: 'Area (AM)', value: z.name_am, attrs: 'maxlength="60"' })}
              ${field(v, { id: `zn${z.id}-fee`, name: 'fee', label: t('cmsFee'), type: 'number', value: String(z.fee), required: true, attrs: 'min="0" max="50000" step="1"' })}
            </div>
            <button class="btn main">${t('saveChanges')}</button>
          </form>
        </details>
      </li>`)}</ul>` : ''}
      <form method="post" action="${u('/owner/brand/zone')}" class="stack cms-subform">
        <div class="cms-cols-3">
          ${field(v, { id: 'zn-new-en', name: 'name_en', label: 'Area (EN)', required: true, attrs: 'maxlength="60" placeholder="Piazza"' })}
          ${field(v, { id: 'zn-new-am', name: 'name_am', label: 'Area (AM)', attrs: 'maxlength="60" placeholder="ፒያሳ"' })}
          ${field(v, { id: 'zn-new-fee', name: 'fee', label: t('cmsFee'), type: 'number', required: true, attrs: 'min="0" max="50000" step="1"' })}
        </div>
        <button class="btn main">${t('cmsZoneAdd')}</button>
      </form>
    </section>

    <section class="cms-card">
      <div class="cms-card-head"><h2>${t('cmsPagesHead')}</h2><p>${t('cmsPagesNote')}</p></div>
      ${CONTENT_KEYS.map((k) => {
        const row = content[k];
        const fallbackEn = HELP[k].en.sections.map(([h, p]) => `${h}\n${p}`).join('\n\n');
        const fallbackAm = HELP[k].am.sections.map(([h, p]) => `${h}\n${p}`).join('\n\n');
        const hasCustom = !!(row?.val_en?.trim() || row?.val_am?.trim());
        const valEn = row?.val_en?.trim() ? row.val_en : fallbackEn;
        const valAm = row?.val_am?.trim() ? row.val_am : fallbackAm;
        return html`<details class="fold cms-page-fold">
          <summary>${t(k === 'ordering' ? 'howTo' : k === 'terms' ? 'termsFull' : k === 'privacy' ? 'privacyFull' : k)} <span class="cms-state-pill${hasCustom ? ' is-custom' : ''}">${t(hasCustom ? 'cmsCustomSaved' : 'cmsUsingDefault')}</span></summary>
          <form method="post" action="${u('/owner/brand/content')}" class="stack cms-subform">
            <input type="hidden" name="key" value="${k}">
            ${field(v, { id: `cms-${k}-en`, name: 'val_en', label: 'English', value: valEn, area: true, attrs: 'maxlength="12000" rows="7"' })}
            ${field(v, { id: `cms-${k}-am`, name: 'val_am', label: 'Amharic (አማርኛ)', value: valAm, area: true, attrs: 'maxlength="12000" rows="7"' })}
            <div class="acts">
              <button class="btn main">${t('saveChanges')}</button>
              ${hasCustom ? html`<button class="btn" type="submit" formaction="${u('/owner/brand/content/reset')}">${t('cmsResetPage')}</button>` : ''}
            </div>
          </form>
        </details>`;
      })}
    </section>
  </div></div>`;
  return page(c, { title: t('cmsTabBrand'), path: '/owner/brand', body });
});

owner.post('/owner/brand', async (c) => {
  const f = await c.req.formData(), s = await settings();
  await saveSetting('siteName', oneLine(str(f, 'siteName', 40)));
  await saveSetting('siteNameAm', oneLine(str(f, 'siteNameAm', 40)));
  await saveSetting('taglineEn', oneLine(str(f, 'taglineEn', 120)));
  await saveSetting('taglineAm', oneLine(str(f, 'taglineAm', 120)));
  for (const fieldKey of ['logoLight', 'logoDark'] as const) {
    const file = f.get(fieldKey);
    if (file && typeof file !== 'string' && file.size > 0) {
      const saved = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'logo').catch(() => null);
      if (saved) {
        await dropBrandImage(s[fieldKey]);
        await saveSetting(fieldKey, saved);
      }
    }
  }
  await logAudit(c, 'brand.update', 'brand', 'Name, tagline, or logo updated');
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/reset-logo', async (c) => {
  const s = await settings();
  await dropBrandImage(s.logoLight);
  await dropBrandImage(s.logoDark);
  await saveSetting('logoLight', '');
  await saveSetting('logoDark', '');
  await logAudit(c, 'brand.reset_logo', 'brand', 'Restored default SVG logos');
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/banner', async (c) => {
  const f = await c.req.formData(), s = await settings();
  const active = str(f, 'bannerActive', 4) === '1' ? '1' : '';
  const url = oneLine(str(f, 'bannerUrl', 240));
  await saveSetting('bannerActive', active);
  await saveSetting('bannerTextEn', oneLine(str(f, 'bannerTextEn', 160)));
  await saveSetting('bannerTextAm', oneLine(str(f, 'bannerTextAm', 160)));
  await saveSetting('bannerCtaEn', oneLine(str(f, 'bannerCtaEn', 40)));
  await saveSetting('bannerCtaAm', oneLine(str(f, 'bannerCtaAm', 40)));
  await saveSetting('bannerUrl', /^(https?:\/\/|\/)/.test(url) ? url : '');
  await saveSetting('bannerEndsAt', oneLine(str(f, 'bannerEndsAt', 32)));
  const file = f.get('bannerImage');
  if (file && typeof file !== 'string' && file.size > 0) {
    const saved = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'logo').catch(() => null);
    if (saved) {
      await dropBrandImage(s.bannerImage);
      await saveSetting('bannerImage', saved);
    }
  }
  await logAudit(c, 'banner.update', 'top_banner', active ? 'Shown' : 'Hidden');
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/hero', async (c) => {
  const f = await c.req.formData();
  const file = f.get('image');
  if (!file || typeof file === 'string' || !file.size) return c.redirect(view(c).u('/owner/brand?ok=badmedia#hero'), 303);
  const img = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'hero').catch((err) => {
    console.error(new Date().toISOString(), 'hero upload failed:', err);
    return null;
  });
  if (!img) return c.redirect(view(c).u('/owner/brand?ok=badmedia#hero'), 303);
  const url = oneLine(str(f, 'cta_url', 200));
  await run(
    'INSERT INTO hero_slides (image, title_en, title_b_en, title_am, title_b_am, sub_en, sub_am, badge_en, cta_url, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,0,1,?)',
    img,
    oneLine(str(f, 'title_en', 40)) || 'New',
    oneLine(str(f, 'title_b_en', 40)),
    oneLine(str(f, 'title_am', 40)),
    oneLine(str(f, 'title_b_am', 40)),
    oneLine(str(f, 'sub_en', 80)),
    oneLine(str(f, 'sub_am', 80)),
    oneLine(str(f, 'badge_en', 32)),
    /^(\/|https?:\/\/)/.test(url) ? url : '/shop',
    Date.now(),
  );
  await logAudit(c, 'hero.add', img, oneLine(str(f, 'title_en', 40)));
  return c.redirect(view(c).u('/owner/brand?ok=changed#hero'), 303);
});

owner.post('/owner/brand/hero/:id{\\d+}/toggle', async (c) => {
  const sl = await heroSlideById(Number(c.req.param('id')));
  if (sl) {
    await run('UPDATE hero_slides SET active = ? WHERE id = ?', sl.active ? 0 : 1, sl.id);
    await logAudit(c, 'hero.toggle', `hero:${sl.id}`, sl.active ? 'hidden' : 'shown');
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/hero/seed', async (c) => {
  await seedDefaultHeroSlides(view(c));
  return c.redirect(view(c).u('/owner/brand?ok=changed#hero'), 303);
});

owner.post('/owner/brand/hero/:id{\\d+}/edit', async (c) => {
  const sl = await heroSlideById(Number(c.req.param('id')));
  if (sl) {
    const f = await c.req.formData();
    const url = oneLine(str(f, 'cta_url', 200));
    let nextImg = sl.image;
    const file = f.get('image');
    if (file && typeof file !== 'string' && file.size > 0) {
      const stored = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'hero').catch(() => null);
      if (stored) {
        await dropBrandImage(sl.image);
        nextImg = stored;
      }
    }
    await run(
      'UPDATE hero_slides SET image = ?, title_en = ?, title_b_en = ?, title_am = ?, title_b_am = ?, sub_en = ?, sub_am = ?, badge_en = ?, cta_url = ? WHERE id = ?',
      nextImg,
      oneLine(str(f, 'title_en', 40)) || sl.title_en,
      oneLine(str(f, 'title_b_en', 40)),
      oneLine(str(f, 'title_am', 40)),
      oneLine(str(f, 'title_b_am', 40)),
      oneLine(str(f, 'sub_en', 80)),
      oneLine(str(f, 'sub_am', 80)),
      oneLine(str(f, 'badge_en', 32)),
      /^(\/|https?:\/\/)/.test(url) ? url : '/shop',
      sl.id,
    );
    await logAudit(c, 'hero.edit', `hero:${sl.id}`, oneLine(str(f, 'title_en', 40)) || sl.title_en);
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed#hero'), 303);
});

owner.post('/owner/brand/hero/:id{\\d+}/delete', async (c) => {
  const sl = await heroSlideById(Number(c.req.param('id')));
  if (sl) {
    await run('DELETE FROM hero_slides WHERE id = ?', sl.id);
    await dropBrandImage(sl.image);
    await logAudit(c, 'hero.delete', `hero:${sl.id}`, sl.title_en);
  }
  return c.redirect(view(c).u('/owner/brand?ok=deleted'), 303);
});

owner.post('/owner/brand/zone', async (c) => {
  const f = await c.req.formData();
  const nameEn = oneLine(str(f, 'name_en', 60));
  const fee = Math.max(0, Math.min(50000, Math.round(Number(str(f, 'fee', 8)) || 0)));
  if (nameEn) {
    await run('INSERT INTO delivery_zones (name_en, name_am, fee, pos, active) VALUES (?,?,?,0,1)', nameEn, oneLine(str(f, 'name_am', 60)), fee);
    await logAudit(c, 'zone.add', nameEn, `ETB ${fee}`);
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/zone/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const f = await c.req.formData();
  const nameEn = oneLine(str(f, 'name_en', 60));
  const fee = Math.max(0, Math.min(50000, Math.round(Number(str(f, 'fee', 8)) || 0)));
  if (nameEn) {
    await run('UPDATE delivery_zones SET name_en = ?, name_am = ?, fee = ? WHERE id = ?', nameEn, oneLine(str(f, 'name_am', 60)), fee, id);
    await logAudit(c, 'zone.edit', `zone:${id}`, `${nameEn} · ETB ${fee}`);
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/zone/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  await run('DELETE FROM delivery_zones WHERE id = ?', id);
  await logAudit(c, 'zone.delete', `zone:${id}`, '');
  return c.redirect(view(c).u('/owner/brand?ok=deleted'), 303);
});

owner.post('/owner/brand/content', async (c) => {
  const f = await c.req.formData();
  const key = CONTENT_KEYS.find((k) => k === str(f, 'key', 20));
  if (key) {
    await saveSiteContent(key, str(f, 'val_en', 12000).trim(), str(f, 'val_am', 12000).trim());
    await logAudit(c, 'cms.update', key, 'Page text updated');
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

owner.post('/owner/brand/content/reset', async (c) => {
  const f = await c.req.formData();
  const key = CONTENT_KEYS.find((k) => k === str(f, 'key', 20));
  if (key) {
    await run('DELETE FROM site_content WHERE key = ?', key);
    await logAudit(c, 'cms.reset', key, 'Restored default text');
  }
  return c.redirect(view(c).u('/owner/brand?ok=changed'), 303);
});

/* ---------- Phase 2: Multi-Bank Payment Accounts Manager (/owner/banks) ---------- */
owner.get('/owner/banks', async (c) => {
  await ensureDefaultPaymentAccount();
  const v = view(c), { t, u } = v, accounts = await allPaymentAccounts();
  const body = html`<div class="wrap">${tabs(c, '/owner/banks')}<div class="cms-wrap">
    <div><h1>${t('banksHead')}</h1><p class="soft">${t('banksNote')}</p></div>

    ${accounts.length ? html`<ul class="bank-admin-list">${accounts.map((a) => {
      const p = providerInfo(a.provider);
      return html`<li class="bank-admin-item${a.active ? '' : ' is-off'}">
        <div class="cms-row bank-admin-row">
          <span class="bank-logo-box">${p.logo ? html`<img src="${p.logo}" alt="${p.name}" width="38" height="38">` : html`<b>${p.name.slice(0, 2).toUpperCase()}</b>`}</span>
          <div class="cms-row-txt">
            <b>${a.display_name} <span class="bank-tier-pill">${a.auto_verify && p.tier === 1 ? t('autoVerifyOn') : t('manualVerify')}</span></b>
            <small>${a.account_name || '—'} · ${a.phone_or_merchant || a.account_number || '—'}${a.digits_8 ? ` (last8: ${a.digits_8})` : ''}</small>
          </div>
          <div class="acts">
            <form method="post" action="${u(`/owner/banks/${a.id}/toggle`)}"><button class="btn">${a.active ? t('hide') : t('show')}</button></form>
            <form method="post" action="${u(`/owner/banks/${a.id}/auto`)}"><button class="btn">${a.auto_verify ? 'Manual' : 'Auto'}</button></form>
            <form method="post" action="${u(`/owner/banks/${a.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
          </div>
        </div>
        <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('edit')}</span></summary>
          <form method="post" action="${u(`/owner/banks/${a.id}/edit`)}" class="stack cms-subform">
            <div class="cms-cols-2">
              ${field(v, { id: `b${a.id}-prov`, name: 'provider', label: 'Bank / Wallet', value: a.provider, options: PROVIDERS.map((pr) => [pr.id, `${pr.name} (${pr.tier === 1 ? 'Auto' : 'Manual/PDF'})`]), required: true })}
              ${field(v, { id: `b${a.id}-lbl`, name: 'display_name', label: 'Display label', value: a.display_name, required: true, attrs: 'maxlength="60"' })}
              ${field(v, { id: `b${a.id}-an`, name: 'account_name', label: 'Exact account holder name', value: a.account_name, required: true, attrs: 'maxlength="80"' })}
              ${field(v, { id: `b${a.id}-no`, name: 'account_number', label: 'Account number (banks)', value: a.account_number, attrs: 'maxlength="40"' })}
              ${field(v, { id: `b${a.id}-ph`, name: 'phone_or_merchant', label: 'Phone / Merchant code (wallets)', value: a.phone_or_merchant, attrs: 'maxlength="30"' })}
              ${field(v, { id: `b${a.id}-d8`, name: 'digits_8', label: 'Last 8 digits (optional, CBE PDF)', value: a.digits_8, attrs: 'maxlength="8" pattern="[0-9]*"' })}
              ${field(v, { id: `b${a.id}-ie`, name: 'instructions_en', label: 'Instructions (EN, optional)', value: a.instructions_en, attrs: 'maxlength="200"' })}
              ${field(v, { id: `b${a.id}-ia`, name: 'instructions_am', label: 'Instructions (AM, optional)', value: a.instructions_am, attrs: 'maxlength="200"' })}
            </div>
            <label class="check"><input type="checkbox" name="auto_verify" value="1" ${a.auto_verify ? 'checked' : ''}> <b>Enable automatic verification when supported</b></label>
            <button class="btn main">${t('saveChanges')}</button>
          </form>
        </details>
      </li>`;
    })}</ul>` : ''}

    <section class="cms-card">
      <div class="cms-card-head"><h2>${t('bankAdd')}</h2><p>Select any of the 18+ supported Ethiopian banks &amp; wallets. Tier-1 providers (telebirr, CBE JSON, BoA, Awash, Dashen, Ebirr, Amhara, ZamZam, Abay) support direct auto-verification.</p></div>
      <form method="post" action="${u('/owner/banks')}" class="stack">
        <div class="cms-cols-2">
          ${field(v, { name: 'provider', label: 'Bank / Wallet', options: PROVIDERS.map((p) => [p.id, `${p.name} (${p.tier === 1 ? 'Auto' : 'Manual/PDF'})`]), required: true })}
          ${field(v, { name: 'display_name', label: 'Display label', required: true, attrs: 'maxlength="60" placeholder="e.g. CBE Main Account"' })}
          ${field(v, { name: 'account_name', label: 'Exact account holder name', required: true, attrs: 'maxlength="80" placeholder="Exact name shown on bank receipt"' })}
          ${field(v, { name: 'account_number', label: 'Account number (banks)', attrs: 'maxlength="40" placeholder="1000..."' })}
          ${field(v, { name: 'phone_or_merchant', label: 'Phone / Merchant code (wallets)', attrs: 'maxlength="30" placeholder="09..."' })}
          ${field(v, { name: 'digits_8', label: 'Last 8 digits (optional, for CBE PDF)', attrs: 'maxlength="8" pattern="[0-9]*"' })}
          ${field(v, { name: 'instructions_en', label: 'Instructions (EN, optional)', attrs: 'maxlength="200"' })}
          ${field(v, { name: 'instructions_am', label: 'Instructions (AM, optional)', attrs: 'maxlength="200"' })}
        </div>
        <label class="check"><input type="checkbox" name="auto_verify" value="1" checked> <b>Enable automatic verification when supported</b></label>
        <button class="btn main">${t('bankAdd')}</button>
      </form>
    </section>
  </div></div>`;
  return page(c, { title: t('banksTab'), path: '/owner/banks', body });
});

owner.post('/owner/banks', async (c) => {
  const f = await c.req.formData();
  const provider = PROVIDERS.find((p) => p.id === str(f, 'provider', 24))?.id ?? 'telebirr';
  const displayName = oneLine(str(f, 'display_name', 60)) || providerInfo(provider).name;
  const accountName = oneLine(str(f, 'account_name', 80));
  const accountNumber = oneLine(str(f, 'account_number', 40));
  const phoneOrMerchant = oneLine(str(f, 'phone_or_merchant', 30));
  const digits8 = str(f, 'digits_8', 8).replace(/\D/g, '').slice(-8);
  const autoVerify = str(f, 'auto_verify', 4) === '1' ? 1 : 0;
  await run(
    'INSERT INTO payment_accounts (provider, display_name, account_name, account_number, digits_8, phone_or_merchant, instructions_en, instructions_am, auto_verify, active, pos, created_at) VALUES (?,?,?,?,?,?,?,?,?,1,0,?)',
    provider, displayName, accountName, accountNumber, digits8, phoneOrMerchant,
    oneLine(str(f, 'instructions_en', 200)), oneLine(str(f, 'instructions_am', 200)),
    autoVerify, Date.now(),
  );
  if (provider === 'telebirr' && phoneOrMerchant) {
    await saveSetting('telebirr', phoneOrMerchant);
    if (accountName) await saveSetting('telebirrName', accountName);
  }
  await logAudit(c, 'bank.add', provider, `${displayName} (${accountNumber || phoneOrMerchant})`);
  return c.redirect(view(c).u('/owner/banks?ok=changed'), 303);
});

owner.post('/owner/banks/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const existing = await paymentAccountById(id);
  if (existing) {
    const f = await c.req.formData();
    const provider = PROVIDERS.find((p) => p.id === str(f, 'provider', 24))?.id ?? existing.provider;
    const displayName = oneLine(str(f, 'display_name', 60)) || providerInfo(provider).name;
    const accountName = oneLine(str(f, 'account_name', 80));
    const accountNumber = oneLine(str(f, 'account_number', 40));
    const phoneOrMerchant = oneLine(str(f, 'phone_or_merchant', 30));
    const digits8 = str(f, 'digits_8', 8).replace(/\D/g, '').slice(-8);
    const autoVerify = str(f, 'auto_verify', 4) === '1' ? 1 : 0;
    await run(
      'UPDATE payment_accounts SET provider = ?, display_name = ?, account_name = ?, account_number = ?, digits_8 = ?, phone_or_merchant = ?, instructions_en = ?, instructions_am = ?, auto_verify = ? WHERE id = ?',
      provider, displayName, accountName, accountNumber, digits8, phoneOrMerchant,
      oneLine(str(f, 'instructions_en', 200)), oneLine(str(f, 'instructions_am', 200)),
      autoVerify, id,
    );
    if (provider === 'telebirr' && phoneOrMerchant) {
      await saveSetting('telebirr', phoneOrMerchant);
      if (accountName) await saveSetting('telebirrName', accountName);
    }
    await logAudit(c, 'bank.edit', `bank:${id}`, `${displayName} (${accountNumber || phoneOrMerchant})`);
  }
  return c.redirect(view(c).u('/owner/banks?ok=changed'), 303);
});

owner.post('/owner/banks/:id{\\d+}/toggle', async (c) => {
  const a = await paymentAccountById(Number(c.req.param('id')));
  if (a) {
    await run('UPDATE payment_accounts SET active = ? WHERE id = ?', a.active ? 0 : 1, a.id);
    await logAudit(c, 'bank.toggle', `bank:${a.id}`, a.active ? 'hidden' : 'shown');
  }
  return c.redirect(view(c).u('/owner/banks?ok=changed'), 303);
});

owner.post('/owner/banks/:id{\\d+}/auto', async (c) => {
  const a = await paymentAccountById(Number(c.req.param('id')));
  if (a) {
    await run('UPDATE payment_accounts SET auto_verify = ? WHERE id = ?', a.auto_verify ? 0 : 1, a.id);
    await logAudit(c, 'bank.auto', `bank:${a.id}`, a.auto_verify ? 'manual' : 'auto');
  }
  return c.redirect(view(c).u('/owner/banks?ok=changed'), 303);
});

owner.post('/owner/banks/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  await run('DELETE FROM payment_accounts WHERE id = ?', id);
  await logAudit(c, 'bank.delete', `bank:${id}`, '');
  return c.redirect(view(c).u('/owner/banks?ok=deleted'), 303);
});

owner.get('/owner/rewards', async (c) => {
  await ensureStarterTasks();
  const v = view(c), { t, u } = v;
  const [cfg, promos, tasks, refs] = await Promise.all([
    rewardConfig(),
    allPromoCodes(),
    allTasks(),
    all<{ id: number; status: string; created_at: number; r_name: string; u_name: string }>('SELECT r.id, r.status, r.created_at, a.name AS r_name, b.name AS u_name FROM referrals r JOIN users a ON a.id = r.referrer_id JOIN users b ON b.id = r.referred_id ORDER BY r.created_at DESC LIMIT 30'),
  ]);
  const body = html`<div class="wrap">${tabs(c, '/owner/rewards')}<div class="cms-wrap">
    <h1>${t('rwTab')}</h1>

    <section class="cms-card">
      <div class="cms-card-head"><h2>Invite &amp; Coin Rules</h2><p>Control sign-up coins, invite rewards, purchase earn rate, and 5/10 milestone coupons.</p></div>
      <form method="post" action="${u('/owner/rewards/config')}" class="stack">
        <div class="cms-cols-3">
          ${field(v, { name: 'signupCoins', label: 'Sign-up bonus coins', type: 'number', value: cfg.signupCoins, attrs: 'min="0" max="5000"' })}
          ${field(v, { name: 'inviteCoins', label: 'Referrer coins / invite', type: 'number', value: cfg.inviteCoins, attrs: 'min="0" max="5000"' })}
          ${field(v, { name: 'friendBonus', label: 'Friend welcome coins', type: 'number', value: cfg.friendBonus, attrs: 'min="0" max="5000"' })}
          ${field(v, { name: 'spendPerCoin', label: 'ETB spent per 1 coin', type: 'number', value: cfg.spendPerCoin, attrs: 'min="1" max="10000"' })}
          ${field(v, { name: 'tier1Invites', label: 'Milestone 1 invites', type: 'number', value: cfg.tier1Invites, attrs: 'min="1" max="100"' })}
          ${field(v, { name: 'tier1Percent', label: 'Milestone 1 % off', type: 'number', value: cfg.tier1Percent, attrs: 'min="1" max="100"' })}
          ${field(v, { name: 'tier1MaxEtb', label: 'Milestone 1 max ETB', type: 'number', value: cfg.tier1MaxEtb, attrs: 'min="0" max="50000"' })}
          ${field(v, { name: 'tier2Invites', label: 'Milestone 2 invites', type: 'number', value: cfg.tier2Invites, attrs: 'min="2" max="200"' })}
          ${field(v, { name: 'tier2FreeMaxEtb', label: 'Free item cap (ETB)', type: 'number', value: cfg.tier2FreeMaxEtb, attrs: 'min="0" max="50000"' })}
          ${field(v, { id: 'rw-max-pct', name: 'coinMaxSharePct', label: 'Max % paid by coins', type: 'number', value: cfg.coinMaxSharePct, attrs: 'min="5" max="100"' })}
        </div>
        ${field(v, { id: 'rw-tiers', name: 'redeemTiers', label: 'Coin redeem vouchers (coins:ETB, comma separated)', value: cfg.redeemTiers, hint: 'Example: 100:100, 200:250, 500:650 means 200 coins unlocks a 250 ETB voucher.', attrs: 'maxlength="160" placeholder="100:100, 200:220, 500:600"' })}
        <button class="btn main">${t('saveChanges')}</button>
      </form>
    </section>

    <section class="cms-card" id="promos">
      <div class="cms-card-head"><h2>Promo Codes (${promos.length})</h2><p>Create, edit, pause, or delete percent, fixed ETB, or free-item promo codes.</p></div>
      ${promos.length ? html`<ul class="cms-list">${promos.map((p) => html`<li class="cms-task-item">
        <div class="cms-row">
          <div class="cms-row-txt"><b><span class="code">${p.code}</span> · ${p.kind === 'percent' ? `${p.value}% off` : p.kind === 'free_item' ? `Free ≤ ${money(v.lang, p.max_item_price)}` : `${money(v.lang, p.value)} off`}</b><small>Used ${p.used_count}${p.max_uses ? ` / ${p.max_uses}` : ''} · Min ${money(v.lang, p.min_order)} · ${p.active ? t('taskActive') : t('taskPaused')}${p.owner_user_id ? ' · Personal' : ''}</small></div>
          <div class="acts">
            <form method="post" action="${u(`/owner/rewards/promo/${p.id}/toggle`)}"><button class="btn">${p.active ? t('hide') : t('show')}</button></form>
            <form method="post" action="${u(`/owner/rewards/promo/${p.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
          </div>
        </div>
        <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('edit')}</span></summary>
          <form method="post" action="${u(`/owner/rewards/promo/${p.id}/edit`)}" class="stack cms-subform">
            <div class="cms-cols-3">
              ${field(v, { id: `pm${p.id}-c`, name: 'code', label: 'Code', value: p.code, required: true, attrs: 'maxlength="24"' })}
              ${field(v, { id: `pm${p.id}-k`, name: 'kind', label: 'Type', value: p.kind, options: [['percent', 'Percent (%)'], ['fixed', 'Fixed (ETB)'], ['free_item', 'Free item (cap)']], required: true })}
              ${field(v, { id: `pm${p.id}-v`, name: 'value', label: 'Value (% or ETB)', type: 'number', value: p.kind === 'free_item' ? p.max_item_price : p.value, required: true, attrs: 'min="1" max="50000"' })}
              ${field(v, { id: `pm${p.id}-md`, name: 'max_discount', label: 'Max discount (ETB)', type: 'number', value: p.max_discount, attrs: 'min="0" max="50000"' })}
              ${field(v, { id: `pm${p.id}-mo`, name: 'min_order', label: 'Min order (ETB)', type: 'number', value: p.min_order, attrs: 'min="0" max="50000"' })}
              ${field(v, { id: `pm${p.id}-mu`, name: 'max_uses', label: 'Max total uses (0 = ∞)', type: 'number', value: p.max_uses, attrs: 'min="0" max="100000"' })}
            </div>
            <button class="btn main">${t('saveChanges')}</button>
          </form>
        </details>
      </li>`)}</ul>` : html`<p class="soft">No promo codes yet — create your first one below.</p>`}
      <form method="post" action="${u('/owner/rewards/promo')}" class="stack cms-subform">
        <div class="cms-cols-3">
          ${field(v, { id: 'pm-new-c', name: 'code', label: 'Code', required: true, attrs: 'maxlength="24" placeholder="UNIVA15"' })}
          ${field(v, { id: 'pm-new-k', name: 'kind', label: 'Type', options: [['percent', 'Percent (%)'], ['fixed', 'Fixed (ETB)'], ['free_item', 'Free item (cap)']], required: true })}
          ${field(v, { id: 'pm-new-v', name: 'value', label: 'Value (% or ETB)', type: 'number', required: true, attrs: 'min="1" max="50000"' })}
          ${field(v, { id: 'pm-new-md', name: 'max_discount', label: 'Max discount (ETB)', type: 'number', attrs: 'min="0" max="50000"' })}
          ${field(v, { id: 'pm-new-mo', name: 'min_order', label: 'Min order (ETB)', type: 'number', attrs: 'min="0" max="50000"' })}
          ${field(v, { id: 'pm-new-mu', name: 'max_uses', label: 'Max total uses (0 = ∞)', type: 'number', attrs: 'min="0" max="100000"' })}
        </div>
        <button class="btn main">Add promo code</button>
      </form>
    </section>

    <section class="cms-card">
      <div class="cms-card-head"><h2>Daily / Social Tasks</h2><p>Add, edit, reorder, pause or delete reward tasks shown to shoppers.</p></div>
      <ul class="cms-list">${tasks.map((tk) => {
        const ico = taskSocialIcon(tk);
        return html`<li class="cms-task-item">
        <div class="cms-row">
          <span class="rw-soc-ico is-${ico}" aria-hidden="true">${icon(ico)}</span>
          <div class="cms-row-txt">
            <b>${tk.title_en}${tk.title_am ? ` / ${tk.title_am}` : ''}</b>
            <small>+${tk.coins} coins · ${tk.kind === 'telegram_channel' ? 'Telegram verify' : 'Social link'} · #${tk.pos} · ${tk.active ? t('taskActive') : t('taskPaused')}${tk.url ? ` · ${tk.url}` : ''}</small>
          </div>
          <div class="acts">
            <form method="post" action="${u(`/owner/rewards/task/${tk.id}/toggle`)}"><button class="btn">${tk.active ? t('hide') : t('show')}</button></form>
            <form method="post" action="${u(`/owner/rewards/task/${tk.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
          </div>
        </div>
        <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('taskEdit')}</span></summary>
          <form method="post" action="${u(`/owner/rewards/task/${tk.id}/edit`)}" class="stack cms-subform">
            <div class="cms-cols-3">
              ${field(v, { id: `tk${tk.id}-en`, name: 'title_en', label: 'Title (EN)', value: tk.title_en, required: true, attrs: 'maxlength="80"' })}
              ${field(v, { id: `tk${tk.id}-am`, name: 'title_am', label: 'Title (AM)', value: tk.title_am, attrs: 'maxlength="80"' })}
              ${field(v, { id: `tk${tk.id}-c`, name: 'coins', label: 'Coins', type: 'number', value: tk.coins, required: true, attrs: 'min="1" max="5000"' })}
              ${field(v, { id: `tk${tk.id}-k`, name: 'kind', label: 'Type', value: tk.kind, options: [['link', 'Social / daily link'], ['telegram_channel', 'Telegram channel check']] })}
              ${field(v, { id: `tk${tk.id}-u`, name: 'url', label: 'Link URL', value: tk.url, attrs: 'maxlength="240" placeholder="https://..."' })}
              ${field(v, { id: `tk${tk.id}-p`, name: 'pos', label: 'Order', type: 'number', value: tk.pos, attrs: 'min="0" max="999"' })}
            </div>
            <button class="btn main">${t('taskSave')}</button>
          </form>
        </details>
      </li>`;
      })}</ul>
      <form method="post" action="${u('/owner/rewards/task')}" class="stack cms-subform">
        <div class="cms-cols-3">
          ${field(v, { name: 'title_en', label: 'Task title (EN)', required: true, attrs: 'maxlength="80"' })}
          ${field(v, { name: 'title_am', label: 'Task title (AM)', attrs: 'maxlength="80"' })}
          ${field(v, { name: 'coins', label: 'Coins reward', type: 'number', value: 15, required: true, attrs: 'min="1" max="5000"' })}
          ${field(v, { id: 'tk-new-k', name: 'kind', label: 'Type', value: 'link', options: [['link', 'Social / daily link'], ['telegram_channel', 'Telegram channel check']] })}
          ${field(v, { name: 'url', label: 'Link URL', attrs: 'maxlength="240" placeholder="https://..."' })}
          ${field(v, { name: 'pos', label: 'Order', type: 'number', value: 0, attrs: 'min="0" max="999"' })}
        </div>
        <button class="btn main">Add task</button>
      </form>
    </section>

    ${refs.length ? html`<section class="cms-card">
      <div class="cms-card-head"><h2>Recent Referrals</h2></div>
      <ul class="audit-list">${refs.map((r) => html`<li class="audit-row"><div class="audit-main"><b>${r.r_name}</b> → ${r.u_name}</div><span class="ver-pill${r.status === 'qualified' ? ' is-ok' : ''}">${r.status}</span></li>`)}</ul>
    </section>` : ''}
  </div></div>`;
  return page(c, { title: t('rwTab'), path: '/owner/rewards', body });
});

owner.post('/owner/rewards/config', async (c) => {
  const f = await c.req.formData();
  const n = (k: string) => Number(str(f, k, 8)) || 0;
  await saveRewardConfig({
    signupCoins: n('signupCoins'), inviteCoins: n('inviteCoins'), friendBonus: n('friendBonus'),
    spendPerCoin: Math.max(1, n('spendPerCoin')), tier1Invites: Math.max(1, n('tier1Invites')),
    tier1Percent: Math.max(1, Math.min(100, n('tier1Percent'))), tier1MaxEtb: n('tier1MaxEtb'),
    tier2Invites: Math.max(2, n('tier2Invites')), tier2FreeMaxEtb: n('tier2FreeMaxEtb'),
    coinMaxSharePct: Math.max(5, Math.min(100, n('coinMaxSharePct'))),
    redeemTiers: oneLine(str(f, 'redeemTiers', 160)),
  });
  await logAudit(c, 'rewards.config', 'rewards', 'Updated coin & invite milestone rules');
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});

owner.post('/owner/rewards/promo/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const f = await c.req.formData();
  const code = str(f, 'code', 24).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const kind = (['percent', 'fixed', 'free_item'] as const).find((k) => k === str(f, 'kind', 12)) ?? 'percent';
  const val = Math.max(1, Number(str(f, 'value', 8)) || 1);
  if (code) {
    await run(
      'UPDATE promo_codes SET code = ?, kind = ?, value = ?, max_discount = ?, min_order = ?, max_item_price = ?, max_uses = ? WHERE id = ?',
      code, kind, kind === 'percent' ? Math.min(100, val) : val, Number(str(f, 'max_discount', 8)) || 0,
      Number(str(f, 'min_order', 8)) || 0, kind === 'free_item' ? val : 0, Number(str(f, 'max_uses', 8)) || 0, id,
    );
    await logAudit(c, 'promo.edit', code, `${kind} ${val}`);
  }
  return c.redirect(view(c).u('/owner/rewards?ok=changed#promos'), 303);
});

owner.post('/owner/rewards/promo', async (c) => {
  const f = await c.req.formData();
  const code = str(f, 'code', 24).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const kind = (['percent', 'fixed', 'free_item'] as const).find((k) => k === str(f, 'kind', 12)) ?? 'percent';
  const val = Math.max(1, Number(str(f, 'value', 8)) || 1);
  if (code) {
    await run(
      'INSERT INTO promo_codes (code, kind, value, max_discount, min_order, max_item_price, max_uses, per_user_limit, active, ends_at, created_at) VALUES (?,?,?,?,?,?,?,1,1,0,?) ON CONFLICT (code) DO NOTHING',
      code, kind, kind === 'percent' ? Math.min(100, val) : val, Number(str(f, 'max_discount', 8)) || 0,
      Number(str(f, 'min_order', 8)) || 0, kind === 'free_item' ? val : 0, Number(str(f, 'max_uses', 8)) || 0, Date.now(),
    );
    await logAudit(c, 'promo.add', code, `${kind} ${val}`);
  }
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});
owner.post('/owner/rewards/promo/:id{\\d+}/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  await run('UPDATE promo_codes SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?', id);
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});
owner.post('/owner/rewards/promo/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  await run('DELETE FROM promo_codes WHERE id = ?', id);
  return c.redirect(view(c).u('/owner/rewards?ok=deleted'), 303);
});
owner.post('/owner/rewards/task', async (c) => {
  const f = await c.req.formData();
  const titleEn = oneLine(str(f, 'title_en', 80));
  if (titleEn) {
    const url = oneLine(str(f, 'url', 240));
    const kind = str(f, 'kind', 20) === 'telegram_channel' ? 'telegram_channel' : 'link';
    const pos = Math.max(0, Math.min(999, Number(str(f, 'pos', 4)) || 0));
    await run('INSERT INTO reward_tasks (title_en, title_am, coins, url, kind, active, pos) VALUES (?,?,?,?,?,1,?)', titleEn, oneLine(str(f, 'title_am', 80)), Math.max(1, Number(str(f, 'coins', 6)) || 15), /^https?:\/\//.test(url) ? url : '', kind, pos);
    await logAudit(c, 'task.add', titleEn, kind);
  }
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});
owner.post('/owner/rewards/task/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const f = await c.req.formData();
  const titleEn = oneLine(str(f, 'title_en', 80));
  if (titleEn) {
    const url = oneLine(str(f, 'url', 240));
    const kind = str(f, 'kind', 20) === 'telegram_channel' ? 'telegram_channel' : 'link';
    const pos = Math.max(0, Math.min(999, Number(str(f, 'pos', 4)) || 0));
    await run('UPDATE reward_tasks SET title_en = ?, title_am = ?, coins = ?, url = ?, kind = ?, pos = ? WHERE id = ?', titleEn, oneLine(str(f, 'title_am', 80)), Math.max(1, Number(str(f, 'coins', 6)) || 15), /^https?:\/\//.test(url) ? url : '', kind, pos, id);
    await logAudit(c, 'task.edit', `task:${id}`, titleEn);
  }
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});
owner.post('/owner/rewards/task/:id{\\d+}/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  await run('UPDATE reward_tasks SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?', id);
  await logAudit(c, 'task.toggle', `task:${id}`);
  return c.redirect(view(c).u('/owner/rewards?ok=changed'), 303);
});
owner.post('/owner/rewards/task/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  await run('DELETE FROM reward_tasks WHERE id = ?', id);
  await logAudit(c, 'task.delete', `task:${id}`);
  return c.redirect(view(c).u('/owner/rewards?ok=deleted'), 303);
});

owner.get('/owner/audit', async (c) => {
  const v = view(c), { t } = v, rows = await recentAudit(120);
  const body = html`<div class="wrap">${tabs(c, '/owner/audit')}
    <h1>${t('cmsAuditHead')}</h1>
    <p class="soft">${t('cmsAuditNote')}</p>
    ${rows.length ? html`<ul class="audit-list">${rows.map((r) => html`<li class="audit-row">
      <div class="audit-main"><b>${r.action}</b>${r.target ? html` <span class="code">${r.target}</span>` : ''}${r.detail ? html`<p>${r.detail}</p>` : ''}</div>
      <div class="audit-meta"><span>${r.user_name || 'System'}</span><small>${ago(v.lang, r.created_at)}</small></div>
    </li>`)}</ul>` : html`<p class="empty">${t('cmsAuditEmpty')}</p>`}
  </div>`;
  return page(c, { title: t('cmsTabAudit'), path: '/owner/audit', body });
});

/* ---------- Customizable Marketplace Categories (/owner/categories) ---------- */
owner.get('/owner/categories', async (c) => {
  const v = view(c), { t, u } = v;
  const rows = await allCategoryRows();
  const counts = Object.fromEntries(
    (await all<{ category: string; n: number }>('SELECT category, COUNT(*) AS n FROM items GROUP BY 1')).map((r) => [r.category, r.n]),
  );
  const body = html`<div class="wrap">${tabs(c, '/owner/categories')}
    <h1>${t('catsHead')}</h1>
    <p class="soft">${t('catsNote')}</p>
    <div class="cms-grid">
      <section class="cms-card">
        <div class="cms-card-head"><h2>${t('catsAdd')}</h2></div>
        <form method="post" action="${u('/owner/categories')}" enctype="multipart/form-data" class="stack">
          <div class="cms-cols-3">
            ${field(v, { id: 'ct-new-sl', name: 'slug', label: 'Slug (URL)', required: true, attrs: 'maxlength="32" placeholder="food"' })}
            ${field(v, { id: 'ct-new-en', name: 'name_en', label: 'Short name (EN)', required: true, attrs: 'maxlength="40" placeholder="Food & Candy"' })}
            ${field(v, { id: 'ct-new-am', name: 'name_am', label: 'Short name (AM)', attrs: 'maxlength="40" placeholder="ምግብና ከረሜላ"' })}
            ${field(v, { id: 'ct-new-fe', name: 'full_en', label: 'Heading (EN)', attrs: 'maxlength="60" placeholder="Snacks, Chocolate & Candy"' })}
            ${field(v, { id: 'ct-new-fa', name: 'full_am', label: 'Heading (AM)', attrs: 'maxlength="60"' })}
            ${field(v, { id: 'ct-new-ic', name: 'icon', label: 'Fallback icon', value: 'box', options: CATEGORY_ICONS.map((ic) => [ic, ic]) })}
          </div>
          <div class="cms-cols-3">
            ${field(v, { id: 'ct-new-ole', name: 'option_label_en', label: 'Option label (EN)', value: 'Size', attrs: 'maxlength="40" placeholder="Weight / Flavor / Pack"' })}
            ${field(v, { id: 'ct-new-ola', name: 'option_label_am', label: 'Option label (AM)', value: 'መጠን', attrs: 'maxlength="40" placeholder="ክብደት / ጣዕም"' })}
            ${field(v, { id: 'ct-new-p', name: 'pos', label: 'Order', type: 'number', value: rows.length, attrs: 'min="0" max="999"' })}
          </div>
          <div class="cms-cols-2">
            ${field(v, { id: 'ct-new-sz', name: 'sizes_csv', label: 'Default options (comma separated)', value: 'One size', attrs: 'maxlength="240" placeholder="100g, 250g, 500g, Box of 12"' })}
            ${uploadZone({ id: 'ct-new-img', name: 'image', label: 'Category image (optional)', accept: 'image/jpeg,image/png,image/webp', sub: 'PNG, WebP or JPEG (max 8 MB)', compact: true })}
          </div>
          <button class="btn main">${t('catsAdd')}</button>
        </form>
      </section>
      <section class="cms-card">
        <div class="cms-card-head"><h2>Saved categories (${rows.length})</h2></div>
        <ul class="cms-list">${rows.map((r) => {
          const itemN = counts[r.slug] ?? 0;
          return html`<li class="cms-task-item">
            <div class="cms-row">
              ${r.image ? html`<img class="cms-cat-thumb" src="/brand/${r.image}" width="44" height="44" alt="">` : html`<span class="cms-cat-ico">${icon(r.icon)}</span>`}
              <div class="cms-row-txt">
                <b>${r.name_en}${r.name_am ? ` / ${r.name_am}` : ''}</b>
                <small><span class="code">${r.slug}</span> · ${itemN} items · #${r.pos} · ${r.active ? t('taskActive') : t('taskPaused')} · <em>${r.option_label_en || 'Size'}:</em> [${r.sizes_csv}]</small>
              </div>
              <div class="acts">
                <form method="post" action="${u(`/owner/categories/${r.id}/toggle`)}"><button class="btn">${r.active ? t('hide') : t('show')}</button></form>
                ${itemN === 0 ? html`<form method="post" action="${u(`/owner/categories/${r.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>` : ''}
              </div>
            </div>
            <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('taskEdit')}</span></summary>
              <form method="post" action="${u(`/owner/categories/${r.id}/edit`)}" enctype="multipart/form-data" class="stack cms-subform">
                <div class="cms-cols-3">
                  ${field(v, { id: `ct${r.id}-en`, name: 'name_en', label: 'Short name (EN)', value: r.name_en, required: true, attrs: 'maxlength="40"' })}
                  ${field(v, { id: `ct${r.id}-am`, name: 'name_am', label: 'Short name (AM)', value: r.name_am, attrs: 'maxlength="40"' })}
                  ${field(v, { id: `ct${r.id}-fe`, name: 'full_en', label: 'Heading (EN)', value: r.full_en, attrs: 'maxlength="60"' })}
                  ${field(v, { id: `ct${r.id}-fa`, name: 'full_am', label: 'Heading (AM)', value: r.full_am, attrs: 'maxlength="60"' })}
                  ${field(v, { id: `ct${r.id}-ic`, name: 'icon', label: 'Fallback icon', value: r.icon, options: CATEGORY_ICONS.map((ic) => [ic, ic]) })}
                  ${field(v, { id: `ct${r.id}-p`, name: 'pos', label: 'Order', type: 'number', value: r.pos, attrs: 'min="0" max="999"' })}
                </div>
                <div class="cms-cols-3">
                  ${field(v, { id: `ct${r.id}-ole`, name: 'option_label_en', label: 'Option label (EN)', value: r.option_label_en || 'Size', attrs: 'maxlength="40"' })}
                  ${field(v, { id: `ct${r.id}-ola`, name: 'option_label_am', label: 'Option label (AM)', value: r.option_label_am || 'መጠን', attrs: 'maxlength="40"' })}
                  ${uploadZone({ id: `ct${r.id}-img`, name: 'image', label: 'Replace image (optional)', accept: 'image/jpeg,image/png,image/webp', sub: 'PNG, WebP or JPEG', compact: true })}
                </div>
                ${field(v, { id: `ct${r.id}-sz`, name: 'sizes_csv', label: 'Default options (comma separated)', value: r.sizes_csv, attrs: 'maxlength="240"' })}
                <button class="btn main">${t('saveChanges')}</button>
              </form>
            </details>
          </li>`;
        })}</ul>
      </section>
    </div>
  </div>`;
  return page(c, { title: t('catsTab'), path: '/owner/categories', body });
});

owner.post('/owner/categories', async (c) => {
  const f = await c.req.formData();
  const slug = oneLine(str(f, 'slug', 32)).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '');
  const nameEn = oneLine(str(f, 'name_en', 40));
  if (slug && nameEn) {
    const ic = CATEGORY_ICONS.find((x) => x === str(f, 'icon', 20)) ?? 'box';
    const sizes = oneLine(str(f, 'sizes_csv', 240)) || 'One size';
    const pos = Math.max(0, Math.min(999, Number(str(f, 'pos', 4)) || 0));
    const optEn = oneLine(str(f, 'option_label_en', 40)) || 'Size';
    const optAm = oneLine(str(f, 'option_label_am', 40)) || optEn;
    let img = '';
    const file = f.get('image');
    if (file && typeof file !== 'string' && file.size > 0) {
      img = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'cat').catch(() => '');
    }
    await run(
      'INSERT INTO categories (slug, name_en, name_am, full_en, full_am, icon, image, option_label_en, option_label_am, sizes_csv, pos, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,1,?) ON CONFLICT (slug) DO NOTHING',
      slug, nameEn, oneLine(str(f, 'name_am', 40)), oneLine(str(f, 'full_en', 60)), oneLine(str(f, 'full_am', 60)), ic, img, optEn, optAm, sizes, pos, Date.now(),
    );
    await loadCategories();
    await logAudit(c, 'category.add', slug, nameEn);
  }
  return c.redirect(view(c).u('/owner/categories?ok=changed'), 303);
});

owner.post('/owner/categories/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const f = await c.req.formData();
  const nameEn = oneLine(str(f, 'name_en', 40));
  if (nameEn) {
    const prev = await one<{ image: string }>('SELECT image FROM categories WHERE id = ?', id);
    const ic = CATEGORY_ICONS.find((x) => x === str(f, 'icon', 20)) ?? 'box';
    const sizes = oneLine(str(f, 'sizes_csv', 240)) || 'One size';
    const pos = Math.max(0, Math.min(999, Number(str(f, 'pos', 4)) || 0));
    const optEn = oneLine(str(f, 'option_label_en', 40)) || 'Size';
    const optAm = oneLine(str(f, 'option_label_am', 40)) || optEn;
    let img = prev?.image ?? '';
    const file = f.get('image');
    if (file && typeof file !== 'string' && file.size > 0) {
      const next = await storeBrandImage(Buffer.from(await file.arrayBuffer()), 'cat').catch(() => '');
      if (next) {
        await dropBrandImage(img);
        img = next;
      }
    }
    await run(
      'UPDATE categories SET name_en = ?, name_am = ?, full_en = ?, full_am = ?, icon = ?, image = ?, option_label_en = ?, option_label_am = ?, sizes_csv = ?, pos = ? WHERE id = ?',
      nameEn, oneLine(str(f, 'name_am', 40)), oneLine(str(f, 'full_en', 60)), oneLine(str(f, 'full_am', 60)), ic, img, optEn, optAm, sizes, pos, id,
    );
    await loadCategories();
    await logAudit(c, 'category.edit', `cat:${id}`, nameEn);
  }
  return c.redirect(view(c).u('/owner/categories?ok=changed'), 303);
});

owner.post('/owner/categories/:id{\\d+}/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  await run('UPDATE categories SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?', id);
  await loadCategories();
  await logAudit(c, 'category.toggle', `cat:${id}`);
  return c.redirect(view(c).u('/owner/categories?ok=changed'), 303);
});

owner.post('/owner/categories/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  const row = await one<{ slug: string }>('SELECT slug FROM categories WHERE id = ?', id);
  if (row) {
    const used = await one<{ n: number }>('SELECT COUNT(*) AS n FROM items WHERE category = ?', row.slug);
    if ((used?.n ?? 0) === 0) {
      await run('DELETE FROM categories WHERE id = ?', id);
      await loadCategories();
      await logAudit(c, 'category.delete', row.slug);
    }
  }
  return c.redirect(view(c).u('/owner/categories?ok=deleted'), 303);
});

/* ---------- Phase 6: Admin Dashboard ---------- */
/* ---------- Corbel-style dashboard pieces. Every figure is drawn on the server; app.js only animates it. ---------- */
const DAY_MS = 86_400_000, WEEK_MS = 7 * DAY_MS, ADDIS_MS = 3 * 3_600_000;
const PAID = "status IN ('confirmed','done')";
const ratio = (now: number, prev: number) => (prev > 0 ? (now - prev) / prev : null);
const f1 = (n: number) => n.toFixed(1);

function cbDelta(v: V, d: number | null, points = false) {
  if (d === null || !Number.isFinite(d)) return html`<span class="cb-delta is-flat">—</span>`;
  const down = d < 0, txt = points ? `${Math.abs(d * 100).toFixed(1)} pt` : `${Math.abs(d * 100).toFixed(1)}%`;
  return html`<span class="cb-delta${down ? ' is-down' : ''}">${icon('arrowUp')}<span class="sr">${v.t(down ? 'cbDown' : 'cbUp')} </span>${txt}</span>`;
}
const cbInfo = (tip: string) => html`<span class="cb-info" tabindex="0" role="note" aria-label="${tip}" title="${tip}">${icon('info')}</span>`;

function cbSpark(vals: number[]) {
  const lo = Math.min(...vals), span = Math.max(...vals) - lo || 1;
  const xy = vals.map((x, i) => [4 + i * (76 / Math.max(1, vals.length - 1)), 34 - ((x - lo) / span) * 28] as const);
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join(' '), end = xy.at(-1) ?? [80, 20];
  return html`<svg class="cb-spark" viewBox="0 0 84 40" aria-hidden="true"><path class="cb-spark-area" d="${line} L80 40 L4 40 Z"/><path class="cb-spark-line" d="${line}" pathLength="1"/><circle class="cb-spark-dot" cx="${f1(end[0])}" cy="${f1(end[1])}" r="3.2"/></svg>`;
}
function cbBars(vals: number[], w: number, gap: number, cls = 'cb-mbars') {
  const H = 42, max = Math.max(1, ...vals), n = vals.length, x0 = 84 - (n * w + (n - 1) * gap);
  return html`<svg class="${cls}" viewBox="0 0 84 42" aria-hidden="true">${vals.map((x, i) => {
    const h = Math.max(3, (x / max) * H * 0.92), X = x0 + i * (w + gap);
    return html`<rect class="cb-mbar-track" x="${X}" y="0" width="${w}" height="${H}" rx="${w / 2.4}"/><rect class="cb-mbar${i === n - 1 ? ' is-last' : ''}" x="${X}" y="${f1(H - h)}" width="${w}" height="${f1(h)}" rx="${w / 2.4}"/>`;
  })}</svg>`;
}
function cbRing(share: number) {
  const p = Math.round(Math.max(0, Math.min(1, share)) * 100);
  return html`<span class="cb-mring"><svg viewBox="0 0 44 44" aria-hidden="true"><circle class="cb-mring-track" cx="22" cy="22" r="17"/><circle class="cb-mring-fill" cx="22" cy="22" r="17" pathLength="100" stroke-dasharray="${p} 100"/></svg><b>${p}%</b></span>`;
}
const GAUGE_ARC = 'M30 125 A90 90 0 0 1 210 125';
function cbGauge(v: V, score: number | null, d: number | null) {
  const s = score ?? 0, N = 31, lit = score === null ? -1 : Math.round((s / 100) * (N - 1));
  const ticks = Array.from({ length: N }, (_, i) => {
    const a = Math.PI - (i / (N - 1)) * Math.PI, r2 = i % 5 === 0 ? 113 : 109;
    return html`<line class="cb-tick${i <= lit ? ' on' : ''}" x1="${f1(120 + 104 * Math.cos(a))}" y1="${f1(125 - 104 * Math.sin(a))}" x2="${f1(120 + r2 * Math.cos(a))}" y2="${f1(125 - r2 * Math.sin(a))}"/>`;
  });
  const a = Math.PI - (s / 100) * Math.PI, kx = f1(120 + 90 * Math.cos(a)), ky = f1(125 - 90 * Math.sin(a));
  return html`<div class="cb-gauge" data-cb-gauge="${score === null ? '' : s}">
    <svg viewBox="0 0 240 136" role="img" aria-label="${v.t('cbPayRate')}: ${score === null ? '—' : s} / 100">
      <defs><linearGradient id="cbGaugeGrad" x1="0" x2="1" y1="0" y2="0"><stop class="g1" offset="0"/><stop class="g2" offset=".55"/><stop class="g3" offset="1"/></linearGradient></defs>
      <g>${ticks}</g>
      <path class="cb-gauge-track" d="${GAUGE_ARC}"/>
      <path class="cb-gauge-arc" d="${GAUGE_ARC}" pathLength="100" stroke-dasharray="${s} 100"/>
      <circle class="cb-gauge-knob" r="10" cx="${kx}" cy="${ky}"/><circle class="cb-gauge-pip" r="4" cx="${kx}" cy="${ky}"/>
    </svg>
    <div class="cb-gauge-fig"><p><b data-cb-gauge-n>${score === null ? '—' : s}</b>${score === null ? '' : cbDelta(v, d, true)}</p><small>${v.t('cbOf100')}</small></div>
  </div>`;
}

owner.get('/owner/dashboard', async (c) => {
  const v = view(c), { t, u, lang } = v;
  const now = Date.now(), a = now - 30 * DAY_MS, b = now - 60 * DAY_MS;
  const year = Number(addisDay(now).slice(0, 4)), month = Number(addisDay(now).slice(5, 7)) - 1;
  const yearStart = Date.UTC(year - 1, 0, 1) - ADDIS_MS;
  const [k, weeks, signups, months, heat, mix, byStatus, segments, sources, topItems, refStats, adRows, lowStock] = await Promise.all([
    one<{ rev_now: number; rev_prev: number; n_now: number; n_prev: number; paid_now: number; paid_prev: number; done_now: number; done_prev: number }>(
      `SELECT
        COALESCE(SUM(total) FILTER (WHERE ${PAID} AND created_at >= ?1), 0) AS rev_now,
        COALESCE(SUM(total) FILTER (WHERE ${PAID} AND created_at < ?1), 0) AS rev_prev,
        COUNT(*) FILTER (WHERE created_at >= ?1) AS n_now,
        COUNT(*) FILTER (WHERE created_at < ?1) AS n_prev,
        COUNT(*) FILTER (WHERE ${PAID} AND created_at >= ?1) AS paid_now,
        COUNT(*) FILTER (WHERE ${PAID} AND created_at < ?1) AS paid_prev,
        COUNT(*) FILTER (WHERE created_at >= ?1 AND NOT (status = 'new' AND (held = 1 OR proof_at IS NOT NULL))) AS done_now,
        COUNT(*) FILTER (WHERE created_at < ?1 AND NOT (status = 'new' AND (held = 1 OR proof_at IS NOT NULL))) AS done_prev
       FROM orders WHERE created_at >= ?2`, a, b),
    all<{ w: number; rev: number; n: number; paid: number }>(
      `SELECT FLOOR((?1 - created_at) / ?2)::int AS w, COALESCE(SUM(total) FILTER (WHERE ${PAID}), 0) AS rev, COUNT(*) AS n, COUNT(*) FILTER (WHERE ${PAID}) AS paid
       FROM orders WHERE created_at > ?3 GROUP BY 1`, now, WEEK_MS, now - 10 * WEEK_MS),
    one<{ now: number; prev: number; bought: number }>(
      `SELECT COUNT(*) FILTER (WHERE u.created_at >= ?1) AS now, COUNT(*) FILTER (WHERE u.created_at < ?1) AS prev,
        COUNT(*) FILTER (WHERE u.created_at >= ?1 AND EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id AND o.${PAID})) AS bought
       FROM users u WHERE u.role = 'customer' AND u.created_at >= ?2`, a, b),
    all<{ y: number; m: number; rev: number; n: number }>(
      `SELECT EXTRACT(YEAR FROM t)::int AS y, EXTRACT(MONTH FROM t)::int AS m, SUM(total) AS rev, COUNT(*) AS n
       FROM (SELECT to_timestamp((created_at + ?2) / 1000.0) AT TIME ZONE 'UTC' AS t, total FROM orders WHERE ${PAID} AND created_at >= ?1) x GROUP BY 1, 2`, yearStart, ADDIS_MS),
    all<{ d: number; p: number; n: number }>(
      `SELECT EXTRACT(ISODOW FROM t)::int AS d,
        CASE WHEN EXTRACT(HOUR FROM t) < 8 THEN 0 WHEN EXTRACT(HOUR FROM t) < 12 THEN 1 WHEN EXTRACT(HOUR FROM t) < 16 THEN 2 ELSE 3 END AS p, COUNT(*) AS n
       FROM (SELECT to_timestamp((created_at + ?2) / 1000.0) AT TIME ZONE 'UTC' AS t FROM orders WHERE created_at >= ?1) x GROUP BY 1, 2`, now - 8 * WEEK_MS, ADDIS_MS),
    all<{ k: string; n: number }>(`SELECT provider AS k, COUNT(*) AS n FROM orders WHERE ${PAID} AND created_at >= ? GROUP BY 1 ORDER BY 2 DESC`, now - 90 * DAY_MS),
    all<{ status: string; n: number }>('SELECT status, COUNT(*) AS n FROM orders GROUP BY 1 ORDER BY 2 DESC'),
    all<{ k: string; n: number }>("SELECT COALESCE(NULLIF(persona, ''), 'unset') AS k, COUNT(*) AS n FROM users WHERE role = 'customer' GROUP BY 1 ORDER BY 2 DESC"),
    all<{ k: string; n: number }>("SELECT COALESCE(NULLIF(source, ''), 'unset') AS k, COUNT(*) AS n FROM users WHERE role = 'customer' GROUP BY 1 ORDER BY 2 DESC"),
    all<{ title: string; qty: number; rev: number }>(
      `SELECT l.title, SUM(l.qty) AS qty, SUM(l.qty * l.price) AS rev
       FROM order_lines l JOIN orders o ON o.id = l.order_id
       WHERE o.${PAID}
       GROUP BY l.title ORDER BY rev DESC LIMIT 8`,
    ),
    one<{ pending: number; qualified: number }>(
      `SELECT
        COUNT(*) FILTER (WHERE status = 'pending') AS pending,
        COUNT(*) FILTER (WHERE status = 'qualified') AS qualified
       FROM referrals`,
    ),
    allAds(),
    all<{ pid: string; title: string; size: string; qty: number }>(
      `SELECT i.pid, i.title, s.size, s.qty
       FROM stock s JOIN items i ON i.id = s.item_id
       WHERE i.hidden = 0 AND s.qty <= 2
       ORDER BY s.qty ASC, i.title ASC LIMIT 12`,
    ),
  ]);

  /* the four tiles */
  const revNow = k?.rev_now ?? 0, revPrev = k?.rev_prev ?? 0, nNow = k?.n_now ?? 0, nPrev = k?.n_prev ?? 0, paidNow = k?.paid_now ?? 0, paidPrev = k?.paid_prev ?? 0;
  const aovNow = paidNow ? Math.round(revNow / paidNow) : 0, aovPrev = paidPrev ? Math.round(revPrev / paidPrev) : 0;
  const custNow = signups?.now ?? 0, custPrev = signups?.prev ?? 0;
  const wk = (i: number) => weeks.find((w) => w.w === i); // 0 = this week, 9 = ten weeks ago
  const series = (f: (w: { rev: number; n: number; paid: number } | undefined) => number, n: number) => Array.from({ length: n }, (_, i) => f(wk(n - 1 - i)));
  const revSeries = series((w) => w?.rev ?? 0, 8), nSeries = series((w) => w?.n ?? 0, 6), aovSeries = series((w) => (w?.paid ? w.rev / w.paid : 0), 10);
  const birrTpl = t('birr', { n: '#' });
  const fig = (n: number, isMoney: boolean) => html`<p class="cb-fig" data-cb-count="${n}"${isMoney ? html` data-cb-tpl="${birrTpl}"` : ''}>${isMoney ? money(lang, n) : num(n)}</p>`;
  const tile = (i: number, tone: string, label: Key, tip: Key, value: number, isMoney: boolean, d: number | null, more: string, moreLbl: Key, viz: unknown) =>
    html`<article class="cb-tile cb-${tone} cb-in" data-cb-i="${i}">
      <h2 class="cb-tile-h">${t(label)} ${cbInfo(t(tip))}</h2>
      <div class="cb-tile-body">
        <div class="cb-tile-fig">${fig(value, isMoney)}<p class="cb-tile-meta">${cbDelta(v, d)}<span>${t('cbVsPrev')}</span></p></div>
        <div class="cb-tile-viz">${viz}</div>
      </div>
      ${canOpen(c, more) ? html`<a class="cb-tile-more" href="${u(more)}">${t(moreLbl)}</a>` : html`<span class="cb-tile-more is-plain">${t('cbLast30')}</span>`}
    </article>`;

  /* the gauge: of the orders that are settled one way or the other, how many were paid */
  const doneNow = k?.done_now ?? 0, donePrev = k?.done_prev ?? 0;
  const score = doneNow ? Math.round((paidNow / doneNow) * 100) : null;
  const scoreD = doneNow && donePrev ? paidNow / doneNow - paidPrev / donePrev : null;
  const [noteH, noteP] = score === null ? ['cbPayNone', 'cbPayNoneSub'] as const : score >= 75 ? ['cbPayGood', 'cbPayGoodSub'] as const : score >= 45 ? ['cbPayMid', 'cbPayMidSub'] as const : ['cbPayLow', 'cbPayLowSub'] as const;

  /* revenue by month, this year and last */
  const monthName = (m: number) => new Intl.DateTimeFormat(lang === 'am' ? 'am-ET' : 'en-GB', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, m, 1)));
  const cell = (y: number, m: number) => months.find((r) => r.y === y && r.m === m + 1);
  const cols = Array.from({ length: 12 }, (_, m) => ({ m, name: monthName(m), cur: cell(year, m)?.rev ?? 0, prev: cell(year - 1, m)?.rev ?? 0, ncur: cell(year, m)?.n ?? 0, nprev: cell(year - 1, m)?.n ?? 0 }));
  const ytd = cols.slice(0, month + 1).reduce((s, x) => s + x.cur, 0);

  /* heatmap: Monday first, four parts of the day */
  const days = Array.from({ length: 7 }, (_, d) => new Intl.DateTimeFormat(lang === 'am' ? 'am-ET' : 'en-GB', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + d))));
  const parts = ['00:00–08:00', '08:00–12:00', '12:00–16:00', '16:00–24:00'];
  const hv = (d: number, p: number) => heat.find((h) => h.d === d + 1 && h.p === p)?.n ?? 0;
  const hMax = Math.max(0, ...heat.map((h) => h.n));
  const level = (n: number) => (n <= 0 || !hMax ? 0 : Math.max(1, Math.ceil((n / hMax) * 4)));
  const busiest = heat.reduce<{ d: number; p: number; n: number } | null>((best, h) => (!best || h.n > best.n ? h : best), null);

  /* donut: the three biggest providers and the rest */
  const mixTotal = mix.reduce((s, r) => s + r.n, 0);
  const segs = [...mix.slice(0, 3).map((r) => ({ label: providerInfo(r.k as ProviderId)?.name ?? r.k, n: r.n })), ...(mix.length > 3 ? [{ label: t('cbOther'), n: mix.slice(3).reduce((s, r) => s + r.n, 0) }] : [])];
  let acc = 0;
  const arcs = segs.map((s) => { const len = mixTotal ? (s.n / mixTotal) * 100 : 0, start = acc; acc += len; return { ...s, len, start, pct: Math.round(len) }; });
  const big = arcs.reduce((bi, s, i) => (s.n > (arcs[bi]?.n ?? 0) ? i : bi), 0);
  const GAP = arcs.length > 1 ? 1.4 : 0;

  /* the cards kept from before */
  const maxSeg = Math.max(1, ...segments.map((r) => r.n)), maxSrc = Math.max(1, ...sources.map((r) => r.n)), maxSt = Math.max(1, ...byStatus.map((r) => r.n));
  const barList = (rows: { k: string; n: number }[], max: number, prefix: string) =>
    rows.length
      ? html`<ul class="dash-bars">${rows.map((r) => {
          const pct = Math.max(4, Math.round((r.n / max) * 100));
          const fullKey = `${prefix}${r.k}`;
          const lbl = r.k === 'unset' ? 'Not set' : isKey(fullKey) ? t(fullKey) : r.k;
          return html`<li><div class="dash-bar-row"><span>${lbl}</span><b>${r.n}</b></div><div class="dash-bar-track"><span class="dash-bar-fill" data-pct="${pct}"></span></div></li>`;
        })}</ul>`
      : html`<p class="soft">—</p>`;
  const due = c.get('newOrders');

  const body = html`<div class="wrap cb-dash">${tabs(c, '/owner/dashboard')}
    <div class="cb-head">
      <h1 class="cb-rise" data-cb-rise>${t('dashTab')}</h1>
      ${can(c, 'orders.view') ? html`<a class="cb-live${due ? '' : ' is-calm'}" href="${u('/owner')}"><span class="cb-ping" aria-hidden="true"></span>${due ? t('cbNeedLook', { n: due }) : t('cbAllClear')}</a>` : ''}
    </div>
    <div class="cb-bar">
      <p class="cb-faint cb-when">${icon('clock')}<span>${t('cbLast30')}</span></p>
      <nav class="dash-shortcuts" aria-label="Quick tools">
        ${canOpen(c, '/owner/compressor') ? html`<a class="dash-sc-pill" href="${u('/owner/compressor')}">${icon('sliders')}<span>${t('compTab')}</span></a>` : ''}
        ${canOpen(c, '/owner/reviews') ? html`<a class="dash-sc-pill" href="${u('/owner/reviews')}">${icon('star')}<span>${t('revTab')}</span></a>` : ''}
        ${canOpen(c, '/owner/rewards') ? html`<a class="dash-sc-pill" href="${u('/owner/rewards')}#promos">${icon('tag')}<span>Promo Codes</span></a>` : ''}
        ${canOpen(c, '/owner/brand') ? html`<a class="dash-sc-pill" href="${u('/owner/brand')}">${icon('store')}<span>${t('cmsTabBrand')}</span></a>` : ''}
        ${canOpen(c, '/owner/ads') ? html`<a class="dash-sc-pill" href="${u('/owner/ads')}">${icon('megaphone')}<span>${t('adsTab')}</span></a>` : ''}
      </nav>
      <div class="acts">
        ${can(c, 'items.edit') ? html`<a class="btn" href="${u('/owner/items/new')}">${icon('plus')}<span>${t('addItem')}</span></a>` : ''}
        ${can(c, 'orders.export') ? html`<a class="btn" href="/owner/orders/export.csv">${icon('upload')}<span>${t('cbExport')}</span></a>` : ''}
        ${can(c, 'orders.view') ? html`<a class="btn main" href="${u('/owner')}">${icon('box')}<span>${t('orders')}</span></a>` : ''}
      </div>
    </div>

    <section class="cb-kpis" aria-label="${t('cbLast30')}">
      ${tile(0, 'sky', 'cbRevenue', 'cbTipRev', revNow, true, ratio(revNow, revPrev), '/owner', 'cbSeeOrders', cbSpark(revSeries))}
      ${tile(1, 'mint', 'cbOrders', 'cbTipOrders', nNow, false, ratio(nNow, nPrev), '/owner', 'cbSeeOrders', cbBars(nSeries, 10, 4.5))}
      ${tile(2, 'lemon', 'cbAov', 'cbTipAov', aovNow, true, ratio(aovNow, aovPrev), '/owner/items', 'cbSeeItems', cbBars(aovSeries, 5, 3, 'cb-mbars cb-eq'))}
      ${tile(3, 'coral', 'cbNewCust', 'cbTipCust', custNow, false, ratio(custNow, custPrev), '/owner/users', 'cbSeeUsers', cbRing(custNow ? (signups?.bought ?? 0) / custNow : 0))}
    </section>

    <div class="cb-grid">
      <section class="cb-ocean cb-perf cb-in" data-cb-i="4" aria-label="${t('cbPayRate')}">
        <header class="cb-card-h"><h2>${t('cbPayRate')} ${cbInfo(t('cbPayTip'))}</h2></header>
        ${cbGauge(v, score, scoreD)}
        <div class="cb-perf-note"><h3>${t(noteH)}</h3><p>${t(noteP)}</p></div>
        ${canOpen(c, '/owner') ? html`<a class="cb-perf-link" href="${u('/owner')}">${t('cbReview')} ${icon('arrow')}</a>` : ''}
      </section>

      <section class="cb-pane cb-revcard cb-in" data-cb-i="5" aria-label="${t('cbRevChart')}">
        <div class="cb-rev" data-cb-rev data-tpl="${birrTpl}" data-month="${month}" data-year="${year}"
          data-l-rev="${t('cbRevenue')}" data-l-orders="${t('cbOrders')}" data-l-yoy="${t('cbVsLastYear')}" data-l-avg="${t('cbAvg')}"
          data-l-sofar="${t('cbSoFar')}" data-l-in="${t('cbInYear', { y: year - 1 })}">
          <header class="cb-card-h">
            <h2>${t('cbRevChart')} ${cbInfo(t('cbRevTip'))}</h2>
            <span class="cb-faint cb-rev-total" data-cb-rev-total>${money(lang, ytd)} ${t('cbSoFar')}</span>
            <div class="cb-seg" role="group" aria-label="${t('cbYear')}" data-cb-seg>
              <span class="cb-seg-ink" aria-hidden="true"></span>
              <button type="button" data-y="prev" aria-pressed="false">${year - 1}</button>
              <button type="button" data-y="cur" aria-pressed="true">${year}</button>
            </div>
          </header>
          <div class="cb-rev-plot">
            <div class="cb-rev-grid" aria-hidden="true">${[0, 1, 2, 3, 4].map(() => html`<div class="cb-rev-gl"><span></span></div>`)}</div>
            <div class="cb-rev-avg" aria-hidden="true"><span></span></div>
            <div class="cb-rev-cols" role="group" aria-label="${t('cbMonthsHint')}">
              <div class="cb-rev-lens" aria-hidden="true"><span><i><em></em></i></span></div>
              ${cols.map((x) => html`<button type="button" class="cb-rev-col${x.m > month ? ' is-future' : ''}" data-i="${x.m}" data-cur="${x.cur}" data-prev="${x.prev}" data-ncur="${x.ncur}" data-nprev="${x.nprev}" data-name="${x.name}" tabindex="${x.m === month ? 0 : -1}" aria-label="${x.name} ${year}: ${money(lang, x.cur)}">
                <span class="cb-rev-bar"><i></i></span><span class="cb-rev-m">${x.name}</span>
              </button>`)}
              <div class="cb-rev-tipwrap" aria-hidden="true"><div class="cb-tip cb-rev-tip"><p class="cb-tip-h"></p><dl></dl></div></div>
            </div>
          </div>
          <p class="sr" aria-live="polite" data-cb-rev-live></p>
        </div>
      </section>

      <section class="cb-pane cb-heatcard cb-in" data-cb-i="6" aria-label="${t('cbHeat')}">
        <header class="cb-card-h">
          <h2>${t('cbHeat')} ${cbInfo(t('cbHeatTip'))}</h2>
          <div class="cb-heat-key" aria-hidden="true"><span>0</span>${[0, 1, 2, 3, 4].map((l) => html`<i class="heat-${l}"></i>`)}<span>${hMax}</span></div>
        </header>
        <div class="cb-heat" role="img" data-cb-heat aria-label="${busiest ? t('cbBusiest', { d: days[busiest.d - 1] ?? '', p: parts[busiest.p] ?? '' }) : t('cbNoData')}">
          <span></span>${days.map((d) => html`<span class="cb-heat-day">${d}</span>`)}
          ${parts.map((p, pi) => html`<span class="cb-heat-part">${p}</span>${days.map((d, di) => {
            const n = hv(di, pi), tip = `${t('cbHeatN', { n })} · ${d}, ${p}`;
            return html`<span class="cb-heat-cell heat-${level(n)}" data-tip="${tip}" title="${tip}"></span>`;
          })}`)}
          <div class="cb-tip cb-heat-tip" aria-hidden="true"></div>
        </div>
      </section>

      <section class="cb-pane cb-donutcard cb-in" data-cb-i="7" aria-label="${t('cbPayMix')}">
        <header class="cb-card-h"><h2>${t('cbPayMix')} ${cbInfo(t('cbPayMixTip'))}</h2></header>
        ${mixTotal ? html`<div class="cb-donut" data-cb-donut>
          <div class="cb-donut-txt">
            <p class="cb-fig" data-cb-count="${mixTotal}">${num(mixTotal)}</p>
            <p class="cb-faint cb-donut-sub">${t('cbPaidOrders')}</p>
            <ul class="cb-legend">${arcs.map((s, i) => html`<li><button type="button" data-i="${i}" data-share="${s.pct}%" data-label="${s.label}" aria-label="${s.label}: ${num(s.n)} (${s.pct}%)"><i class="c${i + 1}"></i><span>${s.label}</span><b>${num(s.n)}</b></button></li>`)}</ul>
          </div>
          <div class="cb-donut-ring">
            <svg viewBox="0 0 160 160" role="img" aria-label="${t('cbPayMix')}">
              <circle class="cb-donut-track" cx="80" cy="80" r="62"/>
              ${arcs.map((s, i) => html`<circle class="cb-donut-seg c${i + 1}" data-i="${i}" cx="80" cy="80" r="62" pathLength="100" stroke-dasharray="${f1(Math.max(0, s.len - GAP))} 100" stroke-dashoffset="${f1(-(s.start + GAP / 2))}"/>`)}
            </svg>
            <div class="cb-donut-mid"><b data-cb-donut-pct>${arcs[big]?.pct ?? 0}%</b><small data-cb-donut-lbl>${arcs[big]?.label ?? ''}</small></div>
          </div>
        </div>` : html`<p class="soft">${t('cbNoData')}</p>`}
      </section>
    </div>

    <div class="dash-grid">
      <section class="cms-card"><h2>${t('dashByStatus')}</h2>${barList(byStatus.map((r) => ({ k: r.status, n: r.n })), maxSt, 'os_')}</section>
      <section class="cms-card"><h2>${t('dashTopItems')}</h2>
        ${topItems.length ? html`<ul class="lines">${topItems.map((it) => html`<li><span>${it.title} <small class="soft">×${it.qty}</small></span><b>${money(lang, it.rev)}</b></li>`)}</ul>` : html`<p class="soft">—</p>`}
      </section>
      <section class="cms-card"><h2>${t('dashLowStock')}</h2>
        ${lowStock.length ? html`<ul class="lines">${lowStock.map((it) => html`<li>${can(c, 'items.view') ? html`<a href="${u(`/owner/items/${it.pid}`)}">${it.title} · ${sizeName(lang, it.size)}</a>` : html`<span>${it.title} · ${sizeName(lang, it.size)}</span>`}<b class="${it.qty === 0 ? 'err' : ''}">${it.qty}</b></li>`)}</ul>` : html`<p class="soft">All stocked ✓</p>`}
      </section>
      <section class="cms-card"><h2>${t('dashReferrals')}</h2>
        <div class="dash-ref-row">
          <div class="dash-kpi mini"><small>${t('rwPending')}</small><b>${refStats?.pending ?? 0}</b></div>
          <div class="dash-kpi mini"><small>${t('rwQualified')}</small><b>${refStats?.qualified ?? 0}</b></div>
        </div>
        ${canOpen(c, '/owner/rewards') ? html`<a class="text-link" href="${u('/owner/rewards')}">${t('rwTab')} ${icon('arrow')}</a>` : ''}
      </section>
      <section class="cms-card"><h2>${t('dashSegments')}</h2>${barList(segments, maxSeg, 'p_')}</section>
      <section class="cms-card"><h2>${t('dashSources')}</h2>${barList(sources, maxSrc, 's_')}</section>
    </div>
    <section class="cms-card dash-ad-card">
      <div class="section-heading"><h2>${t('dashAdPerf')}</h2>${canOpen(c, '/owner/ads') ? html`<a class="text-link" href="${u('/owner/ads')}">${t('adsTab')} ${icon('arrow')}</a>` : ''}</div>
      ${adRows.length ? html`<ul class="lines">${adRows.slice(0, 6).map((ad) => {
        const ctr = ad.impressions ? ((ad.clicks / ad.impressions) * 100).toFixed(1) : '0.0';
        return html`<li><span><b>${ad.title_en}</b> <small class="soft">(${ad.kind} · ${ad.scope})</small></span><b>${ad.impressions} views · ${ad.clicks} clicks · ${ctr}% CTR</b></li>`;
      })}</ul>` : html`<p class="soft">—</p>`}
    </section>
  </div>`;
  return page(c, { title: t('dashTab'), path: '/owner/dashboard', body });
});

/* ---------- Phase 6: Popup & Inline Ads Manager ---------- */
owner.get('/owner/ads', async (c) => {
  const v = view(c), { t, u } = v, ads = await allAds();
  const body = html`<div class="wrap">${tabs(c, '/owner/ads')}
    <h1>${t('adsHead')}</h1>
    <p class="soft">${t('adsNote')}</p>
    <div class="cms-grid">
      <section class="cms-card">
        <div class="cms-card-head"><h2>${t('adsAdd')}</h2></div>
        <form method="post" action="${u('/owner/ads')}" enctype="multipart/form-data" class="stack">
          <div class="cms-cols-3">
            ${field(v, { name: 'kind', label: 'Placement', value: 'popup', options: [['popup', 'Popup modal'], ['inline', 'Home inline banner']] })}
            ${field(v, { name: 'scope', label: 'Type', value: 'internal', options: [['internal', 'Internal promo'], ['external', 'External sponsor']] })}
            ${field(v, { name: 'frequency', label: 'Frequency', value: 'once_session', options: [['once_session', 'Once per session'], ['once_day', 'Once per day'], ['always', 'Always']] })}
          </div>
          <div class="cms-cols-2">
            ${field(v, { name: 'title_en', label: 'Title (EN)', required: true, attrs: 'maxlength="80"' })}
            ${field(v, { name: 'title_am', label: 'Title (AM)', attrs: 'maxlength="80"' })}
          </div>
          <div class="cms-cols-2">
            ${field(v, { name: 'body_en', label: 'Description (EN)', attrs: 'maxlength="240"' })}
            ${field(v, { name: 'body_am', label: 'Description (AM)', attrs: 'maxlength="240"' })}
          </div>
          <div class="cms-cols-3">
            ${field(v, { name: 'cta_label_en', label: 'Button (EN)', attrs: 'maxlength="40" placeholder="Shop now"' })}
            ${field(v, { name: 'cta_label_am', label: 'Button (AM)', attrs: 'maxlength="40"' })}
            ${field(v, { name: 'target_pref', label: 'Audience', value: 'all', options: [['all', 'Everyone'], ['women', 'Women'], ['men', 'Men'], ['student', 'Students'], ['pro', 'Professionals']] })}
          </div>
          <div class="cms-cols-2">
            ${field(v, { id: 'ad-new-url', name: 'cta_url', label: 'Link URL', attrs: 'maxlength="240" placeholder="/shop or https://..."' })}
            ${uploadZone({ id: 'f-ad-img', name: 'image', label: 'Media (Image, GIF, or MP4/WebM video)', accept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm', sub: 'JPEG/PNG/WebP (8 MB), GIF (12 MB), MP4/WebM (25 MB)' })}
          </div>
          <div class="cms-cols-2">
            ${field(v, { name: 'starts_at', label: 'Starts at (optional)', type: 'datetime-local' })}
            ${field(v, { name: 'ends_at', label: 'Ends at (optional)', type: 'datetime-local' })}
          </div>
          <button class="btn main">${t('adsAdd')}</button>
        </form>
      </section>
      <section class="cms-card">
        <div class="cms-card-head"><h2>Active &amp; saved ads (${ads.length})</h2></div>
        ${ads.length ? html`<ul class="cms-list">${ads.map((a) => {
          const ctr = a.impressions ? ((a.clicks / a.impressions) * 100).toFixed(1) : '0.0';
          return html`<li class="cms-task-item">
            <div class="cms-row">
              ${a.image ? (isVideoFile(a.image) ? html`<video class="cms-thumb" src="/brand/${a.image}" muted loop playsinline autoplay preload="metadata"></video>` : html`<img class="cms-thumb" src="/brand/${a.image}" width="72" height="48" alt="">`) : ''}
              <div class="cms-row-txt">
                <b>${a.title_en}</b>
                <small>${a.kind} · ${a.scope} · ${a.target_pref} · ${a.frequency} · ${a.active ? t('taskActive') : t('taskPaused')}${a.image ? ` · ${a.image.split('.').pop()?.toUpperCase()}` : ''}</small>
                <small>${a.impressions} impressions · ${a.clicks} clicks · ${ctr}% CTR</small>
              </div>
              <div class="acts">
                <form method="post" action="${u(`/owner/ads/${a.id}/toggle`)}"><button class="btn">${a.active ? 'Pause' : 'Enable'}</button></form>
                <form method="post" action="${u(`/owner/ads/${a.id}/delete`)}" data-confirm="${t('del')}?"><button class="link">${t('del')}</button></form>
              </div>
            </div>
            <details class="fold cms-task-edit"><summary class="cms-edit-pill">${icon('sliders')}<span>${t('edit')}</span></summary>
              <form method="post" action="${u(`/owner/ads/${a.id}/edit`)}" enctype="multipart/form-data" class="stack cms-subform">
                <div class="cms-cols-3">
                  ${field(v, { id: `ad${a.id}-kd`, name: 'kind', label: 'Placement', value: a.kind, options: [['popup', 'Popup modal'], ['inline', 'Home inline banner']] })}
                  ${field(v, { id: `ad${a.id}-sc`, name: 'scope', label: 'Type', value: a.scope, options: [['internal', 'Internal promo'], ['external', 'External sponsor']] })}
                  ${field(v, { id: `ad${a.id}-fr`, name: 'frequency', label: 'Frequency', value: a.frequency, options: [['once_session', 'Once per session'], ['once_day', 'Once per day'], ['always', 'Always']] })}
                </div>
                <div class="cms-cols-2">
                  ${field(v, { id: `ad${a.id}-te`, name: 'title_en', label: 'Title (EN)', value: a.title_en, required: true, attrs: 'maxlength="80"' })}
                  ${field(v, { id: `ad${a.id}-ta`, name: 'title_am', label: 'Title (AM)', value: a.title_am, attrs: 'maxlength="80"' })}
                  ${field(v, { id: `ad${a.id}-be`, name: 'body_en', label: 'Description (EN)', value: a.body_en, attrs: 'maxlength="240"' })}
                  ${field(v, { id: `ad${a.id}-ba`, name: 'body_am', label: 'Description (AM)', value: a.body_am, attrs: 'maxlength="240"' })}
                  ${field(v, { id: `ad${a.id}-url`, name: 'cta_url', label: 'Link URL', value: a.cta_url, attrs: 'maxlength="240"' })}
                  ${uploadZone({ id: `ad${a.id}-img`, name: 'image', label: 'Replace media (Image/GIF/Video)', accept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm', sub: 'JPEG/PNG/WebP, GIF, or MP4/WebM', compact: true })}
                </div>
                <button class="btn main">${t('saveChanges')}</button>
              </form>
            </details>
          </li>`;
        })}</ul>` : html`<p class="soft">No ads created yet.</p>`}
      </section>
    </div>
  </div>`;
  return page(c, { title: t('adsTab'), path: '/owner/ads', body });
});

owner.post('/owner/ads', async (c) => {
  const f = await c.req.formData();
  const titleEn = oneLine(str(f, 'title_en', 80));
  if (!titleEn) return c.redirect(view(c).u('/owner/ads?ok=fix'), 303);
  const kind = str(f, 'kind', 10) === 'inline' ? 'inline' : 'popup';
  const scope = str(f, 'scope', 10) === 'external' ? 'external' : 'internal';
  const freq = (['once_session', 'once_day', 'always'] as const).find((x) => x === str(f, 'frequency', 16)) ?? 'once_session';
  const rawUrl = oneLine(str(f, 'cta_url', 240));
  const safeUrl = /^(https?:\/\/|\/)/.test(rawUrl) ? rawUrl : '';
  const parseTs = (s: string) => { const n = s ? Date.parse(s) : 0; return Number.isFinite(n) && n > 0 ? n : 0; };
  let imgName = '';
  const file = f.get('image');
  if (file && typeof file !== 'string' && file.size > 0) {
    try { imgName = await storeAdMedia(Buffer.from(await file.arrayBuffer())); } catch { imgName = ''; }
  }
  await run(
    `INSERT INTO ads (kind, scope, image, title_en, title_am, body_en, body_am, cta_label_en, cta_label_am, cta_url, target_pref, frequency, starts_at, ends_at, active, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?)`,
    kind, scope, imgName, titleEn, oneLine(str(f, 'title_am', 80)),
    oneLine(str(f, 'body_en', 240)), oneLine(str(f, 'body_am', 240)),
    oneLine(str(f, 'cta_label_en', 40)), oneLine(str(f, 'cta_label_am', 40)),
    safeUrl, oneLine(str(f, 'target_pref', 24)) || 'all', freq,
    parseTs(str(f, 'starts_at', 30)), parseTs(str(f, 'ends_at', 30)), Date.now(),
  );
  await logAudit(c, 'ad.add', titleEn, `${kind} · ${scope}`);
  return c.redirect(view(c).u('/owner/ads?ok=changed'), 303);
});

owner.post('/owner/ads/:id{\\d+}/edit', async (c) => {
  const id = Number(c.req.param('id'));
  const existing = await adById(id);
  if (existing) {
    const f = await c.req.formData();
    const titleEn = oneLine(str(f, 'title_en', 80)) || existing.title_en;
    const kind = str(f, 'kind', 10) === 'inline' ? 'inline' : 'popup';
    const scope = str(f, 'scope', 10) === 'external' ? 'external' : 'internal';
    const freq = (['once_session', 'once_day', 'always'] as const).find((x) => x === str(f, 'frequency', 16)) ?? existing.frequency;
    const rawUrl = oneLine(str(f, 'cta_url', 240));
    const safeUrl = /^(https?:\/\/|\/)/.test(rawUrl) ? rawUrl : '';
    let imgName = existing.image;
    const file = f.get('image');
    if (file && typeof file !== 'string' && file.size > 0) {
      try {
        const next = await storeAdMedia(Buffer.from(await file.arrayBuffer()));
        await dropBrandImage(imgName);
        imgName = next;
      } catch { /* keep existing media on invalid upload */ }
    }
    await run(
      'UPDATE ads SET kind = ?, scope = ?, image = ?, title_en = ?, title_am = ?, body_en = ?, body_am = ?, cta_url = ?, frequency = ? WHERE id = ?',
      kind, scope, imgName, titleEn, oneLine(str(f, 'title_am', 80)),
      oneLine(str(f, 'body_en', 240)), oneLine(str(f, 'body_am', 240)),
      safeUrl, freq, id,
    );
    await logAudit(c, 'ad.edit', `ad:${id}`, titleEn);
  }
  return c.redirect(view(c).u('/owner/ads?ok=changed'), 303);
});

owner.post('/owner/ads/:id{\\d+}/toggle', async (c) => {
  const id = Number(c.req.param('id'));
  await run('UPDATE ads SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?', id);
  await logAudit(c, 'ad.toggle', `ad:${id}`);
  return c.redirect(view(c).u('/owner/ads?ok=changed'), 303);
});

owner.post('/owner/ads/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  const existing = await adById(id);
  if (existing) {
    await run('DELETE FROM ads WHERE id = ?', id);
    await dropBrandImage(existing.image);
    await logAudit(c, 'ad.delete', `ad:${id}`, existing.title_en);
  }
  return c.redirect(view(c).u('/owner/ads?ok=deleted'), 303);
});

/* ---------- Phase 6: Users & Customers Manager ---------- */
type UserAdminRow = {
  id: number; role: string; name: string; phone: string; email: string; avatar: string; verified_buyer: number;
  phone_verified_at: number; email_verified_at: number; persona: string; source: string;
  shop_pref: string; status: string; coins: number; created_at: number;
  orders_n: number; refs_n: number;
};
owner.get('/owner/users', async (c) => {
  const v = view(c), { t, u } = v;
  const q = (c.req.query('q') ?? '').trim().slice(0, 80);
  const roleF = c.req.query('role') === 'staff' ? 'staff' : c.req.query('role') === 'customer' ? 'customer' : '';
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q) { where.push('(u.name ILIKE ? OR u.phone LIKE ? OR u.email ILIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  if (roleF) { where.push('u.role = ?'); params.push(roleF); }
  const users = await all<UserAdminRow>(
    `SELECT u.id, u.role, u.name, u.phone, u.email, u.avatar, u.verified_buyer, u.phone_verified_at, u.email_verified_at,
            u.persona, u.source, u.shop_pref, u.status, u.coins, u.created_at,
            (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders_n,
            (SELECT COUNT(*) FROM referrals r WHERE r.referrer_id = u.id AND r.status = 'qualified') AS refs_n
     FROM users u
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY u.created_at DESC LIMIT 120`,
    ...params,
  );
  const body = html`<div class="wrap">${tabs(c, '/owner/users')}
    <h1>${t('usersHead')}</h1>
    <p class="soft">${t('usersNote')}</p>
    ${can(c, 'team.manage') ? html`<a class="cms-card adm-create-card cb-team-link" href="${u('/owner/team')}">
      <span class="adm-create-ico">${icon('shield')}</span>
      <span><b>${t('teamTab')}</b><small>${t('teamLinkSub')}</small></span>
      <span class="cms-edit-pill">${icon('arrow')}</span>
    </a>` : ''}
    <form method="get" action="${u('/owner/users')}" class="u-filter">
      <input name="q" value="${q}" placeholder="${t('uSearch')}" maxlength="80">
      <select name="role">
        <option value="" ${!roleF ? 'selected' : ''}>All roles</option>
        <option value="customer" ${roleF === 'customer' ? 'selected' : ''}>Customers</option>
        <option value="staff" ${roleF === 'staff' ? 'selected' : ''}>Staff</option>
      </select>
      <button class="btn main">${t('search')}</button>
    </form>
    <ul class="u-list">${users.map((row) => {
      const verified = row.verified_buyer === 1 || row.phone_verified_at > 0 || row.email_verified_at > 0;
      const suspended = row.status === 'suspended';
      return html`<li class="u-card${suspended ? ' is-suspended' : ''}">
        <div class="u-card-top">
          <div class="u-id-row">
            ${row.avatar ? html`<img class="u-av" src="/avatar/${row.avatar}" width="44" height="44" alt="">` : html`<span class="u-av is-init">${(row.name || 'U').trim().slice(0, 2).toUpperCase()}</span>`}
            <div>
              <b class="u-name-line">${row.name}${row.verified_buyer ? html` ${verifiedBadge(t('verBuyerBadge'))}` : ''}${row.id === me(c).id ? html` <span class="st new">${t('uYouTag')}</span>` : ''}</b>
              <span class="st ${row.role === 'staff' ? 'confirmed' : 'new'}">${t(row.role === 'staff' ? 'acctStaff' : 'acctMember')}</span>
              <span class="st ${verified ? 'confirmed' : 'cancelled'}">${t(verified ? 'verBadge' : 'verUnverified')}</span>
              ${suspended ? html`<span class="st cancelled">${t('uSuspended')}</span>` : ''}
              <p class="soft">${localPhone(row.phone)}${row.email ? ` · ${row.email}` : ''} · ${ago(v.lang, row.created_at)}</p>
            </div>
          </div>
          <div class="u-stats">
            <span><b>${row.coins}</b> ${t('rwCoins')}</span>
            <span><b>${row.orders_n}</b> ${t('orders')}</span>
            <span><b>${row.refs_n}</b> ${t('rwInvites')}</span>
          </div>
        </div>
        <div class="u-meta-chips">
          ${row.persona && isKey(`p_${row.persona}`) ? html`<span>${t(`p_${row.persona}` as Key)}</span>` : row.persona ? html`<span>${row.persona}</span>` : ''}
          ${row.source && isKey(`s_${row.source}`) ? html`<span>via ${t(`s_${row.source}` as Key)}</span>` : row.source ? html`<span>via ${row.source}</span>` : ''}
          ${row.shop_pref && isKey(`sp_${row.shop_pref}`) ? html`<span>${t(`sp_${row.shop_pref}` as Key)}</span>` : row.shop_pref ? html`<span>${row.shop_pref}</span>` : ''}
        </div>
        ${row.id !== me(c).id && can(c, 'users.edit') ? html`<div class="u-acts">
          <form method="post" action="${u(`/owner/users/${row.id}/coins`)}" class="u-coin-form">
            <input type="number" name="delta" min="-10000" max="10000" step="1" placeholder="${t('uCoinsDelta')}" required>
            <input name="reason" maxlength="80" placeholder="${t('uCoinsReason')}">
            <button class="btn">${t('uAdjustBtn')}</button>
          </form>
          <div class="u-acts-end">
            ${row.role === 'staff' && can(c, 'team.manage') ? html`<a class="btn" href="${u('/owner/team')}">${icon('shield')}<span>${t('teamTab')}</span></a>` : ''}
            ${row.role !== 'staff' ? html`<form method="post" action="${u(`/owner/users/${row.id}/status`)}" data-confirm="${t(suspended ? 'uActivate' : 'uSuspend')}: ${row.name}">
              <input type="hidden" name="status" value="${suspended ? 'active' : 'suspended'}">
              <button class="btn ${suspended ? 'main' : ''}">${t(suspended ? 'uActivate' : 'uSuspend')}</button>
            </form>
            <form method="post" action="${u(`/owner/users/${row.id}/delete`)}" data-confirm="${t('del')}: ${row.name}?">
              <button class="btn danger">${t('del')}</button>
            </form>` : ''}
          </div>
        </div>` : ''}
      </li>`;
    })}</ul>
  </div>`;
  return page(c, { title: t('usersTab'), path: '/owner/users', body });
});

owner.post('/owner/users/:id{\\d+}/status', async (c) => {
  const id = Number(c.req.param('id'));
  if (id === me(c).id) return c.redirect(view(c).u('/owner/users'), 303);
  const f = await c.req.formData();
  const status = str(f, 'status', 16) === 'suspended' ? 'suspended' : 'active';
  await run("UPDATE users SET status = ? WHERE id = ? AND role <> 'staff'", status, id);
  if (status === 'suspended') await run('DELETE FROM sessions WHERE user_id = ?', id);
  await logAudit(c, `user.${status}`, `user:${id}`);
  return c.redirect(view(c).u('/owner/users?ok=changed'), 303);
});

owner.post('/owner/users/:id{\\d+}/coins', async (c) => {
  const id = Number(c.req.param('id'));
  const f = await c.req.formData();
  const delta = Math.round(Number(str(f, 'delta', 8)));
  const reason = oneLine(str(f, 'reason', 80)) || 'Manual adjustment by admin';
  if (Number.isFinite(delta) && delta !== 0 && Math.abs(delta) <= 10_000) {
    await awardCoins(id, delta, 'admin', `adj:${Date.now()}:${randomId(6)}`, reason);
    await logAudit(c, 'user.coins', `user:${id}`, `${delta > 0 ? '+' : ''}${delta} (${reason})`);
  }
  return c.redirect(view(c).u('/owner/users?ok=changed'), 303);
});

owner.post('/owner/users/:id{\\d+}/delete', async (c) => {
  const id = Number(c.req.param('id'));
  if (id === me(c).id) return c.redirect(view(c).u('/owner/users'), 303);
  // A merchant's account holds their shop and products: suspend the merchant instead.
  if (await one('SELECT 1 FROM merchants WHERE user_id = ?', id)) return c.redirect(view(c).u('/owner/users?ok=merchUserDelete'), 303);
  const victim = await one<{ id: number; name: string; role: string; avatar: string }>('SELECT id, name, role, avatar FROM users WHERE id = ?', id);
  if (victim && victim.role !== 'staff') {
    await run("DELETE FROM users WHERE id = ? AND role <> 'staff'", id);
    if (victim.avatar) await dropAvatar(victim.avatar);
    await logAudit(c, 'user.delete', `user:${id}`, victim.name);
  }
  return c.redirect(view(c).u('/owner/users?ok=deleted'), 303);
});

/* ---------- Merchants: applications, approval, suspension, commission ---------- */
const maskAcct = (a: string) => (a ? `••••${a.slice(-4)}` : '—');
owner.get('/owner/merchants', async (c) => {
  const v = view(c), { t, u } = v, want = MERCHANT_STATUSES.find((x) => x === c.req.query('status')) ?? '';
  const rows = await all<Merchant & { owner_name: string; owner_phone: string; items_n: number; live_n: number }>(
    `SELECT m.*, u.name AS owner_name, u.phone AS owner_phone,
      (SELECT count(*) FROM items i WHERE i.merchant_id = m.id) AS items_n,
      (SELECT count(*) FROM items i WHERE i.merchant_id = m.id AND i.hidden = 0) AS live_n
     FROM merchants m JOIN users u ON u.id = m.user_id ${want ? 'WHERE m.status = ?' : ''}
     ORDER BY (m.status = 'pending') DESC, m.created_at DESC LIMIT 300`, ...(want ? [want] : []));
  const counts = Object.fromEntries((await all<{ status: string; n: number }>('SELECT status, count(*) AS n FROM merchants GROUP BY 1')).map((r) => [r.status, r.n]));
  const manage = can(c, 'merchants.manage');
  const act = (m: Merchant, to: string, label: Key, cls = '', withNote = false) => html`<form method="post" action="${u(`/owner/merchants/${m.id}/${to}`)}" class="cb-merch-act"${withNote ? '' : html` data-confirm="${t(label)}: ${m.shop_name}?"`}>
    ${withNote ? html`<input name="note" maxlength="200" required placeholder="${t('revRejectWhy')}" aria-label="${t('revRejectWhy')}">` : ''}<button class="btn ${cls}">${t(label)}</button></form>`;
  const body = html`<div class="wrap">${tabs(c, '/owner/merchants')}
    <div class="dash-page-head"><div><h1>${t('merchTab')}</h1><p class="soft">${t('merchSub')}</p></div></div>
    <ul class="chips ord-tabs">${(['', ...MERCHANT_STATUSES] as const).map((x) => html`<li><a href="${u('/owner/merchants')}${x ? `?status=${x}` : ''}"${x === want ? ' aria-current=true' : ''}${x === 'pending' && counts.pending ? ' class=due' : ''}>${t(x ? (`ms_${x}` as Key) : 'acctFilterAll')} <span class="ord-tab-n">${x ? counts[x] ?? 0 : Object.values(counts).reduce((a, b) => a + b, 0)}</span></a></li>`)}</ul>
    ${rows.length ? html`<ul class="u-list">${rows.map((m) => html`<li class="u-card${m.status === 'suspended' ? ' is-suspended' : ''}">
      <div class="u-card-top">
        <div class="u-id-row"><span class="u-av is-init">${initialsOf(m.shop_name)}</span><div>
          <b class="u-name-line">${m.shop_name}</b>
          <span class="st${m.status === 'approved' ? ' confirmed' : m.status === 'pending' ? ' new' : ' cancelled'}">${t(`ms_${m.status}` as Key)}</span>${m.kind === 'restaurant' ? html` <span class="cb-seller-tag">${icon('cookie')}${t('sellerKindFood')}</span>` : ''}
          <p class="soft">${m.owner_name} · ${localPhone(m.owner_phone)}${m.city ? ` · ${m.city}` : ''} · ${ago(v.lang, m.created_at)}</p>
        </div></div>
        <div class="u-stats"><span><b>${m.items_n}</b> ${t('merchItems')}</span><span><b>${m.live_n}</b> ${t('merchLive')}</span><span><b>${(m.commission_bp / 100).toFixed(m.commission_bp % 100 ? 1 : 0)}%</b> ${t('merchCommission')}</span></div>
      </div>
      ${m.about ? html`<p class="cb-merch-about">${m.about}</p>` : ''}
      <p class="soft cb-merch-meta">${icon('pin')} ${m.address || '—'} · ${icon('card')} ${m.payout_provider ? `${providerInfo(m.payout_provider as ProviderId)?.name ?? m.payout_provider} · ${m.payout_name} · ${maskAcct(m.payout_account)}` : t('merchNoPayout')}</p>
      ${m.admin_note ? html`<p class="soft">${t('merchNote')}: ${m.admin_note}</p>` : ''}
      ${manage ? html`<div class="u-acts"><div class="u-acts-end">
        ${m.status === 'pending' ? html`${act(m, 'approve', 'merchApprove', 'main')}${act(m, 'reject', 'merchReject', 'danger', true)}` : ''}
        ${m.status === 'approved' ? html`<form method="post" action="${u(`/owner/merchants/${m.id}/commission`)}" class="cb-merch-act"><input name="percent" inputmode="decimal" maxlength="5" required value="${(m.commission_bp / 100).toString()}" aria-label="${t('merchCommission')} %"><button class="btn">${t('merchSetCommission')}</button></form>${act(m, 'suspend', 'merchSuspend', 'danger', true)}` : ''}
        ${m.status === 'suspended' ? act(m, 'reinstate', 'merchReinstate', 'main') : ''}
      </div></div>` : ''}
    </li>`)}</ul>` : html`<p class="empty">${t('merchNone')}</p>`}
  </div>`;
  return page(c, { title: t('merchTab'), path: '/owner/merchants', body });
});
const MOVES: Record<string, { from: MerchantStatus[]; to: MerchantStatus; note?: boolean }> = {
  approve: { from: ['pending'], to: 'approved' }, reject: { from: ['pending'], to: 'rejected', note: true },
  suspend: { from: ['approved'], to: 'suspended', note: true }, reinstate: { from: ['suspended'], to: 'approved' },
};
owner.post('/owner/merchants/:id{\\d+}/:act{approve|reject|suspend|reinstate}', async (c) => {
  const m = await merchantById(Number(c.req.param('id'))), move = MOVES[c.req.param('act')]!, f = await c.req.formData(), note = oneLine(str(f, 'note', 200));
  if (!m) throw new HTTPException(404);
  if (!move.from.includes(m.status)) return c.redirect(view(c).u('/owner/merchants?ok=stale'), 303);
  if (move.note && note.length < 3) return c.redirect(view(c).u('/owner/merchants?ok=revNeedWhy'), 303);
  await setMerchantStatus(m.id, move.to, me(c).id, move.note ? note : '');
  await logAudit(c, `merchant.${c.req.param('act')}`, `merchant:${m.id}`, `${m.shop_name}${note ? `: ${note}` : ''}`);
  return c.redirect(view(c).u(`/owner/merchants?status=${move.to}&ok=changed`), 303);
});
owner.post('/owner/merchants/:id{\\d+}/commission', async (c) => {
  const m = await merchantById(Number(c.req.param('id'))), f = await c.req.formData(), pct = Number(str(f, 'percent', 6).replace(',', '.'));
  if (!m) throw new HTTPException(404);
  if (!Number.isFinite(pct) || pct < 0 || pct > 50) return c.redirect(view(c).u('/owner/merchants?ok=merchBadPct'), 303);
  const bp = Math.round(pct * 100);
  await run('UPDATE merchants SET commission_bp = ? WHERE id = ?', bp, m.id);
  await logAudit(c, 'merchant.commission', `merchant:${m.id}`, `${m.shop_name}: ${m.commission_bp / 100}% -> ${bp / 100}%`);
  return c.redirect(view(c).u('/owner/merchants?status=approved&ok=changed'), 303);
});

/* ---------- Payouts: what UNIVA owes each merchant, and marking money as sent ---------- */
owner.get('/owner/payouts', async (c) => {
  const v = view(c), { t, u } = v, rows = await balances(), riders = await riderBalances(), manage = can(c, 'payouts.manage');
  const recent = await all<{ id: number; shop_name: string; amount: number; provider: string; account_last4: string; reference: string; by_name: string | null; created_at: number }>(
    `SELECT p.id, m.shop_name, p.amount, p.provider, p.account_last4, p.reference, u.name AS by_name, p.created_at
     FROM payouts p JOIN merchants m ON m.id = p.merchant_id LEFT JOIN users u ON u.id = p.created_by ORDER BY p.created_at DESC LIMIT 30`);
  const owed = rows.reduce((s, r) => s + Math.max(0, r.balance), 0), pending = rows.reduce((s, r) => s + r.pending, 0), paid = rows.reduce((s, r) => s + r.paid, 0);
  const tile = (tone: string, k: Key, n: number) => html`<article class="cb-tile cb-${tone} cb-in"><h2 class="cb-tile-h">${t(k)}</h2><p class="cb-fig">${money(v.lang, n)}</p></article>`;
  const body = html`<div class="wrap cb-dash">${tabs(c, '/owner/payouts')}
    <div class="dash-page-head"><div><h1>${t('payoutsTab')}</h1><p class="soft">${t('payoutsSub')}</p></div></div>
    <section class="cb-kpis cb-kpis-3">${tile('sky', 'payOwed', owed)}${tile('mint', 'payPending', pending)}${tile('lemon', 'payPaid', paid)}</section>
    ${rows.length ? html`<ul class="u-list">${rows.map((r) => html`<li class="u-card">
      <div class="u-card-top"><div class="u-id-row"><span class="u-av is-init">${initialsOf(r.shop_name)}</span><div>
        <b class="u-name-line">${r.shop_name}</b>${r.status !== 'approved' ? html` <span class="st cancelled">${t(`ms_${r.status}` as Key)}</span>` : ''}
        <p class="soft">${r.payout_provider ? `${providerInfo(r.payout_provider as ProviderId)?.name ?? r.payout_provider} · ${r.payout_name} · ••••${r.payout_account.slice(-4)}` : t('merchNoPayout')}${r.last_paid ? ` · ${t('payLast')} ${ago(v.lang, r.last_paid)}` : ''}</p>
      </div></div>
      <div class="u-stats"><span><b>${money(v.lang, r.balance)}</b> ${t('payOwedOne')}</span><span><b>${money(v.lang, r.pending)}</b> ${t('payPendingOne')}</span><span><b>${money(v.lang, r.paid)}</b> ${t('payPaidOne')}</span></div></div>
      ${manage && r.balance > 0 ? html`<details class="cb-refund"><summary class="btn main">${t('payMark')}</summary>
        <form method="post" action="${u(`/owner/payouts/${r.id}`)}" class="stack" data-confirm="${t('payAsk', { n: r.shop_name })}">
          <p class="soft">${t('payHow')}</p>
          <div class="cms-cols-2">
            ${field(v, { id: `po-${r.id}-a`, name: 'amount', label: t('payAmount'), value: String(r.balance), required: true, attrs: 'inputmode="numeric" maxlength="9"' })}
            ${field(v, { id: `po-${r.id}-r`, name: 'reference', label: t('payRef'), required: true, attrs: 'maxlength="80" autocomplete="off"' })}
            ${field(v, { id: `po-${r.id}-c`, name: 'confirm', label: t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' })}
          </div>
          <button class="btn main">${t('payMarkDo')}</button>
        </form></details>` : ''}
    </li>`)}</ul>` : html`<p class="empty">${t('payNone')}</p>`}
    <section class="cms-card" id="riders"><h2>${t('payRiders')}</h2><p class="soft">${t('payRidersSub')}</p>
      ${riders.length ? html`<ul class="u-list">${riders.map((r) => html`<li class="u-card">
        <div class="u-card-top"><div class="u-id-row"><span class="u-av is-init">${initialsOf(r.name)}</span><div>
          <b class="u-name-line">${r.name}</b>
          <p class="soft">telebirr · ${localPhone(r.phone)} · ${t('rdTgItems', { n: r.deliveries })}${r.last_paid ? ` · ${t('payLast')} ${ago(v.lang, r.last_paid)}` : ''}</p>
        </div></div>
        <div class="u-stats"><span><b>${money(v.lang, r.balance)}</b> ${t('payOwedOne')}</span><span><b>${money(v.lang, r.paid)}</b> ${t('payPaidOne')}</span></div></div>
        ${manage && r.balance > 0 ? html`<details class="cb-refund"><summary class="btn main">${t('payMark')}</summary>
          <form method="post" action="${u(`/owner/payouts/riders/${r.id}`)}" class="stack" data-confirm="${t('payAsk', { n: r.name })}"><div class="cms-cols-2">
            ${field(v, { id: `rpo-${r.id}-a`, name: 'amount', label: t('payAmount'), value: String(r.balance), required: true, attrs: 'inputmode="numeric" maxlength="9"' })}
            ${field(v, { id: `rpo-${r.id}-r`, name: 'reference', label: t('payRef'), required: true, attrs: 'maxlength="80" autocomplete="off"' })}
            ${field(v, { id: `rpo-${r.id}-c`, name: 'confirm', label: t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' })}
          </div><button class="btn main">${t('payMarkDo')}</button></form></details>` : ''}
      </li>`)}</ul>` : html`<p class="soft">—</p>`}
    </section>
    <section class="cms-card"><h2>${t('payRecent')}</h2>
      ${recent.length ? html`<ul class="lines">${recent.map((p) => html`<li><span><b>${p.shop_name}</b> <small class="soft">${providerInfo(p.provider as ProviderId)?.name ?? p.provider} ••••${p.account_last4} · ${t('payRef')}: ${p.reference} · ${p.by_name ?? '—'} · ${ago(v.lang, p.created_at)}</small></span><b>${money(v.lang, p.amount)}</b></li>`)}</ul>` : html`<p class="soft">—</p>`}
    </section>
  </div>`;
  return page(c, { title: t('payoutsTab'), path: '/owner/payouts', body });
});
owner.post('/owner/payouts/riders/:id{\\d+}', async (c) => {
  const id = Number(c.req.param('id')), f = await c.req.formData(), who = me(c);
  const back = (ok: string) => c.redirect(view(c).u(`/owner/payouts?ok=${ok}#riders`), 303);
  limit(`confirm:${who.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', who.id))?.password))) return back('teamBadConfirm');
  const amount = Math.round(Number(str(f, 'amount', 12))), reference = oneLine(str(f, 'reference', 80));
  if (!Number.isFinite(amount) || amount < 1 || reference.length < 4) return back('payBad');
  const r = await recordRiderPayout(id, amount, reference, who.id);
  if (r === 'gone') throw new HTTPException(404);
  if (r === 'over') return back('payOver');
  await logAudit(c, 'payout.rider', `rider:${id}`, `${amount} ETB, ref ${reference}`);
  return back('payDone');
});
owner.post('/owner/payouts/:id{\\d+}', async (c) => {
  const id = Number(c.req.param('id')), f = await c.req.formData(), who = me(c);
  const back = (ok: string) => c.redirect(view(c).u(`/owner/payouts?ok=${ok}`), 303);
  limit(`confirm:${who.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', who.id))?.password))) return back('teamBadConfirm');
  const amount = Math.round(Number(str(f, 'amount', 12))), reference = oneLine(str(f, 'reference', 80));
  if (!Number.isFinite(amount) || amount < 1 || reference.length < 4) return back('payBad');
  const r = await recordPayout(id, amount, reference, who.id);
  if (r === 'gone') throw new HTTPException(404);
  if (r !== 'ok') return back(r === 'over' ? 'payOver' : 'payNoAccount');
  await logAudit(c, 'payout.record', `merchant:${id}`, `${amount} ETB, ref ${reference}`);
  return back('payDone');
});

/* ---------- Delivery: dispatch board and riders ---------- */
owner.get('/owner/dispatch', async (c) => {
  const v = view(c), { t, u } = v, board = await riderBoard(), edit = can(c, 'delivery.edit'), vmap = new Map((await allVehicles()).map((x) => [x.id, x])), pickup = await shopPoint();
  // Food that is ready waits for nobody: it comes first; then orders without a rider; then by delivery day.
  const orders = await all<Order>("SELECT * FROM orders WHERE status = 'confirmed' AND (food = 0 OR kitchen IN ('accepted', 'ready')) ORDER BY (kitchen = 'ready') DESC, (rider_id IS NULL) DESC, deliver_on = '', deliver_on, created_at LIMIT 300");
  const now = Date.now(), pts = [
    ...(pickup ? [{ kind: 'shop', ...pickup, label: t('pickupPoint') }] : []),
    ...orders.filter((o) => o.lat != null && o.lng != null).map((o) => ({ kind: 'order', lat: o.lat!, lng: o.lng!, label: `${t('orderNo', { n: o.id })} · ${o.name}` })),
    ...board.filter((r) => r.last_lat != null && r.last_lng != null && r.last_seen_at > now - FRESH_MS).map((r) => ({ kind: 'rider', lat: r.last_lat!, lng: r.last_lng!, label: r.name })),
  ];
  const lines = await linesOfAll(orders.map((o) => o.id)), names = new Map(board.map((r) => [r.id, r.name]));
  const waiting = orders.filter((o) => !o.rider_id).length;
  const body = html`<div class="wrap cb-dash">${tabs(c, '/owner/dispatch')}
    <div class="dash-page-head"><div><h1>${t('dispTab')}</h1><p class="soft">${t('dispSub')}</p></div></div>
    <section class="cb-kpis cb-kpis-3">
      <article class="cb-tile cb-sky cb-in"><h2 class="cb-tile-h">${t('dispWaiting')}</h2><p class="cb-fig">${waiting}</p></article>
      <article class="cb-tile cb-mint cb-in"><h2 class="cb-tile-h">${t('dispOut')}</h2><p class="cb-fig">${orders.length - waiting}</p></article>
      <article class="cb-tile cb-lemon cb-in"><h2 class="cb-tile-h">${t('dispRidersOn')}</h2><p class="cb-fig">${board.filter((r) => r.status === 'active').length}</p></article>
    </section>
    <section class="cms-card cb-map-card"><div class="section-heading"><h2>${t('dispMap')}</h2><span class="soft">${t('dispMapKey')}</span></div>
      <div class="cb-map" data-map-points data-points="${JSON.stringify(pts)}" role="img" aria-label="${t('dispMap')}"></div>
      ${pickup ? '' : html`<p class="soft">${t('pickupMissing')}</p>`}
    </section>
    ${orders.length ? html`<ul class="u-list">${orders.map((o) => { const n = (lines.get(o.id) ?? []).reduce((s2, l) => s2 + l.qty, 0), best = suggestRider(board, o.vehicle_id, pickup); return html`<li class="u-card">
      <div class="u-card-top"><div>
        <b class="u-name-line">${t('orderNo', { n: o.id })} · ${o.name}</b>
        <span class="st ${o.picked_at ? 'confirmed' : 'new'}">${t(!o.rider_id ? 'dispNoRider' : o.picked_at ? 'rdOnTheWay' : 'rdToPick')}</span>${o.vehicle_id ? html` <span class="cb-seller-tag">${vehicleName(vmap.get(o.vehicle_id), v.lang)}</span>` : ''}${o.food ? html` <span class="cb-seller-tag">${icon('cookie')}${t(o.kitchen ? (`kit_${o.kitchen}` as Key) : 'kit_unpaid')}</span>` : ''}
        <p class="soft">${o.address}</p>
        <p class="soft">${o.deliver_on ? `${t('toDay')}: ${o.deliver_on}${o.deliver_time ? `, ${o.deliver_time}` : ''} · ` : ''}${t('rdTgItems', { n })} · ${t('deliveryFeeLbl')} ${money(v.lang, o.delivery_fee)}</p>
      </div><div class="u-stats">${o.rider_id ? html`<span><b>${names.get(o.rider_id) ?? '—'}</b> ${t('dispRider')}</span>` : ''}</div></div>
      ${edit && !o.picked_at ? html`<div class="u-acts"><div class="u-acts-end">
        <form method="post" action="${u(`/owner/dispatch/${o.pid}/assign`)}" class="cb-merch-act">
          <select name="rider" aria-label="${t('dispRider')}" required>${board.filter((r) => r.status === 'active').map((r) => html`<option value="${r.id}"${(o.rider_id ?? best?.id) === r.id ? ' selected' : ''}>${r.name} · ${vehicleName(vmap.get(r.vehicle_id), v.lang)} · ${t('dispLoad', { n: r.load })}${pickup && r.last_lat != null && r.last_lng != null && r.last_seen_at > now - FRESH_MS ? ` · ${km({ lat: r.last_lat, lng: r.last_lng }, pickup).toFixed(1)} km` : ''}${r.id === best?.id ? ` · ${t('dispSuggested')}` : ''}${r.tg_chat ? '' : ` · ${t('dispNoTg')}`}</option>`)}</select>
          <button class="btn main">${t(o.rider_id ? 'dispReassign' : 'dispAssign')}</button>
        </form>
        ${o.rider_id ? html`<form method="post" action="${u(`/owner/dispatch/${o.pid}/unassign`)}"><button class="btn">${t('dispUnassign')}</button></form>` : ''}
      </div></div>` : ''}
    </li>`; })}</ul>` : html`<p class="empty">${t('dispNone')}</p>`}
  </div>`;
  return page(c, { title: t('dispTab'), path: '/owner/dispatch', map: true, body });
});
owner.post('/owner/dispatch/:pid/:act{assign|unassign}', async (c) => {
  const o = await orderBy(c.req.param('pid')), f = await c.req.formData();
  if (!o) throw new HTTPException(404);
  if (c.req.param('act') === 'unassign') {
    const ok = await unassignRider(o.id);
    if (ok) await logAudit(c, 'dispatch.unassign', `order:${o.id}`);
    return c.redirect(view(c).u(`/owner/dispatch?ok=${ok ? 'changed' : 'stale'}`), 303);
  }
  const rid = Number(str(f, 'rider', 12)), r = await assignRider(o.id, rid);
  if (r !== 'ok') return c.redirect(view(c).u(`/owner/dispatch?ok=${r === 'rider' ? 'dispBadRider' : 'stale'}`), 303);
  await logAudit(c, 'dispatch.assign', `order:${o.id}`, `rider:${rid}`);
  void tellRider(o.id, o.lang);
  return c.redirect(view(c).u('/owner/dispatch?ok=dispAssigned'), 303);
});

owner.get('/owner/riders', async (c) => {
  const v = view(c), { t, u } = v, board = await riderBoard(), edit = can(c, 'delivery.edit'), vehicles = await allVehicles(), vmap = new Map(vehicles.map((x) => [x.id, x])), pickup = await shopPoint();
  const vehicleOpts = vehicles.filter((x) => x.active).map((x) => [String(x.id), vehicleName(x, v.lang)] as [string, string]);
  const body = html`<div class="wrap">${tabs(c, '/owner/riders')}
    <div class="dash-page-head"><div><h1>${t('ridersTab')}</h1><p class="soft">${t('ridersSub', { n: (DEFAULT_SHARE_BP / 100).toString() })}</p></div></div>
    ${edit ? html`<div class="cb-team-grid">
      <details class="cms-card adm-create-card"><summary class="adm-create-sum"><span class="adm-create-ico">${icon('plus')}</span><span><b>${t('riderAdd')}</b><small>${t('riderAddSub')}</small></span></summary>
        <form method="post" action="${u('/owner/riders/add')}" class="stack cms-subform"><div class="cms-cols-2">
          ${field(v, { id: 'rd-name', name: 'name', label: t('name'), required: true, attrs: 'maxlength="50" autocomplete="off"' })}
          ${field(v, { id: 'rd-phone', name: 'phone', label: t('phone'), type: 'tel', required: true, attrs: 'maxlength="20" autocomplete="off" placeholder="09..."' })}
          ${field(v, { id: 'rd-pw', name: 'password', label: t('teamTheirPw'), type: 'password', hint: t('passwordHint'), required: true, attrs: 'minlength="10" maxlength="200" autocomplete="new-password"' })}
          ${field(v, { id: 'rd-veh', name: 'vehicle', label: t('riderVehicle'), options: vehicleOpts })}
          ${field(v, { id: 'rd-confirm', name: 'confirm', label: t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' })}
        </div><button class="btn main">${t('riderAddBtn')}</button></form>
      </details>
      <details class="cms-card adm-create-card"><summary class="adm-create-sum"><span class="adm-create-ico">${icon('users')}</span><span><b>${t('riderPromote')}</b><small>${t('riderPromoteSub')}</small></span></summary>
        <form method="post" action="${u('/owner/riders/promote')}" class="stack cms-subform"><div class="cms-cols-2">
          ${field(v, { id: 'rp-phone', name: 'phone', label: t('phone'), type: 'tel', required: true, attrs: 'maxlength="20" autocomplete="off" placeholder="09..."' })}
          ${field(v, { id: 'rp-pw', name: 'password', label: t('teamNewPw'), type: 'password', hint: t('teamNewPwHint'), required: true, attrs: 'minlength="10" maxlength="200" autocomplete="new-password"' })}
          ${field(v, { id: 'rp-veh', name: 'vehicle', label: t('riderVehicle'), options: vehicleOpts })}
          ${field(v, { id: 'rp-confirm', name: 'confirm', label: t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' })}
        </div><button class="btn main">${t('riderAddBtn')}</button></form>
      </details>
    </div>` : ''}
    ${board.length ? html`<ul class="u-list">${board.map((r) => html`<li class="u-card${r.status === 'paused' ? ' is-suspended' : ''}">
      <div class="u-card-top"><div class="u-id-row"><span class="u-av is-init">${initialsOf(r.name)}</span><div>
        <b class="u-name-line">${r.name}</b> <span class="st ${r.status === 'active' ? 'confirmed' : 'cancelled'}">${t(r.status === 'active' ? 'riderActive' : 'riderPaused')}</span>
        <p class="soft">${localPhone(r.phone)} · ${vehicleName(vmap.get(r.vehicle_id), v.lang)} · ${r.tg_chat ? t('riderTgOn') : t('dispNoTg')}</p>
      </div></div><div class="u-stats"><span><b>${r.load}</b> ${t('riderOpen')}</span><span><b>${r.done_today}</b> ${t('riderToday')}</span><span><b>${(r.share_bp / 100).toString()}%</b> ${t('riderShare')}</span></div></div>
      ${edit ? html`<div class="u-acts"><div class="u-acts-end">
        <form method="post" action="${u(`/owner/riders/${r.id}/share`)}" class="cb-merch-act"><input name="percent" inputmode="decimal" maxlength="5" required value="${(r.share_bp / 100).toString()}" aria-label="${t('riderShare')} %"><button class="btn">${t('merchSetCommission')}</button></form>
        <form method="post" action="${u(`/owner/riders/${r.id}/${r.status === 'active' ? 'pause' : 'activate'}`)}"><button class="btn">${t(r.status === 'active' ? 'riderPause' : 'riderActivate')}</button></form>
        <form method="post" action="${u(`/owner/riders/${r.id}/remove`)}" data-confirm="${t('teamRemoveAsk', { n: r.name })}"><button class="btn danger">${t('riderRemove')}</button></form>
      </div></div>` : ''}
    </li>`)}</ul>` : html`<p class="empty">${t('ridersNone')}</p>`}
    <section class="cms-card" id="pickup"><div class="section-heading"><h2>${t('pickupPoint')}</h2></div><p class="soft">${t('pickupSub')}</p>
      ${edit ? html`<form method="post" action="${u('/owner/riders/pickup')}" class="stack">
        <input type="hidden" id="pk-lat" name="lat" value="${pickup?.lat ?? ''}"><input type="hidden" id="pk-lng" name="lng" value="${pickup?.lng ?? ''}">
        <div class="cb-map" data-map-pick data-lat="pk-lat" data-lng="pk-lng" data-done="${t('pinDone')}" data-outside="${t('pinOutside')}" data-finding="${t('pinFinding')}" data-denied="${t('pinDenied')}" role="application" aria-label="${t('pickupPoint')}"></div>
        <div class="co-pin-acts"><button type="button" class="btn" data-map-locate>${icon('pin')}<span>${t('pinLocate')}</span></button><span class="soft" data-map-status aria-live="polite"></span></div>
        <button class="btn main">${t('saveChanges')}</button>
      </form>` : html`<p>${pickup ? `${pickup.lat}, ${pickup.lng}` : '—'}</p>`}
    </section>
    <section class="cms-card" id="vehicles"><div class="section-heading"><h2>${t('vehTitle')}</h2></div><p class="soft">${t('vehSub')}</p>
      <ul class="u-list cb-veh-list">${vehicles.map((x) => html`<li class="cb-veh">
        <b>${vehicleName(x, v.lang)}</b><span class="st ${x.active ? 'confirmed' : 'cancelled'}">${t(x.active ? 'riderActive' : 'riderPaused')}</span><span class="soft">+${money(v.lang, x.fee)}</span>
        ${edit ? html`<details class="cb-team-edit"><summary class="btn">${icon('sliders')}<span>${t('edit')}</span></summary>
          <form method="post" action="${u(`/owner/riders/vehicles/${x.id}`)}" class="stack"><div class="cms-cols-2">
            ${field(v, { id: `vh-${x.id}-en`, name: 'name_en', label: t('vehNameEn'), value: x.name_en, required: true, attrs: 'maxlength="30"' })}
            ${field(v, { id: `vh-${x.id}-am`, name: 'name_am', label: t('vehNameAm'), value: x.name_am, attrs: 'maxlength="30"' })}
            ${field(v, { id: `vh-${x.id}-fee`, name: 'fee', label: t('vehFee'), value: String(x.fee), required: true, attrs: 'inputmode="numeric" maxlength="6"' })}
            ${field(v, { id: `vh-${x.id}-pos`, name: 'pos', label: t('vehPos'), value: String(x.pos), attrs: 'inputmode="numeric" maxlength="3"' })}
            ${field(v, { id: `vh-${x.id}-on`, name: 'active', label: t('vehShown'), value: x.active ? '1' : '0', options: [['1', t('riderActive')], ['0', t('riderPaused')]] })}
          </div><button class="btn main">${t('saveChanges')}</button></form>
        </details>` : ''}
      </li>`)}</ul>
      ${edit ? html`<details class="cb-team-edit"><summary class="btn">${icon('plus')}<span>${t('vehAdd')}</span></summary>
        <form method="post" action="${u('/owner/riders/vehicles')}" class="stack"><div class="cms-cols-2">
          ${field(v, { id: 'vh-new-en', name: 'name_en', label: t('vehNameEn'), required: true, attrs: 'maxlength="30"' })}
          ${field(v, { id: 'vh-new-am', name: 'name_am', label: t('vehNameAm'), attrs: 'maxlength="30"' })}
          ${field(v, { id: 'vh-new-fee', name: 'fee', label: t('vehFee'), value: '0', required: true, attrs: 'inputmode="numeric" maxlength="6"' })}
        </div><button class="btn main">${t('vehAdd')}</button></form>
      </details>` : ''}
    </section>
  </div>`;
  return page(c, { title: t('ridersTab'), path: '/owner/riders', map: edit, body });
});
const ridersBack = (c: C, ok: string) => c.redirect(view(c).u(`/owner/riders?ok=${ok}`), 303);
/** The chosen active vehicle, or the first active one. */
const vehicleFrom = async (f: FormData) => { const list = await activeVehicles(); return list.find((x) => String(x.id) === str(f, 'vehicle', 12)) ?? list[0]; };
owner.post('/owner/riders/add', async (c) => {
  const f = await c.req.formData(), by = me(c).id, name = oneLine(str(f, 'name', 80)), phone = phoneNumber(str(f, 'phone', 30).trim()), pw = str(f, 'password', 201);
  if (!(await confirmedHere(c, f))) return ridersBack(c, 'teamBadConfirm');
  if (name.length < 2 || name.length > 50 || !phone) return ridersBack(c, 'teamBadForm');
  if (weakPassword(pw, [name, phone.slice(4)])) return ridersBack(c, 'teamWeakPw'); // riders handle customers' details and money: 10 characters
  const veh = await vehicleFrom(f);
  if (!veh) return ridersBack(c, 'vehNone');
  const hash = await hashPassword(pw);
  const made = await tx(async () => {
    const u = await one<{ id: number }>("INSERT INTO users (role, name, phone, password, ref_code, created_at) VALUES ('rider', ?, ?, ?, ?, ?) ON CONFLICT (phone) DO NOTHING RETURNING id", name, phone, hash, randomId(6).toUpperCase(), Date.now());
    if (u) await run('INSERT INTO riders (user_id, vehicle_id, share_bp, created_by, created_at) VALUES (?,?,?,?,?)', u.id, veh.id, DEFAULT_SHARE_BP, by, Date.now());
    return u;
  });
  if (!made) return ridersBack(c, 'teamExists');
  await logAudit(c, 'rider.add', `user:${made.id}`, `${name} (${phone})`);
  return ridersBack(c, 'riderAdded');
});
owner.post('/owner/riders/promote', async (c) => {
  const f = await c.req.formData(), by = me(c).id, phone = phoneNumber(str(f, 'phone', 30).trim()), pw = str(f, 'password', 201);
  if (!(await confirmedHere(c, f))) return ridersBack(c, 'teamBadConfirm');
  if (!phone) return ridersBack(c, 'teamBadForm');
  const target = await one<{ id: number; name: string; role: string }>('SELECT id, name, role FROM users WHERE phone = ?', phone);
  // Only plain customers: not staff, not merchants (their shop is tied to the account).
  if (!target || target.role !== 'customer' || (await one('SELECT 1 FROM merchants WHERE user_id = ?', target.id))) return ridersBack(c, 'teamNotCustomer');
  if (weakPassword(pw, [target.name, phone.slice(4)])) return ridersBack(c, 'teamWeakPw');
  const veh = await vehicleFrom(f);
  if (!veh) return ridersBack(c, 'vehNone');
  const hash = await hashPassword(pw);
  await tx(async () => {
    await run("UPDATE users SET role = 'rider', password = ? WHERE id = ? AND role = 'customer'", hash, target.id);
    await run('INSERT INTO riders (user_id, vehicle_id, share_bp, created_by, created_at) VALUES (?,?,?,?,?) ON CONFLICT (user_id) DO UPDATE SET status = \'active\', vehicle_id = excluded.vehicle_id', target.id, veh.id, DEFAULT_SHARE_BP, by, Date.now());
  });
  await endSessions(target.id);
  await logAudit(c, 'rider.promote', `user:${target.id}`, target.name);
  return ridersBack(c, 'riderAdded');
});
owner.post('/owner/riders/pickup', async (c) => {
  const f = await c.req.formData(), p = readPin(str(f, 'lat', 14), str(f, 'lng', 14));
  if (!p) return c.redirect(view(c).u('/owner/riders?ok=pinBad#pickup'), 303);
  await tx(async () => { await run("INSERT INTO settings (key, value) VALUES ('shop_lat', ?), ('shop_lng', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", String(p.lat), String(p.lng)); });
  await logAudit(c, 'delivery.pickup', 'settings', `${p.lat}, ${p.lng}`);
  return c.redirect(view(c).u('/owner/riders?ok=changed#pickup'), 303);
});
/** Vehicles: a name in both languages, an extra fee, shown or not, and their order at checkout. They are switched off, never deleted. */
function readVehicle(f: FormData) {
  const name_en = oneLine(str(f, 'name_en', 30)), name_am = oneLine(str(f, 'name_am', 30)), fee = Math.round(Number(str(f, 'fee', 7))), pos = Math.round(Number(str(f, 'pos', 4) || '0'));
  return name_en.length >= 2 && Number.isFinite(fee) && fee >= 0 && fee <= 100_000 && Number.isFinite(pos) ? { name_en, name_am, fee, pos: Math.max(0, Math.min(999, pos)), active: str(f, 'active', 2) === '0' ? 0 : 1 } : null;
}
owner.post('/owner/riders/vehicles', async (c) => {
  const x = readVehicle(await c.req.formData());
  if (!x) return c.redirect(view(c).u('/owner/riders?ok=vehBad#vehicles'), 303);
  const key = `${x.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'vehicle'}-${randomId(4).toLowerCase()}`;
  await run('INSERT INTO delivery_vehicles (key, name_en, name_am, fee, pos, created_at) VALUES (?,?,?,?,(SELECT COALESCE(MAX(pos), 0) + 1 FROM delivery_vehicles),?)', key, x.name_en, x.name_am, x.fee, Date.now());
  await logAudit(c, 'vehicle.add', key, `${x.name_en} +${x.fee}`);
  return c.redirect(view(c).u('/owner/riders?ok=changed#vehicles'), 303);
});
owner.post('/owner/riders/vehicles/:id{\\d+}', async (c) => {
  const id = Number(c.req.param('id')), x = readVehicle(await c.req.formData());
  if (!x) return c.redirect(view(c).u('/owner/riders?ok=vehBad#vehicles'), 303);
  // At least one vehicle stays on, so checkout always has a choice.
  if (!x.active && !(await one('SELECT 1 FROM delivery_vehicles WHERE active = 1 AND id <> ?', id))) return c.redirect(view(c).u('/owner/riders?ok=vehLast#vehicles'), 303);
  if (!(await run('UPDATE delivery_vehicles SET name_en = ?, name_am = ?, fee = ?, pos = ?, active = ? WHERE id = ?', x.name_en, x.name_am, x.fee, x.pos, x.active, id)).changes) throw new HTTPException(404);
  await logAudit(c, 'vehicle.edit', `vehicle:${id}`, `${x.name_en} +${x.fee}${x.active ? '' : ' (off)'}`);
  return c.redirect(view(c).u('/owner/riders?ok=changed#vehicles'), 303);
});
owner.post('/owner/riders/:id{\\d+}/:act{pause|activate|remove|share}', async (c) => {
  const r = await riderById(Number(c.req.param('id'))), act = c.req.param('act'), f = await c.req.formData();
  if (!r || r.status === 'removed') throw new HTTPException(404);
  if (act === 'share') {
    const pct = Number(str(f, 'percent', 6).replace(',', '.'));
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return ridersBack(c, 'merchBadPct');
    await run('UPDATE riders SET share_bp = ? WHERE id = ?', Math.round(pct * 100), r.id);
  } else if (act === 'remove') {
    // Open deliveries have to be handed to someone else first.
    if (await one("SELECT 1 FROM orders WHERE rider_id = ? AND status = 'confirmed'", r.id)) return ridersBack(c, 'riderBusy');
    await tx(async () => {
      await run("UPDATE riders SET status = 'removed' WHERE id = ?", r.id);
      await run("UPDATE users SET role = 'customer' WHERE id = ? AND role = 'rider'", r.user_id);
    });
    await endSessions(r.user_id);
  } else await run('UPDATE riders SET status = ? WHERE id = ?', act === 'pause' ? 'paused' : 'active', r.id);
  await logAudit(c, `rider.${act}`, `rider:${r.id}`, act === 'share' ? `${str(f, 'percent', 6)}%` : '');
  return ridersBack(c, 'changed');
});

/* ---------- Team: who runs the shop, with which roles (super admins only) ---------- */
type Mate = { id: number; name: string; phone: string; email: string; avatar: string; created_at: number; roles: string | null };
const rolesFrom = (f: FormData): StaffRole[] => [...new Set(f.getAll('roles').map(String).filter(isStaffRole))];
/** Every change here needs the super admin's own password again; guessing is limited like the money settings. */
async function confirmedHere(c: C, f: FormData) {
  const user = me(c);
  limit(`confirm:${user.id}`, 8, 15 * MIN);
  return checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', user.id))?.password);
}
/** Active super admins other than this person: there must always be one left. */
const otherSupers = async (id: number) => (await one<{ n: number }>(
  "SELECT count(*) AS n FROM staff_roles r JOIN users u ON u.id = r.user_id WHERE r.role = 'super' AND u.role = 'staff' AND u.status = 'active' AND u.id <> ?", id))?.n ?? 0;
const grant = async (userId: number, roles: StaffRole[], by: number) => {
  for (const r of roles) await run('INSERT INTO staff_roles (user_id, role, granted_by, granted_at) VALUES (?,?,?,?) ON CONFLICT DO NOTHING', userId, r, by, Date.now());
};
const teamBack = (c: C, ok: string) => c.redirect(view(c).u(`/owner/team?ok=${ok}`), 303);

const roleBoxes = (v: V, idp: string, on: string[] = []) => html`<fieldset class="cb-roles">
  <legend>${v.t('teamRoles')}</legend>
  ${STAFF_ROLES.map((r) => html`<label class="cb-role"><input type="checkbox" name="roles" value="${r}" id="${idp}-${r}"${on.includes(r) ? ' checked' : ''}>
    <span><b>${v.t(`role_${r}` as Key)}</b><small>${v.t(`roleDesc_${r}` as Key)}</small></span></label>`)}
</fieldset>`;
const confirmField = (v: V, id: string) => field(v, { id, name: 'confirm', label: v.t('teamConfirm'), type: 'password', required: true, attrs: 'maxlength="200" autocomplete="current-password"' });

owner.get('/owner/team', async (c) => {
  const v = view(c), { t, u } = v, self = me(c).id;
  const mates = await all<Mate>(
    `SELECT u.id, u.name, u.phone, u.email, u.avatar, u.created_at, string_agg(r.role, ',' ORDER BY r.role) AS roles
     FROM users u LEFT JOIN staff_roles r ON r.user_id = u.id WHERE u.role = 'staff' GROUP BY u.id ORDER BY u.created_at`);
  const body = html`<div class="wrap">${tabs(c, '/owner/team')}
    <div class="dash-page-head"><div><h1>${t('teamTab')}</h1><p class="soft">${t('teamSub')}</p></div></div>
    <div class="cb-team-grid">
      <details class="cms-card adm-create-card">
        <summary class="adm-create-sum"><span class="adm-create-ico">${icon('plus')}</span><span><b>${t('teamAdd')}</b><small>${t('teamAddSub')}</small></span></summary>
        <form method="post" action="${u('/owner/team/add')}" class="stack cms-subform">
          <div class="cms-cols-2">
            ${field(v, { id: 'tm-name', name: 'name', label: t('name'), required: true, attrs: 'maxlength="50" autocomplete="off"' })}
            ${field(v, { id: 'tm-phone', name: 'phone', label: t('phone'), type: 'tel', required: true, attrs: 'maxlength="20" autocomplete="off" placeholder="09..."' })}
            ${field(v, { id: 'tm-email', name: 'email', label: t('email'), type: 'email', attrs: 'maxlength="120" autocomplete="off"' })}
            ${field(v, { id: 'tm-pw', name: 'password', label: t('teamTheirPw'), type: 'password', hint: t('passwordHint'), required: true, attrs: 'minlength="10" maxlength="200" autocomplete="new-password"' })}
          </div>
          ${roleBoxes(v, 'tm-add')}
          ${confirmField(v, 'tm-add-confirm')}
          <button class="btn main">${icon('shield')}<span>${t('teamAddBtn')}</span></button>
        </form>
      </details>
      <details class="cms-card adm-create-card">
        <summary class="adm-create-sum"><span class="adm-create-ico">${icon('users')}</span><span><b>${t('teamPromote')}</b><small>${t('teamPromoteSub')}</small></span></summary>
        <form method="post" action="${u('/owner/team/promote')}" class="stack cms-subform">
          <div class="cms-cols-2">
            ${field(v, { id: 'tp-phone', name: 'phone', label: t('phone'), type: 'tel', required: true, attrs: 'maxlength="20" autocomplete="off" placeholder="09..."' })}
            ${field(v, { id: 'tp-pw', name: 'password', label: t('teamNewPw'), type: 'password', hint: t('teamNewPwHint'), required: true, attrs: 'minlength="10" maxlength="200" autocomplete="new-password"' })}
          </div>
          ${roleBoxes(v, 'tm-pro')}
          ${confirmField(v, 'tm-pro-confirm')}
          <button class="btn main">${icon('shield')}<span>${t('teamPromoteBtn')}</span></button>
        </form>
      </details>
    </div>
    <ul class="u-list cb-team-list">${mates.map((m) => {
      const roles = (m.roles ?? '').split(',').filter(Boolean), you = m.id === self;
      return html`<li class="u-card">
        <div class="u-card-top"><div class="u-id-row">
          ${m.avatar ? html`<img class="u-av" src="/avatar/${m.avatar}" width="44" height="44" alt="">` : html`<span class="u-av is-init">${initialsOf(m.name)}</span>`}
          <div>
            <b class="u-name-line">${m.name}${you ? html` <span class="st new">${t('uYouTag')}</span>` : ''}</b>
            <p class="cb-role-chips">${roles.length ? roles.map((r) => html`<span class="st${r === 'super' ? ' confirmed' : ''}">${isStaffRole(r) ? t(`role_${r}` as Key) : r}</span>`) : html`<span class="st cancelled">${t('teamNoRoles')}</span>`}</p>
            <p class="soft">${localPhone(m.phone)}${m.email ? ` · ${m.email}` : ''} · ${ago(v.lang, m.created_at)}</p>
          </div>
        </div></div>
        ${you ? html`<p class="soft">${t('teamSelfNote')}</p>` : html`<details class="cb-team-edit">
          <summary class="btn">${icon('sliders')}<span>${t('teamEdit')}</span></summary>
          <form method="post" action="${u(`/owner/team/${m.id}/roles`)}" class="stack">
            ${roleBoxes(v, `tm-${m.id}`, roles)}
            ${confirmField(v, `tm-${m.id}-confirm`)}
            <button class="btn main">${t('teamSave')}</button>
          </form>
          <form method="post" action="${u(`/owner/team/${m.id}/remove`)}" class="stack cb-team-remove" data-confirm="${t('teamRemoveAsk', { n: m.name })}">
            ${confirmField(v, `tm-${m.id}-confirm2`)}
            <button class="btn danger">${t('teamRemove')}</button>
          </form>
        </details>`}
      </li>`;
    })}</ul>
  </div>`;
  return page(c, { title: t('teamTab'), path: '/owner/team', body });
});

owner.post('/owner/team/add', async (c) => {
  const f = await c.req.formData(), by = me(c).id;
  const name = oneLine(str(f, 'name', 80)), phone = phoneNumber(str(f, 'phone', 30).trim()), rawEmail = str(f, 'email', 130).trim(), email = rawEmail ? emailAddress(rawEmail) : '';
  const pw = str(f, 'password', 201), roles = rolesFrom(f);
  if (!(await confirmedHere(c, f))) return teamBack(c, 'teamBadConfirm');
  if (name.length < 2 || name.length > 50 || !phone || email === null) return teamBack(c, 'teamBadForm');
  if (!roles.length) return teamBack(c, 'teamPickRole');
  if (weakPassword(pw, [name, phone.slice(4)])) return teamBack(c, 'teamWeakPw'); // staff: 10 characters or more
  const hash = await hashPassword(pw); // before the transaction: it is slow on purpose
  const made = await tx(async () => {
    const u = await one<{ id: number }>("INSERT INTO users (role, name, phone, email, password, ref_code, created_at) VALUES ('staff', ?, ?, ?, ?, ?, ?) ON CONFLICT (phone) DO NOTHING RETURNING id",
      name, phone, email, hash, randomId(6).toUpperCase(), Date.now());
    if (u) await grant(u.id, roles, by);
    return u;
  });
  if (!made) return teamBack(c, 'teamExists');
  await logAudit(c, 'team.add', `user:${made.id}`, `${name} (${phone}): ${roles.join(', ')}`);
  return teamBack(c, 'teamAdded');
});

owner.post('/owner/team/promote', async (c) => {
  const f = await c.req.formData(), by = me(c).id, phone = phoneNumber(str(f, 'phone', 30).trim()), pw = str(f, 'password', 201), roles = rolesFrom(f);
  if (!(await confirmedHere(c, f))) return teamBack(c, 'teamBadConfirm');
  if (!phone) return teamBack(c, 'teamBadForm');
  if (!roles.length) return teamBack(c, 'teamPickRole');
  const target = await one<{ id: number; name: string; role: string }>('SELECT id, name, role FROM users WHERE phone = ?', phone);
  if (!target || target.role !== 'customer') return teamBack(c, 'teamNotCustomer');
  // A customer password may be as short as 8: staff accounts get a new one that meets the staff rule.
  if (weakPassword(pw, [target.name, phone.slice(4)])) return teamBack(c, 'teamWeakPw');
  const hash = await hashPassword(pw);
  await tx(async () => {
    await run("UPDATE users SET role = 'staff', password = ? WHERE id = ? AND role = 'customer'", hash, target.id);
    await grant(target.id, roles, by);
  });
  await endSessions(target.id);
  await logAudit(c, 'team.promote', `user:${target.id}`, `${target.name}: ${roles.join(', ')}`);
  return teamBack(c, 'teamAdded');
});

owner.post('/owner/team/:id{\\d+}/roles', async (c) => {
  const id = Number(c.req.param('id')), f = await c.req.formData(), roles = rolesFrom(f);
  if (id === me(c).id) return teamBack(c, 'teamSelf');
  if (!(await confirmedHere(c, f))) return teamBack(c, 'teamBadConfirm');
  if (!roles.length) return teamBack(c, 'teamPickRole');
  const target = await one<{ id: number; name: string; roles: string | null }>(
    "SELECT u.id, u.name, string_agg(r.role, ',' ORDER BY r.role) AS roles FROM users u LEFT JOIN staff_roles r ON r.user_id = u.id WHERE u.id = ? AND u.role = 'staff' GROUP BY u.id", id);
  if (!target) throw new HTTPException(404);
  const before = (target.roles ?? '').split(',').filter(Boolean);
  if (before.includes('super') && !roles.includes('super') && !(await otherSupers(id))) return teamBack(c, 'teamLastSuper');
  await tx(async () => {
    await run('DELETE FROM staff_roles WHERE user_id = ?', id);
    await grant(id, roles, me(c).id);
  });
  await endSessions(id); // new roles take effect at their next sign-in
  await logAudit(c, 'team.roles', `user:${id}`, `${target.name}: ${before.join(', ') || '-'} -> ${roles.join(', ')}`);
  return teamBack(c, 'teamSaved');
});

owner.post('/owner/team/:id{\\d+}/remove', async (c) => {
  const id = Number(c.req.param('id')), f = await c.req.formData();
  if (id === me(c).id) return teamBack(c, 'teamSelf');
  if (!(await confirmedHere(c, f))) return teamBack(c, 'teamBadConfirm');
  const target = await one<{ id: number; name: string }>("SELECT id, name FROM users WHERE id = ? AND role = 'staff'", id);
  if (!target) throw new HTTPException(404);
  if ((await one("SELECT 1 FROM staff_roles WHERE user_id = ? AND role = 'super'", id)) && !(await otherSupers(id))) return teamBack(c, 'teamLastSuper');
  await tx(async () => {
    await run('DELETE FROM staff_roles WHERE user_id = ?', id);
    await run("UPDATE users SET role = 'customer' WHERE id = ? AND role = 'staff'", id);
  });
  await endSessions(id);
  await logAudit(c, 'team.remove', `user:${id}`, target.name);
  return teamBack(c, 'teamRemoved');
});

owner.get('/owner/compressor', (c) => {
  const v = view(c), { t } = v;
  const body = html`<div class="wrap">${tabs(c, '/owner/compressor')}<div class="cms-wrap" data-compressor>
    <div class="dash-page-head">
      <div>
        <h1>${t('compHead')}</h1>
        <p class="soft">${t('compNote')}</p>
      </div>
      <span class="rev-count-pill">Client-side · Zero upload</span>
    </div>

    <section class="cms-card comp-card">
      <div class="comp-controls">
        <div class="field">
          <label for="cmp-fmt">Output format</label>
          <select id="cmp-fmt" data-cmp-fmt>
            <option value="image/webp" selected>WebP (Smallest — Best for web)</option>
            <option value="image/jpeg">JPEG (Universal)</option>
            <option value="image/png">PNG (Lossless)</option>
          </select>
        </div>
        <div class="field">
          <label for="cmp-max">Max size (px)</label>
          <select id="cmp-max" data-cmp-max>
            <option value="800">800 px (Thumbnails / icons)</option>
            <option value="1200">1200 px (Product cards)</option>
            <option value="1600" selected>1600 px (HD / Hero banners)</option>
            <option value="2048">2048 px (High res)</option>
            <option value="0">Original dimensions</option>
          </select>
        </div>
        <div class="field comp-q-field">
          <label for="cmp-q">Quality: <b data-cmp-qlbl>78%</b></label>
          <input id="cmp-q" type="range" min="30" max="95" value="78" data-cmp-q>
        </div>
      </div>

      <div class="t-dropzone comp-dz" data-cmp-dz>
        <input id="cmp-input" type="file" accept="image/jpeg,image/png,image/webp,image/bmp" multiple data-cmp-input aria-label="Choose images to compress">
        <div class="t-dz-idle">
          <span class="t-dz-ico" aria-hidden="true">${icon('upload')}</span>
          <b>Drop images here or click to compress</b>
          <small>Select 1 or many JPEG, PNG, or WebP photos — converts MB → KB instantly</small>
        </div>
      </div>

      <div class="comp-summary" data-cmp-summary hidden>
        <div><small>Original</small><b data-cmp-in>0 KB</b></div>
        <div><small>Compressed</small><b data-cmp-out>0 KB</b></div>
        <div class="is-save"><small>Saved</small><b data-cmp-saved>0%</b></div>
        <button type="button" class="btn" data-cmp-clear>Clear list</button>
      </div>
    </section>

    <ul class="comp-results" data-cmp-list></ul>
  </div></div>`;
  return page(c, { title: t('compTab'), path: '/owner/compressor', body });
});

owner.get('/owner/reviews', async (c) => {
  const v = view(c), { t, u } = v;
  const rows = await all<{
    id: number;
    order_id: number;
    order_pid: string;
    user_id: number | null;
    rating: number;
    comment: string;
    created_at: number;
    updated_at: number;
    name: string | null;
    avatar: string | null;
    verified_buyer: number | null;
    items: string | null;
  }>(
    `SELECT r.id, r.order_id, o.pid AS order_pid, r.user_id, r.rating, r.comment, r.created_at, r.updated_at,
            u.name, u.avatar, u.verified_buyer,
            string_agg(DISTINCT l.title, ', ') AS items
       FROM order_reviews r
       JOIN orders o ON o.id = r.order_id
       LEFT JOIN users u ON u.id = r.user_id
       LEFT JOIN order_lines l ON l.order_id = r.order_id
      GROUP BY r.id, o.pid, u.name, u.avatar, u.verified_buyer
      ORDER BY r.created_at DESC
      LIMIT 200`,
  );
  const avg = rows.length ? (rows.reduce((s, r) => s + r.rating, 0) / rows.length).toFixed(1) : '—';
  return page(c, {
    title: t('revTab'),
    path: '/owner/reviews',
    body: html`<div class="wrap">${tabs(c, '/owner/reviews')}<div class="cms-wrap">
      <div class="dash-page-head">
        <div>
          <h1>${t('revAdminHead')}</h1>
          <p class="soft">${t('revAdminNote')}</p>
        </div>
        <span class="rev-count-pill">${rows.length ? `${avg} ★ · ${t(rows.length === 1 ? 'revCountOne' : 'revCountMany', { n: rows.length })}` : t('revCountMany', { n: 0 })}</span>
      </div>
      <section class="cms-card">
        ${rows.length ? html`<ul class="rev-list adm-rev-list">${rows.map((r) => html`<li class="rev-card">
          <div class="rev-head">
            ${r.avatar ? html`<img class="rev-av" src="/avatar/${r.avatar}" width="40" height="40" alt="" loading="lazy">` : html`<span class="rev-av is-init" aria-hidden="true">${[(r.name || 'U').trim()][0]?.[0]?.toUpperCase() || 'U'}</span>`}
            <div class="rev-meta">
              <div class="rev-name-row"><b>${r.name || t('revBuyer')}</b>${r.verified_buyer ? verifiedBadge(t('verBuyerBadge')) : ''}</div>
              <small><a href="${u(`/order/${r.order_pid}`)}">${t('orderNo', { n: r.order_id })}</a>${r.items ? ` · ${r.items}` : ''} · ${ago(v.lang, r.created_at)}${r.updated_at > 0 ? html` · <span class="rev-edited">${t('revEdited')}</span>` : ''}</small>
            </div>
            <div class="t-stars is-static rev-card-stars" aria-label="${r.rating} / 5">${[1, 2, 3, 4, 5].map((n) => html`<span class="t-star${n <= r.rating ? ' is-on' : ''}">${icon('star')}</span>`)}</div>
          </div>
          ${r.comment ? html`<p class="rev-comment">${r.comment}</p>` : ''}
          <div class="rev-actions">
            <details class="rev-edit-fold">
              <summary class="cms-edit-pill">${icon('sliders')}<span>${t('revEdit')}</span></summary>
              <form method="post" action="${u(`/review/${r.id}/edit`)}" class="stack rev-edit-form">
                <input type="hidden" name="next" value="/owner/reviews">
                <div class="t-stars" data-stars role="radiogroup" aria-label="${t('revEdit')}">
                  ${[1, 2, 3, 4, 5].map((n) => html`<label class="t-star${n <= r.rating ? ' is-on' : ''}" data-star="${n}"><input type="radio" name="rating" value="${n}" ${n === r.rating ? 'checked' : ''} required>${icon('star')}<span class="sr">${n}</span></label>`)}
                </div>
                ${field(v, { id: `ar${r.id}-c`, name: 'comment', label: t('revComment'), value: r.comment, area: true, attrs: 'maxlength="500" rows="3"' })}
                <button class="btn main">${t('saveChanges')}</button>
              </form>
            </details>
            <form method="post" action="${u(`/review/${r.id}/delete`)}" data-confirm="${t('revDeleteConfirm')}">
              <input type="hidden" name="next" value="/owner/reviews">
              <button type="submit" class="btn rev-del-btn">${icon('trash')}<span>${t('revDelete')}</span></button>
            </form>
          </div>
        </li>`)}</ul>` : html`<div class="rev-empty"><span class="rev-empty-ico" aria-hidden="true">${icon('star')}</span><p>${t('revEmpty')}</p></div>`}
      </section>
    </div></div>`,
  });
});

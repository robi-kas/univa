/** The merchants' own portal. Any signed-in customer can apply; once the shop approves, they manage their own products here and nothing else. */
import { Hono } from 'hono';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { checkPassword, me, needAccount, phoneNumber } from '../auth.ts';
import { PROVIDERS, providerInfo, type ProviderId } from '../banks.ts';
import { logAudit } from '../cms.ts';
import type { C, Env } from '../context.ts';
import { all, one, run } from '../db.ts';
import { ago, money, sizeName, type Key } from '../i18n.ts';
import { DEFAULT_COMMISSION_BP, merchantOf, shopSlug, type Merchant } from '../merchants.ts';
import { balanceOf, commissionOf, pendingOf } from '../money.ts';
import { dropFiles, photosOf } from '../photos.ts';
import { MIN, limit } from '../security.ts';
import { anyItem, itemsOfMerchant, oneLine, sizesOf, slugOf, stockOf, str, type Item } from '../shop.ts';
import { field, icon, localPhone, page, view } from '../views/layout.ts';
import { portalNav, type PortalItem } from '../views/portal.ts';
import { readPin } from '../geo.ts';
import { FOOD, isOpen, kitchenStep, validHm } from '../food.ts';
import { itemForm, saveItem, type ItemMode } from './owner.ts';

export const seller = new Hono<Env>();
seller.use('/seller', needAccount);
seller.use('/seller/*', needAccount);
seller.use('/seller/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') limit(`seller-write:${me(c).id}`, 60, MIN);
  return next();
});


/** The portal's frame (shared with the rider portal): the merchant's pages once approved, otherwise just the status page. */
function nav(c: C, on: string, m?: Merchant) {
  const items: PortalItem[] = m?.status === 'approved'
    ? [{ p: '/seller', k: 'dashTab', ico: 'dashboard' }, { p: '/seller/orders', k: 'sellerOrders', ico: 'box' }, { p: '/seller/items', k: 'sellerProducts', ico: 'shirt' }, { p: '/seller/earnings', k: 'sellerEarnings', ico: 'card' }, { p: '/seller/profile', k: 'sellerProfile', ico: 'store' }]
    : [{ p: '/seller', k: 'sellerHome', ico: 'store' }];
  return portalNav(c, { on, items, home: '/seller', title: 'sellerHome', group: m?.shop_name, role: 'sellerRole' });
}

/** The merchant behind this request, only when approved: everything that touches products needs that. */
async function approved(c: C) {
  const m = await merchantOf(me(c).id);
  if (!m || m.status !== 'approved') throw new HTTPException(404);
  return m;
}
/** A product of this merchant, or nothing at all: other people's products look like they do not exist. */
async function ownItem(c: C, m: Merchant) {
  const i = await anyItem(c.req.param('pid') ?? '');
  if (!i || i.merchant_id !== m.id) throw new HTTPException(404);
  return i;
}
const modeFor = (m: Merchant): ItemMode => ({ base: '/seller/items', nav: (c) => nav(c, '/seller/items', m), merchantId: m.id });

type Apply = { shop_name: string; phone: string; city: string; address: string; about: string };
function readApply(f: FormData) {
  const v: Apply = { shop_name: oneLine(str(f, 'shop_name', 80)), phone: str(f, 'phone', 30).trim(), city: oneLine(str(f, 'city', 60)), address: oneLine(str(f, 'address', 200)), about: oneLine(str(f, 'about', 600)) };
  const e: Record<string, string> = {};
  if (v.shop_name.length < 2 || v.shop_name.length > 60) e.shop_name = 'errShopName';
  if (!phoneNumber(v.phone)) e.phone = 'errPhone';
  if (v.city.length < 2 || v.city.length > 40) e.city = 'errCityShop';
  if (v.address.length < 4) e.address = 'errAddress';
  return { v, e };
}
const shopFields = (c: C, v: Partial<Apply>, e: Record<string, string>) => {
  const vv = view(c), { t } = vv;
  return html`<div class="cms-cols-2">
    ${field(vv, { name: 'shop_name', label: t('sellerShopName'), value: v.shop_name, error: e.shop_name, required: true, attrs: 'maxlength="60"' })}
    ${field(vv, { name: 'phone', label: t('sellerShopPhone'), type: 'tel', value: v.phone, error: e.phone, required: true, attrs: 'maxlength="20" inputmode="tel"' })}
    ${field(vv, { name: 'city', label: t('addrCity'), value: v.city, error: e.city, required: true, attrs: 'maxlength="40"' })}
    ${field(vv, { name: 'address', label: t('sellerShopAddress'), value: v.address, error: e.address, required: true, attrs: 'maxlength="200"' })}
  </div>
  ${field(vv, { name: 'about', label: t('sellerAbout'), value: v.about, hint: t('sellerAboutHint'), area: true, attrs: 'maxlength="600"' })}`;
};

function applyPage(c: C, m: Merchant | undefined, v: Partial<Apply>, e: Record<string, string> = {}) {
  const vv = view(c), { t, u } = vv;
  return page(c, { title: t('sellerApply'), path: '/seller', body: html`<div class="wrap">${nav(c, '/seller', m)}
    <div class="dash-page-head"><div><h1>${t('sellerApply')}</h1><p class="soft">${t('sellerApplySub')}</p></div></div>
    ${m?.status === 'rejected' ? html`<p class="alert" role="alert">${t('sellerWasRejected', { n: m.admin_note || '—' })}</p>` : ''}
    <section class="cms-card cb-seller-card"><form method="post" action="${u('/seller/apply')}" class="stack">
      ${shopFields(c, v, e)}
      ${field(vv, { name: 'kind', label: t('sellerKind'), value: m?.kind ?? 'shop', options: [['shop', t('sellerKindShop')], ['restaurant', t('sellerKindFood')]] })}
      <label class="cb-agree"><input type="checkbox" name="rights" value="1" required${e.rights ? ' aria-invalid="true"' : ''}><span>${t('sellerRights')}</span></label>
      ${e.rights ? html`<p class="err">${t('errRights')}</p>` : ''}
      <button class="btn main">${icon('store')}<span>${t('sellerApplyBtn')}</span></button>
    </form></section>
  </div>` }, Object.keys(e).length ? 400 : 200);
}

seller.get('/seller', async (c) => {
  const v = view(c), { t, u } = v, who = me(c);
  if (who.role === 'staff') return page(c, { title: t('sellerHome'), path: '/seller', body: html`<div class="wrap narrow"><h1>${t('sellerHome')}</h1><p class="soft">${t('sellerNotStaff')}</p></div>` });
  const m = await merchantOf(who.id);
  if (!m || m.status === 'rejected') return applyPage(c, m, m ? m : { phone: localPhone(who.phone) });
  if (m.status !== 'approved') {
    return page(c, { title: t('sellerHome'), path: '/seller', body: html`<div class="wrap">${nav(c, '/seller', m)}
      <section class="cms-card cb-seller-card cb-seller-wait">
        <span class="adm-create-ico">${icon(m.status === 'pending' ? 'clock' : 'shield')}</span>
        <div><h1>${t(m.status === 'pending' ? 'sellerPending' : 'sellerSuspended')}</h1><p class="soft">${t(m.status === 'pending' ? 'sellerPendingSub' : 'sellerSuspendedSub')}</p>
        ${m.status === 'suspended' && m.admin_note ? html`<p class="soft">${t('merchNote')}: ${m.admin_note}</p>` : ''}</div>
      </section></div>` });
  }
  const items = await itemsOfMerchant(m.id);
  const live = items.filter((i) => !i.hidden && !i.review).length, waiting = items.filter((i) => i.review === 'pending').length, rejected = items.filter((i) => i.review === 'rejected').length;
  const tile = (tone: string, k: Key, n: number) => html`<article class="cb-tile cb-${tone} cb-in"><h2 class="cb-tile-h">${t(k)}</h2><p class="cb-fig" data-cb-count="${n}">${n}</p></article>`;
  return page(c, { title: t('sellerHome'), path: '/seller', body: html`<div class="wrap cb-dash">${nav(c, '/seller', m)}
    <div class="cb-head"><h1 class="cb-rise" data-cb-rise>${m.shop_name}</h1><a class="btn main" href="${u('/seller/items/new')}">${icon('plus')}<span>${t('addItem')}</span></a>
      ${m.kind === 'restaurant' ? html`<form method="post" action="${u('/seller/busy')}"><button class="btn${m.busy ? ' main' : ''}">${t(m.busy ? 'sellerOpenAgain' : 'sellerGoBusy')}</button></form><span class="cb-live${isOpen(m) ? '' : ' is-calm'}"><span class="cb-ping" aria-hidden="true"></span>${t(isOpen(m) ? 'foodOpen' : m.busy ? 'foodBusy' : 'foodClosedNow')}</span>` : ''}</div>
    <section class="cb-kpis">${tile('sky', 'sellerAll', items.length)}${tile('mint', 'merchLive', live)}${tile('lemon', 'revWaiting', waiting)}${tile('coral', 'revRejected', rejected)}</section>
    <section class="cms-card"><div class="section-heading"><h2>${t('sellerNeedsYou')}</h2><a class="text-link" href="${u('/seller/items')}">${t('sellerProducts')} ${icon('arrow')}</a></div>
      ${rejected || waiting ? html`<ul class="lines">${items.filter((i) => i.review).slice(0, 8).map((i) => html`<li><a href="${u(`/seller/items/${i.pid}`)}">${i.title}</a><b class="${i.review === 'rejected' ? 'err' : ''}">${t(i.review === 'pending' ? 'revWaitingOne' : 'revRejected')}</b></li>`)}</ul>` : html`<p class="soft">${t('sellerAllGood')}</p>`}
    </section>
    <section class="cms-card"><div class="section-heading"><h2>${t('sellerEarnings')}</h2><a class="text-link" href="${u('/seller/earnings')}">${t('sellerEarnings')} ${icon('arrow')}</a></div>
      <ul class="lines"><li><span>${t('payOwedOne')}</span><b>${money(v.lang, await balanceOf(m.id))}</b></li><li><span>${t('payPendingOne')}</span><b>${money(v.lang, await pendingOf(m.id))}</b></li></ul>
    </section>
  </div>` });
});

seller.post('/seller/apply', async (c) => {
  const who = me(c);
  if (who.role === 'staff') throw new HTTPException(404); // the shop's own people do not sell through the portal
  limit(`seller-apply:${who.id}`, 5, 60 * MIN);
  const f = await c.req.formData(), { v, e } = readApply(f), m = await merchantOf(who.id);
  if (str(f, 'rights', 2) !== '1') e.rights = 'errRights';
  if (m && m.status !== 'rejected') return c.redirect(view(c).u('/seller'), 303);
  if (Object.keys(e).length) return applyPage(c, m, v, e);
  const phone = phoneNumber(v.phone)!;
  const kind = str(f, 'kind', 12) === 'restaurant' ? 'restaurant' : 'shop';
  if (m) await run("UPDATE merchants SET shop_name = ?, phone = ?, city = ?, address = ?, about = ?, kind = ?, status = 'pending', admin_note = '', decided_at = 0 WHERE id = ?", v.shop_name, phone, v.city, v.address, v.about, kind, m.id);
  else await run('INSERT INTO merchants (user_id, shop_name, slug, phone, city, address, about, kind, commission_bp, created_at) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT (user_id) DO NOTHING', who.id, v.shop_name, shopSlug(v.shop_name), phone, v.city, v.address, v.about, kind, DEFAULT_COMMISSION_BP, Date.now());
  await logAudit(c, 'merchant.apply', `user:${who.id}`, v.shop_name);
  return c.redirect(view(c).u('/seller?ok=sellerApplied'), 303);
});

seller.get('/seller/items', async (c) => {
  const m = await approved(c), v = view(c), { t, u } = v, items = await itemsOfMerchant(m.id);
  const state = (i: (typeof items)[number]) => i.review === 'pending' ? ['new', 'revWaitingOne'] : i.review === 'rejected' ? ['cancelled', 'revRejected'] : i.hidden ? ['cancelled', 'hidden'] : i.sizes ? ['confirmed', 'live'] : ['cancelled', 'soldOut'];
  return page(c, { title: t('sellerProducts'), path: '/seller/items', body: html`<div class="wrap">${nav(c, '/seller/items', m)}
    <div class="section-heading"><h1>${t('sellerProducts')}</h1><div class="acts"><a class="btn main" href="${u('/seller/items/new')}">${icon('plus')}<span>${t('addItem')}</span></a></div></div>
    <p class="soft">${t('sellerReviewNote')}</p>
    ${items.length ? html`<ul class="mine">${items.map((i) => { const [cls, k] = state(i); return html`<li>${i.photo ? html`<img src="/photo/${i.photo}-p.webp" width="96" height="120" alt="" loading="lazy">` : html`<span class="ph"></span>`}<div>
      <h2>${i.hidden ? i.title : html`<a href="${u('/item/' + slugOf(i))}">${i.title}</a>`}</h2>
      <p class="meta"><span class="st ${cls}">${t(k as Key)}</span><span>${money(v.lang, i.price)}</span><span>${sizesOf(i).map((s) => sizeName(v.lang, s)).join(', ')}</span><span>${ago(v.lang, i.updated_at)}</span></p>
      ${i.review === 'rejected' && i.review_note ? html`<p class="err">${i.review_note}</p>` : ''}</div>
      <div class="acts"><a class="btn" href="${u(`/seller/items/${i.pid}`)}">${t('edit')}</a>
        ${!i.review ? html`<form method="post" action="${u(`/seller/items/${i.pid}/${i.hidden ? 'show' : 'hide'}`)}"><button class="btn">${t(i.hidden ? 'show' : 'hide')}</button></form>` : ''}
        <form method="post" action="${u(`/seller/items/${i.pid}/delete`)}" data-confirm="${t('del')}: ${i.title}"><button class="btn danger">${t('del')}</button></form></div></li>`; })}</ul>` : html`<p class="empty">${t('sellerNoProducts')}</p>`}
  </div>` });
});
seller.get('/seller/items/new', async (c) => { const m = await approved(c); return itemForm(c, { category: m.kind === 'restaurant' ? FOOD : c.req.query('category') }, {}, undefined, modeFor(m)); });
/** Restaurants sell menu items only, shops never do: the category is checked before anything is saved. */
const rightCategory = async (c: C, m: Merchant) => ((await c.req.formData()).get('category') === FOOD) === (m.kind === 'restaurant');
seller.post('/seller/items/new', async (c) => { const m = await approved(c); if (!(await rightCategory(c, m))) throw new HTTPException(400); return saveItem(c, undefined, modeFor(m)); });
/** Restaurants switch "busy" on and off in one tap: while busy, nobody can order from them. */
seller.post('/seller/busy', async (c) => {
  const m = await approved(c);
  if (m.kind !== 'restaurant') throw new HTTPException(404);
  await run('UPDATE merchants SET busy = ? WHERE id = ?', m.busy ? 0 : 1, m.id);
  await logAudit(c, m.busy ? 'seller.open' : 'seller.busy', `merchant:${m.id}`, m.shop_name);
  return c.redirect(view(c).u('/seller?ok=changed'), 303);
});
seller.get('/seller/items/:pid', async (c) => {
  const m = await approved(c), i: Item = await ownItem(c, m);
  return itemForm(c, { ...i, optionLabel: i.option_label, stock: await stockOf(i.id) }, {}, i, modeFor(m));
});
seller.post('/seller/items/:pid', async (c) => { const m = await approved(c); if (!(await rightCategory(c, m))) throw new HTTPException(400); return saveItem(c, await ownItem(c, m), modeFor(m)); });
seller.post('/seller/items/:pid/:act{hide|show|delete}', async (c) => {
  const m = await approved(c), i = await ownItem(c, m), act = c.req.param('act');
  if (act === 'delete') {
    const files = (await photosOf(i.id)).map((p) => p.id);
    await run('DELETE FROM items WHERE id = ? AND merchant_id = ?', i.id, m.id);
    await dropFiles(files);
  } else if (act === 'show' && i.review) return c.redirect(view(c).u('/seller/items?ok=revNotLive'), 303); // only reviewed products go on show
  else await run('UPDATE items SET hidden = ?, updated_at = ? WHERE id = ? AND merchant_id = ?', act === 'hide' ? 1 : 0, Date.now(), i.id, m.id);
  await logAudit(c, `seller.item_${act}`, `item:${i.pid}`, `${m.shop_name}: ${i.title}`);
  return c.redirect(view(c).u(`/seller/items?ok=${act === 'delete' ? 'deleted' : 'changed'}`), 303);
});

function profilePage(c: C, m: Merchant, v: Partial<Apply & { payout_provider: string; payout_name: string; payout_account: string; lat: string; lng: string; delivery_km: string; open_from: string; open_to: string; prep_min: string }>, e: Record<string, string> = {}) {
  const vv = view(c), { t, u } = vv;
  return page(c, { title: t('sellerProfile'), path: '/seller/profile', map: true, body: html`<div class="wrap">${nav(c, '/seller/profile', m)}
    <div class="dash-page-head"><div><h1>${t('sellerProfile')}</h1><p class="soft">${t('sellerProfileSub', { n: (m.commission_bp / 100).toString() })}</p></div></div>
    <section class="cms-card cb-seller-card"><form method="post" action="${u('/seller/profile')}" class="stack">
      ${shopFields(c, v, e)}
      <h2>${t('sellerWhere')}</h2><p class="soft">${t('sellerWhereSub')}</p>
      <input type="hidden" id="sp-lat" name="lat" value="${v.lat ?? ''}"><input type="hidden" id="sp-lng" name="lng" value="${v.lng ?? ''}">
      <div class="cb-map" data-map-pick data-lat="sp-lat" data-lng="sp-lng" data-done="${t('pinDone')}" data-outside="${t('pinOutside')}" data-finding="${t('pinFinding')}" data-denied="${t('pinDenied')}" role="application" aria-label="${t('sellerWhere')}"></div>
      <div class="co-pin-acts"><button type="button" class="btn" data-map-locate>${icon('pin')}<span>${t('pinLocate')}</span></button><span class="soft" data-map-status aria-live="polite"></span></div>
      ${field(vv, { name: 'delivery_km', label: t('sellerRadius'), value: v.delivery_km, error: e.delivery_km, hint: t('sellerRadiusHint'), attrs: 'inputmode="numeric" maxlength="3"' })}
      ${m.kind === 'restaurant' ? html`<h2>${t('sellerHours')}</h2><div class="cms-cols-2">
        ${field(vv, { name: 'open_from', label: t('sellerOpenFrom'), value: v.open_from, error: e.hours, hint: t('sellerHoursHint'), attrs: 'maxlength="5" placeholder="08:00" pattern="[0-2][0-9]:[0-5][0-9]"' })}
        ${field(vv, { name: 'open_to', label: t('sellerOpenTo'), value: v.open_to, attrs: 'maxlength="5" placeholder="22:00" pattern="[0-2][0-9]:[0-5][0-9]"' })}
        ${field(vv, { name: 'prep_min', label: t('sellerPrep'), value: v.prep_min, error: e.prep_min, attrs: 'inputmode="numeric" maxlength="3"' })}
      </div>` : ''}
      <h2>${t('sellerPayout')}</h2><p class="soft">${t('sellerPayoutSub')}</p>
      <div class="cms-cols-2">
        ${field(vv, { name: 'payout_provider', label: t('sellerPayoutBank'), value: v.payout_provider, error: e.payout_provider, options: [['', '—'], ...PROVIDERS.map((p) => [p.id, p.name] as [string, string])] })}
        ${field(vv, { name: 'payout_name', label: t('sellerPayoutName'), value: v.payout_name, error: e.payout_name, attrs: 'maxlength="60"' })}
        ${field(vv, { name: 'payout_account', label: t('sellerPayoutAccount'), value: v.payout_account, error: e.payout_account, attrs: 'maxlength="30" inputmode="numeric" autocomplete="off"' })}
        ${field(vv, { name: 'confirm', label: t('sellerConfirmPw'), type: 'password', error: e.confirm, hint: t('sellerConfirmPwHint'), attrs: 'maxlength="200" autocomplete="current-password"' })}
      </div>
      <button class="btn main">${t('saveChanges')}</button>
    </form></section>
  </div>` }, Object.keys(e).length ? 400 : 200);
}
seller.get('/seller/profile', async (c) => { const m = await approved(c); return profilePage(c, m, { ...m, phone: localPhone(m.phone), lat: m.lat == null ? '' : String(m.lat), lng: m.lng == null ? '' : String(m.lng), delivery_km: String(m.delivery_km), open_from: m.open_from, open_to: m.open_to, prep_min: String(m.prep_min) }); });
seller.post('/seller/profile', async (c) => {
  const m = await approved(c), f = await c.req.formData(), { v, e } = readApply(f), who = me(c);
  const pay = { payout_provider: str(f, 'payout_provider', 20), payout_name: oneLine(str(f, 'payout_name', 60)), payout_account: str(f, 'payout_account', 30).replace(/[\s-]/g, '') };
  if (pay.payout_provider && !providerInfo(pay.payout_provider as ProviderId)) e.payout_provider = 'errPayoutBank';
  if (pay.payout_provider && pay.payout_name.length < 2) e.payout_name = 'errPayName';
  if (pay.payout_provider && !/^[0-9A-Za-z+]{4,30}$/.test(pay.payout_account)) e.payout_account = 'errPayoutAccount';
  const pin = readPin(str(f, 'lat', 14), str(f, 'lng', 14)), radius = Math.round(Number(str(f, 'delivery_km', 4) || '10'));
  if (!Number.isFinite(radius) || radius < 1 || radius > 100) e.delivery_km = 'errRadius';
  // Restaurants: daily hours in Addis time (may run past midnight) and the usual preparation time.
  const hours = { from: str(f, 'open_from', 5) || m.open_from, to: str(f, 'open_to', 5) || m.open_to, prep: Math.round(Number(str(f, 'prep_min', 4) || String(m.prep_min))) };
  if (m.kind === 'restaurant' && (!validHm(hours.from) || !validHm(hours.to) || hours.from === hours.to)) e.hours = 'errHours';
  if (m.kind === 'restaurant' && (!Number.isFinite(hours.prep) || hours.prep < 5 || hours.prep > 120)) e.prep_min = 'errPrep';
  // Where the money goes is the one thing a thief would change: it needs the password again.
  const payChanged = pay.payout_provider !== m.payout_provider || pay.payout_name !== m.payout_name || pay.payout_account !== m.payout_account;
  if (payChanged) {
    limit(`confirm:${who.id}`, 8, 15 * MIN);
    if (!(await checkPassword(str(f, 'confirm', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', who.id))?.password))) e.confirm = 'errCurrent';
  }
  if (Object.keys(e).length) return profilePage(c, m, { ...v, ...pay, lat: str(f, 'lat', 14), lng: str(f, 'lng', 14), delivery_km: str(f, 'delivery_km', 4), open_from: hours.from, open_to: hours.to, prep_min: String(hours.prep) }, e);
  await run('UPDATE merchants SET shop_name = ?, phone = ?, city = ?, address = ?, about = ?, payout_provider = ?, payout_name = ?, payout_account = ?, lat = ?, lng = ?, delivery_km = ?, open_from = ?, open_to = ?, prep_min = ? WHERE id = ?',
    v.shop_name, phoneNumber(v.phone)!, v.city, v.address, v.about, pay.payout_provider, pay.payout_name, pay.payout_account, pin?.lat ?? null, pin?.lng ?? null, radius, hours.from, hours.to, m.kind === 'restaurant' ? hours.prep : m.prep_min, m.id);
  await logAudit(c, payChanged ? 'seller.payout' : 'seller.profile', `merchant:${m.id}`, payChanged ? `${pay.payout_provider} ••••${pay.payout_account.slice(-4)}` : v.shop_name);
  return c.redirect(view(c).u('/seller/profile?ok=changed'), 303);
});

/* ---------- Orders and earnings: a merchant sees their own lines, never the customer's details (UNIVA delivers) ---------- */
type SellerLine = { id: number; order_id: number; title: string; size: string; price: number; qty: number; commission_bp: number; ready_at: number; status: string; refunded_at: number; created_at: number; deliver_on: string; food: number; kitchen: string };
seller.get('/seller/orders', async (c) => {
  const m = await approved(c), v = view(c), { t, u } = v;
  const lines = await all<SellerLine>(
    `SELECT l.id, l.order_id, l.title, l.size, l.price, l.qty, l.commission_bp, l.ready_at, o.status, o.refunded_at, o.created_at, o.deliver_on, o.food, o.kitchen
     FROM order_lines l JOIN orders o ON o.id = l.order_id WHERE l.merchant_id = ? AND o.status IN ('confirmed', 'done', 'cancelled') AND (o.status <> 'cancelled' OR o.refunded_at > 0)
     ORDER BY (o.kitchen = 'waiting') DESC, (o.status = 'confirmed' AND l.ready_at = 0) DESC, o.created_at DESC LIMIT 200`, m.id);
  const state = (l: SellerLine): [string, Key] => l.refunded_at ? ['cancelled', 'refunded'] : l.food && l.status === 'confirmed' && l.kitchen ? [l.kitchen === 'rejected' ? 'cancelled' : 'new', `kit_${l.kitchen}` as Key] : l.status === 'done' ? ['confirmed', 'os_done'] : l.ready_at ? ['new', 'lineReady'] : ['new', 'linePrepare'];
  return page(c, { title: t('sellerOrders'), path: '/seller/orders', body: html`<div class="wrap">${nav(c, '/seller/orders', m)}
    <div class="dash-page-head"><div><h1>${t('sellerOrders')}</h1><p class="soft">${t('sellerOrdersSub')}</p></div></div>
    ${lines.length ? html`<ul class="u-list">${lines.map((l) => { const [cls, k] = state(l), gross = l.price * l.qty; return html`<li class="u-card cb-seller-line">
      <div class="u-card-top"><div>
        <b class="u-name-line">${t('orderNo', { n: l.order_id })} · ${l.qty}× ${l.title}</b>
        <p class="soft">${sizeName(v.lang, l.size)} · ${ago(v.lang, l.created_at)}${l.deliver_on ? ` · ${t('toDay')}: ${l.deliver_on}` : ''}</p>
        <span class="st ${cls}">${t(k)}</span>
      </div>
      <div class="u-stats"><span><b>${money(v.lang, gross)}</b> ${t('lineSale')}</span><span><b>${money(v.lang, gross - commissionOf(gross, l.commission_bp))}</b> ${t('lineYours')}</span></div></div>
      ${l.food && l.status === 'confirmed' && (l.kitchen === 'waiting' || l.kitchen === 'accepted') ? html`<div class="u-acts"><div class="u-acts-end">
        ${l.kitchen === 'waiting' ? html`<form method="post" action="${u(`/seller/kitchen/${l.order_id}/accept`)}"><button class="btn main">${t('kitAccept')}</button></form><form method="post" action="${u(`/seller/kitchen/${l.order_id}/reject`)}" data-confirm="${t('kitReject')}?"><button class="btn danger">${t('kitReject')}</button></form>`
          : html`<form method="post" action="${u(`/seller/kitchen/${l.order_id}/ready`)}"><button class="btn main">${t('kitReady')}</button></form>`}
      </div></div>` : ''}
      ${l.food ? '' : l.status === 'confirmed' && !l.ready_at && !l.refunded_at ? html`<form method="post" action="${u(`/seller/orders/${l.id}/ready`)}"><button class="btn main">${icon('check')}<span>${t('lineMarkReady')}</span></button></form>` : ''}
    </li>`; })}</ul>` : html`<p class="empty">${t('sellerNoOrders')}</p>`}
  </div>` });
});
seller.post('/seller/kitchen/:id{\\d+}/:act{accept|reject|ready}', async (c) => {
  const m = await approved(c), id = Number(c.req.param('id')), act = c.req.param('act') as 'accept' | 'reject' | 'ready';
  if (!(await kitchenStep(id, m.id, act))) throw new HTTPException(404);
  await logAudit(c, `kitchen.${act}`, `order:${id}`, m.shop_name);
  return c.redirect(view(c).u('/seller/orders?ok=changed'), 303);
});
seller.post('/seller/orders/:line{\\d+}/ready', async (c) => {
  const m = await approved(c), id = Number(c.req.param('line'));
  const r = await run("UPDATE order_lines l SET ready_at = ? FROM orders o WHERE l.id = ? AND l.merchant_id = ? AND o.id = l.order_id AND o.status = 'confirmed' AND l.ready_at = 0", Date.now(), id, m.id);
  if (!r.changes) throw new HTTPException(404);
  await logAudit(c, 'seller.line_ready', `line:${id}`, m.shop_name);
  return c.redirect(view(c).u('/seller/orders?ok=changed'), 303);
});
const KIND: Record<string, Key> = { sale: 'ledSale', commission: 'ledCommission', refund: 'ledRefund', refund_commission: 'ledRefundCommission', payout: 'ledPayout', adjust: 'ledAdjust' };
seller.get('/seller/earnings', async (c) => {
  const m = await approved(c), v = view(c), { t } = v;
  const [bal, pend, rows] = await Promise.all([balanceOf(m.id), pendingOf(m.id), all<{ kind: string; amount: number; order_id: number | null; note: string; created_at: number }>(
    'SELECT kind, amount, order_id, note, created_at FROM ledger WHERE merchant_id = ? ORDER BY id DESC LIMIT 200', m.id)]);
  const tile = (tone: string, k: Key, n: number) => html`<article class="cb-tile cb-${tone} cb-in"><h2 class="cb-tile-h">${t(k)}</h2><p class="cb-fig">${money(v.lang, n)}</p></article>`;
  return page(c, { title: t('sellerEarnings'), path: '/seller/earnings', body: html`<div class="wrap cb-dash">${nav(c, '/seller/earnings', m)}
    <div class="dash-page-head"><div><h1>${t('sellerEarnings')}</h1><p class="soft">${t('sellerEarningsSub', { n: (m.commission_bp / 100).toString() })}</p></div></div>
    <section class="cb-kpis cb-kpis-3">${tile('sky', 'payOwedOne', bal)}${tile('mint', 'payPendingOne', pend)}${tile('lemon', 'payPaidOne', Math.abs(rows.filter((r) => r.kind === 'payout').reduce((s2, r) => s2 + r.amount, 0)))}</section>
    <section class="cms-card"><h2>${t('ledHead')}</h2>
      ${rows.length ? html`<ul class="lines">${rows.map((r) => html`<li><span>${t(KIND[r.kind] ?? 'ledAdjust')}${r.order_id ? ` · ${t('orderNo', { n: r.order_id })}` : ''}${r.note ? html` <small class="soft">${r.note}</small>` : ''} <small class="soft">${ago(v.lang, r.created_at)}</small></span><b class="${r.amount < 0 ? 'cb-neg' : ''}">${r.amount < 0 ? '−' : '+'}${money(v.lang, Math.abs(r.amount))}</b></li>`)}</ul>` : html`<p class="soft">${t('ledNone')}</p>`}
    </section>
  </div>` });
});

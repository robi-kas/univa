/** The riders' portal: the deliveries given to them, the customer's details they need, and two buttons — picked up, delivered. */
import { Hono } from 'hono';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { me, needAccount } from '../auth.ts';
import { logAudit } from '../cms.ts';
import type { C, Env } from '../context.ts';
import { all, run } from '../db.ts';
import { ago, money, sizeName, type Key } from '../i18n.ts';
import { tellCustomers } from '../notify.ts';
import { linesOfAll, moveOrder, orderBy, type Order } from '../orders.ts';
import { riderOf, type Rider } from '../riders.ts';
import { riderBalanceOf } from '../money.ts';
import { MIN, limit } from '../security.ts';
import { icon, localPhone, page, view } from '../views/layout.ts';
import { portalNav } from '../views/portal.ts';
import { FRESH_MS, mapsTo } from '../geo.ts';

export const rider = new Hono<Env>();
rider.use('/rider', needAccount);
rider.use('/rider/*', needAccount);
rider.use('/rider/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') limit(`rider-write:${me(c).id}`, 60, MIN);
  return next();
});

/** Only rider accounts get in; anyone else sees a page that does not exist. */
async function self(c: C): Promise<Rider> {
  const who = me(c), r = who.role === 'rider' ? await riderOf(who.id) : undefined;
  if (!r || r.status === 'removed') throw new HTTPException(404);
  return r;
}
const nav = (c: C, on: string) => portalNav(c, { on, items: [{ p: '/rider', k: 'rdToday', ico: 'box' }, { p: '/rider/history', k: 'rdHistory', ico: 'clock' }], home: '/rider', title: 'rdHome', role: 'rdRole' });
const earned = (o: Pick<Order, 'delivery_fee' | 'rider_share_bp'>) => Math.round((o.delivery_fee * o.rider_share_bp) / 10_000);

rider.get('/rider', async (c) => {
  const r = await self(c), v = view(c), { t, u } = v;
  const orders = await all<Order>("SELECT * FROM orders WHERE rider_id = ? AND status = 'confirmed' ORDER BY picked_at = 0, deliver_on, assigned_at", r.id);
  const lines = await linesOfAll(orders.map((o) => o.id));
  return page(c, { title: t('rdToday'), path: '/rider', body: html`<div class="wrap">${nav(c, '/rider')}
    <div class="dash-page-head"><div><h1>${t('rdToday')}</h1><p class="soft">${t(r.status === 'paused' ? 'rdPausedNote' : 'rdTodaySub')}</p></div></div>
    <p class="cb-viewonly" role="note">${icon('pin')}<span>${r.last_seen_at > Date.now() - FRESH_MS ? t('rdLocLive', { n: ago(v.lang, r.last_seen_at) }) : t('rdLocHow')}</span></p>
    ${orders.length ? html`<ul class="u-list">${orders.map((o) => html`<li class="u-card cb-rd-card">
      <div class="u-card-top"><div>
        <b class="u-name-line">${t('orderNo', { n: o.id })} · ${o.name}</b>
        <span class="st ${o.picked_at ? 'confirmed' : 'new'}">${t(o.picked_at ? 'rdOnTheWay' : 'rdToPick')}</span>
        <p class="soft">${o.deliver_on ? `${t('toDay')}: ${o.deliver_on}${o.deliver_time ? `, ${o.deliver_time}` : ''} · ` : ''}${t('rdAssigned')} ${ago(v.lang, o.assigned_at)}</p>
      </div><div class="u-stats"><span><b>${money(v.lang, earned(o))}</b> ${t('rdYouEarn')}</span></div></div>
      <div class="ord-addr-box"><b>${t('toAddress')}</b><span>${o.address}</span></div>
      ${o.note ? html`<div class="ord-note-box"><b>${t('note')}</b><span>${o.note}</span></div>` : ''}
      <ul class="lines">${(lines.get(o.id) ?? []).map((l) => html`<li><span>${l.qty}× ${l.title} <small class="soft">${sizeName(v.lang, l.size)}</small></span></li>`)}</ul>
      <div class="u-acts"><div class="u-acts-end">
        <a class="btn" href="tel:${o.phone}">${icon('phone')}<span>${localPhone(o.phone)}</span></a>
        <a class="btn" href="${mapsTo(o)}" target="_blank" rel="noopener noreferrer">${icon('pin')}<span>${t('rdMaps')}</span></a>
        ${o.picked_at
          ? html`<form method="post" action="${u(`/rider/${o.pid}/delivered`)}" data-confirm="${t('rdDeliveredAsk', { n: o.id })}"><button class="btn main">${icon('check')}<span>${t('rdDelivered')}</span></button></form>`
          : html`<form method="post" action="${u(`/rider/${o.pid}/picked`)}"><button class="btn main">${icon('box')}<span>${t('rdPicked')}</span></button></form>`}
      </div></div>
    </li>`)}</ul>` : html`<p class="empty">${t('rdNone')}</p>`}
  </div>` });
});

rider.get('/rider/history', async (c) => {
  const r = await self(c), v = view(c), { t } = v;
  const done = await all<Order>("SELECT * FROM orders WHERE rider_id = ? AND status = 'done' ORDER BY delivered_at DESC LIMIT 100", r.id);
  const total = done.reduce((s, o) => s + earned(o), 0), balance = await riderBalanceOf(r.id);
  const paid = await all<{ amount: number; reference: string; created_at: number }>('SELECT amount, reference, created_at FROM rider_payouts WHERE rider_id = ? ORDER BY created_at DESC LIMIT 50', r.id);
  return page(c, { title: t('rdHistory'), path: '/rider/history', body: html`<div class="wrap cb-dash">${nav(c, '/rider/history')}
    <div class="dash-page-head"><div><h1>${t('rdHistory')}</h1><p class="soft">${t('rdHistorySub', { n: (r.share_bp / 100).toString() })}</p></div></div>
    <section class="cb-kpis cb-kpis-3">
      <article class="cb-tile cb-sky cb-in"><h2 class="cb-tile-h">${t('payOwedOne')}</h2><p class="cb-fig">${money(v.lang, balance)}</p></article>
      <article class="cb-tile cb-mint cb-in"><h2 class="cb-tile-h">${t('payPaidOne')}</h2><p class="cb-fig">${money(v.lang, paid.reduce((s2, p) => s2 + p.amount, 0))}</p></article>
      <article class="cb-tile cb-lemon cb-in"><h2 class="cb-tile-h">${t('rdHistory')}</h2><p class="cb-fig">${done.length}</p></article>
    </section>
    ${paid.length ? html`<section class="cms-card"><h2>${t('ledPayout')}</h2><ul class="lines">${paid.map((p) => html`<li><span>${p.reference} <small class="soft">${ago(v.lang, p.created_at)}</small></span><b>${money(v.lang, p.amount)}</b></li>`)}</ul></section>` : ''}
    <section class="cms-card"><div class="section-heading"><h2>${t('rdEarnedAll')}</h2><b>${money(v.lang, total)}</b></div>
      ${done.length ? html`<ul class="lines">${done.map((o) => html`<li><span>${t('orderNo', { n: o.id })} <small class="soft">${ago(v.lang, o.delivered_at || o.updated_at)}</small></span><b>${money(v.lang, earned(o))}</b></li>`)}</ul>` : html`<p class="soft">${t('rdNoneDone')}</p>`}
    </section>
  </div>` });
});

/** Only the rider it was given to, only while it is paid and not yet delivered. */
async function mine(c: C, r: Rider) {
  const o = await orderBy(c.req.param('pid') ?? '');
  if (!o || o.rider_id !== r.id || o.status !== 'confirmed') throw new HTTPException(404);
  return o;
}
rider.post('/rider/:pid/picked', async (c) => {
  const r = await self(c), o = await mine(c, r);
  if (!(await run('UPDATE orders SET picked_at = ?, updated_at = ? WHERE id = ? AND rider_id = ? AND picked_at = 0', Date.now(), Date.now(), o.id, r.id)).changes) return c.redirect(view(c).u('/rider?ok=stale'), 303);
  await logAudit(c, 'rider.picked', `order:${o.id}`);
  return c.redirect(view(c).u('/rider?ok=changed'), 303);
});
rider.post('/rider/:pid/delivered', async (c) => {
  const r = await self(c), o = await mine(c, r);
  if (!o.picked_at) return c.redirect(view(c).u('/rider?ok=rdPickFirst'), 303); // picked up first, then delivered
  const res = await moveOrder(o, 'confirmed', 'done');
  if (res !== 'ok') return c.redirect(view(c).u('/rider?ok=stale'), 303);
  await logAudit(c, 'rider.delivered', `order:${o.id}`);
  void tellCustomers();
  return c.redirect(view(c).u('/rider?ok=rdDoneOk'), 303);
});

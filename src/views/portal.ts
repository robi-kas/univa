/** The frame of the outside portals (/seller for merchants, /rider for riders): the admin rail, top bar, pill tabs and mobile dock. */
import { html } from 'hono/html';
import { me } from '../auth.ts';
import type { C } from '../context.ts';
import type { Key } from '../i18n.ts';
import { icon, view } from './layout.ts';

export type PortalItem = { p: string; k: Key; ico: string };
const initials = (s: string) => (s || 'U').trim().split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();

export function portalNav(c: C, o: { on: string; items: PortalItem[]; home: string; title: Key; group?: string; role: Key }) {
  const { t, u } = view(c), who = me(c), { on, items } = o;
  const active = items.find((x) => x.p === on);
  return html`<div class="cb-mesh" aria-hidden="true"><i></i><i></i><i></i></div>
  <div class="adm-mobile-bar">
    <button type="button" class="adm-burger" aria-label="${t('adminToggleSide')}" data-adm-open>${icon('menu')}</button>
    <a class="adm-mobile-title" href="${u(on)}">${active ? t(active.k) : t(o.title)}</a>
    <span class="adm-mobile-spacer"></span>
  </div>
  <header class="adm-topbar" aria-label="${t(o.title)}">
    <div class="adm-topbar-l">
      <button type="button" class="adm-top-icon" aria-label="${t('adminToggleSide')}" data-adm-collapse>${icon('panelLeft')}</button>
      <span class="adm-top-sep" aria-hidden="true"></span>
      <nav class="adm-crumb" aria-label="Breadcrumb"><a href="${u(o.home)}">${o.group ?? t(o.title)}</a><span class="adm-crumb-slash" aria-hidden="true">/</span><span aria-current="page">${active ? t(active.k) : t(o.title)}</span></nav>
    </div>
    <div class="adm-topbar-r">
      <a class="adm-top-store" href="${u('/')}" target="_blank" rel="noopener noreferrer">${icon('store')}<span>${t('sellerViewShop')}</span></a>
      <button type="button" class="adm-top-icon" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
      <a class="adm-top-user" href="${u('/account')}" title="${who.name}">${who.avatar ? html`<img src="/avatar/${who.avatar}" width="26" height="26" alt="">` : html`<span class="adm-top-av">${initials(who.name)}</span>`}</a>
    </div>
  </header>
  <div class="adm-backdrop" data-adm-close></div>
  <aside class="adm-side" aria-label="${t(o.title)}" data-adm-side>
    <div class="adm-side-head">
      <a class="adm-brand" href="${u(o.home)}"><span class="adm-brand-mark"><img src="/icon-192.png" width="28" height="28" alt=""></span><span class="adm-brand-txt"><b>UNIVA</b><small>${t(o.title)}</small></span></a>
      <button type="button" class="adm-close-btn" aria-label="${t('adminToggleSide')}" data-adm-close>${icon('x')}</button>
    </div>
    <nav class="adm-nav"><div class="adm-group">
      <span class="adm-grp-lbl">${o.group ?? t(o.title)}</span>
      ${items.map((it) => html`<a class="adm-link${it.p === on ? ' on' : ''}" href="${u(it.p)}" data-tip="${t(it.k)}" aria-label="${t(it.k)}"${it.p === on ? html` aria-current="page"` : ''}><span class="adm-ico">${icon(it.ico)}</span><span class="adm-lbl">${t(it.k)}</span></a>`)}
      <a class="adm-link" href="${u('/account')}" data-tip="${t('account')}" aria-label="${t('account')}"><span class="adm-ico">${icon('user')}</span><span class="adm-lbl">${t('account')}</span></a>
    </div></nav>
    <div class="adm-foot">
      <a class="adm-user" href="${u('/account')}">${who.avatar ? html`<img class="adm-av-img" src="/avatar/${who.avatar}" width="36" height="36" alt="">` : html`<span class="adm-av">${initials(who.name)}</span>`}<span class="adm-user-txt"><b>${who.name}</b><small>${t(o.role)}</small></span></a>
      <div class="adm-foot-acts">
        <button type="button" class="adm-theme-btn" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
        <form method="post" action="${u('/sign-out')}"><button type="submit" class="adm-signout" title="${t('signOut')}" aria-label="${t('signOut')}">${icon('logout')}</button></form>
      </div>
    </div>
  </aside>
  ${items.length > 1 ? html`<nav class="cb-tabs" aria-label="${t(o.title)}" data-cb-tabs><div class="cb-tabs-track">${items.map((it) => html`<a class="cb-tab${it.p === on ? ' on' : ''}" href="${u(it.p)}"${it.p === on ? html` aria-current="page"` : ''}>${t(it.k)}</a>`)}<span class="cb-tab-ink" aria-hidden="true"></span></div></nav>` : ''}
  <nav class="cb-dock" aria-label="${t(o.title)}">
    ${items.map((it) => html`<a class="cb-dock-btn${it.p === on ? ' on' : ''}" href="${u(it.p)}" aria-label="${t(it.k)}"${it.p === on ? html` aria-current="page"` : ''}>${icon(it.ico)}</a>`)}
    <span class="cb-dock-sep" aria-hidden="true"></span>
    <button type="button" class="cb-dock-btn" data-adm-open aria-label="${t('cbOpenMenu')}">${icon('menu')}</button>
    <button type="button" class="cb-dock-btn" data-theme-toggle aria-label="${t('themeLabel')}"><span class="ico-moon">${icon('moon')}</span><span class="ico-sun">${icon('sun')}</span></button>
  </nav>`;
}

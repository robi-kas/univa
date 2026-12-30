import { html } from 'hono/html';
import { ALL_SIZES, CATEGORIES, CONDITIONS, cat } from '../catalog.ts';
import type { BagLine } from '../bag.ts';
import { config } from '../config.ts';
import { itemCount, money, num, pick, sizeName, type Key } from '../i18n.ts';
import { categoryCounts, categoryPhotos, counts, sizesOf, slugOf, sortKeys, type Card, type Filters } from '../shop.ts';
import { icon, type V } from './layout.ts';

export function card(v: V, i: Card, saved: string[], eager = false, h2 = false, quickAdd = true, bag: BagLine[] = []) {
  const k = cat(i.category), on = saved.includes(i.pid), sizes = sizesOf(i);
  const title = html`<a href="${v.u('/item/' + slugOf(i))}">${i.title}</a>`;
  const inBag = bag.filter((b) => b.pid === i.pid).reduce((n, b) => n + b.qty, 0);
  const firstIdx = sizes.length ? k!.sizes.indexOf(sizes[0]!) : 0;
  return html`<li class="listing-card"><div class="listing-photo-wrap">${i.photo
    ? html`<img class="listing-glow" src="/photo/${i.photo}-p.webp" alt="" aria-hidden="true" loading="lazy" decoding="async"><div class="listing-photo-frame"><img class="listing-photo" src="/photo/${i.photo}-p.webp" alt="" width="480" height="600" ${eager ? 'fetchpriority=high' : 'loading=lazy'} decoding="async"></div>`
    : html`<div class="listing-photo-frame"><span class="no-photo">${icon(k?.icon ?? 'shirt')}</span></div>`}
    ${i.fasting ? html`<span class="listing-badge is-fast">${v.t('fastingBadge')}</span>` : ''}
    ${!sizes.length || i.demo ? html`<span class="listing-badge">${v.t(sizes.length ? 'sample' : 'soldOut')}</span>` : (i.stock_total && i.stock_total > 0 && i.stock_total <= 3 ? html`<span class="listing-badge is-low">${v.t('lowStockBadge', { n: i.stock_total })}</span>` : '')}</div>
  <div class="listing-info">${h2 ? html`<h2>${title}</h2>` : html`<h3>${title}</h3>`}
    <p class="listing-price">${money(v.lang, i.price)}</p>
    <p class="listing-meta">${i.category === 'food'
      ? (sizes.length ? sizes.map((s) => sizeName(v.lang, s)).join(', ') : v.t('soldOut'))
      : html`${pick(v.lang, CONDITIONS[i.condition]!)}, ${sizes.length ? html`${sizes.join() === 'One size' ? '' : `${v.t('size').toLowerCase()} `}${sizes.map((s) => sizeName(v.lang, s)).join(', ')}` : v.t('soldOut')}`}</p>
    ${quickAdd && sizes.length ? html`<form class="card-add" method="post" action="${v.u('/bag')}" data-quick-add data-added="${v.t('addedShort')}" data-soldout="${v.t('soldOut')}" data-full="${v.t('bagFull')}"><input type="hidden" name="pid" value="${i.pid}">${sizes.length > 1
      ? html`<select name="size" aria-label="${v.t('size')}: ${i.title}">${sizes.map((s) => html`<option value="${k!.sizes.indexOf(s)}">${sizeName(v.lang, s)}</option>`)}</select>`
      : html`<input type="hidden" name="size" value="${firstIdx}">`}<button class="add-btn" type="submit">${icon('handbag')}<span class="add-lbl">${v.t('addBag')}</span>${inBag ? html`<b class="btn-qty">${inBag}</b>` : ''}</button></form>` : ''}</div>
  <form method="post" action="${v.u(`/saved/${i.pid}`)}" data-save><button class="save-button ${on ? 'is-saved' : ''}" aria-label="${v.t(on ? 'unsaveX' : 'saveX', { x: i.title })}" aria-pressed="${on ? 'true' : 'false'}">${icon('heart')}</button></form></li>`;
}
/** Displays product cards with one-tap animated Add to bag. */
export const grid = (v: V, items: Card[], saved: string[], eager = 0, h2 = false, quickAdd = true, bag: BagLine[] = []) =>
  html`<ul class="listing-grid" data-part>${items.map((a, n) => card(v, a, saved, n < eager, h2, quickAdd, bag))}</ul>`;

export const searchBar = (v: V, o: { value?: string; category?: string; label: string }) => {
  const activeCat = o.category ? cat(o.category) : undefined;
  const droplets = CATEGORIES.slice(0, 4);
  return html`<div class="gsearch" data-gsearch data-endpoint="${v.u('/search/live')}" data-empty="${v.t('emptyTitle')}" data-all="${v.t('allItems')}" data-seeall="${v.t('seeAll')}" data-layer="${activeCat?.slug ?? ''}" data-layer-label="${activeCat ? pick(v.lang, activeCat.name) : ''}">
  <form class="search-bar gsearch-form" action="${v.u('/shop')}" role="search" autocomplete="off">
    <span class="gsearch-ico" aria-hidden="true">${icon('search')}</span>
    <span class="gsearch-layer-slot" data-gs-layer-slot>${activeCat ? html`<button type="button" class="gsearch-active-chip" data-gs-clear-layer aria-label="${v.t('remove')}: ${pick(v.lang, activeCat.name)}"><span>${pick(v.lang, activeCat.name)}</span>${icon('x')}</button>` : ''}</span>
    <label class="sr" for="q">${o.label}</label>
    <input id="q" name="q" type="search" maxlength="80" placeholder="${o.label}" value="${o.value ?? ''}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="gsearch-results">
    <input type="hidden" name="category" value="${activeCat?.slug ?? ''}" data-gs-cat-input>
    <button type="submit" class="gsearch-submit">${v.t('search')}</button>
  </form>
  <div class="gsearch-droplets" data-gs-droplets aria-label="${v.t('categories')}">
    ${droplets.map((k) => html`<button type="button" class="gsearch-drop" data-gs-drop="${k.slug}" data-label="${pick(v.lang, k.name)}" title="${pick(v.lang, k.name)}" aria-label="${pick(v.lang, k.name)}" tabindex="-1">${icon(k.icon)}</button>`)}
  </div>
  <div id="gsearch-results" class="gsearch-tray" role="listbox" hidden data-gs-tray>
    <div class="gsearch-chips" data-gs-chips></div>
    <div class="gsearch-items" data-gs-items></div>
    <a class="gsearch-more" href="${v.u('/shop')}" hidden data-gs-more>${v.t('seeAll')} ${icon('arrow')}</a>
  </div>
</div>`;
};

export function filterQuery(f: Filters, page = 1): string {
  const q = new URLSearchParams();
  for (const k of ['q', 'size', 'condition', 'min', 'max'] as const) if (f[k] !== undefined) q.set(k, String(f[k]));
  if (f.sort !== 'new') q.set('sort', f.sort);
  if (page > 1) q.set('page', String(page));
  return q.size ? `?${q}` : '';
}

export async function listing(v: V, o: { f: Filters; items: Card[]; total: number; heading: string; base: string; crumbs: unknown; saved: string[]; bag?: BagLine[] }) {
  const { t, u } = v, { f, total } = o, c = f.category ? cat(f.category) : undefined, pages = Math.ceil(total / config.pageSize);
  const [sizeTally, condTally, catN, catP] = await Promise.all([counts(f, 'size'), counts(f, 'condition'), categoryCounts(), categoryPhotos()]);
  const tally = { size: sizeTally, condition: condTally };
  const allCount = Object.values(catN).reduce((a, b) => a + b, 0);
  const select = (key: 'size' | 'condition', opts: [string, string][]) => {
    const n = tally[key], live = opts.filter(([k]) => n[k] || k === f[key]);
    return live.length ? html`<div class="field"><label for="x-${key}">${t(key)}</label><select id="x-${key}" name="${key}"><option value="">${t('any')}</option>${live.map(([k, name]) => html`<option value="${k}" ${k === f[key] ? 'selected' : ''}>${name} (${num(n[k] ?? 0)})</option>`)}</select></div>` : '';
  };
  const bound = (name: 'min' | 'max', label: string) => html`<label><span class="sr">${label}</span><input name="${name}" inputmode="numeric" pattern="[0-9]*" placeholder="${label}" value="${f[name] ?? ''}"></label>`;

  // Removable active-filter pills (100% pure links — zero JS required).
  const active: { label: string; href: string }[] = [];
  if (f.q) active.push({ label: `“${f.q}”`, href: u(o.base) + filterQuery({ ...f, q: undefined }) });
  if (f.size) active.push({ label: `${t('size')}: ${sizeName(v.lang, f.size)}`, href: u(o.base) + filterQuery({ ...f, size: undefined }) });
  if (f.condition) active.push({ label: `${pick(v.lang, CONDITIONS[f.condition]!)}`, href: u(o.base) + filterQuery({ ...f, condition: undefined }) });
  if (f.min !== undefined) active.push({ label: `${t('from')} ${money(v.lang, f.min)}`, href: u(o.base) + filterQuery({ ...f, min: undefined }) });
  if (f.max !== undefined) active.push({ label: `${t('to')} ${money(v.lang, f.max)}`, href: u(o.base) + filterQuery({ ...f, max: undefined }) });
  const filterCount = [f.size, f.condition, f.min, f.max].filter((x) => x !== undefined).length;
  const sortHref = (k: string) => u(o.base) + filterQuery({ ...f, sort: k });

  return html`<div class="wrap shop-page">${o.crumbs}
<section class="shop-hero">
  <div class="shop-hero-top">
    <div class="shop-title-group">
      <h1>${o.heading}</h1>
      <span class="shop-count" data-part>${itemCount(v.lang, total)}</span>
    </div>
    ${searchBar(v, { value: f.q, category: f.category, label: c ? t('searchIn', { cat: pick(v.lang, c.full) }) : t('searchFor') })}
  </div>
  <nav class="shop-cats" aria-label="${t('categories')}">
    <ul>
      <li><a class="hc-cat shop-cat"${c ? '' : html` aria-current="true"`} href="${u('/shop')}">
        <span class="hc-cat-ico">${icon('store')}</span>
        <span class="hc-cat-txt"><b>${t('allItems')}</b><small>${itemCount(v.lang, allCount)}</small></span>
      </a></li>
      ${CATEGORIES.map((k) => html`<li><a class="hc-cat shop-cat"${k === c ? html` aria-current="true"` : ''} href="${u(`/shop/${k.slug}`)}">
        ${catP[k.slug] ? html`<img src="/photo/${catP[k.slug]}-p.webp" width="46" height="46" alt="" loading="lazy" decoding="async">` : html`<span class="hc-cat-ico">${icon(k.icon)}</span>`}
        <span class="hc-cat-txt"><b>${pick(v.lang, k.name)}</b><small>${itemCount(v.lang, catN[k.slug] ?? 0)}</small></span>
      </a></li>`)}
    </ul>
  </nav>
</section>

<div class="shop-toolbar">
  <div class="shop-active">
    ${active.map((a) => html`<a class="af-chip" href="${a.href}" aria-label="${t('remove')}: ${a.label}"><span>${a.label}</span>${icon('x')}</a>`)}
    ${active.length > 1 ? html`<a class="af-clear" href="${u(o.base)}">${t('clear')}</a>` : ''}
  </div>
  <div class="shop-sorts" role="group" aria-label="${t('sort')}">
    ${sortKeys.map((k) => html`<a class="sort-pill"${k === f.sort ? html` aria-current="true"` : ''} href="${sortHref(k)}">${t(`sort_${k}` as Key)}</a>`)}
  </div>
</div>

<div class="cols shop-cols">
  <details class="filters shop-filters"${filterCount ? ' open' : ''}>
    <summary><span class="sf-title">${t('filters')}${filterCount ? html` <b class="sf-badge">${filterCount}</b>` : ''}</span>${icon('chevron')}</summary>
    <form action="${u('/shop')}">
      ${f.q ? html`<input type="hidden" name="q" value="${f.q}">` : ''}${c ? html`<input type="hidden" name="category" value="${c.slug}">` : ''}
      ${select('size', (c?.sizes ?? ALL_SIZES).map((s) => [s, sizeName(v.lang, s)]))}
      ${c?.slug === 'food' ? '' : select('condition', Object.entries(CONDITIONS).map(([k, l]) => [k, pick(v.lang, l)]))}
      <fieldset class="range"><legend>${t('priceBirr')}</legend>${bound('min', t('from'))}${bound('max', t('to'))}</fieldset>
      <div class="field"><label for="x-sort">${t('sort')}</label><select id="x-sort" name="sort">${sortKeys.map((k) => html`<option value="${k}" ${k === f.sort ? 'selected' : ''}>${t(`sort_${k}` as Key)}</option>`)}</select></div>
      <div class="sf-actions"><button class="btn main wide">${t('apply')}</button>${filterCount || f.sort !== 'new' || f.q ? html`<a class="quiet sf-clear" href="${u(o.base)}">${t('clear')}</a>` : ''}</div>
    </form>
  </details>
  <section class="shop-results" aria-label="${o.heading}">
    ${o.items.length ? grid(v, o.items, o.saved, 3, true, true, o.bag ?? []) : html`<div class="empty shop-empty"><span class="shop-empty-ico">${icon('search')}</span><h2>${t('emptyTitle')}</h2><p>${t('emptyBody')}</p><a class="btn main" href="${u('/shop')}">${t('allItems')}</a></div>`}
    ${pages > 1 ? html`<nav class="pager shop-pager" aria-label="${t('page', { n: f.page })}">
      ${f.page > 1 ? html`<a class="btn" rel="prev" href="${u(o.base)}${filterQuery(f, f.page - 1)}">${t('prev')}</a>` : html`<span></span>`}
      <span class="pager-num">${f.page} / ${pages}</span>
      ${f.page < pages ? html`<a class="btn" rel="next" href="${u(o.base)}${filterQuery(f, f.page + 1)}">${t('next')}</a>` : html`<span></span>`}
    </nav>` : ''}
  </section>
</div></div>`;
}

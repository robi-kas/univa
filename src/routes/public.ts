import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { randomId } from '../auth.ts';
import { MAX_LINES, MAX_QTY, MAX_SAVED, clearUserSaved, setSavedItem, writeBag, writeSaved, type BagLine } from '../bag.ts';
import { CATEGORIES, CONDITIONS, cat } from '../catalog.ts';
import { activePaymentAccounts, ensureDefaultPaymentAccount, paymentAccountById, providerInfo } from '../banks.ts';
import { activeDeliveryZones, activeHeroSlides, isVideoFile, logAudit, pickActiveAd, siteContent, trackAdClick, trackAdImpression } from '../cms.ts';
import { DEFAULT_CITY, DEFAULT_REGION, ET_REGIONS, OTHER_VALUE, composeDeliveryAddress, regionById, regionsPayload } from '../locations.ts';
import { config } from '../config.ts';
import type { C, Env } from '../context.ts';
import { all, one, run } from '../db.ts';
import { awardCoins, coinBalance, consumePromo, rewardConfig, validatePromo } from '../rewards.ts';
import { ago, dayText, itemCount, money, pick, sizeName, type Key } from '../i18n.ts';
import { orderMark, shopMark } from '../live.ts';
import { readLink, stateKey, tellCustomers } from '../notify.ts';
import { HOLD_MIN, addProof, canFix, ensureTicketCode, fillBag, fixTxn, holdAgain, linesOf, orderBy, orderByTicket, ordersOf, placeOrder, setOrderBank, totalOf, type Order } from '../orders.ts';
import { itemOgImage } from '../og.ts';
import { BadPhoto, dropProof, photosOf, storeProof } from '../photos.ts';
import { HOUR, MIN, clientIp, limit, localPath } from '../security.ts';
import { anyItem, byPids, itemsOfMerchant, categoryCounts, categoryPhotos, clean, itemOptions, oneLine, publicItems, readFilters, search, settings, similar, sizesOf, slugOf, stockOf, str, type Item } from '../shop.ts';
import { checkPayments } from '../verify.ts';
import { steps, tgKey } from './account.ts';
import { HELP, HELP_KEYS } from '../views/help.ts';
import { crumbs, crumbsLd, eyebrow, field, glass, heroImg, pinPicker, heroSmall, icon, localPhone, page, verifiedBadge, view, type V } from '../views/layout.ts';
import { filterQuery, grid, listing, searchBar } from '../views/shop.ts';
import { receipt } from '../views/receipt.ts';
import { can } from '../roles.ts';
import { activeVehicles, vehicleName } from '../riders.ts';
import { FRESH_MS, km, readPin } from '../geo.ts';
import { merchantById, publicShops, rankShops, shopBySlug } from '../merchants.ts';
import { FOOD, isOpen } from '../food.ts';
import { holidayNear, isFastingDay } from '../ethio.ts';

export const pub = new Hono<Env>();

const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const storeLd = async (lang: 'en' | 'am' = 'en') => {
  const s = await settings();
  const brand = (lang === 'am' ? s.siteNameAm || config.nameAm : s.siteName || config.name);
  const altName = lang === 'am' ? s.siteName || config.name : s.siteNameAm || config.nameAm;
  const desc = (lang === 'am' ? s.taglineAm || s.taglineEn : s.taglineEn) || '';
  const waDigits = s.phone ? s.phone.replace(/\D/g, '') : '';
  const sameAs = [
    ...(s.telegramChannel ? [`https://t.me/${s.telegramChannel}`] : []),
    ...(s.telegram && s.telegram !== s.telegramChannel ? [`https://t.me/${s.telegram}`] : []),
    ...(s.instagram ? [`https://instagram.com/${s.instagram}`] : []),
    ...(s.tiktok ? [`https://tiktok.com/@${s.tiktok}`] : []),
    ...(waDigits ? [`https://wa.me/${waDigits}`] : []),
  ];
  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    name: brand,
    alternateName: altName,
    ...(desc ? { description: desc } : {}),
    url: config.origin,
    logo: `${config.origin}/icon-512.png`,
    image: `${config.origin}/og.png`,
    currenciesAccepted: 'ETB',
    paymentAccepted: 'telebirr, Commercial Bank of Ethiopia, Bank of Abyssinia, Awash Bank, Dashen Bank, Bank transfer',
    areaServed: { '@type': 'Country', name: 'Ethiopia' },
    address: {
      '@type': 'PostalAddress',
      ...(s.address ? { streetAddress: s.address } : {}),
      addressLocality: 'Hawassa',
      addressRegion: 'Sidama',
      addressCountry: 'ET',
    },
    ...(s.phone ? { telephone: s.phone, contactPoint: { '@type': 'ContactPoint', telephone: s.phone, contactType: 'customer service', areaServed: 'ET', availableLanguage: ['en', 'am'] } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
};

pub.post('/consent', async (c) => {
  const f = await c.req.formData();
  const choice = str(f, 'choice', 16) === 'all' ? 'all' : 'essential';
  setCookie(c, 'consent', choice, { path: '/', maxAge: 365 * 86400, sameSite: 'Lax', httpOnly: true, secure: config.secure });
  if ((c.req.header('accept') || '').includes('application/json')) return c.json({ ok: true, choice });
  const back = str(f, 'back', 200);
  return c.redirect(back.startsWith('/') && !back.startsWith('//') ? view(c).u(back) : view(c).u('/'), 303);
});

pub.post('/ad/:id{\\d+}/seen', async (c) => {
  await trackAdImpression(Number(c.req.param('id')));
  return c.json({ ok: true });
});

pub.post('/ad/:id{\\d+}/click', async (c) => {
  await trackAdClick(Number(c.req.param('id')));
  return c.json({ ok: true });
});
pub.get('/ad/:id{\\d+}/click', async (c) => {
  const id = Number(c.req.param('id'));
  const ad = await one<{ cta_url: string }>('SELECT cta_url FROM ads WHERE id = ?', id);
  if (!ad) throw new HTTPException(404);
  await trackAdClick(id);
  const url = ad.cta_url?.trim() || '/';
  return c.redirect(/^(https?:\/\/|\/)/.test(url) ? url : '/', 302);
});

pub.get('/', async (c) => {
  const v = view(c), { t, u } = v, n = await categoryCounts(), photos = await categoryPhotos(), { items } = await search(readFilters({}));
  const withPhoto = items.filter((i) => i.photo);
  const customSlides = await activeHeroSlides().catch(() => []);
  const slides = customSlides.length
    ? customSlides.map((s, idx) => ({
        img: `/brand/${s.image}`,
        srcset: '',
        title: [v.lang === 'am' ? s.title_am || s.title_en : s.title_en, v.lang === 'am' ? s.title_b_am || s.title_b_en : s.title_b_en],
        sub: [v.lang === 'am' ? s.sub_am || s.sub_en : s.sub_en, v.lang === 'am' ? s.sub_b_am || s.sub_b_en : s.sub_b_en],
        badge: [v.lang === 'am' ? s.badge_am || s.badge_en : s.badge_en, ''],
        href: /^\/|^https?:\/\//.test(s.cta_url) ? (s.cta_url.startsWith('/') ? u(s.cta_url) : s.cta_url) : u('/shop'),
        ico: idx === 0 ? 'store' : idx === 1 ? 'handbag' : 'box',
      }))
    : [
        { img: heroImg, srcset: `${heroSmall} 720w, ${heroImg} 1100w`, title: [t('hcT1'), t('hcT1b')], sub: [t('hcS1'), t('hcS1b')], badge: [t('hcB1'), t('hcB1b')], href: u('/shop'), ico: 'store' },
        ...(withPhoto[0] ? [{ img: `/photo/${withPhoto[0].photo}.webp`, srcset: '', title: [t('hcT2'), t('hcT2b')], sub: [t('hcS2'), t('hcS2b')], badge: [t('hcB2'), t('hcB2b')], href: u(`/item/${slugOf(withPhoto[0])}`), ico: 'handbag' }] : []),
        ...(withPhoto[1] ? [{ img: `/photo/${withPhoto[1].photo}.webp`, srcset: '', title: [t('hcT3'), t('hcT3b')], sub: [t('hcS3'), t('hcS3b')], badge: [t('hcB3'), t('hcB3b')], href: u(`/item/${slugOf(withPhoto[1])}`), ico: 'box' }] : []),
      ];
  const who = c.get('account');
  const inlineAd = await pickActiveAd('inline', who?.shop_pref, who?.persona).catch(() => null);
  const inlineTitle = inlineAd ? (v.lang === 'am' ? inlineAd.title_am || inlineAd.title_en : inlineAd.title_en) : '';
  const inlineBody = inlineAd ? (v.lang === 'am' ? inlineAd.body_am || inlineAd.body_en : inlineAd.body_en) : '';
  const inlineCta = inlineAd ? (v.lang === 'am' ? inlineAd.cta_label_am || inlineAd.cta_label_en : inlineAd.cta_label_en) : '';
  const inlineUrl = inlineAd && /^(https?:\/\/|\/)/.test(inlineAd.cta_url) ? (inlineAd.cta_url.startsWith('/') ? u(inlineAd.cta_url) : inlineAd.cta_url) : '';
  const shopMeta = await settings().catch(() => ({} as Awaited<ReturnType<typeof settings>>));
  const brand = (v.lang === 'am' ? shopMeta.siteNameAm || config.nameAm : shopMeta.siteName || config.name);
  const homeDesc = (v.lang === 'am' ? shopMeta.taglineAm || shopMeta.taglineEn : shopMeta.taglineEn) || t('homeDesc');
  return page(c, {
    title: `${brand}: ${t('siteTitle')}`, desc: homeDesc, path: '/', index: true, live: ['/live/shop', await shopMark(), 12],
    ld: [{
      '@context': 'https://schema.org', '@type': 'WebSite', name: brand, alternateName: v.lang === 'am' ? shopMeta.siteName || config.name : shopMeta.siteNameAm || config.nameAm, url: config.origin + u('/'), inLanguage: v.lang,
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${config.origin}${u('/shop')}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
    }, await storeLd(v.lang)],
    body: html`${holidayNote(v, true)}
<section class="hc-hero" data-hc aria-roledescription="carousel" aria-label="${t('hcPromo')}">
  ${slides.map((sl, idx) => html`<div class="hc-slide${idx === 0 ? ' on' : ''}" aria-hidden="${idx === 0 ? 'false' : 'true'}">
    <img src="${sl.img}"${sl.srcset ? html` srcset="${sl.srcset}" sizes="(max-width: 1400px) 100vw, 1376px"` : ''} alt="" draggable="false" ${idx === 0 ? 'fetchpriority=high' : 'loading=lazy'} decoding="async">
    <div class="hc-scrim" aria-hidden="true"></div>
    <span class="hc-tag">${icon(sl.ico)}<span>${sl.badge[0]} ${sl.badge[1]}</span></span>
    <div class="hc-copy">
      ${idx === 0 ? html`<h1 class="hc-title">${sl.title[0]}<br>${sl.title[1]}</h1>` : html`<p class="hc-title">${sl.title[0]}<br>${sl.title[1]}</p>`}
      <p class="hc-sub">${sl.sub[0]}<br>${sl.sub[1]}</p>
      <div class="hc-row">
        <a class="hc-cta" href="${sl.href}"><span>${t('hcShopNow')}</span><i>${icon('arrow')}</i></a>
      </div>
    </div>
  </div>`)}
  <svg class="hc-curve" viewBox="0 0 1440 54" preserveAspectRatio="none" aria-hidden="true"><path d="M0 54V22C360 66 1080 -10 1440 28V54Z"/></svg>
  ${slides.length > 1 ? html`<div class="hc-dots" role="tablist" aria-label="${t('hcPromo')}">${slides.map((_, idx) => html`<button type="button" role="tab" class="hc-dot${idx === 0 ? ' on' : ''}" aria-selected="${idx === 0 ? 'true' : 'false'}" aria-label="${t('hcSlide', { n: idx + 1 })}" data-hc-dot="${idx}"></button>`)}</div>` : ''}
</section>
<nav class="hc-cats-wrap" id="categories" aria-label="${t('categories')}">
  <ul class="hc-cats">${CATEGORIES.map((k) => html`<li><a class="hc-cat" href="${u(`/shop/${k.slug}`)}">${k.image ? html`<img src="/brand/${k.image}" width="56" height="56" alt="" loading="lazy" decoding="async">` : photos[k.slug] ? html`<img src="/photo/${photos[k.slug]}-p.webp" width="56" height="56" alt="" loading="lazy" decoding="async">` : html`<span class="hc-cat-ico">${icon(k.icon)}</span>`}<span class="hc-cat-txt"><b>${pick(v.lang, k.name)}</b><small>${itemCount(v.lang, n[k.slug] ?? 0)}</small></span></a></li>`)}</ul>
</nav>
<section class="listings-section home-listings"><div class="section-heading"><h2>${t('latest')}</h2><a class="text-link" href="${u('/shop')}">${t('seeAll')} ${icon('arrow')}</a></div>${items.length ? grid(v, items.slice(0, 12), c.get('saved'), 0, false, true, c.get('bag')) : html`<p class="empty">${t('noItems')}</p>`}</section>
${inlineAd ? html`<section class="wrap ad-inline-wrap" data-ad-card="${inlineAd.id}" data-ad-seen="${u(`/ad/${inlineAd.id}/seen`)}">
  <div class="ad-inline">
    ${inlineAd.image ? (isVideoFile(inlineAd.image) ? html`<video class="ad-inline-img ad-video" src="/brand/${inlineAd.image}" autoplay muted loop playsinline controls preload="metadata"></video>` : html`<img class="ad-inline-img" src="/brand/${inlineAd.image}" alt="" loading="lazy">`) : ''}
    <div class="ad-inline-txt">
      ${inlineAd.scope === 'external' ? html`<span class="ad-tag">${t('adSponsored')}</span>` : ''}
      <h2>${inlineTitle}</h2>
      ${inlineBody ? html`<p>${inlineBody}</p>` : ''}
    </div>
    ${inlineUrl && inlineCta ? html`<a class="btn main ad-cta" href="${inlineUrl}" data-ad-click="${u(`/ad/${inlineAd.id}/click`)}"${inlineAd.scope === 'external' ? html` target="_blank" rel="sponsored noopener noreferrer"` : ''}>${inlineCta} ${icon('arrow')}</a>` : ''}
  </div>
</section>` : ''}
<section class="safety-strip"><div class="cta-panel"><span class="safety-icon">${icon('check')}</span><div class="safety-copy"><strong>${t('stripTitle')}</strong><p>${t('stripPay')}</p><div class="bank-trust-strip" aria-label="Accepted Ethiopian banks and wallets"><img src="/banks/telebirr.svg" alt="telebirr" width="28" height="28" loading="lazy"><img src="/banks/cbe.webp" alt="Commercial Bank of Ethiopia" width="28" height="28" loading="lazy"><img src="/banks/boa.webp" alt="Bank of Abyssinia" width="28" height="28" loading="lazy"><img src="/banks/awash.svg" alt="Awash Bank" width="28" height="28" loading="lazy"><img src="/banks/dashen.svg" alt="Dashen Bank" width="28" height="28" loading="lazy"></div></div><a class="btn main" href="${u('/ordering')}">${t('howTo')} ${icon('arrow')}</a></div></section>`,
  });
});

async function shopPage(c: C, slug?: string) {
  const v = view(c), { t } = v, q = c.req.query();
  limit(`search:${clientIp(c)}`, 120, MIN);
  const k = slug ? cat(slug) : undefined;
  if (slug && !k) throw new HTTPException(404);
  const f = readFilters(q, k?.slug), { items, total } = await search(f);
  const name = k ? pick(v.lang, k.full) : t('allItems'), heading = f.q ? t('results', { q: f.q }) : name, base = k ? `/shop/${k.slug}` : '/shop';
  const trail = [{ name: t('home'), path: '/' }, ...(k ? [{ name: t('shop'), path: '/shop' }] : []), { name }];
  const collectionLd = total > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: config.origin + v.u(base),
    inLanguage: v.lang,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: total,
      itemListElement: items.slice(0, 12).map((it, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        url: config.origin + v.u(`/item/${slugOf(it)}`),
        name: it.title,
      })),
    },
  } : null;
  // Only the plain page with something on it is worth a place in search results.
  return page(c, { title: f.q ? heading : t('catTitle', { cat: name }), desc: k ? t('catDesc', { cat: name, n: itemCount(v.lang, total) }) : t('shopDesc'), path: base, live: ['/live/shop', await shopMark(), 12], index: filterQuery(f, f.page) === '' && total > 0, ld: [crumbsLd(v, trail), ...(collectionLd ? [collectionLd] : [])],
    body: await listing(v, { f, items, total, heading, base, crumbs: crumbs(v, trail), saved: c.get('saved'), bag: c.get('bag') }) });
}
pub.get('/shop', (c) => {
  const q = c.req.query(), k = cat(q.category ?? '');
  return k ? c.redirect(view(c).u(`/shop/${k.slug}`) + filterQuery(readFilters(q, k.slug)), 302) : shopPage(c);
});
pub.get('/shop/:cat', (c) => shopPage(c, c.req.param('cat')));

/* ---------- Discovery: shops on UNIVA, ranked near the visitor when they share where they are ---------- */
pub.get('/shops', async (c) => {
  const v = view(c), { t, u } = v, near = (c.req.query('near') ?? '').split(','), at = near.length === 2 ? readPin(near[0]!, near[1]!) : null;
  const shops = rankShops(await publicShops(), at, km);
  const trail = [{ name: t('home'), path: '/' }, { name: t('shopsNav') }];
  return page(c, { title: t('shopsTitle'), desc: t('shopsDesc'), path: '/shops', index: !at, body: html`<div class="wrap page-top">${crumbs(v, trail)}
    <div class="shops-head"><div><h1>${t('shopsTitle')}</h1><p class="soft">${t(at ? 'shopsNearSub' : 'shopsSub')}</p></div>
      <div class="shops-acts">${at ? html`<a class="btn" href="${u('/shops')}">${t('shopsAll')}</a>` : ''}<button type="button" class="btn main" data-near-me data-busy="${t('pinFinding')}" data-denied="${t('pinDenied')}" data-nofix="${t('pinNoFix')}">${icon('pin')}<span>${t('shopsNearMe')}</span></button></div></div>
    <p class="hint" data-near-status aria-live="polite"></p>
    ${shops.length ? html`<ul class="shops-grid">${shops.map((m) => html`<li><a class="shop-card" href="${u(`/shops/${m.slug}`)}">
      <span class="shop-av" aria-hidden="true">${m.shop_name.trim().split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase()}</span>
      <span class="shop-txt"><b>${m.shop_name}</b><small>${m.city}${m.dist !== null ? ` · ${m.dist < 1 ? `${Math.round(m.dist * 1000)} m` : `${m.dist.toFixed(1)} km`}` : ''}</small>
        ${m.about ? html`<span class="shop-about">${m.about}</span>` : ''}
        <span class="shop-meta">${t(m.live_n === 1 ? 'shopsProduct1' : 'shopsProducts', { n: m.live_n })}${m.reaches ? html` · <b>${t('shopsReaches')}</b>` : ''}</span></span>
    </a></li>`)}</ul>` : html`<p class="empty">${t('shopsNone')}</p>`}
  </div>` });
});
/** A week before Enkutatash, Meskel, Genna, Timket or Fasika: a short note to order early (gifts, food, delivery). */
function holidayNote(v: V, wrap = false) {
  const h = holidayNear();
  if (!h) return '';
  const note = html`<p class="holiday-note" role="note">${icon('star')}<span>${v.t(h.inDays ? 'holSoon' : 'holToday', { h: v.t(`hol_${h.key}` as Key), n: h.inDays })}</span></p>`;
  return wrap ? html`<div class="wrap">${note}</div>` : note;
}
/* ---------- UNIVA Food: restaurants (open ones first) and their menus ---------- */
const initialsShop = (n: string) => n.trim().split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
pub.get('/food', async (c) => {
  const v = view(c), { t, u } = v, near = (c.req.query('near') ?? '').split(','), at = near.length === 2 ? readPin(near[0]!, near[1]!) : null;
  const fastOnly = c.req.query('fasting') === '1', fastToday = isFastingDay();
  const list = rankShops(await publicShops('restaurant'), at, km).map((r) => ({ ...r, open: isOpen(r) })).filter((r) => !fastOnly || r.fast_n > 0).sort((a, b) => Number(b.open) - Number(a.open));
  // UNIVA's own dishes (posted from the admin, not by a restaurant), in stock and on show.
  const own = (await search({ ...readFilters({}, FOOD), page: 1 })).items.filter((i) => !i.merchant_id && (!fastOnly || i.fasting));
  const trail = [{ name: t('home'), path: '/' }, { name: t('foodNav') }];
  return page(c, { title: t('foodTitle'), desc: t('foodDesc'), path: '/food', index: !at, body: html`<div class="wrap page-top">${crumbs(v, trail)}
    <div class="shops-head"><div><h1>${t('foodTitle')}</h1><p class="soft">${t('foodSub')}</p></div>
      <div class="shops-acts">${at ? html`<a class="btn" href="${u('/food')}">${t('shopsAll')}</a>` : ''}<button type="button" class="btn main" data-near-me data-busy="${t('pinFinding')}" data-denied="${t('pinDenied')}" data-nofix="${t('pinNoFix')}">${icon('pin')}<span>${t('shopsNearMe')}</span></button></div></div>
    <p class="hint" data-near-status aria-live="polite"></p>
    ${holidayNote(v)}
    <div class="fast-bar${fastToday ? ' is-today' : ''}"><span>${icon('cookie')}<b>${t(fastToday ? 'fastToday' : 'fastNotToday')}</b></span><a class="btn${fastOnly ? ' main' : ''}" href="${u('/food')}${fastOnly ? '' : '?fasting=1'}"${fastOnly ? ' aria-current="true"' : ''}>${t(fastOnly ? 'fastShowAll' : 'fastOnly')}</a></div>
    ${own.length ? html`<section class="food-own" aria-labelledby="food-own-h"><h2 id="food-own-h">${t('foodOwn')}</h2><p class="soft">${t('foodOwnSub')}</p>${grid(v, own, c.get('saved'), 4, false, true, c.get('bag'))}</section>` : ''}
    ${list.length ? html`${own.length ? html`<h2 class="food-rest-h">${t('foodRestaurants')}</h2>` : ''}<ul class="shops-grid">${list.map((r) => html`<li><a class="shop-card${r.open ? '' : ' is-closed'}" href="${u(`/food/${r.slug}`)}${fastOnly ? '?fasting=1' : ''}">
      <span class="shop-av" aria-hidden="true">${initialsShop(r.shop_name)}</span>
      <span class="shop-txt"><b>${r.shop_name}</b><small>${r.city}${r.dist !== null ? ` · ${r.dist < 1 ? `${Math.round(r.dist * 1000)} m` : `${r.dist.toFixed(1)} km`}` : ''}</small>
        <span class="shop-meta"><b>${r.open ? t('foodOpen') : r.busy ? t('foodBusy') : t('foodOpensAt', { n: r.open_from })}</b> · ${t('foodPrep', { n: r.prep_min })}${r.fast_n ? ` · ${t('fastCount', { n: r.fast_n })}` : ''}${r.reaches ? html` · ${t('shopsReaches')}` : ''}</span></span>
    </a></li>`)}</ul>` : own.length ? '' : html`<p class="empty">${t('foodNone')}</p>`}
  </div>` });
});
pub.get('/food/:slug', async (c) => {
  const r = await shopBySlug(c.req.param('slug'));
  if (!r || r.kind !== 'restaurant') throw new HTTPException(404);
  const fastOnly = c.req.query('fasting') === '1', all0 = (await itemsOfMerchant(r.id)).filter((i) => !i.hidden && !i.review);
  const v = view(c), { t, u } = v, items = fastOnly ? all0.filter((i) => i.fasting) : all0, open = isOpen(r), fastN = all0.filter((i) => i.fasting).length;
  const trail = [{ name: t('home'), path: '/' }, { name: t('foodNav'), path: '/food' }, { name: r.shop_name }];
  return page(c, { title: r.shop_name, desc: r.about || t('foodDesc'), path: `/food/${r.slug}`, index: items.length > 0, body: html`<div class="wrap page-top">${crumbs(v, trail)}
    <div class="shop-hero"><span class="shop-av is-big" aria-hidden="true">${initialsShop(r.shop_name)}</span>
      <div><h1>${r.shop_name}</h1><p class="soft">${r.city} · ${r.open_from}–${r.open_to} · ${t('foodPrep', { n: r.prep_min })}</p>${r.about ? html`<p>${r.about}</p>` : ''}</div></div>
    ${open ? '' : html`<p class="alert" role="alert">${r.busy ? t('foodBusyNote') : t('foodClosedNote', { n: r.open_from })}</p>`}
    ${fastN ? html`<div class="fast-bar${isFastingDay() ? ' is-today' : ''}"><span>${icon('cookie')}<b>${t(isFastingDay() ? 'fastToday' : 'fastNotToday')}</b></span><a class="btn${fastOnly ? ' main' : ''}" href="${u(`/food/${r.slug}`)}${fastOnly ? '' : '?fasting=1'}">${t(fastOnly ? 'fastShowAll' : 'fastOnly')}</a></div>` : ''}
    ${items.length ? grid(v, items, c.get('saved'), 4, true, open, c.get('bag')) : html`<p class="empty">${t('shopsEmpty')}</p>`}
  </div>` });
});
pub.get('/shops/:slug', async (c) => {
  const m = await shopBySlug(c.req.param('slug'));
  if (!m) throw new HTTPException(404);
  const v = view(c), { t } = v, items = (await itemsOfMerchant(m.id)).filter((i) => !i.hidden && !i.review);
  const trail = [{ name: t('home'), path: '/' }, { name: t('shopsNav'), path: '/shops' }, { name: m.shop_name }];
  return page(c, { title: m.shop_name, desc: m.about || t('shopsDesc'), path: `/shops/${m.slug}`, index: items.length > 0, body: html`<div class="wrap page-top">${crumbs(v, trail)}
    <div class="shop-hero"><span class="shop-av is-big" aria-hidden="true">${m.shop_name.trim().split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase()}</span>
      <div><h1>${m.shop_name}</h1><p class="soft">${m.city} · ${t(items.length === 1 ? 'shopsProduct1' : 'shopsProducts', { n: items.length })} · ${t('shopsDeliveredBy')}</p>${m.about ? html`<p>${m.about}</p>` : ''}</div></div>
    ${items.length ? grid(v, items, c.get('saved'), 4, true, true, c.get('bag')) : html`<p class="empty">${t('shopsEmpty')}</p>`}
  </div>` });
});

// Fast multi-layer live search endpoint for GlassSearch (returns JSON, no HTML/PII).
pub.get('/search/live', async (c) => {
  const v = view(c), q = c.req.query('q')?.trim().slice(0, 80) ?? '', category = cat(c.req.query('category') ?? '')?.slug;
  limit(`search:${clientIp(c)}`, 180, MIN);
  if (!q && !category) return c.json({ items: [], layers: [], total: 0 });
  const f = readFilters({ q, sort: 'new' }, category);
  const allF = readFilters({ q, sort: 'new' });
  const [{ items, total }, byCat] = await Promise.all([
    search(f),
    Promise.all(CATEGORIES.map(async (k) => ({ slug: k.slug, label: pick(v.lang, k.name), n: (await search({ ...allF, category: k.slug })).total }))),
  ]);
  return c.json({
    total,
    layers: byCat.filter((x) => x.n > 0),
    items: items.slice(0, 6).map((i) => {
      const k = cat(i.category);
      const sizes = sizesOf(i);
      return {
        title: i.title,
        price: money(v.lang, i.price),
        cat: k ? pick(v.lang, k.name) : i.category,
        catSlug: i.category,
        photo: i.photo ? `/photo/${i.photo}-p.webp` : '',
        url: v.u(`/item/${slugOf(i)}`),
        meta: sizes.length ? sizes.map((s) => sizeName(v.lang, s)).join(', ') : v.t('soldOut'),
      };
    }),
  }, 200, { 'Cache-Control': 'no-store' });
});

type ItemReview = {
  id: number;
  order_id: number;
  user_id: number | null;
  rating: number;
  comment: string;
  created_at: number;
  updated_at: number;
  name: string | null;
  avatar: string | null;
  verified_buyer: number | null;
};

const revInitial = (name: string | null) => {
  const s = (name || 'U').trim();
  return [...s][0]?.toUpperCase() || 'U';
};

async function reviewsForItem(itemId: number): Promise<ItemReview[]> {
  return all<ItemReview>(
    `SELECT DISTINCT ON (r.id) r.id, r.order_id, r.user_id, r.rating, r.comment, r.created_at, r.updated_at,
            u.name, u.avatar, u.verified_buyer
       FROM order_reviews r
       JOIN order_lines l ON l.order_id = r.order_id
       LEFT JOIN users u ON u.id = r.user_id
      WHERE l.item_id = ?
      ORDER BY r.id DESC`,
    itemId,
  ).then((rows) => rows.sort((a, b) => b.created_at - a.created_at));
}

function reviewEditForm(v: V, r: { id: number; rating: number; comment: string }, next: string, idPrefix: string) {
  const { t, u } = v;
  return html`<form method="post" action="${u(`/review/${r.id}/edit`)}" class="stack rev-edit-form">
    <input type="hidden" name="next" value="${next}">
    <div class="t-stars" data-stars role="radiogroup" aria-label="${t('revEdit')}">
      ${[1, 2, 3, 4, 5].map((n) => html`<label class="t-star${n <= r.rating ? ' is-on' : ''}" data-star="${n}"><input type="radio" name="rating" value="${n}" ${n === r.rating ? 'checked' : ''} required>${icon('star')}<span class="sr">${n}</span></label>`)}
    </div>
    ${field(v, { id: `${idPrefix}-c`, name: 'comment', label: t('revComment'), value: r.comment, area: true, attrs: 'maxlength="500" rows="3"' })}
    <button class="btn main">${t('saveChanges')}</button>
  </form>`;
}

function reviewActions(v: V, r: { id: number; rating: number; comment: string }, next: string, idPrefix: string) {
  const { t, u } = v;
  return html`<div class="rev-actions">
    <details class="rev-edit-fold">
      <summary class="cms-edit-pill">${icon('sliders')}<span>${t('revEdit')}</span></summary>
      ${reviewEditForm(v, r, next, idPrefix)}
    </details>
    <form method="post" action="${u(`/review/${r.id}/delete`)}" data-confirm="${t('revDeleteConfirm')}">
      <input type="hidden" name="next" value="${next}">
      <button type="submit" class="btn rev-del-btn">${icon('trash')}<span>${t('revDelete')}</span></button>
    </form>
  </div>`;
}

async function itemPage(c: C, i: Item) {
  // A merchant's product names its shop (only while the merchant is approved).
  const seller = i.merchant_id ? await one<{ slug: string; shop_name: string }>("SELECT slug, shop_name FROM merchants WHERE id = ? AND status = 'approved'", i.merchant_id) : undefined;
  const v = view(c), { t, u } = v, k = cat(i.category)!, photos = await photosOf(i.id), stock = await stockOf(i.id), shop = await settings(), path = `/item/${slugOf(i)}`;
  const sizes = itemOptions(i.category, stock).map((name, n) => ({ name, n, left: stock[name] ?? 0 })).filter((s) => s.name in stock), open = sizes.filter((s) => s.left > 0);
  const optTitle = i.option_label || pick(v.lang, k.optionLabel);
  const name = pick(v.lang, k.full), on = c.get('saved').includes(i.pid), viewer = c.get('account');
  const shareUrl = `${config.origin}${u(path)}${viewer?.ref_code ? `?ref=${viewer.ref_code}` : ''}`;
  const shareBrand = (v.lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name);
  const shareTextTg = v.lang === 'am'
    ? `🛍 ${i.title} — ${money(v.lang, i.price)}\n${i.category === FOOD ? '' : `${pick(v.lang, CONDITIONS[i.condition]!)} · `}${name}\n🚚 ፈጣን ማድረስ ከ${shareBrand} (ሐዋሳ)`
    : `🛍 ${i.title} — ${money(v.lang, i.price)}\n${i.category === FOOD ? '' : `${pick(v.lang, CONDITIONS[i.condition]!)} · `}${name}\n🚚 Fast delivery from ${shareBrand} (Hawassa)`;
  const shareTextWa = `${shareTextTg}\n${shareUrl}`;
  const trail = [{ name: t('home'), path: '/' }, { name, path: `/shop/${k.slug}` }, { name: i.title }];
  const [more, reviews] = await Promise.all([similar(i), reviewsForItem(i.id)]);
  const revCount = reviews.length;
  const avg = revCount ? reviews.reduce((s, r) => s + r.rating, 0) / revCount : 0;
  const avgText = revCount ? avg.toFixed(1) : '';
  const revCountLbl = t(revCount === 1 ? 'revCountOne' : 'revCountMany', { n: revCount });
  const dist = [5, 4, 3, 2, 1].map((star) => {
    const cnt = reviews.filter((r) => r.rating === star).length;
    const step = revCount ? Math.round((cnt / revCount) * 10) : 0;
    return { star, cnt, step };
  });
  const brand = (v.lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name);
  const ld = [crumbsLd(v, trail), ...(i.demo ? [] : [{
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: i.title,
    sku: i.pid,
    category: name,
    brand: { '@type': 'Brand', name: brand },
    description: (i.description || i.title).replace(/\s+/g, ' ').trim().slice(0, 500),
    image: photos.map((p) => `${config.origin}/photo/${p.id}.webp`),
    ...(revCount ? {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: avgText, reviewCount: revCount, bestRating: 5, worstRating: 1 },
      review: reviews.slice(0, 5).map((r) => ({
        '@type': 'Review',
        author: { '@type': 'Person', name: r.name || t('revBuyer') },
        datePublished: new Date(r.created_at).toISOString().slice(0, 10),
        reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
        ...(r.comment ? { reviewBody: r.comment.slice(0, 400) } : {}),
      })),
    } : {}),
    offers: {
      '@type': 'Offer',
      price: i.price,
      priceCurrency: 'ETB',
      availability: `https://schema.org/${open.length ? 'InStock' : 'OutOfStock'}`,
      url: config.origin + u(path),
      itemCondition: `https://schema.org/${i.condition === 'new' ? 'NewCondition' : 'UsedCondition'}`,
      seller: { '@type': 'Organization', name: brand },
    },
  }])];
  const itemDesc = `${money(v.lang, i.price)}. ${i.category === FOOD ? '' : `${pick(v.lang, CONDITIONS[i.condition]!)}. `}${i.description.replace(/\s+/g, ' ').trim().slice(0, 140)}`.trim();
  return page(c, {
    title: `${i.title} — ${money(v.lang, i.price)}`,
    desc: itemDesc,
    path,
    ogType: 'product',
    live: ['/live/shop', await shopMark(), 12],
    index: !i.hidden && !i.demo,
    image: photos[0] ? `/og/item/${i.pid}.jpg` : undefined,
    imageSize: photos[0] ? [1200, 630] : undefined,
    imageType: photos[0] ? 'image/jpeg' : undefined,
    meta: {
      'product:price:amount': String(i.price),
      'product:price:currency': 'ETB',
      'product:availability': open.length ? 'in stock' : 'out of stock',
      'product:condition': i.condition === 'new' ? 'new' : 'used',
      'product:category': name,
    },
    ld,
    body: html`<div class="wrap">${crumbs(v, trail)}${i.hidden ? html`<p class="flash">${t('notVisible')}</p>` : ''}
<div class="ad pd">
<div class="gallery pd-gallery">${photos.length ? html`<div class="pd-stage">
  <img class="pd-glow" src="/photo/${photos[0]!.id}.webp" alt="" aria-hidden="true" decoding="async" data-pd-glow>
  <div class="pd-frame">
    <ul class="slides" tabindex="0" aria-label="${t('photos')}">${photos.map((p, n) => html`<li id="p${n + 1}" data-src="/photo/${p.id}.webp"><img src="/photo/${p.id}.webp" width="${p.width}" height="${p.height}" alt="${i.title}, ${t('photoN', { n: n + 1 })}" ${n ? 'loading=lazy' : 'fetchpriority=high'}></li>`)}</ul>
    ${photos.length > 1 ? html`<span class="pd-counter" data-pd-counter>1 / ${photos.length}</span>` : ''}
  </div>
</div>
  ${photos.length > 1 ? html`<ul class="thumbs">${photos.map((p, n) => html`<li><a href="#p${n + 1}" ${n === 0 ? 'aria-current=true' : ''}><img src="/photo/${p.id}-p.webp" width="76" height="95" alt="${t('photoN', { n: n + 1 })}"></a></li>`)}</ul>` : ''}` : html`<div class="pic">${icon(k.icon)}<span class="sr">${t('noPhoto')}</span></div>`}</div>
<div class="buy pd-panel" data-part>
  <div class="pd-top">
    ${eyebrow(name)}
    <form method="post" action="${u(`/saved/${i.pid}`)}" data-save><button class="save-inline ${on ? 'is-saved' : ''}" aria-label="${t(on ? 'unsaveX' : 'saveX', { x: i.title })}" aria-pressed="${on ? 'true' : 'false'}">${icon('heart')}</button></form>
  </div>
  <h1>${i.title}</h1>
  ${seller ? html`<p class="pd-seller">${icon('store')}<span>${t('soldBy')} <a href="${u(`/${i.category === FOOD ? 'food' : 'shops'}/${seller.slug}`)}">${seller.shop_name}</a></span></p>` : ''}
  <div class="pd-price-row">
    <p class="price">${money(v.lang, i.price)}</p>
    ${i.category === FOOD ? '' : html`<span class="pd-chip">${pick(v.lang, CONDITIONS[i.condition]!)}</span>`}
    <span class="pd-chip ${open.length ? 'is-ok' : 'is-out'}">${t(open.length ? 'inStock' : 'soldOut')}</span>
    ${revCount ? html`<a class="pd-rating-pill" href="#reviews">${icon('star')}<b>${avgText}</b><span>(${revCount})</span></a>` : ''}
  </div>
  ${i.demo ? html`<p class="notice">${t('sampleNote')}</p>` : ''}
  ${open.length ? html`<form method="post" action="${u('/bag')}" class="stack pd-form" data-quick-add data-added="${t('addedShort')}" data-soldout="${t('soldOut')}" data-full="${t('bagFull')}"><input type="hidden" name="pid" value="${i.pid}">
    <fieldset class="pills"><legend>${optTitle}</legend>${sizes.map((s) => html`<label><input type="radio" name="size" value="${s.n}" required ${s.left ? '' : 'disabled'} ${open.length === 1 && s.left ? 'checked' : ''}><span><b>${sizeName(v.lang, s.name)}</b>${s.left === 1 ? html`<small>${t('lastOne')}</small>` : ''}</span></label>`)}</fieldset>
    <button class="btn main wide pd-cta">${icon('handbag')}<span class="add-lbl">${t('addBag')}</span></button></form>` : html`<p class="notice"><b>${t('soldOut')}</b></p>`}
  <div class="acts pd-acts">
    ${shop.telegram ? html`<a class="btn" href="https://t.me/${shop.telegram}?text=${encodeURIComponent(`Hi! I want to order: ${i.title} (${money(v.lang, i.price)}) - ${shareUrl}`)}" target="_blank" rel="noopener noreferrer">${icon('telegram')}${t('quickOrderTg')}</a>` : ''}
    ${shop.phone ? html`<a class="btn" href="https://wa.me/${shop.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi! I want to order: ${i.title} (${money(v.lang, i.price)}) - ${shareUrl}`)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}${t('quickOrderWa')}</a>` : ''}
    ${shop.phone ? html`<a class="btn" href="tel:${shop.phone}">${icon('phone')}${t('callShop')}</a>` : ''}
    <details class="nav-drop share-drop" data-drop>
      <summary class="btn share-trigger" data-native-share data-title="${i.title}" data-text="${shareTextTg}" data-url="${shareUrl}">${icon('upload')}<span>${t('shareLbl')}</span></summary>
      <div class="drop-panel share-panel">
        <button type="button" class="share-item t-copy" hidden data-copy="${shareUrl}" data-done="${t('copied')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>
        <a class="share-item" href="https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareTextTg)}" target="_blank" rel="noopener noreferrer">${icon('telegram')}Telegram</a>
        <a class="share-item" href="https://wa.me/?text=${encodeURIComponent(shareTextWa)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}WhatsApp</a>
        ${photos[0] ? html`<a class="share-item" href="/og/item/${i.pid}.jpg" download="${slugOf(i)}.jpg">${icon('upload')}${t('rwSaveCard')}</a>` : ''}
      </div>
    </details>
    ${c.get('user') ? html`<a class="btn" href="${u(`/owner/items/${i.pid}`)}">${t('edit')}</a>` : ''}
  </div>
  <ul class="pd-trust">
    <li><span class="pd-trust-ico">${icon('check')}</span><span>${t('stripPay')} <a href="${u('/ordering')}">${t('howTo')}</a></span></li>
    <li><span class="pd-trust-ico">${icon('clock')}</span><span>${t('trustHold')}</span></li>
  </ul>
  <div class="bank-trust-strip is-pd" aria-label="Accepted Ethiopian banks and wallets">
    <img src="/banks/telebirr.svg" alt="telebirr" width="26" height="26" loading="lazy">
    <img src="/banks/cbe.webp" alt="Commercial Bank of Ethiopia" width="26" height="26" loading="lazy">
    <img src="/banks/boa.webp" alt="Bank of Abyssinia" width="26" height="26" loading="lazy">
    <img src="/banks/awash.svg" alt="Awash Bank" width="26" height="26" loading="lazy">
    <img src="/banks/dashen.svg" alt="Dashen Bank" width="26" height="26" loading="lazy">
  </div>
  ${i.description ? html`<div class="pd-desc"><h2>${t('description')}</h2><p class="prose">${i.description}</p></div>` : ''}
</div></div>
<section class="pd-reviews" id="reviews" aria-labelledby="reviews-h">
  <div class="rev-sec-head">
    <h2 id="reviews-h">${t('revSection')}</h2>
    ${revCount ? html`<span class="rev-count-pill">${revCountLbl}</span>` : ''}
  </div>
  ${revCount ? html`<div class="rev-summary">
    <div class="rev-score">
      <b>${avgText}</b>
      <div class="t-stars is-static" aria-label="${avgText} / 5">${[1, 2, 3, 4, 5].map((n) => html`<span class="t-star${n <= Math.round(avg) ? ' is-on' : ''}">${icon('star')}</span>`)}</div>
      <small>${revCountLbl}</small>
    </div>
    <ul class="rev-bars" aria-hidden="true">${dist.map((d) => html`<li><span class="rev-bar-lbl">${d.star}</span><span class="rev-bar-track"><span class="rev-bar-fill rev-fill-${d.step}"></span></span><span class="rev-bar-cnt">${d.cnt}</span></li>`)}</ul>
  </div>
  <ul class="rev-list">${reviews.map((r) => {
    const canManage = !!viewer && (can(c, 'reviews.edit') || (r.user_id !== null && viewer.id === r.user_id));
    const displayName = r.name || t('revBuyer');
    return html`<li class="rev-card" id="rev-${r.id}">
      <div class="rev-head">
        ${r.avatar ? html`<img class="rev-av" src="/avatar/${r.avatar}" width="40" height="40" alt="" loading="lazy">` : html`<span class="rev-av is-init" aria-hidden="true">${revInitial(r.name)}</span>`}
        <div class="rev-meta">
          <div class="rev-name-row"><b>${displayName}</b>${r.verified_buyer || r.order_id ? verifiedBadge(t('verBuyerBadge')) : ''}</div>
          <small>${ago(v.lang, r.created_at)}${r.updated_at > 0 ? html` · <span class="rev-edited">${t('revEdited')}</span>` : ''}</small>
        </div>
        <div class="t-stars is-static rev-card-stars" aria-label="${r.rating} / 5">${[1, 2, 3, 4, 5].map((n) => html`<span class="t-star${n <= r.rating ? ' is-on' : ''}">${icon('star')}</span>`)}</div>
      </div>
      ${r.comment ? html`<p class="rev-comment">${r.comment}</p>` : ''}
      ${canManage ? reviewActions(v, r, path, `pr${r.id}`) : ''}
    </li>`;
  })}</ul>` : html`<div class="rev-empty"><span class="rev-empty-ico" aria-hidden="true">${icon('star')}</span><p>${t('revEmpty')}</p><small>${t('revWriteHint')}</small></div>`}
</section>
${more.length ? html`<section class="more"><h2>${t('similar')}</h2>${grid(v, more, c.get('saved'), 0, false, true, c.get('bag'))}</section>` : ''}</div>`,
  });
}
pub.get('/og/item/:file', async (c) => {
  const m = c.req.param('file').match(/^([2-9a-zA-Z]{12})\.jpg$/);
  if (!m) throw new HTTPException(404);
  const i = await anyItem(m[1]!);
  if (!i || i.hidden) throw new HTTPException(404);
  const jpg = await itemOgImage(i);
  if (!jpg) throw new HTTPException(404);
  return c.body(new Uint8Array(jpg), 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' });
});
/** Where the rider is, for the order's own page: only while it is on the way, only a fresh position (the order link is the key). */
pub.get('/order/:key/where', async (c) => {
  const o = await orderBy(c.req.param('key'));
  if (!o) throw new HTTPException(404);
  const r = o.status === 'confirmed' && o.picked_at && o.rider_id
    ? await one<{ lat: number; lng: number }>('SELECT last_lat AS lat, last_lng AS lng FROM riders WHERE id = ? AND last_seen_at > ? AND last_lat IS NOT NULL', o.rider_id, Date.now() - FRESH_MS) : undefined;
  return c.json({ rider: r ?? null, dest: o.lat != null && o.lng != null ? { lat: o.lat, lng: o.lng } : null }, 200, { 'Cache-Control': 'no-store' });
});
pub.get('/item/:slug', async (c) => {
  const slug = c.req.param('slug'), i = await anyItem(slug.slice(-12));
  if (!i || (i.hidden && !c.get('user'))) throw new HTTPException(404);
  if (slug !== slugOf(i)) return c.redirect(view(c).u(`/item/${slugOf(i)}`), 301);
  return itemPage(c, i);
});

pub.get('/saved', async (c) => {
  const v = view(c), { t, u } = v, savedPids = c.get('saved'), items = await byPids(savedPids);
  const trail = [{ name: t('home'), path: '/' }, { name: t('saved') }];
  const inStockItems = items.filter((i) => sizesOf(i).length > 0);
  const totalValue = items.reduce((sum, i) => sum + i.price, 0);
  const suggested = items.length ? [] : (await search(readFilters({ sort: 'new' }))).items.slice(0, 4);
  return page(c, {
    title: t('saved'),
    path: '/saved',
    body: html`<div class="wrap saved-page">${crumbs(v, trail)}
<section class="saved-hero">
  <div class="saved-hero-main">
    <div class="saved-title-row">
      <h1>${t('saved')}</h1>
      <span class="saved-count-pill" data-saved-count>${icon('heart')}<span>${itemCount(v.lang, items.length)}</span></span>
    </div>
    <p class="saved-sub">${t('savedSub')}</p>
  </div>
  ${items.length ? html`<div class="saved-summary">
    <div class="saved-stat"><small>${t('savedValue')}</small><b data-saved-total>${money(v.lang, totalValue)}</b></div>
    <div class="saved-stat is-ok"><small>${t('inStock')}</small><b>${t('savedInStock', { n: inStockItems.length })}</b></div>
    <div class="saved-actions">
      ${inStockItems.length ? html`<form method="post" action="${u('/saved/to-bag')}"><button class="btn main">${icon('handbag')}<span>${t('savedAllBag')}</span></button></form>` : ''}
      <form method="post" action="${u('/saved/clear')}" data-confirm="${t('savedClearConfirm')}"><button class="btn">${t('savedClear')}</button></form>
    </div>
  </div>` : ''}
</section>
${items.length
  ? html`<section class="saved-grid-wrap" data-saved-grid aria-label="${t('saved')}">${grid(v, items, savedPids, 4, true, true, c.get('bag'))}</section>`
  : html`<section class="saved-empty">
    <div class="saved-empty-glow" aria-hidden="true"></div>
    <span class="saved-empty-ico">${icon('heart')}</span>
    <h2>${t('savedEmptyTitle')}</h2>
    <p>${t('noSaved')}</p>
    <a class="btn main" href="${u('/shop')}">${t('shopAll')} ${icon('arrow')}</a>
  </section>
  ${suggested.length ? html`<section class="more saved-suggest"><div class="section-heading"><h2>${t('latest')}</h2><a class="text-link" href="${u('/shop')}">${t('seeAll')} ${icon('arrow')}</a></div>${grid(v, suggested, savedPids, 0, false, true, c.get('bag'))}</section>` : ''}`}
</div>`,
  });
});
pub.post('/saved/clear', async (c) => {
  const who = c.get('account');
  if (who) await clearUserSaved(who.id);
  writeSaved(c, []);
  return c.redirect(view(c).u('/saved'), 303);
});
pub.post('/saved/to-bag', async (c) => {
  const u = view(c).u, items = await byPids(c.get('saved')), bag = c.get('bag').map((b) => ({ ...b }));
  let left = 0;
  for (const i of items) {
    const open = sizesOf(i);
    if (!open.length) { left++; continue; }
    const sizeIdx = cat(i.category)!.sizes.indexOf(open[0]!);
    if (sizeIdx < 0 || (await putIn(bag, i.pid, sizeIdx)) !== 'added') left++;
  }
  writeBag(c, bag);
  return c.redirect(u(`/bag?ok=${left ? 'some' : 'added'}`), 303);
});
pub.post('/saved/:pid', async (c) => {
  const pid = c.req.param('pid'), saved = c.get('saved'), who = c.get('account');
  if (saved.includes(pid)) {
    if (who) await setSavedItem(who.id, pid, false);
    else writeSaved(c, saved.filter((x) => x !== pid));
  } else if ((await byPids([pid])).length) {
    if (who) await setSavedItem(who.id, pid, true);
    else writeSaved(c, [pid, ...saved].slice(0, MAX_SAVED));
  } else throw new HTTPException(404);
  return c.redirect(view(c).u('/saved'), 303);
});

/** Ordering starts with an account, then the place for the news, then this form (delivery-only from Hawassa). */
type OrderForm = { method: string; region: string; region_other: string; city: string; city_other: string; address: string; note: string; bank_id?: string; zone_id?: string; vehicle_id?: string; lat?: string; lng?: string; promo_code?: string; use_coins?: string };
async function orderBox(c: C, total: number, bad: boolean, val: Partial<OrderForm>, e: Record<string, string>) {
  await ensureDefaultPaymentAccount();
  const v = view(c), { t, u } = v, who = c.get('account'), back = encodeURIComponent(u('/bag'));
  const [banks, zones, rcfg, bal, vehicles] = await Promise.all([activePaymentAccounts(), activeDeliveryZones(), rewardConfig(), who ? coinBalance(who.id) : Promise.resolve(0), activeVehicles()]);
  const maxCoinDisc = Math.min(bal, Math.floor((total * rcfg.coinMaxSharePct) / 100));
  const hasPay = banks.length > 0 || !!(await settings()).telebirr;
  if (!hasPay) return html`<p class="alert" role="alert">${t('notOpen')}</p>`;
  if (!who) return html`${steps(v, 1)}<p>${t('needAccount')}</p><a class="btn main wide" href="${u('/sign-up')}?next=${back}">${t('signUp')}</a><a class="btn wide" href="${u('/sign-in')}?next=${back}">${t('signIn')}</a>`;
  if (!who.contact) return html`${steps(v, 2)}<p>${t('newsNote')}</p><a class="btn main wide" href="${u('/account/notify')}?next=${back}">${t('newsAdd')}</a>`;
  const chosenBank = val.bank_id ? Number(val.bank_id) : (banks[0]?.id ?? 0);
  const chosenRegion = val.region || DEFAULT_REGION;
  const regionObj = regionById(chosenRegion);
  const regionCities = regionObj?.cities ?? [];
  const chosenCity = val.city || (chosenRegion === DEFAULT_REGION ? DEFAULT_CITY : (regionCities[0]?.id ?? OTHER_VALUE));
  const showRegionOther = chosenRegion === OTHER_VALUE;
  const showCityOther = showRegionOther || chosenCity === OTHER_VALUE;
  return html`${steps(v, 3)}<p class="soft">${t('orderNoteMulti', { n: HOLD_MIN })}</p>
<form method="post" action="${u('/order')}" class="stack co-form">
  <input type="hidden" name="key" value="${randomId(22)}">
  <input type="hidden" name="total" value="${total}">
  <input type="hidden" name="method" value="delivery">
  <div class="co-who">
    <div><b>${who.name}</b> · ${localPhone(who.phone)}<br><small>${t(`c_${who.contact}`)}: ${who.contact === 'telegram' ? `@${who.reach}` : localPhone(who.reach)}</small></div>
    <a class="co-change" href="${u('/account/notify')}?next=${back}">${t('change')}</a>
  </div>
  <div class="co-delivery-banner">
    <span class="co-card-ico" aria-hidden="true">${icon('box')}</span>
    <div class="co-card-txt"><b>${t('method')}</b><small>${t('deliveryOnlyNote')}</small></div>
  </div>
  <div class="addr-cascade" data-addr-cascade data-regions="${regionsPayload(v.lang)}" data-other-label="${t('addrOtherOpt')}">
    <div class="addr-grid">
      <div class="field">
        <label for="f-region">${t('addrRegion')}</label>
        <select id="f-region" name="region" required data-addr-region ${e.region ? html`aria-invalid="true"` : ''}>
          ${ET_REGIONS.map((r) => html`<option value="${r.id}" ${chosenRegion === r.id ? 'selected' : ''}>${v.lang === 'am' ? r.am : r.en}</option>`)}
          <option value="${OTHER_VALUE}" ${showRegionOther ? 'selected' : ''}>${t('addrOtherOpt')}</option>
        </select>
        ${e.region ? html`<p class="err">${t('errRegion')}</p>` : ''}
      </div>
      <div class="field" data-addr-city-wrap${showRegionOther ? ' hidden' : ''}>
        <label for="f-city">${t('addrCity')}</label>
        <select id="f-city" name="city" data-addr-city ${e.city ? html`aria-invalid="true"` : ''}>
          ${regionCities.map((ct) => html`<option value="${ct.id}" ${chosenCity === ct.id ? 'selected' : ''}>${v.lang === 'am' ? ct.am : ct.en}</option>`)}
          <option value="${OTHER_VALUE}" ${chosenCity === OTHER_VALUE ? 'selected' : ''}>${t('addrOtherOpt')}</option>
        </select>
        ${e.city && !showRegionOther ? html`<p class="err">${t('errCity')}</p>` : ''}
      </div>
    </div>
    <div class="field" data-addr-region-other${showRegionOther ? '' : ' hidden'}>
      <label for="f-region-other">${t('addrRegionOther')}</label>
      <input id="f-region-other" name="region_other" value="${val.region_other ?? ''}" maxlength="60" autocomplete="address-level1">
      ${e.region && showRegionOther ? html`<p class="err">${t('errRegion')}</p>` : ''}
    </div>
    <div class="field" data-addr-city-other${showCityOther ? '' : ' hidden'}>
      <label for="f-city-other">${t('addrCityOther')}</label>
      <input id="f-city-other" name="city_other" value="${val.city_other ?? ''}" maxlength="60" autocomplete="address-level2">
      ${e.city && showCityOther ? html`<p class="err">${t('errCity')}</p>` : ''}
    </div>
  </div>
  ${zones.length ? html`<div class="field"><label for="f-zone">${t('deliveryZone')}</label><select id="f-zone" name="zone_id"><option value="">${t('choose')}</option>${zones.map((z) => html`<option value="${z.id}" ${String(z.id) === val.zone_id ? 'selected' : ''}>${v.lang === 'am' ? z.name_am || z.name_en : z.name_en} (+${money(v.lang, z.fee)})</option>`)}</select><p class="hint">${t('deliveryHint')}</p></div>` : html`<p class="hint co-fee-hint">${t('deliveryHint')}</p>`}
  ${vehicles.length > 1 ? html`<fieldset class="field co-vehicles"><legend>${t('vehPick')}</legend><div class="co-veh-row">${vehicles.map((x, n) => html`<label class="co-veh"><input type="radio" name="vehicle_id" value="${x.id}"${(val.vehicle_id ? String(x.id) === val.vehicle_id : n === 0) ? ' checked' : ''}><span><b>${vehicleName(x, v.lang)}</b><small>${x.fee ? `+${money(v.lang, x.fee)}` : t('vehNoExtra')}</small></span></label>`)}</div></fieldset>` : ''}
  <fieldset class="field co-pin"><legend>${t('pinTitle')}</legend><p class="hint">${t('pinHint')}</p>
    <input type="hidden" id="f-lat" name="lat" value="${val.lat ?? ''}"><input type="hidden" id="f-lng" name="lng" value="${val.lng ?? ''}">
    ${pinPicker(v, { lat: 'f-lat', lng: 'f-lng', label: t('pinTitle'), cls: 'co-map', clear: true })}
  </fieldset>
  ${field(v, { name: 'address', label: t('address'), value: val.address, error: e.address, hint: t('addressHint'), required: true, attrs: 'autocomplete="street-address" maxlength="200"' })}
  ${banks.length ? html`<fieldset class="plainset"><legend>${t('payMethodPick')}</legend>
    <div class="bank-grid">${banks.map((b) => {
      const p = providerInfo(b.provider);
      return html`<label class="bank-pick">
        <input type="radio" name="bank_id" value="${b.id}" ${b.id === chosenBank ? 'checked' : ''} required>
        <span class="bank-pick-body">
          <span class="bank-logo-box">${p.logo ? html`<img src="${p.logo}" alt="${p.name}" width="32" height="32">` : html`<b>${p.name.slice(0, 2).toUpperCase()}</b>`}</span>
          <span class="bank-pick-txt"><b>${b.display_name}</b><small>${b.auto_verify && p.tier === 1 ? t('autoVerifyOn') : t('manualVerify')}</small></span>
        </span>
      </label>`;
    })}</div>
  </fieldset>` : ''}
  ${field(v, { name: 'promo_code', label: t('promoLbl'), value: val.promo_code ?? '', error: e.promo_code, attrs: 'maxlength="24" placeholder="Enter code" autocomplete="off"' })}
  ${maxCoinDisc > 0 ? html`<label class="check co-coins"><input type="checkbox" name="use_coins" value="1" ${val.use_coins ? 'checked' : ''}> <span>${t('useCoins', { n: maxCoinDisc, amt: money(v.lang, maxCoinDisc) })}</span></label>` : ''}
  ${field(v, { name: 'note', label: t('note'), value: val.note, attrs: 'maxlength="300"' })}
  <button class="btn main wide" ${bad ? 'disabled' : ''}>${t('goPay')}</button>
</form>`;
}
async function bagPage(c: C, val: Partial<OrderForm> = {}, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v, rows = await fillBag(c.get('bag')), bad = rows.some((r) => r.qty > r.left), total = totalOf(rows), who = c.get('account');
  const mine = who ? await ordersOf(who.id, 3) : [];
  if (rows.length !== c.get('bag').length) writeBag(c, rows);
  return page(c, { title: t('yourBag'), path: '/bag', map: rows.length > 0, body: html`<div class="wrap page-top"><h1>${t('yourBag')}</h1>
${Object.keys(e).length ? html`<p class="alert" role="alert">${t(e.food ? (e.food as Key) : e.demo ? 'bagDemo' : e.bag ? 'bagChanged' : e.many ? 'errMany' : 'fixErrors')}</p>` : ''}
${mine.length ? html`<section class="box recent"><h2>${t('myOrders')}</h2><ul class="lines">${mine.map((o) => html`<li><a href="${u(`/order/${o.pid}`)}">${t('orderNo', { n: o.id })}</a><span>${t(stateKey(o))}</span></li>`)}</ul></section>` : ''}
${!rows.length ? html`<div class="empty"><p>${t('bagEmpty')}</p><a class="btn main" href="${u('/shop')}">${t('allItems')}</a></div>` : html`<div class="checkout"><div><ul class="mine">${rows.map((r) => html`<li>${r.item.photo ? html`<img src="/photo/${r.item.photo}-p.webp" width="96" height="120" alt="">` : html`<span class="ph"></span>`}
  <div><h2><a href="${u('/item/' + slugOf(r.item))}">${r.item.title}</a></h2><p class="meta"><span>${t('size')}: ${sizeName(v.lang, r.sizeName)}</span><span>${money(v.lang, r.item.price)}</span></p>${r.qty > r.left ? html`<p class="err">${r.left ? t('onlyLeft', { n: r.left }) : t('soldOut')}</p>` : ''}</div>
  <form method="post" action="${u('/bag/change')}" class="acts"><input type="hidden" name="pid" value="${r.pid}"><input type="hidden" name="size" value="${r.size}">
    <label class="sr" for="n-${r.pid}-${r.size}">${t('qty')}: ${r.item.title}</label><select id="n-${r.pid}-${r.size}" name="qty" data-auto>${Array.from({ length: Math.max(r.qty, Math.min(MAX_QTY, r.left)) }, (_, n) => html`<option ${n + 1 === r.qty ? 'selected' : ''}>${n + 1}</option>`)}</select>
    <button class="btn" data-auto-button>${t('update')}</button><button class="link" name="qty0" value="1">${t('remove')}</button></form></li>`)}</ul><p class="sum"><span>${t('total')}</span><b>${money(v.lang, total)}</b></p></div>
<div class="box"><h2>${t('orderHead')}</h2>${await orderBox(c, total, bad, val, e)}</div></div>`}</div>` }, Object.keys(e).length ? 400 : 200);
}
/** Puts one piece in the list. The bag holds codes only, so nothing here needs to be trusted later. */
async function putIn(bag: BagLine[], pid: string, size: number): Promise<'added' | 'maxed' | 'gone' | 'full'> {
  const [row] = await fillBag([{ pid, size, qty: 1 }]), line = bag.find((b) => b.pid === pid && b.size === size);
  if (!row || row.left <= (line?.qty ?? 0)) return row && line ? 'maxed' : 'gone';
  if (!line && bag.length >= MAX_LINES) return 'full';
  if (line) line.qty = Math.min(line.qty + 1, MAX_QTY);
  else bag.push({ pid, size, qty: 1 });
  return 'added';
}
pub.get('/bag', (c) => bagPage(c));
pub.post('/bag', async (c) => {
  const f = await c.req.formData(), pid = str(f, 'pid', 12), size = Number(str(f, 'size', 2)), bag = c.get('bag').map((b) => ({ ...b })), u = view(c).u;
  if (!(await fillBag([{ pid, size, qty: 1 }])).length) throw new HTTPException(400);
  const r = await putIn(bag, pid, size);
  writeBag(c, bag);
  if (c.req.header('accept')?.includes('application/json')) {
    const count = bag.reduce((n, b) => n + b.qty, 0);
    const itemQty = bag.filter((b) => b.pid === pid).reduce((n, b) => n + b.qty, 0);
    return c.json({ ok: r, count, itemQty });
  }
  return c.redirect(u(`/bag?ok=${r}`), 303);
});
/** Several ticked pieces at once. What can be added is added, and the visitor is told if anything was left out. */
pub.post('/bag/many', async (c) => {
  const f = await c.req.formData(), u = view(c).u, bag = c.get('bag').map((b) => ({ ...b }));
  const ticked = [...new Set(f.getAll('pick').filter((x): x is string => typeof x === 'string'))];
  if (!ticked.length) return c.redirect(u('/shop'), 303);
  const items = await byPids(ticked.slice(0, config.pageSize * 3));
  let left = ticked.length - items.length;
  for (const i of items) {
    const raw = str(f, `size-${i.pid}`, 2), open = sizesOf(i);
    const size = /^\d+$/.test(raw) ? Number(raw) : open.length === 1 ? cat(i.category)!.sizes.indexOf(open[0]!) : -1;
    if (size < 0 || (await putIn(bag, i.pid, size)) !== 'added') left++;
  }
  writeBag(c, bag);
  return c.redirect(u(`/bag?ok=${left ? 'some' : 'added'}`), 303);
});
pub.post('/bag/change', async (c) => {
  const f = await c.req.formData(), pid = str(f, 'pid', 12), size = Number(str(f, 'size', 2)), n = f.has('qty0') ? 0 : Number(str(f, 'qty', 1));
  if (!Number.isInteger(n) || n < 0 || n > MAX_QTY) throw new HTTPException(400);
  writeBag(c, c.get('bag').flatMap((b) => (b.pid !== pid || b.size !== size ? [b] : n ? [{ ...b, qty: n }] : [])));
  return c.redirect(view(c).u('/bag'), 303);
});

pub.post('/order', async (c) => {
  const f = await c.req.formData(), v = view(c), u = v.u, key = str(f, 'key', 30), e: Record<string, string> = {}, who = c.get('account'), back = encodeURIComponent(u('/bag'));
  limit(`order:${clientIp(c)}`, 30, HOUR);
  if (!who) return c.redirect(`${u('/sign-up')}?next=${back}`, 303);
  if (!who.contact) return c.redirect(`${u('/account/notify')}?next=${back}`, 303);
  if (!/^[2-9a-zA-Z]{22}$/.test(key)) throw new HTTPException(400);
  // The same form sent twice is one order.
  if (await orderBy(key)) return c.redirect(u(`/order/${key}`), 303);
  const val = {
    method: 'delivery',
    region: str(f, 'region', 40) || DEFAULT_REGION,
    region_other: oneLine(str(f, 'region_other', 60)),
    city: str(f, 'city', 40),
    city_other: oneLine(str(f, 'city_other', 60)),
    address: oneLine(str(f, 'address', 200)),
    note: oneLine(str(f, 'note', 300)),
    bank_id: str(f, 'bank_id', 12),
    zone_id: str(f, 'zone_id', 12),
    vehicle_id: str(f, 'vehicle_id', 12),
    lat: str(f, 'lat', 14),
    lng: str(f, 'lng', 14),
    promo_code: str(f, 'promo_code', 24).trim().toUpperCase(),
    use_coins: str(f, 'use_coins', 4),
  };
  await ensureDefaultPaymentAccount();
  const [banks, zones, rcfg, vehicles] = await Promise.all([activePaymentAccounts(), activeDeliveryZones(), rewardConfig(), activeVehicles()]);
  if (!banks.length && !(await settings()).telebirr) return bagPage(c, val, { closed: 'notOpen' });
  const composed = composeDeliveryAddress(v.lang, val.region, val.region_other, val.city, val.city_other, val.address);
  if (!composed.ok) {
    if (composed.field === 'region') e.region = 'errRegion';
    else if (composed.field === 'city') e.city = 'errCity';
    else e.address = 'errAddress';
  }
  const itemsTotal = Number(str(f, 'total', 12)) || 0;
  let promoId = 0, promoDiscount = 0, promoCode = '';
  if (val.promo_code) {
    const pv = await validatePromo(val.promo_code, who.id, itemsTotal);
    if ('error' in pv) e.promo_code = pv.error;
    else { promoId = pv.promo.id; promoDiscount = pv.discount; promoCode = pv.promo.code; }
  }
  let coinsUsed = 0;
  if (val.use_coins === '1') {
    const bal = await coinBalance(who.id);
    coinsUsed = Math.min(bal, Math.max(0, Math.floor((itemsTotal * rcfg.coinMaxSharePct) / 100)), Math.max(0, itemsTotal - promoDiscount));
  }
  if (Object.keys(e).length || !composed.ok) return bagPage(c, val, e);
  // Restaurant food: one restaurant per order, nothing else in the bag, and only while it is open and not busy.
  // UNIVA's own dishes (posted from the admin, no restaurant) have no kitchen step: they order like any product.
  const rows = await fillBag(c.get('bag')), foodRows = rows.filter((r) => r.item.category === FOOD && r.item.merchant_id);
  if (foodRows.length) {
    const kitchens = [...new Set(foodRows.map((r) => r.item.merchant_id))];
    if (foodRows.length !== rows.length) return bagPage(c, val, { food: 'foodMix' });
    if (kitchens.length !== 1 || !kitchens[0]) return bagPage(c, val, { food: 'foodOne' });
    const rest = await merchantById(kitchens[0]);
    if (!rest || rest.status !== 'approved' || rest.kind !== 'restaurant' || !isOpen(rest)) return bagPage(c, val, { food: 'foodClosed' });
  }
  const chosenBank = banks.find((b) => String(b.id) === val.bank_id) ?? banks[0];
  const chosenZone = zones.find((z) => String(z.id) === val.zone_id);
  // The vehicle's extra fee comes from the shop's list, never from the form; an unknown choice falls back to the first one.
  const chosenVehicle = vehicles.find((x) => String(x.id) === val.vehicle_id) ?? vehicles[0];
  // Orders that hold pieces are scarcer, so one person cannot empty the shop.
  limit(`hold:${clientIp(c)}`, 10, HOUR);
  const r = await placeOrder({ pid: key, user_id: who.id, name: who.name, phone: who.phone, method: 'delivery', address: composed.formatted, note: clean(val.note), contact: who.contact, reach: who.reach, email: who.email, tg_chat: who.tg_chat, lang: v.lang, bank_id: chosenBank?.id ?? null, provider: chosenBank?.provider ?? 'telebirr', delivery_zone_id: chosenZone?.id ?? null, delivery_fee: (chosenZone?.fee ?? 0) + (chosenVehicle?.fee ?? 0), vehicle_id: chosenVehicle?.id ?? null, vehicle_fee: chosenVehicle?.fee ?? 0, ...(readPin(val.lat, val.lng) ?? {}), food: foodRows.length > 0, promo_code: promoCode, promo_discount: promoDiscount, coins_used: coinsUsed, coin_discount: coinsUsed }, c.get('bag'), itemsTotal);
  if (r !== 'ok') return bagPage(c, val, r === 'many' ? { many: 'x' } : r === 'demo' ? { demo: 'x' } : { bag: 'x' });
  const created = await orderBy(key);
  if (created && promoId) await consumePromo(promoId, who.id, created.id, promoDiscount).catch(() => {});
  if (created && coinsUsed > 0) await awardCoins(who.id, -coinsUsed, 'spend', `order:${created.id}`, `Used on Order #${created.id}`).catch(() => {});
  writeBag(c, []);
  void tellCustomers(); // a connected Telegram gets the order and its link at once
  return c.redirect(u(`/order/${key}`), 303);
});
/** The order page can be opened by anyone the customer forwards the link to, so it shows only the end of a bank reference. */
const maskRef = (ref: string) => `••••${ref.length > 4 ? ref.slice(-4) : ''}`;
// Allows bare bank references (e.g. telebirr CHQ0FJ403O) OR official HTTPS receipt links from allowlisted Ethiopian banks.
const TXN = /^(?:[A-Za-z0-9_-]{6,80}|https?:\/\/[^\s]{10,280})$/i;
const txnField = (v: V, value: string, error?: string, hint?: string) => field(v, { name: 'txn', label: v.t('refOrLink'), value, error, hint: hint ?? v.t('txnHint'), required: true, attrs: 'maxlength="280" autocomplete="off" spellcheck="false"' });
const proofForm = (c: C, o: Order, e: Record<string, string>, txn: string, hint?: string) => {
  const v = view(c), { t } = v;
  return html`<form method="post" enctype="multipart/form-data" action="${v.u(`/order/${o.pid}/proof`)}" class="stack" data-photos="1" data-sweep-pay>
${txnField(v, txn, e.txn, hint)}
<div class="field">
  <label for="f-shot">${t('shot')}</label>
  <div class="t-dropzone" data-dropzone>
    <input id="f-shot" type="file" name="shot" accept="image/jpeg,image/png,image/webp" required ${e.shot ? 'aria-describedby=f-shot-e' : ''}>
    <div class="t-dz-idle">
      <span class="t-dz-ico" aria-hidden="true">${icon('upload')}</span>
      <b>${t('dzTitle')}</b>
      <small>${t('dzSub')}</small>
    </div>
    <ul class="now t-dz-preview" data-preview></ul>
    <button type="button" class="t-dz-clear" data-dz-clear hidden>${icon('x')}<span>${t('dzRemove')}</span></button>
  </div>
  ${e.shot ? html`<p class="err" id="f-shot-e">${t('errShot')}</p>` : ''}
</div>
<div class="t-progress" data-upload-progress hidden aria-live="polite">
  <div class="t-progress-head"><span>${t('uploading')}</span><b data-progress-pct>0%</b></div>
  <div class="t-progress-track"><span class="t-progress-fill" data-progress-fill></span></div>
</div>
<button type="submit" class="gab gab-lg wide" data-state="idle" data-pending="${t('paying')}" data-success="${t('paidLabel')}">
  <span class="gab-lbl">${t('sendProof')}</span>
  <span class="gab-drop" aria-hidden="true">
    <span class="gab-ico-idle">${icon('arrowUp')}</span>
    <span class="gab-spinner"></span>
    <svg class="i gab-check" viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6"/></svg>
  </span>
</button></form>`;
};
/** Clean deterministic SVG barcode generated from the ticket code (no external requests, crisp on print/PDF). */
function ticketBarcodeSvg(code: string) {
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) {
    seed ^= code.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }
  const push = (w: number, gap: number) => { bars.push({ x, w }); x += w + gap; };
  push(2, 1); push(1, 2); // start guard
  for (let i = 0; i < 38; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const w = (seed & 3) === 0 ? 3 : (seed & 1) ? 2 : 1;
    const g = ((seed >>> 2) & 1) ? 2 : 1;
    push(w, g);
  }
  push(1, 2); push(2, 0); // stop guard
  return html`<svg class="tk-barcode" viewBox="0 0 ${x} 44" preserveAspectRatio="none" aria-hidden="true">${bars.map((b) => html`<rect x="${b.x}" y="0" width="${b.w}" height="44" fill="currentColor"/>`)}</svg>`;
}

const normalizeTxn = (raw: string) =>
  /^https?:\/\//i.test(raw) || /^v2-/i.test(raw) || (raw.length >= 16 && /[a-z]/.test(raw) && /[A-Z]/.test(raw))
    ? raw
    : raw.replace(/\s/g, '').toUpperCase();

const paySteps = (v: V, step: 1 | 2 | 3) => html`<ol class="pay-steps" aria-label="Payment progress">
  <li class="${step >= 1 ? 'is-on' : ''}${step > 1 ? ' is-done' : ''}"><span>${step > 1 ? icon('check') : '1'}</span><b>${v.t('tkStepSend')}</b></li>
  <li class="${step >= 2 ? 'is-on' : ''}${step > 2 ? ' is-done' : ''}"><span>${step > 2 ? icon('check') : '2'}</span><b>${v.t('tkStepProof')}</b></li>
  <li class="${step >= 3 ? 'is-on is-done' : ''}"><span>${step >= 3 ? icon('check') : '3'}</span><b>${v.t('tkStepTicket')}</b></li>
</ol>`;

const orderBreakdown = (v: V, o: Order, lines: { price: number; qty: number }[]) => {
  const { t } = v;
  const sub = lines.reduce((s, l) => s + l.price * l.qty, 0);
  return html`<div class="pay-breakdown">
    <div class="pay-bd-row"><span>${t('tkSubtotal')}</span><b>${money(v.lang, sub)}</b></div>
    ${o.promo_discount > 0 ? html`<div class="pay-bd-row is-disc"><span>${t('tkDiscount')}${o.promo_code ? ` (${o.promo_code})` : ''}</span><b>−${money(v.lang, o.promo_discount)}</b></div>` : ''}
    ${o.coin_discount > 0 ? html`<div class="pay-bd-row is-disc"><span>${t('tkCoinsUsed')} (${o.coins_used})</span><b>−${money(v.lang, o.coin_discount)}</b></div>` : ''}
    ${o.delivery_fee > 0 ? html`<div class="pay-bd-row"><span>${t('deliveryFeeLbl')}</span><b>+${money(v.lang, o.delivery_fee)}</b></div>` : ''}
    <div class="pay-bd-row is-total"><span>${t('total')}</span><b>${money(v.lang, o.total)}</b></div>
  </div>`;
};

const payBox = async (c: C, o: Order, e: Record<string, string>, txn: string) => {
  await ensureDefaultPaymentAccount();
  const v = view(c), { t, u } = v, shop = await settings();
  const [banks, picked] = await Promise.all([activePaymentAccounts(), o.bank_id ? paymentAccountById(o.bank_id) : Promise.resolve(undefined)]);
  const activeBank = picked ?? banks[0];
  const pInfo = providerInfo(activeBank?.provider ?? o.provider);
  const acctNo = activeBank?.phone_or_merchant || activeBank?.account_number || shop.telebirr || '';
  const acctName = activeBank?.account_name || shop.telebirrName || '';
  const instr = v.lang === 'am' ? activeBank?.instructions_am || activeBank?.instructions_en : activeBank?.instructions_en;
  const refHint = v.lang === 'am' ? pInfo.hintAm : pInfo.hintEn;
  if (!acctNo && !o.held) return html`<p class="alert">${t('notOpen')}</p>`;
  if (!o.held) return html`<section class="pay"><p class="alert">${t('holdOver')}</p><form method="post" action="${u(`/order/${o.pid}/hold`)}"><button class="btn main wide">${t('holdAgain')}</button></form>
<details ${Object.keys(e).length ? 'open' : ''}><summary>${t('paidAlready')}</summary>${proofForm(c, o, e, txn, refHint)}</details></section>`;
  const row = (label: string, shown: string, value?: string) => html`<li><span class="payto-lbl">${label}</span><b class="payto-val">${shown}</b>${value ? html`<button type="button" class="btn t-copy" hidden data-copy="${value}" data-done="${t('copied')}" aria-label="${t('copy')}: ${label}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>` : ''}</li>`;
  return html`<section class="pay pay-modern">
  ${acctNo ? html`<div class="pay-card">
    <div class="pay-bank-head">
      <span class="bank-logo-box">${pInfo.logo ? html`<img src="${pInfo.logo}" alt="${pInfo.name}" width="40" height="40">` : html`<b>${pInfo.name.slice(0, 2).toUpperCase()}</b>`}</span>
      <div class="pay-bank-txt"><h2>${t('payStep1')} · ${activeBank?.display_name ?? pInfo.name}</h2><p>${t('payStepMulti')}</p></div>
      <span class="pay-amount-pill">${money(v.lang, o.total)}</span>
    </div>
    ${banks.length > 1 ? html`<div class="pay-switch-bar" role="group" aria-label="${t('paySwitch')}">${banks.map((b) => {
      const bp = providerInfo(b.provider);
      return html`<form method="post" action="${u(`/order/${o.pid}/bank`)}"><input type="hidden" name="bank_id" value="${b.id}"><button class="pay-switch-btn${b.id === activeBank?.id ? ' on' : ''}">${bp.logo ? html`<img src="${bp.logo}" alt="" width="22" height="22">` : ''}<span>${b.display_name}</span></button></form>`;
    })}</div>` : ''}
    <ul class="payto">${row(t('amount'), money(v.lang, o.total), String(o.total))}${row(pInfo.usesPhone ? t('payNumber') : t('payAccountNo'), acctNo, acctNo)}${acctName ? row(t('payName'), acctName) : ''}</ul>
    ${instr ? html`<p class="notice">${instr}</p>` : ''}
    ${pInfo.id === 'cbe' ? html`<p class="notice cbe-tip">${icon('info')}<span>${t('cbePdfTip')}</span></p>` : ''}
    <p class="hint pay-hold-hint">${icon('clock')}<span>${t('heldFor', { n: Math.max(1, Math.ceil((o.hold_until - Date.now()) / MIN)) })}</span></p>
  </div>` : ''}
  <div class="pay-card">
    <h2 class="pay-step-head">${t('payStep2')}</h2>
    ${proofForm(c, o, e, txn, refHint)}
  </div>
</section>`;
};
/** The address of this page is the secret. It shows no phone number and no delivery address. */
async function orderPage(c: C, o: Order, e: Record<string, string> = {}, txn = '') {
  // Who brings it: the rider's first name once assigned, and their phone only while they are on the way.
  const rd = o.rider_id && o.status === 'confirmed' ? await one<{ name: string; phone: string }>('SELECT u.name, u.phone FROM riders r JOIN users u ON u.id = r.user_id WHERE r.id = ?', o.rider_id) : undefined;
  const v = view(c), { t, u } = v, shop = await settings(), bot = readLink()?.bot, who = c.get('account'), mine = who !== null && who.id === o.user_id, st = t(stateKey(o)), open = o.status === 'new' || o.status === 'confirmed', due = o.status === 'new' && !o.proof_at;
  const code = mine && who.contact === 'telegram' && who.tg_chat === null ? await tgKey(who) : o.pid;
  const [lines, review] = await Promise.all([
    linesOf(o.id),
    o.status === 'done' ? one<{ id: number; user_id: number | null; rating: number; comment: string; created_at: number; updated_at: number }>('SELECT id, user_id, rating, comment, created_at, updated_at FROM order_reviews WHERE order_id = ?', o.id) : Promise.resolve(undefined),
  ]);
  const canEditReview = !!review && !!who && (can(c, 'reviews.edit') || (review.user_id !== null && who.id === review.user_id));
  const hasTicket = !!o.proof_at || o.status === 'confirmed' || o.status === 'done';
  const ticketCode = hasTicket ? (o.ticket_code || await ensureTicketCode(o.id)) : '';
  const pInfo = providerInfo(o.provider);
  const stepNum: 1 | 2 | 3 = due ? 1 : (o.status === 'confirmed' || o.status === 'done' ? 3 : 2);
  c.header('Referrer-Policy', 'same-origin');
  c.header('Cache-Control', 'no-store');
  const tracking = o.status === 'confirmed' && o.picked_at > 0;
  return page(c, { title: t('orderNo', { n: o.id }), path: `/order/${o.pid}`, map: tracking, refresh: o.status === 'new' && o.check_state === 'waiting', live: Object.keys(e).length ? undefined : [`/live/order/${o.pid}`, await orderMark(o.pid), 4], body: html`<div class="panel wide-panel order-shell" data-part>${eyebrow(t('orderNo', { n: o.id }))}
<div class="order-hero-head">
  <div>
    <h1>${due ? t('payHead') : st}</h1>
    <p><span class="st ${o.status}">${st}</span> <span class="soft">${ago(v.lang, o.created_at)}</span>${pInfo.logo && o.proof_at ? html` <span class="bank-mini"><img src="${pInfo.logo}" alt="" width="16" height="16">${pInfo.name}</span>` : ''}</p>
  </div>
  ${hasTicket ? html`<a class="btn main tk-open-btn" href="${u(`/order/${o.pid}/ticket`)}">${icon('ticket')}<span>${t('tkView')}</span></a>` : ''}
</div>
${o.status !== 'cancelled' ? paySteps(v, stepNum) : ''}
${o.status === 'confirmed' && o.delivery_pin && !o.refunded_at ? html`<div class="pay-card ord-pin-card"><span>${icon('lock')}</span><div><b>${t('pinCardTitle')}</b><p class="ord-pin" aria-label="${t('pinCardTitle')}: ${o.delivery_pin.split('').join(' ')}">${o.delivery_pin}</p><small class="soft">${t('pinCardHint')}</small></div></div>` : ''}
${(o.status === 'confirmed' || o.status === 'done') && !o.refunded_at ? receipt(v, o, lines, (v.lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name), (v.lang === 'am' ? shop.addressAm || shop.address : shop.address) ?? '', ticketCode) : ''}
${o.status === 'new' && o.proof_at ? html`<div class="notice ord-status-banner${o.check_state === 'pending' ? ' is-pending' : ''}">
  ${pInfo.logo ? html`<img class="ord-bank-ico" src="${pInfo.logo}" alt="" width="24" height="24">` : ''}
  <div>
    <b>${t(canFix(o) ? 'os_checking' : o.check_state === 'pending' ? 'os_pending' : 'os_checking')} · ${pInfo.name}</b>
    <p>${t(canFix(o) ? 'fixNote' : o.check_state === 'pending' ? 'pendingNote' : 'checkingNote', { bank: pInfo.name })}</p>
  </div>
</div>` : ''}
${hasTicket ? html`<div class="tk-mini-card">
  <div class="tk-mini-info">
    <small>${t('tkCode')}</small>
    <b class="code">${ticketCode}</b>
  </div>
  <div class="acts">
    <button type="button" class="btn t-copy" hidden data-copy="${ticketCode}" data-done="${t('copied')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>
    <a class="btn main" href="${u(`/order/${o.pid}/ticket`)}">${icon('printer')}<span>${t('tkPrint')}</span></a>
  </div>
</div>` : ''}
${canFix(o) ? html`<form method="post" action="${u(`/order/${o.pid}/txn`)}" class="stack pay-card">${txnField(v, txn, e.txn, v.lang === 'am' ? pInfo.hintAm : pInfo.hintEn)}<button class="btn main wide">${t('fixBtn')}</button></form>` : ''}
${due ? await payBox(c, o, e, txn) : ''}
${o.contact === 'telegram' && open ? (o.tg_chat !== null ? html`<p class="notice">${t('tgLinked')}</p>` : bot ? html`<div class="notice"><a class="btn main wide" href="https://t.me/${bot}?start=${code}" target="_blank" rel="noopener noreferrer">${icon('telegram')}${t('tgGet')}</a><p class="hint">${t('tgGetNote')}</p></div>` : o.status === 'new' ? html`<p class="notice">${t('tgNote')}</p>` : '') : ''}${o.contact === 'whatsapp' && o.status === 'new' ? html`<p class="notice">${t('waNote')}</p>` : ''}
<div class="pay-card">
  <p class="pay-method-line">${icon('box')}<span>${t(`m_${o.method}`)}${o.status === 'confirmed' && o.deliver_on ? html` · <b>${dayText(v.lang, o.deliver_on)}${o.deliver_time ? `, ${o.deliver_time}` : ''}</b>` : ''}</span></p>
  <ul class="lines">${lines.map((l) => html`<li><span>${l.qty} × ${l.title}, ${sizeName(v.lang, l.size)}</span><b>${money(v.lang, l.price * l.qty)}</b></li>`)}</ul>
  ${orderBreakdown(v, o, lines)}
  ${o.method === 'delivery' && !o.delivery_fee ? html`<p class="hint">${t('deliveryHint')}</p>` : ''}
</div>
${tracking ? html`<div class="pay-card ord-track-card"><b>${t('trackTitle')}</b><div class="ord-track" data-map-track data-src="${u(`/order/${o.pid}/where`)}" role="img" aria-label="${t('trackTitle')}"></div><p class="hint">${t('trackHint')}</p></div>` : ''}
<div class="pay-card ord-timeline-card">
  <h2 class="pay-step-head">${t('ordHistory')}</h2>
  <ol class="ord-timeline">
    <li class="is-done"><span class="ot-dot">${icon('check')}</span><div><b>${t('ordPlaced')}</b><small>${ago(v.lang, o.created_at)}</small></div></li>
    ${o.proof_at ? html`<li class="is-done"><span class="ot-dot">${icon('check')}</span><div><b>${t('ordProofSent')} · ${pInfo.name}</b><small>${ago(v.lang, o.proof_at)}${o.txn ? html` · <span class="code">${maskRef(o.txn)}</span>` : ''}</small></div></li>` : html`<li><span class="ot-dot"></span><div><b>${t('os_unpaid')}</b><small>${t('heldFor', { n: Math.max(0, Math.ceil((o.hold_until - Date.now()) / MIN)) })}</small></div></li>`}
    ${o.check_state === 'ok' ? html`<li class="is-done"><span class="ot-dot">${icon('check')}</span><div><b>${t('ordVerified')} · ${pInfo.name}</b><small>${t('checkOk', { bank: pInfo.name })}</small></div></li>` : o.status === 'confirmed' || o.status === 'done' ? html`<li class="is-done"><span class="ot-dot">${icon('check')}</span><div><b>${t('os_confirmed')}</b><small>${ago(v.lang, o.updated_at || o.created_at)}</small></div></li>` : ''}
    ${o.deliver_on ? html`<li class="is-done"><span class="ot-dot">${icon('box')}</span><div><b>${t('ordDelivered')}</b><small>${dayText(v.lang, o.deliver_on)}${o.deliver_time ? `, ${o.deliver_time}` : ''}</small></div></li>` : ''}
    ${o.food && o.kitchen && o.status === 'confirmed' ? html`<li class="${o.kitchen === 'rejected' ? 'is-bad' : 'is-done'}"><span class="ot-dot">${icon(o.kitchen === 'rejected' ? 'x' : 'cookie')}</span><div><b>${t(`ordKit_${o.kitchen}` as Key)}</b><small>${ago(v.lang, o.kitchen_at)}</small></div></li>` : ''}
    ${rd ? html`<li class="is-done"><span class="ot-dot">${icon('pin')}</span><div><b>${t(o.picked_at ? 'ordOnTheWay' : 'ordRiderAssigned', { n: rd.name.split(/\s+/)[0] ?? '' })}</b><small>${o.picked_at ? html`${ago(v.lang, o.picked_at)} · <a href="tel:${rd.phone}">${localPhone(rd.phone)}</a>` : ago(v.lang, o.assigned_at)}</small></div></li>` : ''}
    ${o.status === 'done' ? html`<li class="is-done"><span class="ot-dot">${icon('check')}</span><div><b>${t('os_done')}</b><small>${ago(v.lang, o.updated_at || o.created_at)}</small></div></li>` : ''}
    ${o.status === 'cancelled' ? html`<li class="is-bad"><span class="ot-dot">${icon('x')}</span><div><b>${t('os_cancelled')}</b><small>${ago(v.lang, o.updated_at || o.created_at)}</small></div></li>` : ''}
  </ol>
</div>
${o.status === 'done' ? html`<section class="review-box">
  <h2>${t(review ? 'revThanks' : 'revHead')}</h2>
  ${review
    ? html`<div class="t-stars is-static" aria-label="${review.rating} / 5">${[1, 2, 3, 4, 5].map((n) => html`<span class="t-star${n <= review.rating ? ' is-on' : ''}">${icon('star')}</span>`)}</div>${review.updated_at > 0 ? html` <small class="rev-edited">${t('revEdited')}</small>` : ''}${review.comment ? html`<p class="rev-comment">${review.comment}</p>` : ''}${canEditReview ? reviewActions(v, review, `/order/${o.pid}`, `or${review.id}`) : ''}`
    : html`<p class="soft">${t('revNote')}</p>
      <form method="post" action="${u(`/order/${o.pid}/review`)}" class="stack">
        <div class="t-stars" data-stars role="radiogroup" aria-label="${t('revHead')}">
          ${[1, 2, 3, 4, 5].map((n) => html`<label class="t-star" data-star="${n}"><input type="radio" name="rating" value="${n}" ${n === 5 ? 'checked' : ''} required>${icon('star')}<span class="sr">${n}</span></label>`)}
        </div>
        ${field(v, { name: 'comment', label: t('revComment'), area: true, attrs: 'maxlength="500" rows="3"' })}
        <button class="btn main">${t('revSubmit')}</button>
      </form>`}
</section>` : ''}
<p class="soft">${mine ? html`<a href="${u('/account')}">${t('orderInAccount')}</a>` : t('orderKeep')}</p>${shop.phone ? html`<a class="btn" href="tel:${shop.phone}">${icon('phone')}${t('callShop')} ${localPhone(shop.phone)}</a>` : ''}</div>` }, Object.keys(e).length ? 400 : 200);
}
const theOrder = async (c: C) => {
  limit(`look:${clientIp(c)}`, 120, MIN);
  const o = await orderBy(c.req.param('key')!);
  if (!o) throw new HTTPException(404);
  return o;
};
/** Open pages ask here whether anything changed. */
const mark = (c: C, v: string) => c.text(v, 200, { 'Cache-Control': 'no-store' });
pub.get('/live/shop', async (c) => { limit(`live:${clientIp(c)}`, 1200, MIN); return mark(c, await shopMark()); });
pub.get('/live/order/:key', async (c) => {
  limit(`live:${clientIp(c)}`, 1200, MIN); // many phones share one address here
  if (!(await orderBy(c.req.param('key')))) { limit(`look:${clientIp(c)}`, 120, MIN); throw new HTTPException(404); }
  return mark(c, await orderMark(c.req.param('key')));
});
pub.get('/order/:key', async (c) => orderPage(c, await theOrder(c)));
pub.post('/order/:key/hold', async (c) => {
  const o = await theOrder(c), to = view(c).u(`/order/${o.pid}`);
  limit(`hold:${clientIp(c)}`, 10, HOUR);
  limit(`again:${o.id}`, 3, 24 * HOUR);
  return c.redirect((await holdAgain(o)) === 'short' ? `${to}?ok=soldout` : to, 303);
});
pub.post('/order/:key/bank', async (c) => {
  const o = await theOrder(c), to = view(c).u(`/order/${o.pid}`);
  limit(`bank:${clientIp(c)}`, 30, MIN);
  if (o.status !== 'new' || o.proof_at) return c.redirect(to, 303);
  const f = await c.req.formData(), bank = await paymentAccountById(Number(str(f, 'bank_id', 12)));
  if (bank && bank.active) await setOrderBank(o.id, bank.id, bank.provider);
  return c.redirect(to, 303);
});
pub.post('/order/:key/proof', async (c) => {
  const o = await theOrder(c), v = view(c), to = v.u(`/order/${o.pid}`), wantsJson = (c.req.header('accept') || '').includes('application/json');
  // Checked before the upload is read, so only somebody with an unpaid order can send a file.
  if (o.status !== 'new' || o.proof_at) return wantsJson ? c.json({ ok: true, url: to }) : c.redirect(to, 303);
  limit(`proof:${clientIp(c)}`, 20, HOUR);
  limit(`proof:${o.id}`, 12, HOUR);
  const f = await c.req.formData(), raw = str(f, 'txn', 300).trim(), txn = normalizeTxn(raw), shot = f.get('shot'), e: Record<string, string> = {};
  if (!TXN.test(txn)) e.txn = 'errTxn';
  if (!shot || typeof shot === 'string' || !shot.size) e.shot = 'errShot';
  if (Object.keys(e).length) {
    if (wantsJson) return c.json({ ok: false, error: v.t(e.txn ? 'errTxn' : 'errShot'), fields: e }, 400);
    return orderPage(c, o, e, raw);
  }
  let proof: string;
  try { proof = await storeProof(Buffer.from(await (shot as File).arrayBuffer())); } catch (err) {
    if (err instanceof BadPhoto) {
      if (wantsJson) return c.json({ ok: false, error: v.t('errShot'), fields: { shot: 'errShot' } }, 400);
      return orderPage(c, o, { shot: 'errShot' }, raw);
    }
    throw err;
  }
  // Sent twice at once: the first one counts, the other file goes.
  if (!(await addProof(o, txn, proof))) { await dropProof(proof); return wantsJson ? c.json({ ok: true, url: to }) : c.redirect(to, 303); }
  await checkPayments(); // usually answered before the page opens again
  if (wantsJson) return c.json({ ok: true, url: `${to}?ok=proof` });
  return c.redirect(`${to}?ok=proof`, 303);
});
pub.post('/order/:key/txn', async (c) => {
  const o = await theOrder(c), to = view(c).u(`/order/${o.pid}`);
  if (!canFix(o)) return c.redirect(to, 303);
  limit(`proof:${clientIp(c)}`, 20, HOUR);
  limit(`proof:${o.id}`, 12, HOUR);
  const raw = str(await c.req.formData(), 'txn', 300).trim(), txn = normalizeTxn(raw);
  if (!TXN.test(txn)) return orderPage(c, o, { txn: 'errTxn' }, raw);
  if (await fixTxn(o, txn)) await checkPayments();
  return c.redirect(`${to}?ok=proof`, 303);
});

/* ---------- Printable Order Ticket (specific code + barcode + lookup) ---------- */
async function renderTicket(c: C, o: Order, allowFullAddress: boolean) {
  const v = view(c), { t, u } = v, shop = await settings();
  const [lines, buyer] = await Promise.all([
    linesOf(o.id),
    o.user_id ? one<{ verified_buyer: number }>('SELECT verified_buyer FROM users WHERE id = ?', o.user_id) : Promise.resolve(undefined),
  ]);
  const code = o.ticket_code || await ensureTicketCode(o.id);
  const pInfo = providerInfo(o.provider);
  const stamp = o.status === 'done' ? t('tkDone') : o.status === 'confirmed' ? t('tkConfirmed') : t('tkPaidVerifying');
  const brand = (v.lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name);
  const issued = new Intl.DateTimeFormat(v.lang === 'am' ? 'am-ET-u-ca-ethiopic' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' }).format(new Date(o.proof_at || o.created_at));
  const sub = lines.reduce((s, l) => s + l.price * l.qty, 0);
  c.header('Cache-Control', 'no-store');
  c.header('Referrer-Policy', 'same-origin');
  const body = html`<div class="wrap tk-page">
    <div class="tk-toolbar no-print">
      <a class="btn" href="${u(`/order/${o.pid}`)}">${icon('chevron')}<span>${t('orderNo', { n: o.id })}</span></a>
      <div class="acts">
        <button type="button" class="btn t-copy" hidden data-copy="${code}" data-done="${t('copied')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${code}</span></button>
        <button type="button" class="btn main" data-print-btn>${icon('printer')}<span>${t('tkPrint')}</span></button>
      </div>
    </div>
    <article class="tk-pass" aria-label="${t('tkTitle')} ${code}">
      <header class="tk-top">
        <div class="tk-brand-row">
          <img class="tk-logo" src="/univa_logo_white.svg" width="132" height="44" alt="${brand}">
          <span class="tk-stamp is-${o.status}">${stamp}</span>
        </div>
        <div class="tk-code-block">
          <small>${t('tkCode')}</small>
          <strong class="tk-code">${code}</strong>
        </div>
      </header>
      <div class="tk-perf" aria-hidden="true"><span class="tk-notch l"></span><span class="tk-dash"></span><span class="tk-notch r"></span></div>
      <div class="tk-body">
        <div class="tk-meta-grid">
          <div><small>${t('name')}</small><b>${o.name}${buyer?.verified_buyer ? html` ${verifiedBadge(t('verBuyerBadge'))}` : ''}</b></div>
          <div><small>${t('orderNo', { n: o.id })}</small><b>${issued}</b></div>
          <div><small>${t('payMethod')}</small><b>${pInfo.name}${o.txn ? html` · <span class="code">${maskRef(o.txn)}</span>` : ''}</b></div>
          <div><small>${t('m_delivery')}</small><b>${allowFullAddress && o.address ? o.address : t('ftLocation')}</b></div>
        </div>
        <ul class="tk-lines">${lines.map((l) => html`<li><span>${l.qty} × ${l.title} <small>(${sizeName(v.lang, l.size)})</small></span><b>${money(v.lang, l.price * l.qty)}</b></li>`)}</ul>
        <div class="tk-totals">
          <div><span>${t('tkSubtotal')}</span><b>${money(v.lang, sub)}</b></div>
          ${o.promo_discount > 0 ? html`<div><span>${t('tkDiscount')}</span><b>−${money(v.lang, o.promo_discount)}</b></div>` : ''}
          ${o.coin_discount > 0 ? html`<div><span>${t('tkCoinsUsed')}</span><b>−${money(v.lang, o.coin_discount)}</b></div>` : ''}
          ${o.delivery_fee > 0 ? html`<div><span>${t('deliveryFeeLbl')}</span><b>+${money(v.lang, o.delivery_fee)}</b></div>` : ''}
          <div class="tk-grand"><span>${t('total')}</span><strong>${money(v.lang, o.total)}</strong></div>
        </div>
        <div class="tk-barcode-wrap">
          ${ticketBarcodeSvg(code)}
          <small class="code">${code} · ${t('ftPayNote')}</small>
        </div>
      </div>
    </article>
  </div>`;
  return page(c, { title: `${t('tkTitle')} ${code}`, path: `/order/${o.pid}/ticket`, body });
}

pub.get('/order/:key/ticket', async (c) => {
  const o = await theOrder(c);
  if (!o.proof_at && o.status === 'new') return c.redirect(view(c).u(`/order/${o.pid}`), 303);
  const who = c.get('account');
  const full = !!who && (can(c, 'orders.view') || who.id === o.user_id);
  return renderTicket(c, o, full);
});

pub.get('/ticket', async (c) => {
  const v = view(c), { t, u } = v;
  const raw = (c.req.query('code') ?? '').trim().toUpperCase().slice(0, 24);
  if (raw) {
    limit(`tklook:${clientIp(c)}`, 30, MIN);
    const hit = await orderByTicket(raw);
    if (hit) return c.redirect(u(`/ticket/${encodeURIComponent(hit.ticket_code || raw)}`), 302);
  }
  const body = html`<div class="panel tk-lookup">
    ${eyebrow(t('tkTitle'))}
    <h1>${t('tkLookupHead')}</h1>
    <p class="soft">${t('tkLookupSub')}</p>
    ${raw ? html`<p class="alert" role="alert">${t('tkNotFound')}</p>` : ''}
    <form method="get" action="${u('/ticket')}" class="stack">
      ${field(v, { name: 'code', label: t('tkCode'), value: raw, required: true, attrs: 'placeholder="UNV-XXXX-XXXX" maxlength="24" autocomplete="off" spellcheck="false"' })}
      <button class="btn main wide">${icon('ticket')}<span>${t('tkLookupBtn')}</span></button>
    </form>
  </div>`;
  return page(c, { title: t('tkTitle'), desc: t('tkLookupSub'), path: '/ticket', body });
});

pub.get('/ticket/:code', async (c) => {
  limit(`tklook:${clientIp(c)}`, 30, MIN);
  const code = c.req.param('code').trim().toUpperCase().slice(0, 24);
  const o = await orderByTicket(code);
  if (!o) return c.redirect(`${view(c).u('/ticket')}?code=${encodeURIComponent(code)}`, 302);
  const who = c.get('account');
  const full = !!who && (can(c, 'orders.view') || who.id === o.user_id);
  return renderTicket(c, o, full);
});

pub.post('/order/:key/review', async (c) => {
  const o = await theOrder(c), to = view(c).u(`/order/${o.pid}`);
  if (o.status !== 'done') return c.redirect(to, 303);
  limit(`review:${clientIp(c)}`, 20, HOUR);
  const f = await c.req.formData();
  const rating = Math.max(1, Math.min(5, Math.round(Number(str(f, 'rating', 2)) || 5)));
  const comment = clean(str(f, 'comment', 500));
  const now = Date.now();
  await run(
    'INSERT INTO order_reviews (order_id, user_id, rating, comment, created_at, updated_at) VALUES (?,?,?,?,?,0) ON CONFLICT (order_id) DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = ?',
    o.id, o.user_id, rating, comment, now, now,
  );
  return c.redirect(`${to}?ok=review`, 303);
});

pub.post('/review/:id{\\d+}/edit', async (c) => {
  const who = c.get('account'), v = view(c);
  if (!who) return c.redirect(v.u('/sign-in'), 303);
  limit(`rev-edit:${who.id}`, 30, HOUR);
  const id = Number(c.req.param('id'));
  const r = await one<{ id: number; user_id: number | null; order_id: number }>('SELECT id, user_id, order_id FROM order_reviews WHERE id = ?', id);
  if (!r) throw new HTTPException(404);
  if (!can(c, 'reviews.edit') && (r.user_id === null || who.id !== r.user_id)) throw new HTTPException(403);
  const f = await c.req.formData();
  const rating = Math.max(1, Math.min(5, Math.round(Number(str(f, 'rating', 2)) || 5)));
  const comment = clean(str(f, 'comment', 500));
  const next = localPath(str(f, 'next', 300), '/');
  await run('UPDATE order_reviews SET rating = ?, comment = ?, updated_at = ? WHERE id = ?', rating, comment, Date.now(), id);
  if (can(c, 'reviews.edit')) await logAudit(c, 'review.edit', `review:${id}`, `Order #${r.order_id} -> ${rating}★`);
  return c.redirect(`${v.u(next)}?ok=revUpdated`, 303);
});

pub.post('/review/:id{\\d+}/delete', async (c) => {
  const who = c.get('account'), v = view(c);
  if (!who) return c.redirect(v.u('/sign-in'), 303);
  limit(`rev-del:${who.id}`, 30, HOUR);
  const id = Number(c.req.param('id'));
  const r = await one<{ id: number; user_id: number | null; order_id: number }>('SELECT id, user_id, order_id FROM order_reviews WHERE id = ?', id);
  if (!r) throw new HTTPException(404);
  if (!can(c, 'reviews.edit') && (r.user_id === null || who.id !== r.user_id)) throw new HTTPException(403);
  const f = await c.req.formData();
  const next = localPath(str(f, 'next', 300), '/');
  await run('DELETE FROM order_reviews WHERE id = ?', id);
  if (can(c, 'reviews.edit')) await logAudit(c, 'review.delete', `review:${id}`, `Order #${r.order_id} deleted`);
  return c.redirect(`${v.u(next)}?ok=revDeleted`, 303);
});

for (const key of HELP_KEYS) pub.get(`/${key}`, async (c) => {
  const v = view(c), s = await settings(), h = HELP[key][v.lang], trail = [{ name: v.t('home'), path: '/' }, { name: v.t(key === 'ordering' ? 'howTo' : key) }];
  const custom = await siteContent(key).catch(() => undefined);
  const customText = custom ? (v.lang === 'am' ? custom.val_am || custom.val_en : custom.val_en).trim() : '';
  const paras = customText ? customText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : [];
  const contact = [v.lang === 'am' ? s.addressAm || s.address : s.address, v.lang === 'am' ? s.hoursAm || s.hours : s.hours].filter(Boolean).join('. ');
  const faqLd = key === 'faq' && !paras.length ? [{
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: h.sections.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }] : [];
  return page(c, { title: h.title, desc: h.desc, path: `/${key}`, ogType: 'article', index: true, ld: [crumbsLd(v, trail), ...faqLd],
    body: html`<article class="wrap narrow article">${crumbs(v, trail)}<h1>${h.title}</h1>
${paras.length ? paras.map((p) => html`<p>${p}</p>`) : h.sections.map(([head, p]) => html`<h2>${head}</h2><p>${p}</p>`)}
${s.phone || contact ? html`<h2>${v.t('shopDetails')}</h2>${contact ? html`<p>${contact}</p>` : ''}${s.phone ? html`<p><a href="tel:${s.phone}">${localPhone(s.phone)}</a></p>` : ''}` : ''}</article>` });
});

export const files = new Hono<Env>();
files.get('/manifest.webmanifest', async (c) => {
  const s = await settings().catch(() => ({} as Awaited<ReturnType<typeof settings>>));
  const name = s.siteName || config.name;
  return c.json({
    id: '/',
    name,
    short_name: name,
    description: s.taglineEn || 'Online marketplace in Hawassa, Sidama — delivery across Ethiopia.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0b0b0e',
    theme_color: '#0b0b0e',
    lang: 'en',
    categories: ['shopping', 'lifestyle'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Shop all', short_name: 'Shop', url: '/shop', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'My bag', short_name: 'Bag', url: '/bag', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'My orders', short_name: 'Orders', url: '/account/orders', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
      { name: 'Rewards', short_name: 'Rewards', url: '/rewards', icons: [{ src: '/icon-192.png', sizes: '192x192' }] },
    ],
  }, 200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
});
files.get('/.well-known/security.txt', (c) => {
  const email = config.contactEmail || 'security@univa.et';
  return c.text(`Contact: mailto:${email}\nCanonical: ${config.origin}/.well-known/security.txt\nPreferred-Languages: en, am\nExpires: 2027-12-31T23:59:59.000Z\n`);
});
files.get('/robots.txt', (c) => {
  const priv = ['/bag', '/saved', '/account', '/owner', '/order', '/ticket', '/sign-in', '/sign-up', '/welcome', '/forgot', '/reset', '/rewards'];
  const lines = priv.flatMap((p) => [`Disallow: ${p}`, `Disallow: /am${p}`]);
  return c.text(`User-agent: *\nAllow: /\n${lines.join('\n')}\n\nSitemap: ${config.origin}/sitemap.xml\n`);
});
files.get('/sitemap.xml', async (c) => {
  limit(`sitemap:${clientIp(c)}`, 20, MIN);
  const n = await categoryCounts(), items = await publicItems(), shops = await publicShops(), kitchens = await publicShops('restaurant');
  const photos = items.length ? await all<{ item_id: number; id: string }>('SELECT DISTINCT ON (item_id) item_id, id FROM photos WHERE item_id = ANY(?) ORDER BY item_id, pos', items.map((i) => i.id)) : [];
  const photoByItem = new Map(photos.map((p) => [p.item_id, p.id]));
  type Entry = { p: string; m?: number; freq: string; pri: string; img?: string; imgTitle?: string };
  const entries: Entry[] = [
    { p: '/', freq: 'daily', pri: '1.0' },
    ...(Object.keys(n).length ? [{ p: '/shop', freq: 'daily', pri: '0.9' }] : []),
    ...CATEGORIES.filter((k) => n[k.slug]).map((k) => ({ p: `/shop/${k.slug}`, freq: 'daily', pri: '0.8' })),
    ...items.map((i) => ({ p: `/item/${slugOf(i)}`, m: i.updated_at, freq: 'weekly', pri: '0.7', img: photoByItem.get(i.id), imgTitle: i.title })),
    ...(shops.length ? [{ p: '/shops', freq: 'daily', pri: '0.8' }, ...shops.map((m) => ({ p: `/shops/${m.slug}`, m: m.fresh_at, freq: 'weekly', pri: '0.6' }))] : []),
    ...(kitchens.length ? [{ p: '/food', freq: 'daily', pri: '0.8' }, ...kitchens.map((m) => ({ p: `/food/${m.slug}`, m: m.fresh_at, freq: 'weekly', pri: '0.6' }))] : []),
    ...HELP_KEYS.map((k) => ({ p: `/${k}`, freq: 'monthly', pri: '0.5' })),
  ];
  const en = (p: string) => escXml(config.origin + p);
  const am = (p: string) => escXml(`${config.origin}/am${p === '/' ? '' : p}`);
  const alt = (p: string) => `<xhtml:link rel="alternate" hreflang="en" href="${en(p)}"/><xhtml:link rel="alternate" hreflang="am" href="${am(p)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${en(p)}"/>`;
  const body = entries.flatMap((e) => {
    const imgXml = e.img ? `<image:image><image:loc>${escXml(`${config.origin}/photo/${e.img}.webp`)}</image:loc>${e.imgTitle ? `<image:title>${escXml(e.imgTitle)}</image:title>` : ''}</image:image>` : '';
    const lastmod = e.m ? `<lastmod>${new Date(e.m).toISOString()}</lastmod>` : '';
    return [en(e.p), am(e.p)].map((loc) => `<url><loc>${loc}</loc>${lastmod}<changefreq>${e.freq}</changefreq><priority>${e.pri}</priority>${alt(e.p)}${imgXml}</url>`);
  }).join('\n');
  return c.body(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>`, 200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
});

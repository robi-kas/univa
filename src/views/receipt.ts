/**
 * The paid-order receipt: a small printer that prints the real order, line by line, and can be torn off by pulling the paper.
 * Adapted from the free "Receipt Printer" by emiralbayrak038 (21st.dev), rebuilt without React for the strict CSP:
 * everything here is markup; public/app.js only animates it (CSS custom properties and classes).
 */
import { html } from 'hono/html';
import type { Line, Order } from '../orders.ts';
import { money, num, sizeName } from '../i18n.ts';
import type { V } from './layout.ts';

/** Bars from the ticket code, so every receipt has its own barcode (decoration, not a scannable code). */
function bars(code: string) {
  let seed = [...code].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9973, 7);
  return Array.from({ length: 55 }, (_, i) => {
    seed = (seed * 16807 + i) % 2147483647;
    const w = [1.3, 2.6, 1.3, 3.2, 0, 2][seed % 6]!;
    return w ? html`<rect x="${i * 4}" width="${w}" height="34"/>` : '';
  });
}

export function receipt(v: V, o: Order, lines: Line[], shopName: string, address: string, ticket: string) {
  const { t } = v;
  const sub = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const when = new Intl.DateTimeFormat(v.lang === 'am' ? 'am-ET' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Addis_Ababa' }).format(new Date(o.created_at));
  const row = (label: unknown, value: string, cls = '') => html`<p class="rp-line${cls}"><span>${label}</span><span>${value}</span></p>`;
  return html`<section class="rp" data-receipt aria-label="${t('rpTitle')}"
    data-l-idle="${t('rpPrint')}" data-l-printing="${t('rpPrinting')}" data-l-printed="${t('rpTear')}" data-l-torn="${t('rpAgain')}"
    data-s-idle="${t('rpReady')}" data-s-printing="${t('rpPrinting')}" data-s-printed="${t('rpPull')}" data-s-torn="${t('rpThanks')}">
    <div class="rp-printer">
      <div class="rp-screen">
        <div><p class="rp-lbl">${t('total')}</p><p class="rp-total">${money(v.lang, o.total)}</p></div>
        <p class="rp-status" role="status"><span data-rp-status>${t('rpReady')}</span><i class="rp-led" aria-hidden="true"></i></p>
      </div>
      <button type="button" class="rp-btn" data-rp-btn><span data-rp-label>${t('rpPrint')}</span></button>
      <div class="rp-slot" aria-hidden="true"><span class="rp-stub"></span></div>
    </div>
    <div class="rp-window">
      <div class="rp-paper" data-rp-paper role="group" aria-label="${t('rpTitle')}">
        <div class="rp-sheet">
          <p class="rp-store">${shopName}</p>
          ${address ? html`<p class="rp-center">${address}</p>` : ''}
          <div class="rp-rule"></div>
          ${row(t('orderNo', { n: o.id }), ticket)}
          <p>${when}</p>
          <div class="rp-rule"></div>
          ${lines.map((l) => row(html`${l.qty}× ${l.title} <small>${sizeName(v.lang, l.size)}</small>`, num(l.price * l.qty)))}
          <div class="rp-rule"></div>
          ${row(t('tkSubtotal'), num(sub))}
          ${o.promo_discount > 0 ? row(`${t('tkDiscount')}${o.promo_code ? ` (${o.promo_code})` : ''}`, `−${num(o.promo_discount)}`) : ''}
          ${o.coin_discount > 0 ? row(t('tkCoinsUsed'), `−${num(o.coin_discount)}`) : ''}
          ${o.delivery_fee > 0 ? row(t('deliveryFeeLbl'), num(o.delivery_fee)) : ''}
          ${row(t('total'), money(v.lang, o.total), ' is-total')}
          <svg class="rp-bars" viewBox="0 0 220 34" preserveAspectRatio="none" aria-hidden="true">${bars(ticket || String(o.id))}</svg>
          <p class="rp-center rp-code">${ticket}</p>
          <p class="rp-center">${t('rpBye')}</p>
        </div>
      </div>
    </div>
  </section>`;
}

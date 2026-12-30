// Comfort only. Every page works without this file.
const $ = (s, r = document) => r.querySelector(s);

// Close header dropdowns (language picker, mobile menu) when clicking outside, opening another, or pressing Escape.
document.addEventListener('click', (e) => {
  for (const d of document.querySelectorAll('details[data-drop][open]')) {
    if (!d.contains(e.target) && !d._portal?.contains(e.target)) d.open = false;
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of document.querySelectorAll('details[data-drop][open]')) {
    d.open = false;
    d.querySelector('summary')?.focus();
  }
});

// Filters are folded on phones. On wide screens the stylesheet shows them; this does the same for older browsers.
const filters = $('.filters');
if (filters && matchMedia('(min-width: 860px)').matches) filters.open = true;

// Empty filter fields do not belong in the address.
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.dataset.confirm && !confirm(f.dataset.confirm)) return e.preventDefault();
  if (f.method === 'get') for (const el of f.elements) if (el.name && !el.value && !el.disabled) { el.disabled = true; el.dataset.off = ''; }
  if (f.method === 'post') {
    if (f.dataset.sent) return e.preventDefault();
    f.dataset.sent = '1';
    setTimeout(() => delete f.dataset.sent, 8000);
  }
});
addEventListener('pageshow', () => {
  for (const el of document.querySelectorAll('[data-off]')) { el.disabled = false; delete el.dataset.off; }
  for (const f of document.forms) delete f.dataset.sent;
});

// Thumbnails move the gallery, highlight the active thumb, update the counter & YouTube ambient glow.
const thumbs = $('.thumbs');
if (thumbs) {
  const thumbLinks = [...thumbs.querySelectorAll('a')];
  const slides = $('.slides');
  const glow = $('[data-pd-glow]');
  const counter = $('[data-pd-counter]');
  const setActive = (idx) => {
    thumbLinks.forEach((a, n) => (n === idx ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    const slide = slides?.children[idx];
    if (glow && slide?.dataset.src) glow.src = slide.dataset.src;
    if (counter) counter.textContent = `${idx + 1} / ${thumbLinks.length}`;
  };
  thumbs.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    const idx = thumbLinks.indexOf(a);
    const li = document.getElementById(a.hash.slice(1));
    if (li) li.parentElement.scrollTo({ left: li.offsetLeft - li.parentElement.offsetLeft });
    if (idx >= 0) setActive(idx);
  });
  let scrollT;
  slides?.addEventListener('scroll', () => {
    clearTimeout(scrollT);
    scrollT = setTimeout(() => {
      const idx = Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
      if (idx >= 0 && idx < thumbLinks.length) setActive(idx);
    }, 80);
  }, { passive: true });
}

// Photos: preview them, and shrink large ones first to save mobile data.
function photos(form) {
const input = form && $('input[type=file]', form);
input?.addEventListener('change', async () => {
  const max = Number(form.dataset.photos), box = $('[data-preview]', form), keep = new DataTransfer();
  box.replaceChildren();
  for (const file of [...input.files].slice(0, max)) {
    const small = await shrink(file).catch(() => file);
    keep.items.add(small);
    const img = new Image(96, 72);
    img.alt = '';
    img.className = 't-dz-thumb';
    img.src = URL.createObjectURL(small);
    img.onload = () => URL.revokeObjectURL(img.src);
    if (box.tagName === 'UL') {
      const li = document.createElement('li');
      li.append(img);
      box.append(li);
    } else box.append(img);
  }
  input.files = keep.files;
});
}
async function shrink(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 600_000) return file;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  return blob && blob.size < file.size ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
}

// In the bag, a new quantity is sent at once. Without this script there is a button for it.
function autos() {
  for (const s of document.querySelectorAll('[data-auto]')) {
    $('[data-auto-button]', s.form).hidden = true;
    s.addEventListener('change', () => s.form.requestSubmit());
  }
}

// One-tap animated Add to bag: zero reload, live bouncing bag count, floating "+1", Snapicon bag swing.
function bumpBagBadges(count) {
  const g = window.gsap;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const deskBtn = $('.sell-button');
  if (deskBtn) {
    let badge = $('.count', deskBtn);
    if (count > 0) {
      if (!badge) {
        badge = document.createElement('b');
        badge.className = 'count';
        deskBtn.append(badge);
      }
      badge.textContent = String(count);
      if (g && !reduce) g.fromTo(badge, { scale: 0.45 }, { scale: 1, duration: 0.46, ease: 'back.out(2.6)' });
    }
    const bagSvg = $('svg[data-snap="handbag"]', deskBtn);
    if (bagSvg) snapPlay(bagSvg);
  }
  const fab = $('.nb-fab');
  if (fab) {
    let badge = $('.nb-fab-badge', fab);
    if (count > 0) {
      if (!badge) {
        badge = document.createElement('b');
        badge.className = 'nb-fab-badge';
        fab.append(badge);
      }
      badge.textContent = String(count);
      if (g && !reduce) {
        g.fromTo(badge, { scale: 0.4 }, { scale: 1, duration: 0.46, ease: 'back.out(2.6)' });
        g.fromTo(fab, { scale: 0.9 }, { scale: 1, duration: 0.42, ease: 'back.out(2.2)', clearProps: 'transform' });
      }
    }
    const bagSvg = $('svg[data-snap="handbag"]', fab);
    if (bagSvg) snapPlay(bagSvg);
  }
}

function floatPlusOne(btn) {
  const g = window.gsap;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = btn.getBoundingClientRect();
  const pop = document.createElement('span');
  pop.className = 'add-pop';
  pop.textContent = '+1';
  pop.style.left = `${r.left + r.width / 2 - 16}px`;
  pop.style.top = `${r.top - 6}px`;
  document.body.append(pop);
  if (g) {
    g.fromTo(pop,
      { y: 6, scale: 0.65, opacity: 0 },
      { y: -38, scale: 1.08, opacity: 1, duration: 0.28, ease: 'back.out(2)', onComplete: () => {
        g.to(pop, { y: -56, scale: 0.9, opacity: 0, duration: 0.34, ease: 'power2.in', onComplete: () => pop.remove() });
      } }
    );
  } else {
    setTimeout(() => pop.remove(), 600);
  }
}

document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!('quickAdd' in f.dataset) || e.defaultPrevented) return;
  e.preventDefault();
  const btn = $('button[type="submit"], button:not([type])', f);
  const lbl = $('.add-lbl', btn);
  const orig = lbl?.textContent ?? '';
  btn.disabled = true;
  if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.gsap.fromTo(btn, { scale: 0.93 }, { scale: 1, duration: 0.32, ease: 'back.out(2.2)' });
  }
  const r = await fetch(f.action, {
    method: 'POST',
    body: new FormData(f),
    headers: { Accept: 'application/json' },
  }).catch(() => null);
  delete f.dataset.sent;
  btn.disabled = false;
  if (!r || !r.ok) return f.submit();
  const data = await r.json().catch(() => null);
  if (!data) return f.submit();

  clearTimeout(btn._t);
  btn.classList.remove('is-added', 'is-err');
  if (data.ok === 'added') {
    btn.classList.add('is-added');
    if (lbl) lbl.textContent = f.dataset.added || 'Added';
    let qty = $('.btn-qty', btn);
    if (data.itemQty > 0 && f.classList.contains('card-add')) {
      if (!qty) {
        qty = document.createElement('b');
        qty.className = 'btn-qty';
        btn.append(qty);
      }
      qty.textContent = String(data.itemQty);
    }
    bumpBagBadges(data.count);
    floatPlusOne(btn);
    if (window.univaToast) {
      const cfg = document.getElementById('gt-config')?.dataset;
      const itemTitle = f.closest('.listing-card')?.querySelector('.listing-info h2, .listing-info h3')?.textContent?.trim()
        || (f.classList.contains('pd-buy') ? $('main h1')?.textContent?.trim() : '')
        || undefined;
      window.univaToast.success(f.dataset.added || 'Added to bag', {
        description: itemTitle,
        action: cfg?.bagUrl ? { label: cfg.viewBag || 'View bag', href: cfg.bagUrl } : undefined,
      });
    }
  } else {
    btn.classList.add('is-err');
    const msg = data.ok === 'full' ? (f.dataset.full || 'Bag full') : (f.dataset.soldout || 'Sold out');
    if (lbl) lbl.textContent = msg;
    window.univaToast?.error(msg);
  }
  btn._t = setTimeout(() => {
    btn.classList.remove('is-added', 'is-err');
    if (lbl) lbl.textContent = orig;
  }, 1350);
});

// Hearts save in place. On /saved, un-hearting animates the card smoothly out. Without this script the form opens the saved page instead.
document.addEventListener('submit', async (e) => {
  const f = e.target;
  if (!('save' in f.dataset) || e.defaultPrevented) return;
  e.preventDefault();
  const b = f.querySelector('button'), on = b.getAttribute('aria-pressed') !== 'true';
  const r = await fetch(f.action, { method: 'POST', body: new URLSearchParams(), redirect: 'manual' }).catch(() => null);
  delete f.dataset.sent;
  if (r?.type !== 'opaqueredirect') return f.submit();
  b.setAttribute('aria-pressed', on);
  b.classList.toggle('is-saved', on);
  const cfg = document.getElementById('gt-config')?.dataset;
  if (window.univaToast) {
    if (on) {
      window.univaToast.success(cfg?.savedOk || 'Saved to wishlist', {
        action: cfg?.savedUrl && !f.closest('[data-saved-grid]') ? { label: cfg.view || 'View', href: cfg.savedUrl } : undefined,
      });
    } else {
      window.univaToast.info(cfg?.removedOk || 'Removed from wishlist');
    }
  }
  // If we removed an item inside the /saved grid, smoothly animate it away and reload when empty.
  const savedGrid = f.closest('[data-saved-grid]');
  if (!on && savedGrid) {
    const li = f.closest('.listing-card');
    if (li) {
      const done = () => {
        li.remove();
        const left = savedGrid.querySelectorAll('.listing-card').length;
        const countEl = $('[data-saved-count] span');
        if (countEl) countEl.textContent = countEl.textContent.replace(/\d+/, String(left));
        if (left === 0) location.reload();
      };
      if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.gsap.to(li, { scale: 0.9, opacity: 0, duration: 0.24, ease: 'power2.in', onComplete: done });
      } else {
        done();
      }
    }
  }
});

// Ticking several pieces: count them, and ask for a size only where one is ticked. Choosing a size ticks the piece.
const bar = document.getElementById('pick');
if (bar) {
  const sync = () => {
    let n = 0;
    for (const b of document.querySelectorAll('input[name=pick]')) {
      const size = $('select', b.closest('.pick-row'));
      if (size) size.required = b.checked;
      n += b.checked;
    }
    const p = $('[data-pick-count]', bar);
    p.textContent = n ? p.dataset.text.replace('{n}', n) : '';
  };
  document.addEventListener('change', (e) => {
    if (e.target.form !== bar) return;
    if (e.target.matches('select') && e.target.value) $('input', e.target.closest('.pick-row')).checked = true;
    sync();
  });
  bar.addEventListener('reset', () => setTimeout(sync));
  addEventListener('pageshow', () => setTimeout(sync));
}

// Copy text reliably on HTTPS/localhost (Clipboard API) and plain-HTTP LAN phones (execCommand fallback).
async function copyText(text) {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { /* fall through to textarea copy */ }
  }
  const prevFocus = document.activeElement;
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.className = 'copy-bin';
  ta.setAttribute('aria-hidden', 'true');
  ta.setAttribute('tabindex', '-1');
  ta.setAttribute('inputmode', 'none');
  ta.readOnly = false;
  document.body.appendChild(ta);
  let ok = false;
  try {
    const sel = window.getSelection();
    const savedRange = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
    if (sel) {
      sel.removeAllRanges();
      if (savedRange) sel.addRange(savedRange);
    }
  } catch {
    ok = false;
  } finally {
    ta.remove();
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
  }
  return ok;
}

// Copy the amount and the number with transitions.dev Copy-to-clipboard icon morph. The buttons stay hidden without this script.
function copies() {
  for (const b of document.querySelectorAll('[data-copy][hidden]')) {
    b.hidden = false;
    const lbl = $('.t-copy-lbl', b);
    const was = lbl ? lbl.textContent : b.textContent;
    b.addEventListener('click', async () => {
      const value = b.dataset.copy || '';
      const ok = await copyText(value);
      const cfg = document.getElementById('gt-config')?.dataset;
      if (!ok) {
        window.univaToast?.error('Could not copy automatically. Long-press the number to copy.');
        return;
      }
      b.classList.add('is-copied');
      if (lbl) lbl.textContent = b.dataset.done;
      else b.textContent = b.dataset.done;
      window.univaToast?.info(b.dataset.done || cfg?.copied || 'Copied', { description: value });
      clearTimeout(b._ct);
      b._ct = setTimeout(() => {
        b.classList.remove('is-copied');
        if (lbl) lbl.textContent = was;
        else b.textContent = was;
      }, 1800);
    });
  }
}
photos($('form[data-photos]'));
autos();
copies();

// Open pages follow the shop: a new order, a confirmed payment or a sold piece shows up without reloading.
const main = $('main[data-live]');
if (main) {
  // Never pull a form away from somebody who is filling it in.
  const inUse = (el) => [...el.querySelectorAll('input, textarea, select')].some((f) => f === document.activeElement
    || (f.type === 'checkbox' || f.type === 'radio' ? f.checked !== f.defaultChecked : f.type === 'file' ? f.files.length : f.matches('select') ? [...f.options].some((o) => o.defaultSelected) && !f.selectedOptions[0]?.defaultSelected : f.type !== 'hidden' && f.value !== f.defaultValue));
  const parts = (d) => [...d.querySelectorAll('[data-part]')];
  const every = main.dataset.every * 1000;
  let timer, busy = false;
  const look = async () => {
    clearTimeout(timer);
    if (busy) return;
    busy = true;
    let wait = document.hidden ? 30_000 : every;
    try {
      const r = await fetch(main.dataset.live, { redirect: 'manual', cache: 'no-store' });
      if (r.type === 'opaqueredirect') return location.reload(); // signed out
      if (!r.ok) wait = 30_000;
      else if ((await r.text()) !== main.dataset.v && !parts(document).some(inUse)) {
        const url = new URL(location.href);
        url.searchParams.delete('ok');
        url.hash = '';
        const page = await fetch(url, { cache: 'no-store' });
        const next = page.ok && new DOMParser().parseFromString(await page.text(), 'text/html'), fresh = next && $('main[data-live]', next), now = parts(document);
        if (fresh && !now.some(inUse)) {
          const news = parts(next), same = news.length === now.length;
          if (same) now.forEach((el, i) => el.innerHTML !== news[i].innerHTML && el.replaceWith(document.adoptNode(news[i])));
          else main.replaceChildren(...document.adoptNode(fresh).childNodes);
          main.dataset.v = fresh.dataset.v;
          document.title = next.title;
          $('.flash')?.remove();
          photos($('form[data-photos]'));
          copies();
          initGlassSelects();
          initSkeletonImages();
          initProgressBars();
        }
      }
    } catch { wait = 30_000; } finally { busy = false; }
    timer = setTimeout(look, wait);
  };
  timer = setTimeout(look, every);
  document.addEventListener('visibilitychange', () => document.hidden || look());
}

// Real glass (WebGL) where the device can carry it. Everywhere else the panes stay plain white.
const slot = $('[data-glass]');
if (slot && matchMedia('(min-width: 860px) and (prefers-reduced-motion: no-preference) and (prefers-contrast: no-preference)').matches && !navigator.connection?.saveData && (navigator.deviceMemory ?? 8) >= 4)
  addEventListener('load', () => (window.requestIdleCallback ?? setTimeout)(() => {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    const gpu = gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    // Drawn by the processor it takes over a second, so those visitors keep the plain pane.
    if (gl && !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) import(slot.dataset.src).catch(() => {});
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }));

// Phone glassmorphic bottom nav bar: GSAP liquid-glass pill morph, sheen sweep, and tactile springs.
const nbWrap = $('[data-nb]');
if (nbWrap) {
  const nb = $('.nb', nbWrap);
  const pill = $('.nb-pill', nbWrap);
  const sheen = $('.nb-sheen', nbWrap);
  const fab = $('.nb-fab', nbWrap);
  const items = [...nbWrap.querySelectorAll('.nb-item')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = () => matchMedia('(max-width: 859px)').matches;
  const key = 'univa-nb-from';

  const measure = (el) => {
    const nr = nb.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - nr.left, y: r.top - nr.top, w: Math.max(44, r.width), h: r.height };
  };

  const sweep = (delay = 0) => {
    if (!sheen || !window.gsap || reduce) return;
    window.gsap.fromTo(sheen,
      { xPercent: -120, opacity: 0 },
      { xPercent: 420, opacity: 0.75, duration: 0.85, delay, ease: 'power2.inOut', onComplete: () => window.gsap.set(sheen, { opacity: 0 }) }
    );
  };

  const placePill = (animate) => {
    if (!isMobile() || !pill) return;
    const activeEl = items.find((el) => el.classList.contains('on'));
    if (!activeEl) {
      if (window.gsap) window.gsap.set(pill, { opacity: 0 });
      else pill.style.opacity = '0';
      return;
    }
    const to = measure(activeEl);
    let from = null;
    try {
      const saved = sessionStorage.getItem(key);
      if (saved) from = JSON.parse(saved);
      sessionStorage.removeItem(key);
    } catch { /* ignore */ }

    const g = window.gsap;
    pill.style.height = `${to.h}px`;
    if (!g || reduce || !animate) {
      pill.style.width = `${to.w}px`;
      pill.style.transform = `translate3d(${to.x}px, ${to.y}px, 0)`;
      pill.style.opacity = '1';
      return;
    }

    const fromEl = from?.id ? items.find((el) => el.dataset.nbId === from.id) : null;
    if (fromEl && fromEl !== activeEl) {
      const start = measure(fromEl);
      g.fromTo(pill,
        { x: start.x, y: start.y, width: start.w, opacity: 1, scaleX: 1, scaleY: 1 },
        { x: to.x, y: to.y, width: to.w, opacity: 1, duration: 0.5, ease: 'elastic.out(0.9, 0.72)' }
      );
      g.to(pill, {
        keyframes: [
          { scaleX: 1.14, scaleY: 0.92, duration: 0.12, ease: 'power2.out' },
          { scaleX: 0.96, scaleY: 1.04, duration: 0.16, ease: 'power1.inOut' },
          { scaleX: 1, scaleY: 1, duration: 0.22, ease: 'elastic.out(1, 0.65)' },
        ],
      });
      g.fromTo($('.nb-ico', activeEl), { y: 2, scale: 0.86 }, { y: 0, scale: 1, duration: 0.4, ease: 'back.out(2)' });
      const activeSvg = $('svg[data-snap]', activeEl);
      if (activeSvg) setTimeout(() => snapPlay(activeSvg), 70);
      sweep(0.04);
    } else {
      g.set(pill, { x: to.x, y: to.y, width: to.w, scaleX: 1, scaleY: 1, opacity: 1 });
    }
  };

  // Keep the dock rock-solid across tab switches; only animate its entrance once per session!
  const enter = () => {
    if (!isMobile()) return;
    let seen = false;
    try { seen = sessionStorage.getItem('univa-nb-seen') === '1'; sessionStorage.setItem('univa-nb-seen', '1'); } catch { /* ignore */ }
    const g = window.gsap;
    if (g && !reduce && !seen) {
      g.fromTo(nb, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'transform,opacity' });
      if (fab) g.fromTo(fab, { scale: 0.78 }, { scale: 1, duration: 0.5, delay: 0.08, ease: 'back.out(1.8)', clearProps: 'transform' });
      sweep(0.2);
    }
    placePill(true);
  };

  // Instant visual feedback on tap + remember previous tab for cross-page liquid morph.
  for (const el of items) {
    el.addEventListener('click', () => {
      const current = items.find((i) => i.classList.contains('on'));
      try { sessionStorage.setItem(key, JSON.stringify({ id: current?.dataset.nbId ?? '' })); } catch { /* ignore */ }
      if (el !== current) {
        items.forEach((i) => i.classList.toggle('on', i === el));
        if (window.gsap && !reduce && isMobile()) {
          const to = measure(el);
          window.gsap.to($('.nb-ico', el), { scale: 0.88, duration: 0.08, yoyo: true, repeat: 1, ease: 'power2.out' });
          if (pill) window.gsap.to(pill, { x: to.x, y: to.y, width: to.w, height: to.h, scaleX: 1.12, opacity: 1, duration: 0.16, ease: 'power2.out' });
        }
      }
    });
  }

  if (fab) {
    const press = () => window.gsap && !reduce && isMobile() && window.gsap.to(fab, { scale: 0.9, duration: 0.1, ease: 'power2.out' });
    const release = () => window.gsap && !reduce && isMobile() && window.gsap.to(fab, { scale: 1, duration: 0.36, ease: 'back.out(2.2)' });
    fab.addEventListener('pointerdown', press);
    fab.addEventListener('pointerup', release);
    fab.addEventListener('pointerleave', release);
    fab.addEventListener('click', () => {
      const current = items.find((i) => i.classList.contains('on'));
      try { sessionStorage.setItem(key, JSON.stringify({ id: current?.dataset.nbId ?? '' })); } catch { /* ignore */ }
    });
  }

  requestAnimationFrame(enter);
  document.fonts?.ready?.then(() => placePill(false));
  addEventListener('resize', () => placePill(false));
  addEventListener('pageshow', (e) => { if (e.persisted) placePill(false); });
}

// Snapicon (https://snapicon.dev) micro-animations driven by GSAP (zero extra runtime, strict CSP safe).
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const snapBusy = new WeakSet();
function snapPlay(svg) {
  const g = window.gsap;
  if (!g || reduceMotion || !svg || snapBusy.has(svg)) return;
  const kind = svg.dataset.snap;
  if (!kind || kind === 'menu') return;
  snapBusy.add(svg);
  const done = () => snapBusy.delete(svg);

  if (kind === 'search') {
    g.timeline({ onComplete: done })
      .to(svg, { x: -1.5, y: -2, rotate: -14, scale: 1.08, duration: 0.2, ease: 'power2.out' })
      .to(svg, { x: 2, y: -1, rotate: 10, scale: 1.12, duration: 0.24, ease: 'power1.inOut' })
      .to(svg, { x: -0.5, y: 1, rotate: -4, scale: 1.04, duration: 0.16, ease: 'power1.inOut' })
      .to(svg, { x: 0, y: 0, rotate: 0, scale: 1, duration: 0.2, ease: 'elastic.out(1, 0.6)' });
  } else if (kind === 'heart') {
    g.timeline({ onComplete: done })
      .to(svg, { scaleX: 0.94, scaleY: 1.06, y: 1, rotate: -2, duration: 0.08, ease: 'power1.out' })
      .to(svg, { scaleX: 1.18, scaleY: 1.22, y: -2.5, rotate: 3, duration: 0.16, ease: 'power2.out' })
      .to(svg, { scaleX: 0.96, scaleY: 0.94, y: 0.5, rotate: -1, duration: 0.14, ease: 'power1.inOut' })
      .to(svg, { scaleX: 1.06, scaleY: 1.06, y: -1, rotate: 0, duration: 0.12, ease: 'power1.out' })
      .to(svg, { scaleX: 1, scaleY: 1, y: 0, rotate: 0, duration: 0.18, ease: 'power2.out' });
  } else if (kind === 'handbag') {
    const body = $('.sn-bag-body', svg), handle = $('.sn-bag-handle', svg);
    g.timeline({ onComplete: done })
      .to(body, { y: 2, scaleY: 0.95, duration: 0.18, ease: 'power2.out' }, 0)
      .to(body, { y: -1, scaleY: 1.04, duration: 0.22, ease: 'power1.inOut' }, 0.18)
      .to(body, { y: 0, scaleY: 1, duration: 0.26, ease: 'elastic.out(1, 0.6)' }, 0.4)
      .to(handle, { rotate: -15, scaleX: 1.08, duration: 0.18, ease: 'power2.out' }, 0)
      .to(handle, { rotate: 12, scaleX: 0.96, duration: 0.2, ease: 'power1.inOut' }, 0.18)
      .to(handle, { rotate: -4, duration: 0.16, ease: 'power1.inOut' }, 0.38)
      .to(handle, { rotate: 0, scaleX: 1, duration: 0.18, ease: 'power2.out' }, 0.54);
  } else if (kind === 'user') {
    const head = $('.sn-user-head', svg);
    g.timeline({ onComplete: done })
      .to(head, { rotate: -14, x: -1, y: -1.5, duration: 0.15, ease: 'power2.out' })
      .to(head, { rotate: 12, x: 0.5, y: 2, duration: 0.2, ease: 'power1.inOut' })
      .to(head, { rotate: -4, x: -0.2, y: -0.5, duration: 0.16, ease: 'power1.inOut' })
      .to(head, { rotate: 3, x: 0.1, y: 0.6, duration: 0.12, ease: 'power1.inOut' })
      .to(head, { rotate: 0, x: 0, y: 0, duration: 0.18, ease: 'power2.out' });
  } else if (kind === 'store') {
    const awning = $('.sn-store-awning', svg), door = $('.sn-store-door', svg);
    g.timeline({ onComplete: done })
      .to(awning, { y: -2, scaleY: 1.08, duration: 0.18, ease: 'power2.out' }, 0)
      .to(awning, { y: 0.8, scaleY: 0.96, duration: 0.2, ease: 'power1.inOut' }, 0.18)
      .to(awning, { y: 0, scaleY: 1, duration: 0.28, ease: 'elastic.out(1, 0.55)' }, 0.38)
      .to(door, { scaleX: 1.15, duration: 0.18, ease: 'power2.out' }, 0.04)
      .to(door, { scaleX: 0.95, duration: 0.18, ease: 'power1.inOut' }, 0.22)
      .to(door, { scaleX: 1, duration: 0.22, ease: 'power2.out' }, 0.4);
  } else if (kind === 'box') {
    const hull = $('.sn-box-hull', svg), seams = $('.sn-box-seams', svg);
    g.timeline({ onComplete: done })
      .to(hull, { y: -3, rotate: -7, scale: 1.06, duration: 0.2, ease: 'power2.out' }, 0)
      .to(hull, { y: 0.6, rotate: 6, scale: 0.97, duration: 0.24, ease: 'power1.inOut' }, 0.2)
      .to(hull, { y: 0, rotate: -2, scale: 1, duration: 0.16, ease: 'power1.inOut' }, 0.44)
      .to(hull, { y: 0, rotate: 0, scale: 1, duration: 0.18, ease: 'power2.out' }, 0.6)
      .to(seams, { opacity: 0.55, scale: 0.94, duration: 0.2, ease: 'power1.out' }, 0.08)
      .to(seams, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, 0.28);
  } else if (kind === 'chevron') {
    const chev = $('.sn-chev-main', svg);
    g.timeline({ onComplete: done })
      .to(chev, { y: -1.5, scaleY: 0.9, scaleX: 1.06, duration: 0.12, ease: 'power2.out' })
      .to(chev, { y: 3, scaleY: 1.12, scaleX: 0.94, duration: 0.2, ease: 'power2.inOut' })
      .to(chev, { y: -0.6, scaleY: 0.97, scaleX: 1.02, duration: 0.16, ease: 'power1.inOut' })
      .to(chev, { y: 0, scaleY: 1, scaleX: 1, duration: 0.18, ease: 'power2.out' });
  } else if (kind === 'check') {
    const spark = $('.sn-check-spark', svg), path = $('.sn-check-path', svg);
    g.timeline({ onComplete: done })
      .fromTo(path, { scale: 0.9 }, { scale: 1.12, duration: 0.18, ease: 'back.out(2)' }, 0)
      .to(path, { scale: 1, duration: 0.2, ease: 'power2.out' }, 0.18)
      .fromTo(spark, { scale: 0, opacity: 0 }, { scale: 1.25, opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.1)
      .to(spark, { scale: 0, opacity: 0, duration: 0.26, ease: 'power2.in' }, 0.34);
  } else {
    done();
  }
}

document.addEventListener('pointerenter', (e) => {
  const host = e.target?.closest?.('a, button, summary');
  if (!host) return;
  const svg = host.querySelector('svg[data-snap]');
  if (svg) snapPlay(svg);
}, true);
document.addEventListener('click', (e) => {
  const host = e.target?.closest?.('a, button, summary');
  if (!host) return;
  const svg = host.querySelector('svg[data-snap]');
  if (svg) snapPlay(svg);
}, true);

// GlassMenu (iOS 26 liquid-glass morphing menu): the button's own glass throws itself forward,
// swells into the menu with separate reach & size springs, and shrinks box-to-box back into the button.
// Exact spring parameters adapted from glass/liquid-glass/engine.ts MENU.
const gmRoot = $('[data-gm]');
if (gmRoot) {
  const trigger = $('.gm-trigger', gmRoot);
  const label = $('.gm-trigger-label', gmRoot);
  const shell = $('.gm-shell', gmRoot);
  const list = $('.gm-list', gmRoot);
  const menuItems = [...gmRoot.querySelectorAll('[role="menuitem"]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const backdrop = document.createElement('div');
  backdrop.className = 'gm-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  // Portal backdrop and shell to body so they always escape header's stacking context (above bottom nav too).
  document.body.append(backdrop, shell);

  const MENU = {
    open: 0.36, openBounce: 0.16,
    close: 0.19, closeBounce: 0,
    reach: 0.28, reachBounce: 0.38,
    size: 0.22, sizeBounce: 0.04,
    reachAcross: 0.32, reachAcrossBounce: 0.22,
    sizeAcross: 0.34, sizeAcrossBounce: 0.16,
    roundFrom: 0.55, roundUntil: 0.85,
    labelFrom: 0.01, labelTo: 0.14, labelBlur: 3,
    contentFrom: 0.28, contentTo: 0.68, contentBlur: 8,
    contentZoom: 0.16, contentZoomFrom: 0.22,
    closeFade: 0.08,
    finalRadius: 24,
    gap: 8,
  };

  // Critically/underdamped spring using Apple-style period + bounce.
  const makeSpring = (v = 0, eps = 0.6, vEps = 6) => ({ v, vel: 0, target: v, period: 0.35, bounce: 0, eps, vEps });
  const stepSpring = (s, dt) => {
    const zeta = Math.max(0.05, 1 - s.bounce);
    const omega = (2 * Math.PI) / Math.max(0.06, s.period);
    const f = omega * omega * (s.target - s.v) - 2 * zeta * omega * s.vel;
    s.vel += f * dt;
    s.v += s.vel * dt;
    if (Math.abs(s.target - s.v) < s.eps && Math.abs(s.vel) < s.vEps) {
      s.v = s.target;
      s.vel = 0;
      return true;
    }
    return false;
  };
  const clamp01 = (n) => Math.max(0, Math.min(1, n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  const sPace = makeSpring(0, 0.008, 0.08);
  const sLeadX = makeSpring(0, 0.6, 8);
  const sLeadY = makeSpring(0, 0.6, 8);
  const sW = makeSpring(40, 0.6, 8);
  const sH = makeSpring(40, 0.6, 8);
  const sContent = makeSpring(0, 0.01, 0.1);

  let isOpen = false;
  let raf = 0;
  let lastT = 0;
  let fromBox = { x: 0, y: 0, w: 40, h: 40 };
  let toBox = { x: 0, y: 0, w: 232, h: 240 };

  const measureBoxes = () => {
    const tr = trigger.getBoundingClientRect();
    fromBox = { x: tr.left, y: tr.top, w: tr.width, h: tr.height };
    // Temporarily measure menu target size cleanly without showing flicker
    const wasHidden = shell.hidden;
    shell.hidden = false;
    shell.style.visibility = 'hidden';
    shell.style.width = '';
    shell.style.height = '';
    shell.style.transform = '';
    list.style.width = '';
    const w = Math.max(196, Math.min(window.innerWidth - 24, list.scrollWidth + 2));
    const h = list.scrollHeight + 2;
    const x = Math.max(12, Math.min(window.innerWidth - w - 12, tr.left));
    const y = Math.max(12, Math.min(window.innerHeight - h - 12, tr.bottom + MENU.gap));
    toBox = { x, y, w, h };
    shell.style.visibility = '';
    if (wasHidden) shell.hidden = true;
  };

  const applyFrame = () => {
    const p = clamp01(sPace.v);
    const w = Math.max(fromBox.w * 0.85, sW.v);
    const h = Math.max(fromBox.h * 0.85, sH.v);
    // Anchor top-left to leading edges so the near edge trails behind and swells into place.
    const x = Math.max(8, sLeadX.v - w);
    const y = Math.max(8, sLeadY.v - h);

    // Pill stays round (0.5 * shorter side) until roundFrom, then settles into menu's 22px radius
    const roundT = smooth(clamp01((p - MENU.roundFrom) / (MENU.roundUntil - MENU.roundFrom)));
    const pillR = Math.min(w, h) * 0.5;
    const r = lerp(pillR, MENU.finalRadius, roundT);

    shell.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    shell.style.width = `${w.toFixed(2)}px`;
    shell.style.height = `${h.toFixed(2)}px`;
    shell.style.borderRadius = `${r.toFixed(2)}px`;

    // Label fades + blurs out immediately as the button becomes the menu
    const labOut = clamp01((p - MENU.labelFrom) / (MENU.labelTo - MENU.labelFrom));
    label.style.opacity = String(1 - labOut);
    label.style.filter = labOut > 0.01 ? `blur(${(labOut * MENU.labelBlur).toFixed(2)}px)` : '';
    label.style.transform = `scale(${(1 - labOut * 0.14).toFixed(3)})`;

    // Content comes into focus slightly zoomed from the button's edge
    const cRaw = clamp01(sContent.v);
    const cShow = isOpen ? clamp01((p - MENU.contentFrom) / (MENU.contentTo - MENU.contentFrom)) : cRaw;
    const cBlur = (1 - cShow) * MENU.contentBlur;
    const zoomT = clamp01((p - MENU.contentZoomFrom) / (1 - MENU.contentZoomFrom));
    const zoom = 1 + MENU.contentZoom * (1 - zoomT);
    list.style.opacity = String(cShow);
    list.style.filter = cBlur > 0.05 ? `blur(${cBlur.toFixed(2)}px)` : '';
    list.style.transform = `scale(${zoom.toFixed(3)})`;
    // Keep inner menu items laid out at target width so they never reflow while glass swells
    list.style.width = `${toBox.w - 2}px`;
  };

  const tick = (now) => {
    const dt = Math.min(0.032, (now - lastT) / 1000 || 0.016);
    lastT = now;

    // Run 2 substeps for rock-solid spring stability even at 60Hz
    let done = true;
    for (let i = 0; i < 2; i++) {
      const hdt = dt * 0.5;
      done = stepSpring(sPace, hdt) && done;
      done = stepSpring(sLeadX, hdt) && done;
      done = stepSpring(sLeadY, hdt) && done;
      done = stepSpring(sW, hdt) && done;
      done = stepSpring(sH, hdt) && done;
      done = stepSpring(sContent, hdt) && done;
    }

    applyFrame();

    if (done) {
      raf = 0;
      if (!isOpen) {
        shell.hidden = true;
        gmRoot.classList.remove('is-open');
        label.style.opacity = '';
        label.style.filter = '';
        label.style.transform = '';
      } else {
        list.style.filter = '';
      }
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const setOpen = (next, focusItem = false) => {
    if (next === isOpen) return;
    isOpen = next;
    trigger.setAttribute('aria-expanded', String(next));
    backdrop.classList.toggle('is-open', next);

    if (next) {
      measureBoxes();
      const firstOpen = shell.hidden;
      shell.hidden = false;
      gmRoot.classList.add('is-open');

      if (reduce) {
        sPace.v = sPace.target = 1; sPace.vel = 0;
        sW.v = sW.target = toBox.w; sW.vel = 0;
        sH.v = sH.target = toBox.h; sH.vel = 0;
        sLeadX.v = sLeadX.target = toBox.x + toBox.w; sLeadX.vel = 0;
        sLeadY.v = sLeadY.target = toBox.y + toBox.h; sLeadY.vel = 0;
        sContent.v = sContent.target = 1; sContent.vel = 0;
        applyFrame();
        if (focusItem) menuItems[0]?.focus();
        return;
      }

      if (firstOpen) {
        sPace.v = 0; sPace.vel = 0;
        sW.v = fromBox.w; sW.vel = 0;
        sH.v = fromBox.h; sH.vel = 0;
        sLeadX.v = fromBox.x + fromBox.w; sLeadX.vel = 0;
        sLeadY.v = fromBox.y + fromBox.h; sLeadY.vel = 0;
        sContent.v = 0; sContent.vel = 0;
      }
      sPace.target = 1; sPace.period = MENU.open; sPace.bounce = MENU.openBounce;
      sW.target = toBox.w; sW.period = MENU.sizeAcross; sW.bounce = MENU.sizeAcrossBounce;
      sH.target = toBox.h; sH.period = MENU.size; sH.bounce = MENU.sizeBounce;
      sLeadX.target = toBox.x + toBox.w; sLeadX.period = MENU.reachAcross; sLeadX.bounce = MENU.reachAcrossBounce;
      sLeadY.target = toBox.y + toBox.h; sLeadY.period = MENU.reach; sLeadY.bounce = MENU.reachBounce;
      sContent.target = 1; sContent.period = 0.25; sContent.bounce = 0;
      if (focusItem) setTimeout(() => menuItems[0]?.focus(), 80);
    } else {
      const tr = trigger.getBoundingClientRect();
      fromBox = { x: tr.left, y: tr.top, w: tr.width, h: tr.height };
      if (reduce) {
        shell.hidden = true;
        gmRoot.classList.remove('is-open');
        label.style.opacity = '';
        label.style.filter = '';
        label.style.transform = '';
        return;
      }
      // Closing: every spring snaps crisply back box-to-box into the button; content fades fast.
      sPace.target = 0; sPace.period = MENU.close; sPace.bounce = MENU.closeBounce;
      sW.target = fromBox.w; sW.period = MENU.close; sW.bounce = MENU.closeBounce;
      sH.target = fromBox.h; sH.period = MENU.close; sH.bounce = MENU.closeBounce;
      sLeadX.target = fromBox.x + fromBox.w; sLeadX.period = MENU.close; sLeadX.bounce = MENU.closeBounce;
      sLeadY.target = fromBox.y + fromBox.h; sLeadY.period = MENU.close; sLeadY.bounce = MENU.closeBounce;
      sContent.target = 0; sContent.period = MENU.closeFade; sContent.bounce = 0;
    }

    if (!raf) {
      lastT = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!isOpen, e.detail === 0);
  });
  backdrop.addEventListener('click', () => setOpen(false));
  for (const it of menuItems) it.addEventListener('click', () => setOpen(false));
  document.addEventListener('click', (e) => {
    if (isOpen && !gmRoot.contains(e.target) && !shell.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      trigger.focus();
    } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      const idx = menuItems.indexOf(document.activeElement);
      const nextIdx = e.key === 'Home' ? 0
        : e.key === 'End' ? menuItems.length - 1
        : e.key === 'ArrowDown' ? (idx + 1) % menuItems.length
        : (idx - 1 + menuItems.length) % menuItems.length;
      menuItems[nextIdx]?.focus();
    }
  });
  addEventListener('resize', () => {
    if (isOpen && !matchMedia('(max-width: 859px)').matches) setOpen(false);
  });
  addEventListener('scroll', () => {
    if (isOpen) {
      const tr = trigger.getBoundingClientRect();
      fromBox = { x: tr.left, y: tr.top, w: tr.width, h: tr.height };
      toBox.y = Math.max(12, Math.min(window.innerHeight - toBox.h - 12, tr.bottom + MENU.gap));
      sLeadY.target = toBox.y + toBox.h;
      if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); }
    }
  }, { passive: true });
}

// GlassSelect — progressive enhancement over native <select>:
// list swells out of the button with a stretching liquid neck that snaps, options arrive one by one,
// and closing plays cleanly backwards. Preserves native <select> for forms, validation & no-JS.
const gsBackdrop = document.createElement('div');
gsBackdrop.className = 'gs-backdrop';
gsBackdrop.hidden = true;
document.body.append(gsBackdrop);
let activeGS = null;
gsBackdrop.addEventListener('click', () => activeGS?.close());

function initGlassSelects(root = document) {
  const selects = root.querySelectorAll('.card-add select, #x-sort, #x-size, #x-condition, select[data-auto]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  for (const sel of selects) {
    if (sel.dataset.gsInit) continue;
    sel.dataset.gsInit = '1';

    const wrap = document.createElement('div');
    const isCard = !!sel.closest('.card-add');
    const isCompact = isCard || sel.hasAttribute('data-auto');
    wrap.className = `gs-wrap${isCompact ? '' : ' is-block'}`;
    sel.parentNode.insertBefore(wrap, sel);
    wrap.append(sel);
    sel.classList.add('gs-native');
    sel.tabIndex = -1;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'gs-trigger';
    trigger.disabled = sel.disabled;
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    const ariaLbl = sel.getAttribute('aria-label');
    if (ariaLbl) trigger.setAttribute('aria-label', ariaLbl);
    else if (sel.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
      if (lab) {
        if (!lab.id) lab.id = `${sel.id}-lbl`;
        trigger.setAttribute('aria-labelledby', lab.id);
      }
    }

    const valSpan = document.createElement('span');
    valSpan.className = 'gs-val';
    const chev = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    chev.setAttribute('viewBox', '0 0 24 24');
    chev.setAttribute('class', 'gs-chev');
    chev.setAttribute('aria-hidden', 'true');
    const cp = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    cp.setAttribute('d', 'm6 9 6 6 6-6');
    chev.append(cp);
    trigger.append(valSpan, chev);
    wrap.append(trigger);

    const popup = document.createElement('div');
    popup.className = 'gs-popup';
    popup.hidden = true;
    const list = document.createElement('div');
    list.className = 'gs-list';
    list.setAttribute('role', 'listbox');
    popup.append(list);

    const neck = document.createElement('div');
    neck.className = 'gs-neck';
    neck.hidden = true;

    const syncLabel = () => {
      const opt = sel.selectedOptions[0];
      const txt = opt?.textContent ?? '';
      valSpan.textContent = txt;
      valSpan.classList.toggle('is-placeholder', !sel.value && txt !== '');
    };
    syncLabel();

    let isOpen = false;
    let hiIdx = -1;
    let optEls = [];

    const buildOptions = () => {
      list.replaceChildren();
      optEls = [...sel.options].map((o, idx) => {
        const div = document.createElement('div');
        div.className = 'gs-opt';
        div.setAttribute('role', 'option');
        div.setAttribute('aria-selected', String(o.selected));
        if (o.disabled) div.setAttribute('aria-disabled', 'true');
        div.dataset.idx = String(idx);
        const span = document.createElement('span');
        span.textContent = o.textContent;
        div.append(span);
        if (o.selected) {
          const chk = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          chk.setAttribute('viewBox', '0 0 24 24');
          chk.setAttribute('class', 'gs-check');
          chk.setAttribute('aria-hidden', 'true');
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.setAttribute('d', 'M5 12.5 9.5 17 19 7.5');
          chk.append(p);
          div.append(chk);
        }
        div.addEventListener('pointerenter', () => setHi(idx));
        div.addEventListener('click', (e) => {
          e.stopPropagation();
          if (o.disabled) return;
          selectIdx(idx, false);
        });
        list.append(div);
        return div;
      });
    };

    const setHi = (idx) => {
      hiIdx = idx;
      optEls.forEach((el, i) => el.classList.toggle('is-hi', i === idx));
    };

    const selectIdx = (idx, fromKey = false) => {
      const o = sel.options[idx];
      if (!o || o.disabled) return;
      if (sel.selectedIndex !== idx) {
        sel.selectedIndex = idx;
        syncLabel();
        sel.dispatchEvent(new Event('change', { bubbles: true }));
      }
      close();
      if (fromKey) trigger.focus();
      else trigger.blur();
    };

    const place = () => {
      const tr = trigger.getBoundingClientRect();
      const gap = 12;
      const bottomSafe = matchMedia('(max-width: 859px)').matches ? 86 : 12;
      const minW = Math.max(isCompact ? 104 : tr.width, tr.width);
      popup.style.minWidth = `${minW}px`;
      popup.style.width = isCompact ? 'auto' : `${tr.width}px`;
      const pr = popup.getBoundingClientRect();
      const w = Math.max(minW, pr.width);
      const h = pr.height;
      const spaceBelow = window.innerHeight - tr.bottom - bottomSafe;
      const flipTop = spaceBelow < Math.min(h + gap, 220) && tr.top > spaceBelow;
      const left = Math.max(12, Math.min(window.innerWidth - w - 12, tr.left));
      const top = flipTop ? Math.max(12, tr.top - h - gap) : tr.bottom + gap;
      popup.style.left = `${left}px`;
      popup.style.top = `${top}px`;
      popup.classList.toggle('is-top', flipTop);

      // Position stretching liquid neck centered between button & popup
      const nw = Math.min(38, Math.max(22, tr.width * 0.42));
      const nx = tr.left + tr.width / 2 - nw / 2;
      const ny = flipTop ? top + h - 4 : tr.bottom - 4;
      neck.style.left = `${nx}px`;
      neck.style.top = `${ny}px`;
      neck.style.width = `${nw}px`;
      neck.style.height = `${gap + 8}px`;
      neck.style.transformOrigin = flipTop ? 'bottom center' : 'top center';
      return { flipTop };
    };

    const open = () => {
      if (isOpen || sel.disabled) return;
      if (activeGS && activeGS !== api) activeGS.close();
      activeGS = api;
      isOpen = true;
      wrap.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      buildOptions();
      document.body.append(neck, popup);
      gsBackdrop.hidden = false;
      popup.hidden = false;
      const { flipTop } = place();
      setHi(Math.max(0, sel.selectedIndex));

      const g = window.gsap;
      if (!g || reduce) {
        neck.hidden = true;
        return;
      }

      neck.hidden = false;
      const yFrom = flipTop ? 14 : -14;
      // 1. Liquid-glass neck stretches, thins, and snaps as list breaks free
      g.killTweensOf([popup, neck, trigger, ...optEls]);
      g.fromTo(neck,
        { scaleX: 1.55, scaleY: 0.4, opacity: 0.95 },
        {
          keyframes: [
            { scaleX: 1.15, scaleY: 1.25, opacity: 0.9, duration: 0.10, ease: 'power2.out' },
            { scaleX: 0.42, scaleY: 1.35, opacity: 0.65, duration: 0.08, ease: 'power1.in' },
            { scaleX: 0.05, scaleY: 0.2, opacity: 0, duration: 0.08, ease: 'power2.in' },
          ],
          onComplete: () => { neck.hidden = true; },
        }
      );
      // 2. List swells out of the button & settles with soft jolt
      g.fromTo(popup,
        { y: yFrom, scaleX: 0.88, scaleY: 0.56, opacity: 0.4 },
        { y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: 0.34, ease: 'back.out(1.45)', clearProps: 'transform' }
      );
      // 3. Button takes the subtle recoil jolt
      g.fromTo(trigger,
        { y: flipTop ? -2 : 2.5, scaleY: 0.96 },
        { y: 0, scaleY: 1, duration: 0.28, ease: 'elastic.out(1, 0.55)', clearProps: 'transform' }
      );
      // 4. Options arrive one by one
      g.fromTo(optEls,
        { y: flipTop ? -6 : 6, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.24, stagger: 0.028, delay: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' }
      );
    };

    const close = () => {
      if (!isOpen) return;
      isOpen = false;
      if (activeGS === api) activeGS = null;
      wrap.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      gsBackdrop.hidden = true;

      const g = window.gsap;
      const flipTop = popup.classList.contains('is-top');
      if (!g || reduce) {
        popup.hidden = true;
        neck.hidden = true;
        popup.remove();
        neck.remove();
        return;
      }

      neck.hidden = false;
      g.killTweensOf([popup, neck, trigger, ...optEls]);
      g.to(optEls, { opacity: 0, y: flipTop ? -4 : 4, duration: 0.09, ease: 'power1.in' });
      g.fromTo(neck,
        { scaleX: 0.2, scaleY: 0.4, opacity: 0 },
        { scaleX: 1.25, scaleY: 0.9, opacity: 0.7, duration: 0.14, ease: 'power2.out', onComplete: () => { neck.hidden = true; neck.remove(); } }
      );
      g.to(popup, {
        y: flipTop ? 12 : -12, scaleX: 0.9, scaleY: 0.62, opacity: 0,
        duration: 0.18, ease: 'power2.in',
        onComplete: () => { if (!isOpen) { popup.hidden = true; popup.remove(); } },
      });
    };

    const api = { close };
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      isOpen ? close() : open();
    });
    trigger.addEventListener('keydown', (e) => {
      if (!isOpen && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        open();
      } else if (isOpen) {
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const dir = e.key === 'ArrowDown' ? 1 : -1;
          for (let step = 1; step <= optEls.length; step++) {
            const next = (hiIdx + dir * step + optEls.length) % optEls.length;
            if (!sel.options[next]?.disabled) { setHi(next); break; }
          }
        }
        else if (e.key === 'Home') { e.preventDefault(); const i = [...sel.options].findIndex((o) => !o.disabled); if (i >= 0) setHi(i); }
        else if (e.key === 'End') { e.preventDefault(); for (let i = sel.options.length - 1; i >= 0; i--) if (!sel.options[i]?.disabled) { setHi(i); break; } }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectIdx(hiIdx, true); }
        else if (e.key.length === 1 && /\S/.test(e.key)) {
          const ch = e.key.toLowerCase();
          const hit = [...sel.options].findIndex((o, i) => !o.disabled && i > hiIdx && o.textContent.trim().toLowerCase().startsWith(ch));
          const wrapHit = hit >= 0 ? hit : [...sel.options].findIndex((o) => !o.disabled && o.textContent.trim().toLowerCase().startsWith(ch));
          if (wrapHit >= 0) setHi(wrapHit);
        }
      }
    });
    sel.addEventListener('change', syncLabel);
  }
}

initGlassSelects();
addEventListener('resize', () => activeGS?.close());
addEventListener('scroll', (e) => { if (e.target === document || e.target === document.documentElement) activeGS?.close(); }, { passive: true, capture: true });

// Dark / Light Theme + Liquid Glass Lens Switch (left Moon = Dark, right Sun = Light).
// Persisted in a cookie so SSR emits data-theme directly with zero flash and zero inline scripts.
function setSiteTheme(mode) {
  const dark = mode === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.cookie = `theme=${dark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax`;
  const meta = $('meta[data-theme-meta]');
  if (meta) meta.setAttribute('content', dark ? '#0b0b0e' : '#ffffff');
  for (const sw of document.querySelectorAll('[data-theme-switch]')) {
    // aria-checked="true" corresponds to Light (knob right / Sun side)
    sw.setAttribute('aria-checked', String(!dark));
  }
  for (const b of document.querySelectorAll('[data-theme-toggle]')) {
    b.setAttribute('aria-pressed', String(dark));
  }
}

document.addEventListener('click', (e) => {
  const direct = e.target.closest?.('[data-set-theme]');
  if (direct) {
    e.stopPropagation();
    const sw = $('[data-theme-switch]');
    if (sw) { sw.classList.add('is-lens'); setTimeout(() => sw.classList.remove('is-lens'), 240); }
    setSiteTheme(direct.dataset.setTheme);
    return;
  }
  const toggle = e.target.closest?.('[data-theme-toggle]');
  if (toggle) {
    const isDark = document.documentElement.dataset.theme === 'dark';
    setSiteTheme(isDark ? 'light' : 'dark');
    return;
  }
});

for (const sw of document.querySelectorAll('[data-theme-switch]')) {
  let startX = null, dragging = false;
  sw.addEventListener('click', (e) => {
    e.stopPropagation();
    if (dragging) { dragging = false; return; }
    sw.classList.add('is-lens');
    setTimeout(() => sw.classList.remove('is-lens'), 260);
    const isDark = document.documentElement.dataset.theme === 'dark';
    setSiteTheme(isDark ? 'light' : 'dark');
  });
  sw.addEventListener('pointerdown', (e) => {
    startX = e.clientX;
    dragging = false;
    sw.classList.add('is-lens');
    try { sw.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });
  sw.addEventListener('pointermove', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 10) {
      dragging = true;
      setSiteTheme(dx > 0 ? 'light' : 'dark');
    }
  });
  const endDrag = () => { startX = null; sw.classList.remove('is-lens'); };
  sw.addEventListener('pointerup', endDrag);
  sw.addEventListener('pointercancel', endDrag);
  sw.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setSiteTheme('dark'); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setSiteTheme('light'); }
  });
}

// Editorial Hero Carousel: smooth drag/swipe (pointer + touch), auto-advance every 5s, dot switching.
const hc = $('[data-hc]');
if (hc) {
  const slides = [...hc.querySelectorAll('.hc-slide')];
  const dots = [...hc.querySelectorAll('[data-hc-dot]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let idx = 0, timer = 0, paused = false;
  let dragId = null, startX = 0, startY = 0, dx = 0, locked = null, dragged = false;

  const go = (next) => {
    idx = (next + slides.length) % slides.length;
    slides.forEach((s, i) => {
      s.style.transform = '';
      s.classList.toggle('on', i === idx);
      s.setAttribute('aria-hidden', String(i !== idx));
    });
    dots.forEach((d, i) => {
      d.classList.toggle('on', i === idx);
      d.setAttribute('aria-selected', String(i === idx));
    });
  };
  const schedule = () => {
    clearInterval(timer);
    if (!reduce && slides.length > 1 && !paused && !document.hidden) {
      timer = setInterval(() => go(idx + 1), 5000);
    }
  };
  dots.forEach((d, i) => d.addEventListener('click', (e) => { e.stopPropagation(); go(i); schedule(); }));

  hc.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { paused = true; clearInterval(timer); } });
  hc.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { paused = false; schedule(); } });

  hc.addEventListener('pointerdown', (e) => {
    if (slides.length < 2 || e.target.closest('.hc-dot')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    dx = 0;
    locked = null;
    dragged = false;
    clearInterval(timer);
  });
  hc.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const mx = e.clientX - startX;
    const my = e.clientY - startY;
    if (locked === null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      locked = Math.abs(mx) >= Math.abs(my) ? 'x' : 'y';
      if (locked === 'x') {
        hc.classList.add('is-dragging');
        try { hc.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }
    }
    if (locked !== 'x') return;
    dx = mx;
    dragged = Math.abs(dx) > 10;
    const cur = slides[idx];
    const nextIdx = (idx + (dx < 0 ? 1 : -1) + slides.length) % slides.length;
    const nxt = slides[nextIdx];
    const w = hc.clientWidth || 1;
    const frac = Math.min(1, Math.abs(dx) / w);
    cur.style.transition = 'none';
    cur.style.transform = `translate3d(${dx * 0.65}px, 0, 0)`;
    cur.style.opacity = String(1 - frac * 0.55);
    nxt.style.transition = 'none';
    nxt.style.transform = `translate3d(${(dx < 0 ? 1 : -1) * (w * 0.25) + dx * 0.65}px, 0, 0)`;
    nxt.style.opacity = String(frac * 0.9);
  });
  const endDrag = (e) => {
    if (e.pointerId !== dragId) return;
    dragId = null;
    hc.classList.remove('is-dragging');
    slides.forEach((s) => { s.style.transition = ''; s.style.opacity = ''; s.style.transform = ''; });
    if (locked === 'x' && Math.abs(dx) > 42) {
      go(dx < 0 ? idx + 1 : idx - 1);
    }
    dx = 0;
    locked = null;
    schedule();
  };
  hc.addEventListener('pointerup', endDrag);
  hc.addEventListener('pointercancel', endDrag);
  // Don't follow the Shop Now link if the user was actually swiping
  hc.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
  }, true);

  document.addEventListener('visibilitychange', schedule);
  schedule();
}

// GlassSearch — multi-layer liquid-glass search with budding category droplets & live growing results tray.
for (const root of document.querySelectorAll('[data-gsearch]')) {
  const form = $('.gsearch-form', root);
  const input = $('input[type="search"]', root);
  const catInput = $('[data-gs-cat-input]', root);
  const slot = $('[data-gs-layer-slot]', root);
  const droplets = [...root.querySelectorAll('[data-gs-drop]')];
  const tray = $('[data-gs-tray]', root);
  const chipsEl = $('[data-gs-chips]', root);
  const itemsEl = $('[data-gs-items]', root);
  const moreEl = $('[data-gs-more]', root);
  const endpoint = root.dataset.endpoint;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let activeLayer = root.dataset.layer || '';
  let activeLabel = root.dataset.layerLabel || '';
  let budTimer = 0, fetchTimer = 0, ctrl = null, hiIdx = -1, rows = [];

  const renderLayerChip = () => {
    catInput.value = activeLayer;
    slot.replaceChildren();
    if (!activeLayer || !activeLabel) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gsearch-active-chip';
    btn.setAttribute('aria-label', `Remove ${activeLabel}`);
    const sp = document.createElement('span');
    sp.textContent = activeLabel;
    const x = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    x.setAttribute('viewBox', '0 0 24 24');
    x.setAttribute('class', 'i');
    x.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M6 6l12 12M18 6 6 18');
    x.append(p);
    btn.append(sp, x);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setLayer('', '');
      input.focus();
    });
    slot.append(btn);
  };
  if (activeLayer) renderLayerChip();

  const hideDroplets = () => {
    clearTimeout(budTimer);
    root.classList.remove('has-droplets');
    droplets.forEach((d) => { d.tabIndex = -1; });
  };
  const showDroplets = () => {
    if (input.value.trim() || activeLayer || !tray.hidden) return;
    root.classList.add('has-droplets');
    droplets.forEach((d) => { d.tabIndex = 0; });
  };
  const scheduleDroplets = (ms = 550) => {
    clearTimeout(budTimer);
    if (input.value.trim() || activeLayer || !tray.hidden) return hideDroplets();
    budTimer = setTimeout(showDroplets, ms);
  };

  const closeTray = () => {
    if (tray.hidden) return;
    input.setAttribute('aria-expanded', 'false');
    root.classList.remove('has-tray');
    const g = window.gsap;
    if (!g || reduce) { tray.hidden = true; return; }
    g.killTweensOf(tray);
    g.to(tray, { y: -8, scaleY: 0.9, opacity: 0, duration: 0.16, ease: 'power2.in', onComplete: () => { tray.hidden = true; tray.style.transform = ''; tray.style.opacity = ''; } });
  };

  const openTray = () => {
    const wasHidden = tray.hidden;
    tray.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    root.classList.add('has-tray');
    hideDroplets();
    if (wasHidden && window.gsap && !reduce) {
      window.gsap.killTweensOf(tray);
      window.gsap.fromTo(tray, { y: -10, scaleY: 0.88, opacity: 0 }, { y: 0, scaleY: 1, opacity: 1, duration: 0.28, ease: 'back.out(1.3)', clearProps: 'transform' });
    }
  };

  const setHi = (idx) => {
    hiIdx = idx;
    rows.forEach((r, i) => r.classList.toggle('is-hi', i === idx));
  };

  const setLayer = (slug, label) => {
    activeLayer = slug;
    activeLabel = label;
    renderLayerChip();
    if (input.value.trim() || activeLayer) runSearch();
    else { closeTray(); scheduleDroplets(350); }
  };

  const runSearch = () => {
    clearTimeout(fetchTimer);
    const q = input.value.trim();
    if (!q && !activeLayer) { closeTray(); return; }
    // Show instant skeleton rows while fetching live results
    chipsEl.replaceChildren();
    itemsEl.replaceChildren();
    moreEl.hidden = true;
    for (let i = 0; i < 3; i++) {
      const row = document.createElement('div');
      row.className = 'gsearch-sk-row';
      row.setAttribute('aria-hidden', 'true');
      const th = document.createElement('span'); th.className = 'gsearch-sk-thumb sk-bg';
      const tx = document.createElement('span'); tx.className = 'gsearch-sk-txt';
      const l1 = document.createElement('span'); l1.className = 'gsearch-sk-line w-70 sk-bg';
      const l2 = document.createElement('span'); l2.className = 'gsearch-sk-line w-42 sk-bg';
      const pr = document.createElement('span'); pr.className = 'gsearch-sk-price sk-bg';
      tx.append(l1, l2);
      row.append(th, tx, pr);
      itemsEl.append(row);
    }
    openTray();
    fetchTimer = setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (activeLayer) params.set('category', activeLayer);
      try {
        const res = await fetch(`${endpoint}?${params}`, { signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        // Layer chips
        chipsEl.replaceChildren();
        if (data.layers?.length) {
          const allChip = document.createElement('button');
          allChip.type = 'button';
          allChip.className = 'gsearch-chip';
          allChip.setAttribute('aria-pressed', String(!activeLayer));
          allChip.textContent = root.dataset.all || 'All';
          allChip.addEventListener('click', () => { setLayer('', ''); input.focus(); });
          chipsEl.append(allChip);
          for (const lay of data.layers) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'gsearch-chip';
            b.setAttribute('aria-pressed', String(activeLayer === lay.slug));
            b.append(document.createTextNode(lay.label));
            const sm = document.createElement('small');
            sm.textContent = String(lay.n);
            b.append(sm);
            b.addEventListener('click', () => { setLayer(activeLayer === lay.slug ? '' : lay.slug, activeLayer === lay.slug ? '' : lay.label); input.focus(); });
            chipsEl.append(b);
          }
        }
        // Items
        itemsEl.replaceChildren();
        rows = [];
        hiIdx = -1;
        if (!data.items?.length) {
          const em = document.createElement('p');
          em.className = 'gsearch-empty';
          em.textContent = root.dataset.empty || 'No results';
          itemsEl.append(em);
          moreEl.hidden = true;
        } else {
          for (const it of data.items) {
            const a = document.createElement('a');
            a.className = 'gsearch-row';
            a.href = it.url;
            a.setAttribute('role', 'option');
            if (it.photo) {
              const img = document.createElement('img');
              img.className = 'gsearch-thumb';
              img.src = it.photo;
              img.alt = '';
              img.width = 42;
              img.height = 52;
              img.loading = 'lazy';
              a.append(img);
            }
            const txt = document.createElement('span');
            txt.className = 'gsearch-row-txt';
            const b = document.createElement('b');
            b.textContent = it.title;
            const sm = document.createElement('small');
            sm.textContent = `${it.cat} · ${it.meta}`;
            txt.append(b, sm);
            const pr = document.createElement('span');
            pr.className = 'gsearch-price';
            pr.textContent = it.price;
            a.append(txt, pr);
            const idx = rows.length;
            a.addEventListener('pointerenter', () => setHi(idx));
            itemsEl.append(a);
            rows.push(a);
          }
          const base = form.getAttribute('action') || '/shop';
          moreEl.href = `${base}${params.toString() ? `?${params}` : ''}`;
          moreEl.hidden = !(data.total > data.items.length);
        }
        openTray();
      } catch { /* aborted */ }
    }, 150);
  };

  droplets.forEach((d) => {
    d.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setLayer(d.dataset.gsDrop || '', d.dataset.label || '');
      input.focus();
    });
  });
  input.addEventListener('focus', () => {
    if (input.value.trim() || activeLayer) runSearch();
    else scheduleDroplets(450);
  });
  root.addEventListener('pointerenter', () => {
    if (!input.value.trim() && !activeLayer && tray.hidden) scheduleDroplets(1100);
  });
  root.addEventListener('pointerleave', () => {
    if (document.activeElement !== input) hideDroplets();
  });
  input.addEventListener('input', () => {
    hideDroplets();
    if (input.value.trim() || activeLayer) runSearch();
    else { closeTray(); scheduleDroplets(700); }
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace' && !input.value && activeLayer) {
      e.preventDefault();
      setLayer('', '');
    } else if (e.key === 'Escape') {
      if (!tray.hidden) { e.preventDefault(); closeTray(); }
      else if (input.value) { e.preventDefault(); input.value = ''; scheduleDroplets(400); }
      else if (activeLayer) { e.preventDefault(); setLayer('', ''); }
    } else if (e.key === 'ArrowDown' && !tray.hidden && rows.length) {
      e.preventDefault();
      setHi((hiIdx + 1) % rows.length);
    } else if (e.key === 'ArrowUp' && !tray.hidden && rows.length) {
      e.preventDefault();
      setHi((hiIdx - 1 + rows.length) % rows.length);
    } else if (e.key === 'Enter' && !tray.hidden && hiIdx >= 0 && rows[hiIdx]) {
      e.preventDefault();
      location.href = rows[hiIdx].href;
    }
  });
  document.addEventListener('click', (e) => {
    if (!root.contains(e.target)) { closeTray(); hideDroplets(); }
  });
}

// Skeleton loading: progressive image shimmer fade-in, top progress bar, and /shop grid skeleton on filter/sort/nav.
function initSkeletonImages(root = document) {
  const imgs = root.querySelectorAll('.listing-photo, .slides img, .mine img');
  for (const img of imgs) {
    if (img.dataset.skInit) continue;
    img.dataset.skInit = '1';
    const host = img.closest('.listing-photo-frame, .pd-frame') || img;
    if (img.complete && img.naturalWidth > 0) {
      img.setAttribute('data-sk', '');
      img.classList.add('is-loaded');
      continue;
    }
    img.setAttribute('data-sk', '');
    host.classList.add('is-loading');
    const done = () => {
      img.classList.add('is-loaded');
      host.classList.remove('is-loading');
    };
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  }
}
initSkeletonImages();

const skBar = document.createElement('div');
skBar.className = 'sk-bar';
skBar.setAttribute('aria-hidden', 'true');
document.body.append(skBar);
let skBarTimer = 0;

function showShopSkeleton() {
  const results = $('.shop-results');
  if (!results || results.classList.contains('is-loading')) return;
  results.classList.add('is-loading');
  const wrap = document.createElement('div');
  wrap.className = 'shop-results-sk sk-grid';
  wrap.setAttribute('aria-hidden', 'true');
  const count = matchMedia('(max-width: 1080px)').matches ? 4 : 6;
  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className = 'sk-card';
    const ph = document.createElement('div'); ph.className = 'sk-photo sk-bg';
    const lines = document.createElement('div'); lines.className = 'sk-lines';
    const l1 = document.createElement('div'); l1.className = 'sk-line w-80 sk-bg';
    const l2 = document.createElement('div'); l2.className = 'sk-line w-50 sk-bg';
    const l3 = document.createElement('div'); l3.className = 'sk-line w-60 sk-bg';
    const btn = document.createElement('div'); btn.className = 'sk-btn sk-bg';
    lines.append(l1, l2, l3, btn);
    card.append(ph, lines);
    wrap.append(card);
  }
  results.append(wrap);
}

function clearSkeletons() {
  clearTimeout(skBarTimer);
  skBar.classList.remove('on');
  const results = $('.shop-results');
  if (results) {
    results.classList.remove('is-loading');
    results.querySelector('.shop-results-sk')?.remove();
  }
}

document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  const a = e.target.closest?.('a[href]');
  if (!a || a.target || a.hasAttribute('download')) return;
  const href = a.getAttribute('href') || '';
  if (!href || href.startsWith('#') || href.startsWith('tel:') || href.startsWith('mailto:')) return;
  let url;
  try { url = new URL(a.href, location.href); } catch { return; }
  if (url.origin !== location.origin) return;
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
  clearTimeout(skBarTimer);
  const isShopNav = !!a.closest('.shop-cat, .sort-pill, .af-chip, .af-clear, .sf-clear, .shop-pager');
  skBarTimer = setTimeout(() => {
    skBar.classList.add('on');
    if (isShopNav) showShopSkeleton();
  }, 90);
});

document.addEventListener('submit', (e) => {
  const f = e.target;
  if (e.defaultPrevented || f.method !== 'get') return;
  clearTimeout(skBarTimer);
  const isShopFilter = !!f.closest('.shop-filters');
  skBarTimer = setTimeout(() => {
    skBar.classList.add('on');
    if (isShopFilter) showShopSkeleton();
  }, 80);
});

addEventListener('pageshow', clearSkeletons);

// Account completeness progress bar (width set via JS to honor strict CSP — no inline style= attributes).
function initProgressBars(root = document) {
  for (const el of root.querySelectorAll('.acct-progress-fill[data-pct]')) {
    const pct = Math.max(0, Math.min(100, Number(el.dataset.pct) || 0));
    el.style.width = `${pct}%`;
  }
}
initProgressBars();

// GlassToaster — stacked liquid-glass notifications with ripple arrival, expand/collapse header,
// swipe-to-dismiss, auto-pause on hover/focus/hidden tab, F6/Escape support, zero innerHTML.
(() => {
  const cfgEl = document.getElementById('gt-config');
  const cfg = cfgEl?.dataset ?? {};
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEFAULT_DUR = 5000;
  const MAX_STACK = 3;

  let root = null, ripple = null, header = null, pile = null, lastFocus = null;
  let expanded = false, hovering = false, focusing = false, seq = 0;
  const list = []; // newest first

  const svgIcon = (type) => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'i');
    svg.setAttribute('aria-hidden', 'true');
    const paths = {
      success: ['M4 12.5 9.5 18 20 6'],
      info: ['M12 16v-4', 'M12 8h.01'],
      warning: ['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z'],
      error: ['M12 8v4', 'M12 16h.01'],
      close: ['M6 6l12 12', 'M18 6 6 18'],
      chev: ['M18 15l-6-6-6 6'],
    };
    if (type === 'info' || type === 'error') {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '9');
      svg.append(c);
    }
    if (type === 'loading') {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '8.5');
      c.setAttribute('stroke-dasharray', '32 22');
      svg.append(c);
    } else {
      for (const d of (paths[type] || paths.info)) {
        const p = document.createElementNS(ns, 'path');
        p.setAttribute('d', d);
        svg.append(p);
      }
    }
    return svg;
  };

  const ensureRoot = () => {
    if (root) return root;
    root = document.createElement('section');
    root.className = 'gt-root';
    root.setAttribute('aria-label', cfg.title || 'Notifications');
    root.tabIndex = -1;

    ripple = document.createElement('span');
    ripple.className = 'gt-ripple';
    ripple.setAttribute('aria-hidden', 'true');

    header = document.createElement('div');
    header.className = 'gt-header';
    header.hidden = true;
    const hTitle = document.createElement('b');
    hTitle.className = 'gt-htitle';
    hTitle.textContent = cfg.title || 'Notifications';
    const hActs = document.createElement('div');
    hActs.className = 'gt-hacts';
    const lessBtn = document.createElement('button');
    lessBtn.type = 'button';
    lessBtn.className = 'gt-hbtn';
    lessBtn.append(svgIcon('chev'));
    const lessLbl = document.createElement('span');
    lessLbl.textContent = cfg.less || 'Show less';
    lessBtn.append(lessLbl);
    lessBtn.addEventListener('click', (e) => { e.stopPropagation(); setExpanded(false); });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'gt-hbtn is-clear';
    clearBtn.append(svgIcon('close'));
    const clearLbl = document.createElement('span');
    clearLbl.textContent = cfg.clear || 'Clear';
    clearBtn.append(clearLbl);
    clearBtn.addEventListener('click', (e) => { e.stopPropagation(); dismiss(); });

    hActs.append(lessBtn, clearBtn);
    header.append(hTitle, hActs);

    pile = document.createElement('div');
    pile.className = 'gt-pile';

    root.append(ripple, header, pile);
    root.addEventListener('pointerenter', () => { hovering = true; pauseAll(); });
    root.addEventListener('pointerleave', () => { hovering = false; resumeAll(); });
    root.addEventListener('focusin', () => { focusing = true; pauseAll(); if (list.length > 1) setExpanded(true); });
    root.addEventListener('focusout', (e) => {
      if (!root.contains(e.relatedTarget)) { focusing = false; resumeAll(); }
    });
    pile.addEventListener('click', (e) => {
      if (!expanded && list.length > 1 && !e.target.closest('button, a')) {
        setExpanded(true);
      }
    });
    document.body.append(root);
    return root;
  };

  const pauseAll = () => {
    const now = Date.now();
    for (const item of list) {
      if (!item.timer) continue;
      clearTimeout(item.timer);
      item.timer = 0;
      item.left = Math.max(250, item.left - (now - item.started));
    }
  };
  const startTimer = (item) => {
    if (item.removing || item.type === 'loading' || !Number.isFinite(item.left) || item.left <= 0) return;
    if (hovering || focusing || document.hidden) return;
    clearTimeout(item.timer);
    item.started = Date.now();
    item.timer = setTimeout(() => dismiss(item.id), item.left);
  };
  const resumeAll = () => { for (const item of list) startTimer(item); };

  const layout = () => {
    if (!root) return;
    const active = list.filter((x) => !x.removing);
    if (active.length <= 1 && expanded) expanded = false;
    root.classList.toggle('is-expanded', expanded);
    root.classList.toggle('has-stack', active.length > 1 && !expanded);
    header.hidden = !(expanded && active.length > 1);

    const g = window.gsap;
    const noAnim = reduce() || !g;
    if (expanded) {
      let y = 0;
      active.forEach((item, i) => {
        item.el.hidden = false;
        item.el.style.zIndex = String(100 - i);
        const h = item.el.offsetHeight || 62;
        if (noAnim) {
          item.el.style.transform = `translate3d(0, ${y}px, 0) scale(1)`;
          item.el.style.opacity = '1';
        } else {
          g.to(item.el, { y, scale: 1, opacity: 1, duration: 0.32, ease: 'power3.out' });
        }
        y += h + 10;
      });
      pile.style.height = `${Math.max(0, y - 10)}px`;
    } else {
      const topH = active[0]?.el.offsetHeight || 62;
      active.forEach((item, i) => {
        const show = i < MAX_STACK;
        item.el.style.zIndex = String(100 - i);
        if (!show) {
          item.el.hidden = true;
          return;
        }
        item.el.hidden = false;
        const y = i * 10;
        const sc = 1 - i * 0.05;
        const op = i === 0 ? 1 : i === 1 ? 0.88 : 0.68;
        if (noAnim) {
          item.el.style.transform = `translate3d(0, ${y}px, 0) scale(${sc})`;
          item.el.style.opacity = String(op);
        } else {
          g.to(item.el, { y, scale: sc, opacity: op, duration: 0.34, ease: 'back.out(1.25)' });
        }
      });
      const extra = Math.min(Math.max(0, active.length - 1), MAX_STACK - 1) * 10;
      pile.style.height = active.length ? `${topH + extra}px` : '0px';
    }
  };

  const playRipple = () => {
    if (!ripple || reduce() || !window.gsap) return;
    window.gsap.killTweensOf(ripple);
    window.gsap.fromTo(ripple,
      { scale: 0.35, opacity: 0.85 },
      { scale: 2.35, opacity: 0, duration: 0.72, ease: 'power2.out' }
    );
  };

  const buildEl = (item) => {
    const el = document.createElement('div');
    el.className = `gt-toast is-${item.type}`;
    el.setAttribute('role', item.type === 'error' ? 'alert' : 'status');
    el.setAttribute('aria-live', item.type === 'error' ? 'assertive' : 'polite');
    el.dataset.gtId = String(item.id);

    const ico = document.createElement('span');
    ico.className = 'gt-icon';
    ico.append(svgIcon(item.type));

    const body = document.createElement('div');
    body.className = 'gt-body';
    const titleEl = document.createElement('b');
    titleEl.className = 'gt-title';
    titleEl.textContent = item.title;
    body.append(titleEl);
    if (item.description) {
      const d = document.createElement('span');
      d.className = 'gt-desc';
      d.textContent = item.description;
      body.append(d);
    }
    el.append(ico, body);

    if (item.action?.label) {
      const act = item.action.href ? document.createElement('a') : document.createElement('button');
      act.className = 'gt-action';
      act.textContent = item.action.label;
      if (item.action.href) {
        act.href = item.action.href;
      } else {
        act.type = 'button';
        act.addEventListener('click', (e) => {
          e.stopPropagation();
          item.action.onAction?.();
          dismiss(item.id);
        });
      }
      el.append(act);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'gt-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.append(svgIcon('close'));
    closeBtn.addEventListener('click', (e) => { e.stopPropagation(); dismiss(item.id); });
    el.append(closeBtn);

    // Swipe right or up to dismiss
    let sx = 0, sy = 0, activePtr = null, moved = false;
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePtr = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false;
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePtr) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        moved = true;
        try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      }
      if (!moved) return;
      const tx = Math.max(-16, dx);
      const ty = Math.min(8, dy);
      el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      el.style.opacity = String(Math.max(0.2, 1 - Math.max(Math.abs(tx), Math.abs(ty)) / 180));
    });
    const endSwipe = (e) => {
      if (e.pointerId !== activePtr) return;
      activePtr = null;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (moved && (dx > 72 || dy < -48)) {
        dismiss(item.id, dx > 72 ? 'right' : 'up');
      } else if (moved) {
        layout();
      }
    };
    el.addEventListener('pointerup', endSwipe);
    el.addEventListener('pointercancel', endSwipe);

    item.el = el;
    item.icoEl = ico;
    item.titleEl = titleEl;
    return el;
  };

  const setExpanded = (val) => {
    expanded = val && list.length > 1;
    layout();
  };

  function dismiss(id, dir) {
    const targets = id === undefined ? [...list] : list.filter((x) => x.id === id);
    if (!targets.length) return;
    for (const item of targets) {
      if (item.removing) continue;
      item.removing = true;
      clearTimeout(item.timer);
      const removeDom = () => {
        const idx = list.indexOf(item);
        if (idx >= 0) list.splice(idx, 1);
        item.el?.remove();
        layout();
      };
      if (reduce() || !window.gsap) {
        removeDom();
      } else {
        item.el.classList.add('is-exiting');
        const shiftX = dir === 'right' ? 90 : 0;
        const shiftY = dir === 'up' ? -44 : 0;
        window.gsap.killTweensOf(item.el);
        window.gsap.to(item.el, {
          x: shiftX, y: shiftY, scale: 1.03, opacity: 0,
          duration: 0.16, ease: 'power2.in',
          onComplete: removeDom,
        });
      }
    }
    if (id === undefined) setExpanded(false);
    else layout();
  }

  function show(title, opts = {}) {
    ensureRoot();
    const type = opts.type || 'default';
    const dur = opts.duration ?? (type === 'loading' ? Infinity : DEFAULT_DUR);
    const item = {
      id: ++seq,
      type,
      title: String(title || ''),
      description: opts.description ? String(opts.description) : '',
      action: opts.action,
      left: dur,
      started: 0,
      timer: 0,
      removing: false,
      el: null,
      icoEl: null,
      titleEl: null,
    };
    const el = buildEl(item);
    list.unshift(item);
    pile.prepend(el);

    if (!reduce() && window.gsap) {
      playRipple();
      window.gsap.fromTo(el,
        { scale: 0.8, y: -12, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.42, ease: 'back.out(1.45)', onComplete: () => layout() }
      );
    } else {
      layout();
    }
    // Re-position older stacked cards smoothly right away
    requestAnimationFrame(() => layout());
    startTimer(item);
    return item.id;
  }

  function update(id, opts = {}) {
    const item = list.find((x) => x.id === id && !x.removing);
    if (!item) return;
    if (opts.type) {
      item.el.className = `gt-toast is-${opts.type}`;
      item.type = opts.type;
      item.el.setAttribute('role', opts.type === 'error' ? 'alert' : 'status');
      item.el.setAttribute('aria-live', opts.type === 'error' ? 'assertive' : 'polite');
      item.icoEl.replaceChildren(svgIcon(opts.type));
    }
    if (opts.title !== undefined) {
      item.title = String(opts.title);
      item.titleEl.textContent = item.title;
    }
    if (opts.description !== undefined) {
      item.description = String(opts.description);
      let d = item.el.querySelector('.gt-desc');
      if (item.description) {
        if (!d) { d = document.createElement('span'); d.className = 'gt-desc'; item.el.querySelector('.gt-body').append(d); }
        d.textContent = item.description;
      } else d?.remove();
    }
    if (opts.duration !== undefined || (opts.type && opts.type !== 'loading')) {
      item.left = opts.duration ?? DEFAULT_DUR;
      startTimer(item);
    }
    layout();
  }

  const toast = (title, opts) => show(title, opts);
  toast.success = (title, opts) => show(title, { ...opts, type: 'success' });
  toast.info = (title, opts) => show(title, { ...opts, type: 'info' });
  toast.warning = (title, opts) => show(title, { ...opts, type: 'warning' });
  toast.error = (title, opts) => show(title, { ...opts, type: 'error' });
  toast.loading = (title, opts) => show(title, { ...opts, type: 'loading', duration: Infinity });
  toast.update = update;
  toast.dismiss = dismiss;
  window.univaToast = toast;

  document.addEventListener('visibilitychange', () => (document.hidden ? pauseAll() : resumeAll()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F6' && list.length && root) {
      e.preventDefault();
      if (root.contains(document.activeElement)) { lastFocus?.focus?.(); setExpanded(false); }
      else { lastFocus = document.activeElement; setExpanded(true); root.querySelector('.gt-toast, .gt-hbtn')?.focus?.(); }
    } else if (e.key === 'Escape' && list.length && root && (expanded || root.contains(document.activeElement))) {
      e.preventDefault();
      if (expanded) setExpanded(false);
      else dismiss(list[0].id);
      lastFocus?.focus?.();
    }
  });

  // Promote server ?ok=... flash banners into a GlassToast on load (keeping .flash for no-JS users).
  const flash = $('.flash[role="status"]');
  if (flash && flash.textContent.trim()) {
    flash.classList.add('is-toasted');
    requestAnimationFrame(() => toast.success(flash.textContent.trim()));
  }
})();

// Notification dropdown: liquid-glass spring open + live Mark as read / Mark all read.
(() => {
  const syncNotifCount = (deltaOrZero) => {
    const badge = $('[data-notif-badge]');
    const pill = $('[data-notif-pill]');
    const markAll = $('[data-notif-read-all] .notif-markall');
    const summary = $('.notif-trigger');
    const unreadLeft = deltaOrZero === 0 ? 0 : document.querySelectorAll('.notif-item.is-unread').length;
    if (unreadLeft <= 0) {
      badge?.remove();
      pill?.remove();
      if (markAll) markAll.hidden = true;
      if (summary) summary.setAttribute('aria-label', summary.dataset.notifLabel || 'Notifications');
    } else {
      if (badge) badge.textContent = unreadLeft > 9 ? '9+' : String(unreadLeft);
      if (pill) pill.textContent = String(unreadLeft);
      if (summary) summary.setAttribute('aria-label', `${summary.dataset.notifLabel || 'Notifications'} (${unreadLeft})`);
    }
  };

  for (const details of document.querySelectorAll('.notif-menu')) {
    const panel = $('.notif-panel', details);
    const trigger = $('.notif-trigger', details);
    if (!panel || !trigger) continue;
    const place = () => {
      const r = trigger.getBoundingClientRect();
      const vw = document.documentElement.clientWidth || innerWidth;
      panel.style.position = 'fixed';
      panel.style.top = `${Math.round(r.bottom + 10)}px`;
      panel.style.zIndex = '110';
      panel.style.maxHeight = `calc(100dvh - ${Math.round(r.bottom + 24)}px)`;
      panel.style.overflowY = 'auto';
      if (vw <= 859) {
        panel.style.left = '12px';
        panel.style.right = '12px';
        panel.style.width = 'auto';
        panel.style.maxWidth = '380px';
        panel.style.marginLeft = 'auto';
        panel.style.marginRight = 'auto';
      } else {
        const pw = Math.min(350, vw - 24);
        const maxRight = Math.max(12, vw - pw - 12);
        const right = Math.min(Math.max(12, Math.round(vw - r.right)), maxRight);
        panel.style.left = 'auto';
        panel.style.right = `${right}px`;
        panel.style.width = `${pw}px`;
        panel.style.maxWidth = '';
        panel.style.marginLeft = '';
        panel.style.marginRight = '';
      }
    };
    const restore = () => {
      if (panel.parentElement === document.body) details.append(panel);
      details._portal = null;
      for (const k of ['position', 'top', 'right', 'left', 'width', 'maxWidth', 'marginLeft', 'marginRight', 'maxHeight', 'overflowY', 'zIndex']) {
        panel.style[k] = '';
      }
    };
    details.addEventListener('toggle', () => {
      if (details.open) {
        // Portal outside .header-inner so backdrop-filter blurs the real page behind it.
        details._portal = panel;
        document.body.append(panel);
        place();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && window.gsap) {
          window.gsap.killTweensOf(panel);
          window.gsap.fromTo(panel,
            { opacity: 0, y: -10, scale: 0.94 },
            { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'back.out(1.45)', clearProps: 'transform' }
          );
        }
      } else {
        restore();
      }
    });
    addEventListener('resize', () => { if (details.open) place(); });
    addEventListener('scroll', () => { if (details.open) place(); }, { passive: true });
  }

  document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (e.defaultPrevented) return;
    if ('notifRead' in f.dataset) {
      e.preventDefault();
      const li = f.closest('.notif-item');
      const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } }).catch(() => null);
      delete f.dataset.sent;
      if (!r || !r.ok) return f.submit();
      if (li) {
        li.classList.remove('is-unread');
        const dot = document.createElement('span');
        dot.className = 'notif-dot-read';
        dot.setAttribute('aria-hidden', 'true');
        f.replaceWith(dot);
      }
      syncNotifCount();
      const msg = $('[data-notif-list]')?.dataset.marked || 'Marked as read';
      window.univaToast?.info(msg);
      return;
    }
    if ('notifReadAll' in f.dataset) {
      e.preventDefault();
      const r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } }).catch(() => null);
      delete f.dataset.sent;
      if (!r || !r.ok) return f.submit();
      for (const li of document.querySelectorAll('.notif-item.is-unread')) {
        li.classList.remove('is-unread');
        const form = li.querySelector('[data-notif-read]');
        if (form) {
          const dot = document.createElement('span');
          dot.className = 'notif-dot-read';
          dot.setAttribute('aria-hidden', 'true');
          form.replaceWith(dot);
        }
      }
      syncNotifCount(0);
      const msg = $('[data-notif-list]')?.dataset.allRead || 'All caught up';
      window.univaToast?.success(msg);
    }
  });
})();

// sweepPage + GlassActionButton — green radial colour wave from the button center for payment actions.
(() => {
  const GREEN = ['#009646', '#35ba00', '#8ceb5a', '#c4ff78'];
  let sweeping = false;

  const sweepPage = ({ button, colors = GREEN, work = Promise.resolve(), change }) => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (sweeping || reduce || document.hidden || !window.gsap) return false;
    sweeping = true;
    const rect = button.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * 1.12;
    const main = $('main');
    const g = window.gsap;

    button.setAttribute('inert', '');
    Promise.resolve(work).then(() => {
      // Gentle, refined page lean toward the wave origin.
      if (main) {
        g.to(main, {
          scale: 0.992,
          transformOrigin: `${cx}px ${cy}px`,
          duration: 0.2,
          ease: 'power2.out',
        });
      }

      const stage = document.createElement('div');
      stage.className = 'sw-stage';
      stage.setAttribute('aria-hidden', 'true');

      // Hollow optical wavefront ring (transparent center so the page stays crystal clear).
      const baseSize = 112;
      const targetScale = (maxR * 2.15) / baseSize;
      const ring = document.createElement('div');
      ring.className = 'sw-ring';
      ring.style.left = `${cx - baseSize / 2}px`;
      ring.style.top = `${cy - baseSize / 2}px`;
      ring.style.width = `${baseSize}px`;
      ring.style.height = `${baseSize}px`;
      ring.style.setProperty('--sw-c0', colors[0]);
      ring.style.setProperty('--sw-c1', colors[1]);
      ring.style.setProperty('--sw-c2', colors[2]);
      ring.style.setProperty('--sw-c3', colors[3]);

      // Secondary crisp leading specular crest.
      const crest = document.createElement('div');
      crest.className = 'sw-crest';
      crest.style.left = `${cx - baseSize / 2}px`;
      crest.style.top = `${cy - baseSize / 2}px`;
      crest.style.width = `${baseSize}px`;
      crest.style.height = `${baseSize}px`;
      crest.style.setProperty('--sw-c3', colors[3]);

      stage.append(ring, crest);
      document.body.append(stage);

      const finish = () => {
        if (main) g.set(main, { clearProps: 'transform,transformOrigin' });
        button.removeAttribute('inert');
        sweeping = false;
        if (document.startViewTransition && typeof change === 'function') {
          try {
            const vt = document.startViewTransition(() => change());
            vt.finished?.finally(() => stage.remove());
          } catch {
            stage.remove();
            change();
          }
        } else {
          if (typeof change === 'function') change();
          g.to(stage, { opacity: 0, duration: 0.22, ease: 'power2.out', onComplete: () => stage.remove() });
        }
      };

      const tl = g.timeline({ onComplete: finish });
      tl.fromTo(ring,
        { scale: 0.45, opacity: 0.92 },
        { scale: targetScale, opacity: 0, duration: 0.58, ease: 'power2.out' },
        0
      );
      tl.fromTo(crest,
        { scale: 0.5, opacity: 0.85 },
        { scale: targetScale * 1.08, opacity: 0, duration: 0.52, ease: 'power3.out' },
        0.02
      );
      if (main) {
        tl.to(main, { scale: 1, duration: 0.36, ease: 'power2.out' }, 0.16);
      }
    }).catch(() => {
      if (main) g.set(main, { clearProps: 'transform,transformOrigin' });
      button.removeAttribute('inert');
      sweeping = false;
    });
    return true;
  };
  window.univaSweep = sweepPage;

  // On /order/:pid payment proof form: real XHR upload progress bar -> green success check -> radial wave ring.
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (!('sweepPay' in f.dataset) || e.defaultPrevented) return;
    const btn = $('.gab', f);
    if (!btn) return;
    e.preventDefault();
    const lbl = $('.gab-lbl', btn);
    const orig = lbl?.textContent ?? '';
    const prog = $('[data-upload-progress]', f);
    const pFill = $('[data-progress-fill]', f);
    const pPct = $('[data-progress-pct]', f);
    btn.dataset.state = 'pending';
    btn.disabled = true;
    if (lbl) lbl.textContent = btn.dataset.pending || 'Paying…';
    if (prog) { prog.hidden = false; if (pFill) pFill.style.width = '4%'; if (pPct) pPct.textContent = '4%'; }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', f.action);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.addEventListener('progress', (ev) => {
      if (!ev.lengthComputable || !prog) return;
      const pct = Math.max(5, Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
      if (pFill) pFill.style.width = `${pct}%`;
      if (pPct) pPct.textContent = `${pct}%`;
    });
    const resetErr = (msg) => {
      delete f.dataset.sent;
      btn.dataset.state = 'idle';
      btn.disabled = false;
      if (lbl) lbl.textContent = orig;
      if (prog) prog.hidden = true;
      if (msg) window.univaToast?.error(msg);
    };
    xhr.addEventListener('error', () => { resetErr(); f.submit(); });
    xhr.addEventListener('load', () => {
      delete f.dataset.sent;
      let data = null;
      try { data = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status < 200 || xhr.status >= 300 || !data?.ok) {
        resetErr(data?.error || 'Check the form fields and try again.');
        return;
      }
      if (pFill) pFill.style.width = '100%';
      if (pPct) pPct.textContent = '100%';
      btn.dataset.state = 'success';
      if (lbl) lbl.textContent = btn.dataset.success || 'Paid';
      const go = () => { location.href = data.url || location.href; };
      const wait = new Promise((res) => setTimeout(res, 380));
      if (!sweepPage({ button: btn, colors: GREEN, work: wait, change: go })) wait.then(go);
    });
    xhr.send(new FormData(f));
  });

  // On /account/payments "Finish payment" pill: play quick green wave from button into /order/:pid.
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[data-sweep-link]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const href = link.getAttribute('href');
    if (!href) return;
    e.preventDefault();
    const lbl = $('.gab-lbl', link);
    link.dataset.state = 'success';
    if (lbl && link.dataset.pending) lbl.textContent = link.dataset.pending;
    const go = () => { location.href = href; };
    const wait = new Promise((res) => setTimeout(res, 180));
    if (!sweepPage({ button: link, colors: GREEN, work: wait, change: go })) go();
  });
})();

// Phase 1 UI: Cookie consent banner, Top announcement banner (close + countdown),
// File dropzone drag/drop/clear, and Rating stars hover/pop selection.
(() => {
  // Cookie consent
  const cb = $('[data-cookie-banner]');
  if (cb) {
    cb.addEventListener('submit', async (e) => {
      const f = e.target;
      if (!('cookieForm' in f.dataset)) return;
      e.preventDefault();
      fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } }).catch(() => {});
      if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.gsap.to(cb, { y: 20, opacity: 0, duration: 0.24, ease: 'power2.in', onComplete: () => cb.remove() });
      } else cb.remove();
    });
  }

  // Top announcement banner (dismiss + optional live countdown timer)
  const tb = $('[data-top-banner]');
  if (tb) {
    const key = `univa-tb-${tb.dataset.topBanner}`;
    if (sessionStorage.getItem(key) === '1') {
      tb.remove();
    } else {
      $('[data-tb-close]', tb)?.addEventListener('click', () => {
        sessionStorage.setItem(key, '1');
        if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.gsap.to(tb, { height: 0, opacity: 0, paddingTop: 0, paddingBottom: 0, duration: 0.24, ease: 'power2.in', onComplete: () => tb.remove() });
        } else tb.remove();
      });
      const timerEl = $('[data-ends-at]', tb);
      if (timerEl) {
        const ends = Number(timerEl.dataset.endsAt) || 0;
        const tick = () => {
          const left = Math.max(0, ends - Date.now());
          if (!left) { timerEl.remove(); return; }
          const d = Math.floor(left / 86_400_000);
          const h = Math.floor((left % 86_400_000) / 3_600_000);
          const m = Math.floor((left % 3_600_000) / 60_000);
          const s = Math.floor((left % 60_000) / 1000);
          const pad = (n) => String(n).padStart(2, '0');
          timerEl.textContent = d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`;
        };
        tick();
        setInterval(tick, 1000);
      }
    }
  }

  // File dropzone transitions (supports single/multiple images, animated GIFs & MP4/WebM videos)
  const fmtBytes = (n) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  function initDropzones(root = document) {
    for (const dz of root.querySelectorAll('[data-dropzone]')) {
      if (dz.dataset.dzReady) continue;
      dz.dataset.dzReady = '1';
      const input = $('input[type="file"]', dz);
      const clearBtn = $('[data-dz-clear]', dz);
      const preview = $('[data-preview]', dz);
      const meta = $('[data-dz-meta]', dz);
      const autoPrev = dz.hasAttribute('data-dz-auto-preview');
      let urls = [];
      if (!input) continue;
      const dropUrls = () => {
        urls.forEach((u) => URL.revokeObjectURL(u));
        urls = [];
      };
      const sync = () => {
        const files = input.files ? [...input.files] : [];
        const has = files.length > 0;
        dz.classList.toggle('has-file', has);
        if (clearBtn) clearBtn.hidden = !has;
        if (meta) {
          if (has) {
            const total = files.reduce((s, f) => s + (f.size || 0), 0);
            meta.textContent = files.length === 1 ? `${files[0].name} · ${fmtBytes(total)}` : `${files.length} files · ${fmtBytes(total)}`;
            meta.hidden = false;
          } else {
            meta.textContent = '';
            meta.hidden = true;
          }
        }
        if (autoPrev && preview) {
          dropUrls();
          preview.replaceChildren();
          files.slice(0, 8).forEach((file) => {
            const url = URL.createObjectURL(file);
            urls.push(url);
            if (file.type.startsWith('video/')) {
              const v = document.createElement('video');
              v.src = url;
              v.className = 't-dz-vid';
              v.muted = true;
              v.loop = true;
              v.playsInline = true;
              v.autoplay = true;
              v.preload = 'metadata';
              preview.appendChild(v);
            } else if (file.type.startsWith('image/')) {
              const img = document.createElement('img');
              img.src = url;
              img.className = 't-dz-thumb';
              img.alt = file.name;
              preview.appendChild(img);
            }
          });
        }
      };
      ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.add('is-over');
      }));
      ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => {
        e.preventDefault();
        dz.classList.remove('is-over');
      }));
      dz.addEventListener('drop', (e) => {
        if (e.dataTransfer?.files?.length) {
          input.files = e.dataTransfer.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      input.addEventListener('change', sync);
      clearBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropUrls();
        input.value = '';
        preview?.replaceChildren();
        sync();
      });
      sync();
    }
  }
  initDropzones();

  // Rating stars interactive hover & pop selection
  function initStars(root = document) {
    for (const group of root.querySelectorAll('[data-stars]')) {
      if (group.dataset.stReady) continue;
      group.dataset.stReady = '1';
      const labels = [...group.querySelectorAll('.t-star')];
      const paint = (val) => {
        labels.forEach((lbl) => {
          const n = Number(lbl.dataset.star) || 0;
          lbl.classList.toggle('is-on', n <= val);
        });
      };
      const checkedVal = () => Number($('input:checked', group)?.value) || 0;
      paint(checkedVal());
      labels.forEach((lbl) => {
        const n = Number(lbl.dataset.star) || 0;
        lbl.addEventListener('pointerenter', () => paint(n));
        lbl.addEventListener('click', () => {
          paint(n);
          if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            window.gsap.fromTo(lbl, { scale: 0.72 }, { scale: 1, duration: 0.34, ease: 'back.out(2.4)' });
          }
        });
      });
      group.addEventListener('pointerleave', () => paint(checkedVal()));
    }
  }
  initStars();

  // Native Share Sheet on mobile (falls back gracefully to the glass share popover on desktop).
  document.addEventListener('click', (e) => {
    const trig = e.target.closest?.('[data-native-share]');
    if (!trig || !navigator.share) return;
    if (!matchMedia('(pointer: coarse)').matches) return;
    e.preventDefault();
    navigator.share({
      title: trig.dataset.title || document.title,
      text: trig.dataset.text || '',
      url: trig.dataset.url || location.href,
    }).catch(() => {});
  });

  // Animated Welcome celebration screen (/welcome/done)
  const wel = $('[data-welcome]');
  if (wel && window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const g = window.gsap;
    const card = $('.wel-card', wel);
    const badge = $('.wel-badge', wel);
    const rings = [...wel.querySelectorAll('.wel-ring')];
    const tl = g.timeline();
    tl.fromTo(card, { y: 24, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.52, ease: 'back.out(1.45)' }, 0);
    tl.fromTo(badge, { scale: 0.4, rotation: -18 }, { scale: 1, rotation: 0, duration: 0.48, ease: 'back.out(2.2)' }, 0.1);
    rings.forEach((r, idx) => {
      tl.fromTo(r, { scale: 0.4, opacity: 0.7 }, { scale: 2.3 + idx * 0.55, opacity: 0, duration: 1.3, ease: 'power2.out' }, 0.08 + idx * 0.18);
    });
  }

  // Apply dynamic bar widths from data-pct (strict CSP — zero inline style= in HTML).
  for (const el of document.querySelectorAll('[data-pct]')) {
    const pct = Math.max(0, Math.min(100, Number(el.dataset.pct) || 0));
    el.style.width = `${pct}%`;
  }

  // Cascading Ethiopia Region -> City -> Custom "Other" address selector (/bag checkout).
  for (const box of document.querySelectorAll('[data-addr-cascade]')) {
    const regSel = $('[data-addr-region]', box);
    const cityWrap = $('[data-addr-city-wrap]', box);
    const citySel = $('[data-addr-city]', box);
    const regOtherWrap = $('[data-addr-region-other]', box);
    const regOtherInp = $('input', regOtherWrap || box);
    const cityOtherWrap = $('[data-addr-city-other]', box);
    const cityOtherInp = $('input', cityOtherWrap || box);
    if (!regSel || !citySel || !cityWrap || !regOtherWrap || !cityOtherWrap) continue;
    let map = {};
    try { map = JSON.parse(box.dataset.regions || '{}'); } catch {}
    const otherLbl = box.dataset.otherLabel || 'Other';

    const syncOther = () => {
      const isRegOther = regSel.value === 'other';
      const isCityOther = isRegOther || citySel.value === 'other';
      cityWrap.hidden = isRegOther;
      regOtherWrap.hidden = !isRegOther;
      cityOtherWrap.hidden = !isCityOther;
      if (regOtherInp) regOtherInp.required = isRegOther;
      if (cityOtherInp) cityOtherInp.required = isCityOther;
    };

    const fillCities = (keepVal) => {
      const reg = regSel.value;
      if (reg === 'other') { syncOther(); return; }
      const list = map[reg] || [];
      citySel.textContent = '';
      for (const [id, label] of list) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = label;
        citySel.appendChild(opt);
      }
      const otherOpt = document.createElement('option');
      otherOpt.value = 'other';
      otherOpt.textContent = otherLbl;
      citySel.appendChild(otherOpt);
      if (keepVal && [...citySel.options].some((o) => o.value === keepVal)) citySel.value = keepVal;
      syncOther();
    };

    regSel.addEventListener('change', () => fillCities(''));
    citySel.addEventListener('change', syncOther);
    syncOther();
  }

  // Phase 6: Popup & Inline Ads with frequency cap + impression/click tracking.
  const pingAd = (url) => {
    if (!url) return;
    try {
      if (navigator.sendBeacon) navigator.sendBeacon(url);
      else fetch(url, { method: 'POST', keepalive: true }).catch(() => {});
    } catch {}
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('[data-ad-click]');
    if (link) pingAd(link.dataset.adClick);
  });
  for (const inline of document.querySelectorAll('[data-ad-card][data-ad-seen]')) {
    pingAd(inline.dataset.adSeen);
  }
  const adModal = $('[data-ad-popup]');
  if (adModal) {
    const id = adModal.dataset.adPopup;
    const freq = adModal.dataset.adFreq || 'once_session';
    const key = `univa_ad_${id}`;
    const shouldShow = () => {
      try {
        if (freq === 'always') return true;
        if (freq === 'once_session') return !sessionStorage.getItem(key);
        if (freq === 'once_day') {
          const last = Number(localStorage.getItem(key) || 0);
          return Date.now() - last > 86_400_000;
        }
      } catch {}
      return true;
    };
    const markSeen = () => {
      try {
        if (freq === 'once_session') sessionStorage.setItem(key, '1');
        if (freq === 'once_day') localStorage.setItem(key, String(Date.now()));
      } catch {}
    };
    const closeAd = () => {
      adModal.hidden = true;
      document.documentElement.classList.remove('ad-open');
    };
    if (shouldShow()) {
      setTimeout(() => {
        adModal.hidden = false;
        document.documentElement.classList.add('ad-open');
        markSeen();
        pingAd(adModal.dataset.adSeen);
        const card = $('.ad-card', adModal);
        if (card && window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.gsap.fromTo(card, { y: 20, scale: 0.94, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(1.4)' });
        }
      }, 900);
      for (const btn of adModal.querySelectorAll('[data-ad-close]')) btn.addEventListener('click', closeAd);
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !adModal.hidden) closeAd(); });
    }
  }

  // Admin Sidebar Pro: desktop collapse rail (persisted) + mobile drawer.
  if (document.body.classList.contains('is-owner-app')) {
    try {
      if (localStorage.getItem('univa_adm_col') === '1') document.documentElement.classList.add('adm-collapsed');
    } catch {}
    document.addEventListener('click', (e) => {
      if (e.target.closest?.('[data-adm-collapse]')) {
        const next = document.documentElement.classList.toggle('adm-collapsed');
        try { localStorage.setItem('univa_adm_col', next ? '1' : '0'); } catch {}
      } else if (e.target.closest?.('[data-adm-open]')) {
        document.documentElement.classList.add('adm-open');
      } else if (e.target.closest?.('[data-adm-close]')) {
        document.documentElement.classList.remove('adm-open');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.documentElement.classList.remove('adm-open');
    });
  }

  // Print / Save PDF ticket button (strict CSP — zero inline onclick).
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-print-btn]')) window.print();
  });

  // Admin Image Compressor Studio (client-side MB -> KB via Canvas + toBlob, zero server upload)
  function initCompressor() {
    const root = $('[data-compressor]');
    if (!root) return;
    const inp = $('[data-cmp-input]', root);
    const dz = $('[data-cmp-dz]', root);
    const fmtEl = $('[data-cmp-fmt]', root);
    const maxEl = $('[data-cmp-max]', root);
    const qEl = $('[data-cmp-q]', root);
    const qLbl = $('[data-cmp-qlbl]', root);
    const sum = $('[data-cmp-summary]', root);
    const inEl = $('[data-cmp-in]', root);
    const outEl = $('[data-cmp-out]', root);
    const savedEl = $('[data-cmp-saved]', root);
    const list = $('[data-cmp-list]', root);
    const clearBtn = $('[data-cmp-clear]', root);
    let sourceFiles = [];
    let urls = [];

    const dropUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
    const extOf = (mime) => (mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg');
    const niceSize = (n) => (n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

    async function runBatch() {
      dropUrls();
      list.replaceChildren();
      if (!sourceFiles.length) {
        sum.hidden = true;
        return;
      }
      const mime = fmtEl.value;
      const maxDim = Number(maxEl.value) || 0;
      const quality = Math.max(0.3, Math.min(0.95, Number(qEl.value) / 100));
      const ext = extOf(mime);
      let totalIn = 0, totalOut = 0;

      for (const file of sourceFiles) {
        totalIn += file.size;
        try {
          const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
          const scale = maxDim > 0 ? Math.min(1, maxDim / Math.max(bmp.width, bmp.height)) : 1;
          const w = Math.max(1, Math.round(bmp.width * scale));
          const h = Math.max(1, Math.round(bmp.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(bmp, 0, 0, w, h);
          bmp.close?.();
          const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
          if (!blob) continue;
          totalOut += blob.size;
          const outUrl = URL.createObjectURL(blob);
          urls.push(outUrl);
          const pct = Math.round((1 - blob.size / file.size) * 100);
          const outName = `${file.name.replace(/\.[^.]+$/, '')}-compressed.${ext}`;

          const li = document.createElement('li');
          li.className = 'comp-item';
          const img = document.createElement('img');
          img.src = outUrl;
          img.alt = outName;
          img.className = 'comp-prev';
          const info = document.createElement('div');
          info.className = 'comp-meta';
          const title = document.createElement('b');
          title.textContent = outName;
          const dims = document.createElement('small');
          dims.textContent = `${w} × ${h} px · ${niceSize(file.size)} → ${niceSize(blob.size)}`;
          const badge = document.createElement('span');
          badge.className = `comp-badge${pct > 0 ? ' is-saved' : ''}`;
          badge.textContent = pct > 0 ? `−${pct}% smaller` : `+${Math.abs(pct)}% larger`;
          info.append(title, dims, badge);
          const dl = document.createElement('a');
          dl.className = 'btn main comp-dl';
          dl.href = outUrl;
          dl.download = outName;
          dl.textContent = 'Download';
          li.append(img, info, dl);
          list.appendChild(li);
        } catch {
          const li = document.createElement('li');
          li.className = 'comp-item is-err';
          li.textContent = `Could not compress ${file.name}`;
          list.appendChild(li);
        }
      }

      const savedPct = totalIn > 0 ? Math.round((1 - totalOut / totalIn) * 100) : 0;
      inEl.textContent = niceSize(totalIn);
      outEl.textContent = niceSize(totalOut);
      savedEl.textContent = savedPct >= 0 ? `−${savedPct}%` : `+${Math.abs(savedPct)}%`;
      sum.hidden = false;
    }

    qEl.addEventListener('input', () => { qLbl.textContent = `${qEl.value}%`; });
    qEl.addEventListener('change', runBatch);
    fmtEl.addEventListener('change', runBatch);
    maxEl.addEventListener('change', runBatch);
    inp.addEventListener('change', () => {
      sourceFiles = inp.files ? [...inp.files].slice(0, 20) : [];
      runBatch();
    });
    ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('is-over'); }));
    ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('is-over'); }));
    dz.addEventListener('drop', (e) => {
      if (e.dataTransfer?.files?.length) {
        sourceFiles = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/')).slice(0, 20);
        runBatch();
      }
    });
    clearBtn.addEventListener('click', () => {
      sourceFiles = [];
      inp.value = '';
      runBatch();
    });
  }
  initCompressor();

  // Unlock social task Claim button right after the user clicks Open (server still enforces it via user_task_opens).
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('[data-task-open]');
    if (!a) return;
    const id = a.dataset.taskOpen;
    setTimeout(() => {
      const btn = document.querySelector(`[data-task-claim="${id}"]`);
      const hint = document.querySelector(`[data-task-hint="${id}"]`);
      if (btn) {
        btn.disabled = false;
        btn.classList.add('main');
      }
      if (hint) hint.remove();
      a.classList.remove('main');
    }, 1500);
  });

  // Dynamic "+ Add option" button on admin product form (weights, flavors, packs, storage, etc.)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-add-opt]');
    if (!btn) return;
    const list = btn.closest('[data-custom-opts]')?.querySelector('[data-custom-opts-list]');
    if (!list) return;
    const row = document.createElement('div');
    row.className = 'custom-opt-row';
    const name = document.createElement('input');
    name.type = 'text';
    name.name = 'opt_name';
    name.placeholder = 'e.g. Box of 12';
    name.maxLength = 40;
    name.setAttribute('aria-label', 'Option name');
    const qty = document.createElement('input');
    qty.type = 'number';
    qty.name = 'opt_qty';
    qty.placeholder = 'Qty';
    qty.min = '0';
    qty.max = '999';
    qty.inputMode = 'numeric';
    qty.setAttribute('aria-label', 'Stock quantity');
    row.append(name, qty);
    list.appendChild(row);
    name.focus();
  });

  // Auto-submit profile avatar picker with instant < 2 MB check (hide fallback submit button when JS runs).
  for (const inp of document.querySelectorAll('input[data-auto-submit]')) {
    const btn = inp.form?.querySelector('[data-auto-button]');
    if (btn) btn.hidden = true;
  }
  document.addEventListener('change', (e) => {
    const inp = e.target;
    if (!inp?.matches?.('input[data-auto-submit]')) return;
    const file = inp.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      inp.value = '';
      window.univaToast?.error('Image must be under 2 MB.');
      return;
    }
    inp.form?.submit();
  });

  // Password show/hide eye toggle (all password inputs site-wide).
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-pw-toggle]');
    if (!btn) return;
    const inp = btn.closest('.pw-wrap')?.querySelector('input');
    if (!inp) return;
    const cfg = $('#gt-config');
    const showing = inp.type === 'text';
    inp.type = showing ? 'password' : 'text';
    btn.classList.toggle('is-shown', !showing);
    btn.setAttribute('aria-pressed', String(!showing));
    btn.setAttribute('aria-label', showing ? (cfg?.dataset.showPw || 'Show password') : (cfg?.dataset.hidePw || 'Hide password'));
    inp.focus({ preventScroll: true });
  });

  // Non-blocking DashRing navigation loader (only reveals if navigation takes > 140ms so instant loads never flash).
  const navLoader = $('[data-nav-loader]');
  let navTimer = 0;
  const hideLoader = () => {
    clearTimeout(navTimer);
    if (navLoader) { navLoader.hidden = true; navLoader.classList.remove('is-on'); }
  };
  const showLoaderSoon = () => {
    if (!navLoader) return;
    clearTimeout(navTimer);
    navTimer = setTimeout(() => { navLoader.hidden = false; navLoader.classList.add('is-on'); }, 140);
  };
  window.addEventListener('pageshow', hideLoader);
  window.addEventListener('pagehide', hideLoader);
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.dataset.sweepLink !== undefined) return;
    const raw = a.getAttribute('href') || '';
    if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('javascript:')) return;
    try {
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search && u.hash)) return;
      showLoaderSoon();
    } catch {}
  });
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (e.defaultPrevented || !f || 'sweepPay' in f.dataset || f.target) return;
    showLoaderSoon();
  });

  // PWA Service Worker + Install App button (menu) + sleek floating Install App card
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    });
  }
  const installBtn = document.querySelector('[data-pwa-install]');
  const pwaBar = document.querySelector('[data-pwa-bar]');
  const pwaGo = document.querySelector('[data-pwa-bar-go]');
  const pwaClose = document.querySelector('[data-pwa-bar-close]');
  const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent) && !window.MSStream;
  const PWA_DISMISS_KEY = 'univa_pwa_dismiss_at';
  const pwaDismissed = () => {
    try { return Date.now() - Number(localStorage.getItem(PWA_DISMISS_KEY) || 0) < 24 * 3600_000; } catch { return false; }
  };
  let deferredPrompt = null;
  let pwaVisible = false;
  const showPwaBar = () => {
    if (!pwaBar || isStandalone || pwaDismissed()) return;
    if (document.querySelector('[data-guest-nudge]:not([hidden])')) return;
    pwaBar.hidden = false;
    requestAnimationFrame(() => pwaBar.classList.add('is-on'));
    pwaVisible = true;
  };
  const hidePwaBar = (remember = false) => {
    if (pwaBar) { pwaBar.classList.remove('is-on'); setTimeout(() => { pwaBar.hidden = true; }, 240); }
    pwaVisible = false;
    if (remember) { try { localStorage.setItem(PWA_DISMISS_KEY, String(Date.now())); } catch {} }
  };
  const triggerInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch {}
      deferredPrompt = null;
      if (installBtn) installBtn.hidden = true;
      hidePwaBar(false);
      return;
    }
    const hint = isIos
      ? (pwaBar?.dataset.iosHint || installBtn?.dataset.iosHint || 'Tap Share ↑ then Add to Home Screen.')
      : (installBtn?.dataset.genericHint || 'Open your browser menu (⋮) and tap “Install app” or “Add to Home Screen”.');
    if (typeof window.glassToast === 'function') window.glassToast(hint, 'info');
    else alert(hint);
  };
  if (isStandalone) {
    if (installBtn) installBtn.hidden = true;
  } else {
    if (installBtn) installBtn.hidden = false;
    if (isIos) setTimeout(showPwaBar, 3200);
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.hidden = false;
      setTimeout(showPwaBar, 2400);
    });
    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      if (installBtn) installBtn.hidden = true;
      hidePwaBar(false);
    });
    installBtn?.addEventListener('click', triggerInstall);
    pwaGo?.addEventListener('click', triggerInstall);
    pwaClose?.addEventListener('click', () => hidePwaBar(true));
  }

  // Dismissible guest sign-in nudge: pops up while browsing, closes with ×, then gently re-appears after 45s.
  const guestNudge = document.querySelector('[data-guest-nudge]');
  if (guestNudge) {
    const gnClose = guestNudge.querySelector('[data-gn-close]');
    const GN_KEY = 'univa_gn_next';
    let gnTimer = 0;
    const showGuestNudge = () => {
      if (pwaVisible) { gnTimer = setTimeout(showGuestNudge, 10_000); return; }
      if (document.querySelector('.ad-modal:not([hidden])')) { gnTimer = setTimeout(showGuestNudge, 10_000); return; }
      const hasCookie = !!document.querySelector('[data-cookie-banner]:not([hidden])');
      guestNudge.classList.toggle('is-lifted', hasCookie);
      guestNudge.hidden = false;
      requestAnimationFrame(() => guestNudge.classList.add('is-on'));
    };
    const scheduleGuestNudge = () => {
      clearTimeout(gnTimer);
      let wait = 4500;
      try {
        const nextAt = Number(sessionStorage.getItem(GN_KEY) || 0);
        if (nextAt > Date.now()) wait = Math.max(1500, nextAt - Date.now());
      } catch {}
      gnTimer = setTimeout(showGuestNudge, wait);
    };
    gnClose?.addEventListener('click', () => {
      guestNudge.classList.remove('is-on');
      setTimeout(() => { guestNudge.hidden = true; }, 220);
      try { sessionStorage.setItem(GN_KEY, String(Date.now() + 45_000)); } catch {}
      gnTimer = setTimeout(showGuestNudge, 45_000);
    });
    scheduleGuestNudge();
  }
})();

// Corbel admin skin (/owner/* only): sliding pill tabs, rising title, count-ups, gauge, revenue lens, heatmap and donut.
// Strict CSP: figures are drawn on the server; this only sets CSS custom properties and SVG attributes through the DOM.
(() => {
  if (!document.body.classList.contains('is-owner-app')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const out = (x) => 1 - Math.pow(1 - x, 3);
  const tween = (ms, delay, ease, step) => {
    if (reduce) { step(1); return; }
    const t0 = performance.now() + delay;
    const tick = (now) => {
      const p = Math.max(0, Math.min(1, (now - t0) / ms));
      step(ease(p));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  // The fixed top bar turns to frosted glass once the page scrolls under it.
  const topbar = document.querySelector('.adm-topbar');
  if (topbar) {
    const mark = () => topbar.classList.toggle('is-scrolled', scrollY > 4);
    mark();
    addEventListener('scroll', mark, { passive: true });
  }
  const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
  const fmtMoney = (tpl, n) => (tpl || '#').replace('#', fmtNum(n));

  // Pill tabs: the dark pill's two edges travel on their own toward the next tab.
  for (const nav of document.querySelectorAll('[data-cb-tabs]')) {
    const track = nav.querySelector('.cb-tabs-track');
    const on = nav.querySelector('.cb-tab.on');
    if (!track || !on) continue;
    let cur = on;
    const place = (el) => {
      track.style.setProperty('--l', `${el.offsetLeft}px`);
      track.style.setProperty('--r', `${track.offsetWidth - el.offsetLeft - el.offsetWidth}px`);
    };
    place(on);
    requestAnimationFrame(() => nav.classList.add('is-ready'));
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = on.offsetLeft - 16;
    nav.addEventListener('click', (e) => {
      const a = e.target.closest?.('.cb-tab');
      if (!a || a === cur) return;
      nav.classList.toggle('to-right', a.offsetLeft > cur.offsetLeft);
      nav.classList.toggle('to-left', a.offsetLeft < cur.offsetLeft);
      cur.classList.remove('on'); a.classList.add('on'); cur = a;
      place(a);
    });
    addEventListener('resize', () => place(cur));
  }

  // Page title: letters ride up out of a per-word mask.
  for (const h of document.querySelectorAll('[data-cb-rise]')) {
    if (reduce) break;
    const text = h.textContent.trim();
    let n = 0;
    h.setAttribute('aria-label', text);
    h.textContent = '';
    text.split(/\s+/).forEach((w, wi, all) => {
      const word = document.createElement('span');
      word.className = 'cb-w'; word.setAttribute('aria-hidden', 'true');
      for (const ch of Array.from(w)) {
        const s = document.createElement('span');
        s.className = 'cb-ch'; s.textContent = ch;
        s.style.setProperty('--d', `${(n++ * 0.02).toFixed(2)}s`);
        word.append(s);
      }
      h.append(word);
      if (wi < all.length - 1) h.append(' ');
    });
  }

  // Figures count up from zero to the value the server printed.
  for (const el of document.querySelectorAll('[data-cb-count]')) {
    const to = Number(el.dataset.cbCount) || 0, tpl = el.dataset.cbTpl;
    if (!to) continue;
    const show = (v) => { el.textContent = tpl ? fmtMoney(tpl, v) : fmtNum(v); };
    show(0);
    tween(1300, 450, out, (p) => show(to * p));
  }

  // Gauge: one tweened value drives the arc, the knob, the ticks and the figure.
  for (const g of document.querySelectorAll('[data-cb-gauge]')) {
    if (g.dataset.cbGauge === '' || reduce) continue;
    const score = Number(g.dataset.cbGauge) || 0;
    const arc = g.querySelector('.cb-gauge-arc'), knobs = g.querySelectorAll('.cb-gauge-knob, .cb-gauge-pip');
    const ticks = [...g.querySelectorAll('.cb-tick')], fig = g.querySelector('[data-cb-gauge-n]');
    g.classList.add('is-live');
    tween(1700, 450, io, (p) => {
      const x = score * p, a = Math.PI - (x / 100) * Math.PI;
      arc?.setAttribute('stroke-dasharray', `${x.toFixed(2)} 100`);
      for (const k of knobs) { k.setAttribute('cx', (120 + 90 * Math.cos(a)).toFixed(1)); k.setAttribute('cy', (125 - 90 * Math.sin(a)).toFixed(1)); }
      const lit = x > 0.5 ? Math.round((x / 100) * (ticks.length - 1)) : -1;
      ticks.forEach((t, i) => t.classList.toggle('on', i <= lit));
      if (fig) fig.textContent = String(Math.round(x));
    });
  }

  // Revenue by month: hatched bars, one lens that glides between months, a tooltip that rides with it.
  for (const root of document.querySelectorAll('[data-cb-rev]')) {
    const d = root.dataset, M = Number(d.month), Y = Number(d.year), tpl = d.tpl;
    const cols = [...root.querySelectorAll('.cb-rev-col')], box = root.querySelector('.cb-rev-cols');
    const plot = root.querySelector('.cb-rev-plot'), lens = root.querySelector('.cb-rev-lens'), lensFill = lens?.querySelector('i');
    const tipWrap = root.querySelector('.cb-rev-tipwrap'), tip = root.querySelector('.cb-rev-tip');
    const axis = [...root.querySelectorAll('.cb-rev-gl span')], avgLine = root.querySelector('.cb-rev-avg'), live = root.querySelector('[data-cb-rev-live]');
    const total = root.querySelector('[data-cb-rev-total]'), seg = root.querySelector('[data-cb-seg]');
    if (!cols.length || !box || !plot) continue;
    const val = (c, y) => Number(y === 'cur' ? c.dataset.cur : c.dataset.prev) || 0;
    const cnt = (c, y) => Number(y === 'cur' ? c.dataset.ncur : c.dataset.nprev) || 0;
    const top = Math.max(...cols.map((c) => Math.max(val(c, 'cur'), val(c, 'prev')))) * 1.04;
    let max = 4;
    if (top > 0) {
      const mag = Math.pow(10, Math.floor(Math.log10(top / 4)));
      max = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s * 4 >= top) ?? 10 * mag) * 4;
    }
    const short = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));
    const fill = (v) => `${((1 - Math.min(1, v / max)) * 100).toFixed(2)}%`;
    // nothing is highlighted until the owner points at, focuses or taps a month; a tap pins it, a second tap lets go
    let year = 'cur', pinned = null, shown = null, first = true;
    const future = (i) => year === 'cur' && i > M;
    const yearOf = () => (year === 'cur' ? Y : Y - 1);
    axis.forEach((s, i) => { s.textContent = short(max * (1 - i / 4)); });
    const hide = () => {
      shown = null;
      root.classList.remove('is-active');
      cols.forEach((x) => x.classList.remove('is-on'));
      if (live) live.textContent = '';
    };
    const show = (i) => {
      if (shown === null) { root.classList.add('is-jump'); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-jump'))); }
      shown = i;
      root.classList.add('is-active');
      const c = cols[i], v = future(i) ? 0 : val(c, year), H = plot.clientHeight || 238;
      cols.forEach((x, j) => x.classList.toggle('is-on', j === i));
      lens?.style.setProperty('--x', String(i));
      lensFill?.style.setProperty('--y', fill(v));
      tipWrap?.style.setProperty('--x', String(i));
      if (tip) {
        const yoyOk = year === 'cur' && !future(i) && val(c, 'prev') > 0;
        const yoy = yoyOk ? (val(c, 'cur') - val(c, 'prev')) / val(c, 'prev') : null;
        tip.querySelector('.cb-tip-h').textContent = `${c.dataset.name} ${yearOf()}`;
        const dl = tip.querySelector('dl');
        dl.replaceChildren(...[[d.lRev, future(i) ? '—' : fmtMoney(tpl, v), ''], [d.lOrders, future(i) ? '—' : fmtNum(cnt(c, year)), ''], [d.lYoy, yoy === null ? '—' : `${yoy >= 0 ? '+' : '−'}${Math.abs(yoy * 100).toFixed(1)}%`, yoy === null ? '' : yoy >= 0 ? 'is-up' : 'is-down']].map(([k, val2, cls]) => {
          const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
          dt.textContent = k; dd.textContent = val2; if (cls) dd.className = cls;
          row.append(dt, dd); return row;
        }));
        const barTop = (H * (1 - Math.min(1, v / max)));
        tipWrap?.style.setProperty('--ty', `${Math.max(-10, barTop - tip.offsetHeight - 14).toFixed(0)}px`);
        // keep the tooltip inside the chart: slide it along with the month, then clamp to the edges
        const colW = box.clientWidth / 12, tw = tip.offsetWidth, mid = i * colW + colW / 2;
        const left = Math.max(-40, Math.min(box.clientWidth - tw, mid - tw * (0.1 + (i / 11) * 0.8)));
        tip.style.setProperty('--tx', `${(left - mid).toFixed(1)}px`);
      }
      if (live) live.textContent = `${c.dataset.name} ${yearOf()}: ${future(i) ? '—' : fmtMoney(tpl, v)}`;
    };
    const render = () => {
      const done = cols.filter((_, i) => !future(i));
      const sum = done.reduce((s, c) => s + val(c, year), 0), avg = done.length ? sum / done.length : 0;
      cols.forEach((c, i) => {
        const bar = c.querySelector('.cb-rev-bar i');
        bar?.style.setProperty('--d', `${(first ? 0.55 + i * 0.045 : 0.05 + i * 0.03).toFixed(2)}s`);
        bar?.style.setProperty('--y', future(i) ? '100%' : fill(val(c, year)));
        c.classList.toggle('is-future', future(i));
        c.setAttribute('aria-label', `${c.dataset.name} ${yearOf()}: ${future(i) ? '—' : fmtMoney(tpl, val(c, year))}`);
      });
      const H = plot.clientHeight || 238;
      avgLine?.style.setProperty('--y', `${(H * (1 - Math.min(1, avg / max))).toFixed(1)}px`);
      const avgLbl = avgLine?.querySelector('span');
      if (avgLbl) avgLbl.textContent = `${d.lAvg} ${fmtMoney(tpl, avg)}`;
      if (total) total.textContent = `${fmtMoney(tpl, sum)} ${year === 'cur' ? d.lSofar : d.lIn}`;
      if (shown !== null) show(shown);
      first = false;
    };
    requestAnimationFrame(() => requestAnimationFrame(render));
    setTimeout(() => root.classList.add('is-ready'), reduce ? 0 : 1400);
    const nearest = (x) => {
      const r = box.getBoundingClientRect();
      return Math.max(0, Math.min(11, Math.floor(((x - r.left) / r.width) * 12)));
    };
    const rest = () => (pinned === null ? hide() : show(pinned));
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { const i = nearest(e.clientX); if (i !== shown) show(i); } });
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rest(); });
    box.addEventListener('click', (e) => {
      const i = nearest(e.clientX);
      pinned = pinned === i ? null : i;
      if (pinned === null && e.pointerType !== 'mouse') hide(); else show(i);
    });
    cols.forEach((c, i) => {
      c.addEventListener('focus', () => { if (c.matches(':focus-visible')) show(i); });
      c.addEventListener('blur', () => rest());
      c.addEventListener('keydown', (e) => {
        const n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: 11 }[e.key];
        if (n === undefined || n < 0 || n > 11) return;
        e.preventDefault();
        cols[i].tabIndex = -1; cols[n].tabIndex = 0; pinned = n; cols[n].focus();
      });
    });
    seg?.addEventListener('click', (e) => {
      const b = e.target.closest?.('button[data-y]');
      if (!b || b.dataset.y === year) return;
      year = b.dataset.y;
      for (const x of seg.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      seg.style.setProperty('--i', year === 'cur' ? '1' : '0');
      render();
    });
    addEventListener('resize', () => render());
  }

  // Heatmap: cells land from the middle out, a tooltip follows the pointer.
  for (const hm of document.querySelectorAll('[data-cb-heat]')) {
    const cells = [...hm.querySelectorAll('.cb-heat-cell')], tipEl = hm.querySelector('.cb-heat-tip');
    cells.forEach((c, i) => {
      c.style.setProperty('--d', `${(0.6 + i * 0.027).toFixed(3)}s`);
      c.removeAttribute('title');
      c.addEventListener('pointerenter', () => {
        if (!tipEl) return;
        tipEl.textContent = c.dataset.tip || '';
        tipEl.style.setProperty('--x', `${c.offsetLeft + c.offsetWidth / 2}px`);
        tipEl.style.setProperty('--y', `${c.offsetTop}px`);
        tipEl.classList.add('is-on');
      });
    });
    hm.addEventListener('pointerleave', () => tipEl?.classList.remove('is-on'));
  }

  // Donut: hovering a slice or its legend row lights it and names it in the middle.
  for (const dn of document.querySelectorAll('[data-cb-donut]')) {
    const pct = dn.querySelector('[data-cb-donut-pct]'), lbl = dn.querySelector('[data-cb-donut-lbl]');
    const rows = [...dn.querySelectorAll('.cb-legend button')];
    const base = [pct?.textContent, lbl?.textContent];
    let pinned = null;
    const focus = (i) => {
      if (i === null) { dn.removeAttribute('data-focus'); if (pct) pct.textContent = base[0]; if (lbl) lbl.textContent = base[1]; return; }
      dn.dataset.focus = String(i);
      const r = rows[i];
      if (r && pct && lbl) { pct.textContent = r.dataset.share; lbl.textContent = r.dataset.label; }
    };
    for (const el of dn.querySelectorAll('[data-i]')) {
      const i = Number(el.dataset.i);
      el.addEventListener('pointerenter', () => focus(i));
      el.addEventListener('pointerleave', () => focus(pinned));
      el.addEventListener('focus', () => focus(i));
      el.addEventListener('blur', () => focus(pinned));
      if (el.tagName === 'BUTTON') el.addEventListener('click', () => { pinned = pinned === i ? null : i; el.setAttribute('aria-pressed', String(pinned === i)); focus(pinned); });
    }
  }
})();

// Where am I? The browser's location first, Telegram's own location inside the Mini App (Telegram's in-app browser often
// gives pages no location; inside web.telegram.org the page is in a frame, where browsers never ask). Used by the map
// pickers (public/map.js) and "Shops near you". Rejects with Error('denied') when location is off, Error('nofix') otherwise.
(() => {
  // Telegram passes its version in the address of the first page only; keep it for the next pages of the visit.
  try {
    const v = new URLSearchParams(location.hash.slice(1)).get('tgWebAppVersion');
    if (v) sessionStorage.setItem('univa-tg', v);
  } catch { /* storage may be off */ }
  const tgVersion = () => { try { return Number.parseFloat(sessionStorage.getItem('univa-tg') || '') || 0; } catch { return 0; } };
  const waiting = new Map();
  const heard = (type, data) => { const w = waiting.get(type); if (w) { waiting.delete(type); w(data || {}); } };
  // Telegram answers by calling window.Telegram.WebView.receiveEvent (apps) or by a message from the parent frame (web).
  window.Telegram = window.Telegram || {};
  const view = (window.Telegram.WebView = window.Telegram.WebView || {});
  const before = view.receiveEvent;
  view.receiveEvent = (type, data) => { heard(type, data); if (typeof before === 'function') before(type, data); };
  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== 'https://web.telegram.org' || typeof e.data !== 'string') return;
    try { const m = JSON.parse(e.data); if (m && m.eventType) heard(m.eventType, m.eventData); } catch { /* not for us */ }
  });
  const tgSend = (type, answer, ms) => new Promise((ok) => {
    const done = (d) => { clearTimeout(timer); ok(d); };
    const timer = setTimeout(() => { waiting.delete(answer); ok(null); }, ms);
    waiting.set(answer, done);
    try {
      if (window.TelegramWebviewProxy) window.TelegramWebviewProxy.postEvent(type, '{}');
      else if (window.external && 'notify' in window.external) window.external.notify(JSON.stringify({ eventType: type, eventData: {} }));
      else if (window.parent !== window) window.parent.postMessage(JSON.stringify({ eventType: type, eventData: {} }), 'https://web.telegram.org');
      else done(null);
    } catch { done(null); }
  });
  const fromTelegram = async () => {
    if (tgVersion() < 8) return null; // Telegram's location for Mini Apps came with version 8.0
    const check = await tgSend('web_app_check_location', 'location_checked', 3000);
    if (!check || !check.available) return null;
    if (check.access_requested && !check.access_granted) throw new Error('denied');
    const got = await tgSend('web_app_request_location', 'location_requested', 30000);
    if (got && got.available && typeof got.latitude === 'number') return { lat: got.latitude, lng: got.longitude, acc: got.horizontal_accuracy || undefined };
    if (got && got.available === false) throw new Error('denied');
    return null;
  };
  const once = (opts) => new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), no, opts));
  const fromBrowser = async () => {
    if (!navigator.geolocation) throw new Error('nofix');
    try { return await once({ enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }); }
    catch (e) {
      if (e && e.code === 1) throw new Error('denied');
      // No GPS fix in time (indoors, or a computer): a rougher position from Wi-Fi or the network is better than nothing.
      try { return await once({ enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 }); }
      catch (e2) { throw new Error(e2 && e2.code === 1 ? 'denied' : 'nofix'); }
    }
  };
  window.univaLocate = async () => {
    let tgDenied = false;
    try { const w = await fromTelegram(); if (w) return w; } catch { tgDenied = true; }
    try { return await fromBrowser(); }
    catch (e) { throw new Error(tgDenied ? 'denied' : e.message); }
  };
})();

// "Shops near you": ask where the phone is, then reload the list sorted by distance (the position is only in the address).
(() => {
  const btn = document.querySelector('[data-near-me]');
  if (!btn) return;
  const status = document.querySelector('[data-near-status]');
  btn.addEventListener('click', async () => {
    if (status) status.textContent = btn.dataset.busy || '';
    btn.disabled = true;
    try {
      const p = await window.univaLocate();
      const url = new URL(location.href);
      url.searchParams.set('near', `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`);
      location.href = url.toString();
    } catch (e) {
      if (status) status.textContent = (e.message === 'denied' ? btn.dataset.denied : btn.dataset.nofix) || btn.dataset.denied || '';
      btn.disabled = false;
    }
  });
})();

// Paid-order receipt printer: prints the receipt line by line, then the paper can be pulled down and torn off.
// Only CSS custom properties and classes change (strict CSP); the receipt itself is server-rendered.
(() => {
  const root = document.querySelector('[data-receipt]');
  if (!root) return;
  const paper = root.querySelector('[data-rp-paper]'), btn = root.querySelector('[data-rp-btn]'), label = root.querySelector('[data-rp-label]'), status = root.querySelector('[data-rp-status]');
  if (!paper || !btn) return;
  root.classList.add('rp-js');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEAR = 74, HOLD = 0.24, REST = { y: 30, r: -2.2 }, LINES = 21;
  const set = (k, v) => paper.style.setProperty(k, v);
  const pos = { dx: 0, dy: 0, r: 0 };
  const place = () => { set('--dx', `${pos.dx.toFixed(1)}px`); set('--dy', `${pos.dy.toFixed(1)}px`); set('--r', `${pos.r.toFixed(2)}deg`); };
  let phase = 'idle';
  const show = (p) => {
    phase = p;
    root.classList.toggle('is-printing', p === 'printing');
    root.classList.toggle('is-printed', p === 'printed');
    root.classList.toggle('is-out', p === 'printed' || p === 'torn');
    root.classList.toggle('is-cut', p === 'torn' || p === 'leaving');
    if (label) label.textContent = root.dataset[`l${p === 'leaving' ? 'Torn' : p[0].toUpperCase() + p.slice(1)}`] || label.textContent;
    if (status) status.textContent = root.dataset[`s${p === 'leaving' ? 'Idle' : p[0].toUpperCase() + p.slice(1)}`] || status.textContent;
    paper.setAttribute('aria-hidden', String(!(p === 'printed' || p === 'torn')));
  };
  // The motor: one line, a short pause, the next; longer pauses where the receipt changes section.
  const weights = Array.from({ length: LINES }, (_, i) => 1 + ((i * 7) % 5) * 0.13 + (i === 4 || i === 11 || i === 16 ? 0.9 : 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  const feedAt = (p) => { // p 0..1 in time -> share of paper out
    let t = 0;
    for (let i = 0; i < LINES; i++) {
      const start = t / sum, move = (t + Math.min(0.62, weights[i] * 0.6)) / sum;
      if (p < move) return (i + Math.max(0, (p - start) / (move - start))) / LINES;
      t += weights[i];
      if (p < t / sum) return (i + 1) / LINES;
    }
    return 1;
  };
  const print = () => {
    if (phase !== 'idle') return;
    if (reduce) { set('--fed', '1'); show('printed'); return; }
    show('printing');
    const t0 = performance.now(), dur = 2300;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      set('--fed', feedAt(p).toFixed(4));
      if (p < 1) requestAnimationFrame(tick); else show('printed');
    };
    requestAnimationFrame(tick);
  };
  const settle = () => {
    paper.classList.add('is-settling');
    pos.dx = 0; pos.dy = REST.y; pos.r = REST.r; place();
    setTimeout(() => paper.classList.remove('is-settling'), 560);
  };
  const tear = () => { show('torn'); if (navigator.vibrate) navigator.vibrate([8, 14, 12]); };
  const again = () => {
    show('leaving');
    paper.classList.add('is-leaving');
    pos.dy = REST.y + 90; place(); set('--fade', '0');
    setTimeout(() => {
      paper.classList.remove('is-leaving');
      pos.dx = 0; pos.dy = 0; pos.r = 0; place(); set('--fed', '0'); set('--fade', '1');
      show('idle');
      requestAnimationFrame(() => print());
    }, reduce ? 10 : 260);
  };
  btn.addEventListener('click', () => {
    if (phase === 'idle') print();
    else if (phase === 'printed') { tear(); settle(); }
    else if (phase === 'torn') again();
  });
  // Pulling: the cutter holds the top edge, so the paper gives only a little until it tears.
  let drag = null;
  paper.addEventListener('pointerdown', (e) => {
    if ((phase !== 'printed' && phase !== 'torn') || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    paper.setPointerCapture(e.pointerId);
    paper.classList.remove('is-settling');
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, bx: pos.dx, by: phase === 'torn' ? pos.dy : 0, free: phase === 'torn' };
  });
  paper.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.free && dy > TEAR) { drag.free = true; drag.by = dy * HOLD - dy; tear(); }
    if (!drag.free) { pos.dy = dy < 0 ? dy * 0.06 : dy * HOLD; pos.dx = dx * 0.03; pos.r = Math.max(-2.4, Math.min(2.4, -dx * 0.014 * Math.max(0, Math.min(1, dy / TEAR)))); }
    else { pos.dy = drag.by + dy; pos.dx = drag.bx + dx; pos.r = Math.max(-9, Math.min(9, dx * 0.035)); }
    place();
  });
  const release = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const free = drag.free;
    drag = null;
    if (free) settle();
    else { paper.classList.add('is-settling'); pos.dx = 0; pos.dy = 0; pos.r = 0; place(); setTimeout(() => paper.classList.remove('is-settling'), 420); }
  };
  paper.addEventListener('pointerup', release);
  paper.addEventListener('pointercancel', release);
  // Print once by itself when the printer comes into view.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); setTimeout(print, 350); } }, { threshold: 0.35 });
    io.observe(root);
  } else print();
})();

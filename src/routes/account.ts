import { createHash, randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import { awardCoins, qualifyReferral, recordReferral, rewardConfig } from '../rewards.ts';
import { supabaseAuthReady, supabaseExchangePkce, supabaseGoogleUrl, supabaseSendEmailOtp, supabaseSendRecovery, supabaseVerifyOtp } from '../supabase.ts';
import { checkPassword, endSessions, hashPassword, me, needAccount, phoneNumber, randomId, sha, signIn, signOut, weakPassword } from '../auth.ts';
import { mergeSaved, readSaved, writeSaved } from '../bag.ts';
import { config } from '../config.ts';
import type { C, Env, User } from '../context.ts';
import { all, one, run, tx } from '../db.ts';
import { ago, dayText, href, money, t as say, type Lang } from '../i18n.ts';
import { accountMark } from '../live.ts';
import { emailAddress, readMail, sendMail } from '../mail.ts';
import { TG_EMOJI, readLink, sendTgHtml, stateKey } from '../notify.ts';
import { CONTACTS, markAllNotifsRead, markOrderRead, ordersOf } from '../orders.ts';
import { BadPhoto, MAX_AVATAR_BYTES, dropAvatar, storeAvatar } from '../photos.ts';
import { HOUR, MIN, clearLimit, clientIp, limit, localPath } from '../security.ts';
import { localPhone, oneLine, settings, str } from '../shop.ts';
import { crumbs, field, icon, page, verifiedBadge, view, type V } from '../views/layout.ts';
import { can } from '../roles.ts';

/** Signing up, signing in, and where somebody wants to hear about their orders. */
export const account = new Hono<Env>();
const PW_MIN = 8;

/** The way to an order: an account, then where the news goes, then paying. */
export const steps = (v: V, now: 1 | 2 | 3) => html`<ol class="steps" aria-label="${v.t('stepsName')}">${(['step1', 'step2', 'step3'] as const).map((k, n) => html`<li ${n + 1 === now ? 'aria-current=step' : ''} ${n + 1 < now ? 'class=past' : ''}><b>${n + 1 < now ? icon('check') : n + 1}</b>${v.t(k)}</li>`)}</ol>`;
const withNext = (path: string, next: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);
const nextOf = (x: string | undefined) => localPath(x, '');
const GOAUTH_COOKIE = config.secure ? '__Host-goauth' : 'goauth';
const GPENDING_COOKIE = config.secure ? '__Host-gpending' : 'gpending';
const isTgWebView = (c: C) => /Telegram/i.test(c.req.header('user-agent') ?? '');
const googleLogo = html`<svg class="auth-google-ico" viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>`;
const googleAuthBtn = (c: C, v: V, next: string) => (supabaseAuthReady() && !isTgWebView(c)
  ? html`<a class="btn wide auth-google-btn" href="${withNext(v.u('/auth/google'), next)}">${googleLogo}<span>${v.t('continueGoogle')}</span></a>`
  : '');
const googleErrKey = (code: string | undefined) => (code === 'google_staff' ? 'googleErrStaff' : code === 'google_expired' ? 'googleErrExpired' : code === 'google' ? 'googleErr' : null);
/** Customers are never sent on to the shop tools, and staff land there. */
const landing = (v: V, who: Pick<User, 'role'>, next: string) => (who.role === 'staff' ? next || v.u('/owner') : next && !/^(\/am)?\/owner\b/i.test(next) ? next : v.u(who.role === 'rider' ? '/rider' : '/account'));

function authShell(v: V, opts: { eyebrow: string; title: string; subtitle: string; body: unknown }) {
  const { t, u } = v;
  return html`<section class="auth-stage">
  <div class="auth-backdrop" aria-hidden="true"></div>
  <div class="wrap auth-wrap">
    <div class="auth-card">
      <aside class="auth-aside" aria-hidden="true">
        <img class="auth-aside-photo" src="/hero.webp" alt="" loading="eager" decoding="async">
        <div class="auth-aside-scrim"></div>
        <div class="auth-aside-inner">
          <div class="auth-aside-top">
            <a class="auth-brand" href="${u('/')}" tabindex="-1"><img src="/univa_logo_white.svg" width="142" height="47" alt="${config.name}"></a>
            <span class="auth-loc-pill">HAWASSA · ETHIOPIA</span>
          </div>
          <div class="auth-aside-mid">
            <h2>${t('authTagline')}</h2>
            <ul class="auth-feats">
              <li><span>${icon('box')}</span>${t('authFeat1')}</li>
              <li><span>${icon('card')}</span>${t('authFeat2')}</li>
              <li><span>${icon('shield')}</span>${t('authFeat3')}</li>
            </ul>
          </div>
          <div class="auth-aside-foot">
            <div class="auth-bank-row">
              <img src="/banks/telebirr.svg" alt="" width="24" height="24">
              <img src="/banks/cbe.webp" alt="" width="24" height="24">
              <img src="/banks/boa.webp" alt="" width="24" height="24">
              <img src="/banks/awash.svg" alt="" width="24" height="24">
              <img src="/banks/dashen.svg" alt="" width="24" height="24">
            </div>
          </div>
        </div>
      </aside>
      <div class="auth-main">
        <div class="auth-head">
          <span class="auth-eyebrow">${opts.eyebrow}</span>
          <h1>${opts.title}</h1>
          <p class="soft">${opts.subtitle}</p>
        </div>
        ${opts.body}
      </div>
    </div>
  </div>
</section>`;
}

function signInPage(c: C, o: { next: string; id?: string; error?: boolean; gErr?: string | null }) {
  const v = view(c), { t, u } = v;
  const gBtn = googleAuthBtn(c, v, o.next);
  return page(c, {
    title: t('signIn'),
    path: '/sign-in',
    body: authShell(v, {
      eyebrow: t('authWelcomeBack'),
      title: t('signIn'),
      subtitle: t('authSignInSub'),
      body: html`${o.gErr ? html`<p class="alert auth-alert" role="alert">${t(o.gErr as Parameters<typeof t>[0])}</p>` : ''}${o.error ? html`<p class="alert auth-alert" role="alert">${t('errSignIn')}</p>` : ''}
${gBtn ? html`${gBtn}<div class="auth-div"><span>${t('authOr')}</span></div>` : ''}
<form method="post" action="${u('/sign-in')}" class="stack auth-form">
  <input type="hidden" name="next" value="${o.next}">
  ${field(v, { name: 'id', label: t('phone'), value: o.id, type: 'tel', required: true, attrs: 'autocomplete="username" maxlength="20" placeholder="09..."' })}
  ${field(v, { name: 'password', label: t('password'), type: 'password', required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}
  <div class="auth-row-end"><a class="auth-forgot-link" href="${u('/forgot')}">${t('forgot')}</a></div>
  <button class="btn main wide auth-submit">${t('signIn')} ${icon('arrow')}</button>
</form>
${gBtn ? '' : html`<div class="auth-div"><span>${t('authOr')}</span></div>`}
<p class="auth-switch${gBtn ? ' auth-switch-gap' : ''}">${t('noAccount')} <a href="${withNext(u('/sign-up'), o.next)}">${t('signUp')}</a></p>`,
    }),
  }, o.error ? 401 : 200);
}
account.get('/sign-in', (c) => {
  const v = view(c), next = nextOf(c.req.query('next')), who = c.get('account');
  return who ? c.redirect(landing(v, who, next), 302) : signInPage(c, { next, gErr: googleErrKey(c.req.query('err')) });
});
account.post('/sign-in', async (c) => {
  const v = view(c), f = await c.req.formData(), id = str(f, 'id', 40).trim(), next = nextOf(str(f, 'next', 300)), key = phoneNumber(id) ?? id;
  limit(`login-ip:${clientIp(c)}`, 30, 15 * MIN);
  limit(`login:${sha(key)}`, 8, 15 * MIN);
  const row = await one<Pick<User, 'id' | 'role'> & { password: string }>('SELECT id, role, password FROM users WHERE phone = ?', key);
  if (!(await checkPassword(str(f, 'password', 201), row?.password)) || !row) return signInPage(c, { next, id, error: true });
  clearLimit(`login:${sha(key)}`);
  await signIn(c, row.id);
  const guestSaved = readSaved(c);
  if (guestSaved.length) { await mergeSaved(row.id, guestSaved); writeSaved(c, []); }
  return c.redirect(landing(v, row, next), 303);
});
account.post('/sign-out', async (c) => { await signOut(c); return c.redirect(view(c).u('/'), 303); });

function signUpPage(c: C, next: string, val: { name?: string; phone?: string } = {}, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v;
  const gBtn = googleAuthBtn(c, v, next);
  return page(c, {
    title: t('signUp'),
    path: '/sign-up',
    body: authShell(v, {
      eyebrow: t('authCreateHead'),
      title: t('signUp'),
      subtitle: t('signUpNote'),
      body: html`${next ? steps(v, 1) : ''}
${gBtn ? html`${gBtn}<div class="auth-div"><span>${t('authOr')}</span></div>` : ''}
<form method="post" action="${u('/sign-up')}" class="stack auth-form">
  <input type="hidden" name="next" value="${next}">
  <div class="hp-field" aria-hidden="true"><label for="f-web">Website</label><input id="f-web" name="website" tabindex="-1" autocomplete="off"></div>
  ${field(v, { name: 'name', label: t('name'), value: val.name, error: e.name, required: true, attrs: 'autocomplete="name" maxlength="50"' })}
  ${field(v, { name: 'phone', label: t('phone'), value: val.phone, error: e.phone, hint: t('phoneHint'), type: 'tel', required: true, attrs: 'autocomplete="username" maxlength="20" placeholder="09..."' })}
  ${field(v, { name: 'password', label: t('password'), error: e.password, hint: t('passwordHint8'), type: 'password', required: true, attrs: `autocomplete="new-password" minlength="${PW_MIN}" maxlength="200"` })}
  <button class="btn main wide auth-submit">${t('signUp')} ${icon('arrow')}</button>
</form>
${gBtn ? '' : html`<div class="auth-div"><span>${t('authOr')}</span></div>`}
<p class="auth-switch${gBtn ? ' auth-switch-gap' : ''}">${t('haveAccount')} <a href="${withNext(u('/sign-in'), next)}">${t('signIn')}</a></p>`,
    }),
  }, Object.keys(e).length ? 400 : 200);
}
account.get('/sign-up', (c) => {
  const v = view(c), next = nextOf(c.req.query('next')), who = c.get('account');
  return who ? c.redirect(landing(v, who, next), 302) : signUpPage(c, next);
});
account.post('/sign-up', async (c) => {
  const v = view(c), f = await c.req.formData(), next = nextOf(str(f, 'next', 300)), e: Record<string, string> = {};
  const name = oneLine(str(f, 'name', 80)), typed = str(f, 'phone', 30).trim(), phone = phoneNumber(typed), pw = str(f, 'password', 201);
  limit(`signup:${clientIp(c)}`, 30, HOUR); // many phones share one address here
  if (str(f, 'website', 40)) return c.redirect(v.u('/sign-in'), 303); // honeypot caught a bot
  if (name.length < 2 || name.length > 50) e.name = 'errName';
  if (!phone) e.phone = 'errPhone';
  if (weakPassword(pw, [name, phone?.slice(4) ?? null], PW_MIN)) e.password = 'errPassword8';
  if (!Object.keys(e).length) {
    // Everybody who signs up is a customer. The role is never read from the form.
    const refCode = randomId(6).toUpperCase();
    const made = await one<{ id: number }>("INSERT INTO users (role, name, phone, password, ref_code, created_at) VALUES ('customer', ?, ?, ?, ?, ?) ON CONFLICT (phone) DO NOTHING RETURNING id", name, phone, await hashPassword(pw), refCode, Date.now());
    if (made) {
      await signIn(c, made.id);
      const guestSaved = readSaved(c);
      if (guestSaved.length) { await mergeSaved(made.id, guestSaved); writeSaved(c, []); }
      const refCookie = getCookie(c, 'ref');
      if (refCookie) await recordReferral(refCookie, made.id).catch(() => {});
      const rcfg = await rewardConfig().catch(() => null);
      if (rcfg && rcfg.signupCoins > 0) await awardCoins(made.id, rcfg.signupCoins, 'signup', 'welcome', 'Sign-up welcome bonus').catch(() => {});
      return c.redirect(withNext(v.u('/welcome'), next), 303);
    }
    e.phone = 'errTaken';
  }
  return signUpPage(c, next, { name, phone: typed }, e);
});

/** Server-side Google OAuth 2.0 PKCE via Supabase Auth (keeps strict CSP, zero external JS). */
account.get('/auth/google', (c) => {
  const v = view(c);
  if (!supabaseAuthReady()) return c.redirect(`${v.u('/sign-in')}?err=google`, 303);
  limit(`goauth-ip:${clientIp(c)}`, 30, HOUR);
  const next = nextOf(c.req.query('next'));
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const callbackUrl = `${config.origin}${v.u('/auth/google/callback')}`;
  setCookie(c, GOAUTH_COOKIE, JSON.stringify({ v: verifier, n: next }), {
    httpOnly: true,
    secure: config.secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 600,
  });
  return c.redirect(supabaseGoogleUrl(callbackUrl, challenge), 302);
});

account.get('/auth/google/callback', async (c) => {
  const v = view(c);
  c.header('Cache-Control', 'no-store');
  c.header('Referrer-Policy', 'same-origin');
  const rawCookie = getCookie(c, GOAUTH_COOKIE);
  deleteCookie(c, GOAUTH_COOKIE, { path: '/', secure: config.secure });
  const code = (c.req.query('code') ?? '').trim();
  if (!rawCookie || !code || c.req.query('error')) return c.redirect(`${v.u('/sign-in')}?err=google`, 303);
  let verifier = '', next = '';
  try {
    const parsed = JSON.parse(rawCookie) as { v?: string; n?: string };
    verifier = typeof parsed.v === 'string' ? parsed.v : '';
    next = nextOf(typeof parsed.n === 'string' ? parsed.n : '');
  } catch { return c.redirect(`${v.u('/sign-in')}?err=google`, 303); }
  if (!verifier) return c.redirect(`${v.u('/sign-in')}?err=google`, 303);
  limit(`goauth-cb:${clientIp(c)}`, 30, HOUR);

  const got = await supabaseExchangePkce(code, verifier);
  if (!got.ok || !got.email || !got.emailVerified) return c.redirect(`${v.u('/sign-in')}?err=google`, 303);

  const existing = await one<{ id: number; role: User['role']; status: string; email_verified_at: number }>(
    'SELECT id, role, status, email_verified_at FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1',
    got.email,
  );
  if (existing) {
    // Never let OAuth bypass staff password security.
    // Staff and riders change orders and money: they sign in with their password, never through Google.
    if (existing.role === 'staff' || existing.role === 'rider') return c.redirect(`${v.u('/sign-in')}?err=google_staff`, 303);
    if (existing.status !== 'active') return c.redirect(`${v.u('/sign-in')}?err=google`, 303);
    if (!existing.email_verified_at) await run('UPDATE users SET email_verified_at = ? WHERE id = ?', Date.now(), existing.id);
    await signIn(c, existing.id);
    const guestSaved = readSaved(c);
    if (guestSaved.length) { await mergeSaved(existing.id, guestSaved); writeSaved(c, []); }
    return c.redirect(landing(v, existing, next), 303);
  }

  // Brand-new Google user: collect their Ethiopian phone number once before creating the row.
  await run('DELETE FROM oauth_pending WHERE expires_at < ?', Date.now()).catch(() => {});
  const pendingToken = randomBytes(32).toString('base64url');
  const cleanName = oneLine(got.name ?? '').slice(0, 50);
  await run(
    'INSERT INTO oauth_pending (token_hash, email, name, next_path, expires_at) VALUES (?,?,?,?,?)',
    sha(pendingToken), got.email, cleanName, next, Date.now() + 10 * MIN,
  );
  setCookie(c, GPENDING_COOKIE, pendingToken, {
    httpOnly: true,
    secure: config.secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: 600,
  });
  return c.redirect(v.u('/auth/google/phone'), 303);
});

type OAuthPending = { token_hash: string; email: string; name: string; next_path: string; expires_at: number };
async function readGooglePending(c: C): Promise<OAuthPending | undefined> {
  const tok = getCookie(c, GPENDING_COOKIE);
  if (!tok) return undefined;
  return one<OAuthPending>('SELECT * FROM oauth_pending WHERE token_hash = ? AND expires_at > ?', sha(tok), Date.now());
}
function googlePhonePage(c: C, pending: OAuthPending, val: { name?: string; phone?: string } = {}, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v;
  c.header('Cache-Control', 'no-store');
  return page(c, {
    title: t('googlePhoneHead'),
    path: '/auth/google/phone',
    body: authShell(v, {
      eyebrow: t('authCreateHead'),
      title: t('googlePhoneHead'),
      subtitle: t('googlePhoneSub'),
      body: html`<div class="auth-google-chip">${googleLogo}<div><b>${pending.email}</b><span>${t('googleVerifiedChip')}</span></div></div>
<form method="post" action="${u('/auth/google/phone')}" class="stack auth-form">
  ${field(v, { name: 'name', label: t('name'), value: val.name ?? pending.name, error: e.name, required: true, attrs: 'autocomplete="name" maxlength="50"' })}
  ${field(v, { name: 'phone', label: t('phone'), value: val.phone, error: e.phone, hint: t('phoneHint'), type: 'tel', required: true, attrs: 'autocomplete="tel" maxlength="20" placeholder="09..." autofocus' })}
  <button class="btn main wide auth-submit">${t('googleFinish')} ${icon('arrow')}</button>
</form>
<p class="auth-switch auth-switch-gap"><a href="${u('/sign-in')}">${t('authBackSignIn')}</a></p>`,
    }),
  }, Object.keys(e).length ? 400 : 200);
}
account.get('/auth/google/phone', async (c) => {
  const v = view(c);
  if (c.get('account')) return c.redirect(v.u('/account'), 302);
  const pending = await readGooglePending(c);
  if (!pending) return c.redirect(`${v.u('/sign-in')}?err=google_expired`, 303);
  return googlePhonePage(c, pending);
});
account.post('/auth/google/phone', async (c) => {
  const v = view(c), pending = await readGooglePending(c);
  if (!pending) return c.redirect(`${v.u('/sign-in')}?err=google_expired`, 303);
  limit(`goauth-fin:${clientIp(c)}`, 30, HOUR);
  const f = await c.req.formData();
  const name = oneLine(str(f, 'name', 80)), typed = str(f, 'phone', 30).trim(), phone = phoneNumber(typed);
  const e: Record<string, string> = {};
  if (name.length < 2 || name.length > 50) e.name = 'errName';
  if (!phone) e.phone = 'errPhone';
  if (!Object.keys(e).length) {
    const emailTaken = await one<{ id: number }>('SELECT id FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1', pending.email);
    if (emailTaken) {
      await run('DELETE FROM oauth_pending WHERE token_hash = ?', pending.token_hash);
      deleteCookie(c, GPENDING_COOKIE, { path: '/', secure: config.secure });
      return c.redirect(`${v.u('/sign-in')}?err=google`, 303);
    }
    const now = Date.now();
    const refCode = randomId(6).toUpperCase();
    const randPw = await hashPassword(randomBytes(32).toString('base64url'));
    const made = await one<{ id: number }>(
      "INSERT INTO users (role, name, phone, password, email, email_verified_at, ref_code, created_at) VALUES ('customer', ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (phone) DO NOTHING RETURNING id",
      name, phone, randPw, pending.email, now, refCode, now,
    );
    if (made) {
      await run('DELETE FROM oauth_pending WHERE token_hash = ?', pending.token_hash);
      deleteCookie(c, GPENDING_COOKIE, { path: '/', secure: config.secure });
      await signIn(c, made.id);
      const guestSaved = readSaved(c);
      if (guestSaved.length) { await mergeSaved(made.id, guestSaved); writeSaved(c, []); }
      const refCookie = getCookie(c, 'ref');
      if (refCookie) await recordReferral(refCookie, made.id).catch(() => {});
      const rcfg = await rewardConfig().catch(() => null);
      if (rcfg && rcfg.signupCoins > 0) await awardCoins(made.id, rcfg.signupCoins, 'signup', 'welcome', 'Sign-up welcome bonus').catch(() => {});
      return c.redirect(withNext(v.u('/welcome'), pending.next_path), 303);
    }
    e.phone = 'googleErrPhoneTaken';
  }
  return googlePhonePage(c, pending, { name, phone: typed }, e);
});

/** A lost password: sends a one-time link on Telegram (if connected) or a reset email/code via SMTP or Supabase Auth. */
account.get('/forgot', (c) => {
  const v = view(c), { t, u } = v;
  return page(c, {
    title: t('forgot'),
    path: '/forgot',
    body: authShell(v, {
      eyebrow: t('authResetHead'),
      title: t('forgot'),
      subtitle: t('forgotNote'),
      body: html`<form method="post" action="${u('/forgot')}" class="stack auth-form">
  ${field(v, { name: 'phone', label: t('forgotId'), type: 'text', required: true, attrs: 'autocomplete="username" maxlength="120" autocapitalize="none" spellcheck="false" placeholder="09... or you@email.com"' })}
  <button class="btn main wide auth-submit">${t('forgotBtn')} ${icon('arrow')}</button>
</form>
${supabaseAuthReady() ? html`<p class="auth-helper"><a href="${u('/forgot/code')}">${t('forgotHaveCode')}</a></p>` : ''}
<div class="auth-div"><span>${t('authOr')}</span></div>
<p class="auth-switch"><a href="${u('/sign-in')}">${t('authBackSignIn')}</a></p>`,
    }),
  });
});

async function sendEmailReset(email: string, userId: number, lang: Lang) {
  const mail = readMail();
  if (mail) {
    const token = randomBytes(32).toString('base64url');
    await run("UPDATE users SET reset_hash = ?, reset_until = ? WHERE id = ? AND role = 'customer'", sha(token), Date.now() + 30 * MIN, userId);
    const link = `${config.origin}${href(lang, `/reset/${token}`)}`;
    await sendMail(mail, email, `${config.name} — reset your password`, `${say(lang, 'resetText')}\n\n${link}`, `<p>${say(lang, 'resetText')}</p><p><a href="${link}">${link}</a></p>`).catch(() => {});
    return;
  }
  if (supabaseAuthReady()) {
    await supabaseSendRecovery(email, `${config.origin}${href(lang, '/forgot/code')}`).catch(() => {});
  }
}

async function sendReset(input: string, lang: Lang) {
  const trimmed = input.trim();
  const maybeEmail = trimmed.includes('@') ? emailAddress(trimmed) : null;
  if (maybeEmail) {
    const u = await one<{ id: number; email: string }>("SELECT id, email FROM users WHERE LOWER(email) = LOWER(?) AND role = 'customer' LIMIT 1", maybeEmail);
    if (u?.email) await sendEmailReset(u.email, u.id, lang);
    return;
  }
  const phone = phoneNumber(trimmed);
  if (!phone) return;
  const tg = readLink(), token = randomBytes(32).toString('base64url');
  const who = await one<{ id: number; tg_chat: number | null; email: string }>("SELECT id, tg_chat, email FROM users WHERE phone = ? AND role = 'customer' LIMIT 1", phone);
  if (!who) return;
  if (tg && who.tg_chat !== null) {
    await run("UPDATE users SET reset_hash = ?, reset_until = ? WHERE id = ?", sha(token), Date.now() + 30 * MIN, who.id);
    const cleanReset = say(lang, 'resetText').replace(/^🔐\s*/, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const resetUrl = `${config.origin}${href(lang, `/reset/${token}`)}`.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
    const head = lang === 'am' ? 'የይለፍ ቃል ቀይር' : 'Reset Your Password';
    const cta = lang === 'am' ? 'ሊንኩን ይክፈቱ' : 'Open Reset Link';
    await sendTgHtml(tg.token, who.tg_chat, `${TG_EMOJI.reset} <b>${head}</b>\n<blockquote>${cleanReset}</blockquote>\n\n<blockquote>${TG_EMOJI.link} <a href="${resetUrl}"><b>${cta}</b></a>\n<code>${resetUrl}</code></blockquote>`, { link_preview_options: { is_disabled: true } });
    return;
  }
  if (who.email) await sendEmailReset(who.email, who.id, lang);
}

account.post('/forgot', async (c) => {
  const v = view(c), raw = str(await c.req.formData(), 'phone', 130).trim();
  limit(`forgot-ip:${clientIp(c)}`, 20, HOUR);
  if (raw) {
    limit(`forgot:${sha(raw.toLowerCase())}`, 5, HOUR);
    sendReset(raw, v.lang).catch(() => console.error(new Date().toISOString(), 'a password link was not sent')); // not waited for, so the time says nothing either
  }
  const dest = raw.includes('@') && supabaseAuthReady() && !readMail() ? '/forgot/code?ok=forgot' : '/sign-in?ok=forgot';
  return c.redirect(v.u(dest), 303);
});

function forgotCodePage(c: C, email = '', error?: string) {
  const v = view(c), { t, u } = v;
  c.header('Referrer-Policy', 'same-origin');
  c.header('Cache-Control', 'no-store');
  return page(c, {
    title: t('forgotCodeHead'),
    path: '/forgot/code',
    body: authShell(v, {
      eyebrow: t('authResetHead'),
      title: t('forgotCodeHead'),
      subtitle: t('forgotCodeNote'),
      body: html`${error ? html`<p class="alert auth-alert" role="alert">${t(error as Parameters<typeof t>[0])}</p>` : ''}
<form method="post" action="${u('/forgot/code')}" class="stack auth-form">
  ${field(v, { name: 'email', label: t('email'), type: 'email', value: email, required: true, attrs: 'autocomplete="email" maxlength="120"' })}
  ${field(v, { name: 'code', label: t('resetCodeLbl'), type: 'text', required: true, attrs: 'autocomplete="one-time-code" maxlength="128" spellcheck="false" placeholder="123456"' })}
  ${field(v, { name: 'password', label: t('newPassword'), hint: t('passwordHint8'), type: 'password', required: true, attrs: `autocomplete="new-password" minlength="${PW_MIN}" maxlength="200"` })}
  <button class="btn main wide auth-submit">${t('saveChanges')} ${icon('check')}</button>
</form>
<div class="auth-div"><span>${t('authOr')}</span></div>
<p class="auth-switch"><a href="${u('/sign-in')}">${t('authBackSignIn')}</a></p>`,
    }),
  }, error ? 400 : 200);
}
account.get('/forgot/code', (c) => forgotCodePage(c, c.req.query('email') ?? ''));
account.post('/forgot/code', async (c) => {
  const v = view(c), f = await c.req.formData();
  limit(`forgot-code:${clientIp(c)}`, 15, HOUR);
  const rawEmail = str(f, 'email', 130).trim(), email = emailAddress(rawEmail);
  const code = str(f, 'code', 130).trim(), pw = str(f, 'password', 201);
  if (!email || !code) return forgotCodePage(c, rawEmail, 'ok_oldlink');
  const who = await one<{ id: number; name: string; phone: string }>("SELECT id, name, phone FROM users WHERE LOWER(email) = LOWER(?) AND role = 'customer' LIMIT 1", email);
  if (!who) return forgotCodePage(c, rawEmail, 'ok_oldlink');
  if (weakPassword(pw, [who.name, who.phone.slice(4)], PW_MIN)) return forgotCodePage(c, rawEmail, 'errPassword8');
  const check = await supabaseVerifyOtp(email, code, 'recovery');
  if (!check.ok) return forgotCodePage(c, rawEmail, 'ok_oldlink');
  await run('UPDATE users SET password = ?, email_verified_at = CASE WHEN email_verified_at = 0 THEN ? ELSE email_verified_at END, reset_hash = NULL, reset_until = 0 WHERE id = ?', await hashPassword(pw), Date.now(), who.id);
  await endSessions(who.id);
  clearLimit(`login:${sha(who.phone)}`);
  return c.redirect(v.u('/sign-in?ok=password'), 303);
});
const resetUser = (token: string) => one<{ id: number; name: string; phone: string }>("SELECT id, name, phone FROM users WHERE reset_hash = ? AND reset_until > ? AND role = 'customer'", sha(token), Date.now());
function resetPage(c: C, token: string, error?: string) {
  const v = view(c), { t, u } = v;
  c.header('Referrer-Policy', 'same-origin');
  c.header('Cache-Control', 'no-store');
  return page(c, {
    title: t('newPassword'),
    path: '/forgot',
    body: authShell(v, {
      eyebrow: t('authResetHead'),
      title: t('newPassword'),
      subtitle: t('passwordHint8'),
      body: html`<form method="post" action="${u(`/reset/${token}`)}" class="stack auth-form">
  ${field(v, { name: 'password', label: t('newPassword'), hint: t('passwordHint8'), error, type: 'password', required: true, attrs: `autocomplete="new-password" minlength="${PW_MIN}" maxlength="200"` })}
  <button class="btn main wide auth-submit">${t('saveChanges')} ${icon('check')}</button>
</form>
<div class="auth-div"><span>${t('authOr')}</span></div>
<p class="auth-switch"><a href="${u('/sign-in')}">${t('authBackSignIn')}</a></p>`,
    }),
  }, error ? 400 : 200);
}
account.get('/reset/:token{[\\w-]{43}}', async (c) => {
  limit(`reset:${clientIp(c)}`, 30, HOUR);
  return (await resetUser(c.req.param('token'))) ? resetPage(c, c.req.param('token')) : c.redirect(view(c).u('/forgot?ok=oldlink'), 303);
});
account.post('/reset/:token{[\\w-]{43}}', async (c) => {
  const v = view(c), token = c.req.param('token'), pw = str(await c.req.formData(), 'password', 201);
  limit(`reset:${clientIp(c)}`, 30, HOUR);
  const who = await resetUser(token);
  if (!who) return c.redirect(v.u('/forgot?ok=oldlink'), 303);
  if (weakPassword(pw, [who.name, who.phone.slice(4)], PW_MIN)) return resetPage(c, token, 'errPassword8');
  // The link works once, also when it is used twice at the same moment.
  if (!(await run("UPDATE users SET password = ?, reset_hash = NULL, reset_until = 0 WHERE id = ? AND reset_hash = ?", await hashPassword(pw), who.id, sha(token))).changes) return c.redirect(v.u('/forgot?ok=oldlink'), 303);
  await endSessions(who.id);
  clearLimit(`login:${sha(who.phone)}`);
  return c.redirect(v.u('/sign-in?ok=password'), 303);
});

account.use('/account', needAccount);
account.use('/account/*', needAccount);
account.use('/welcome', needAccount);
account.use('/welcome/*', needAccount);

const PERSONAS = ['student', 'teacher', 'pro', 'business', 'creator', 'shopper', 'other'] as const;
const SOURCES = ['telegram', 'tiktok', 'instagram', 'friend', 'google', 'walkin', 'other'] as const;
const PREFS = ['women', 'men', 'both'] as const;

account.get('/welcome', (c) => {
  const v = view(c), { t, u } = v, who = me(c), next = nextOf(c.req.query('next'));
  return page(c, {
    title: t('onbTitle'),
    path: '/welcome',
    body: html`<div class="panel wide-panel onb-card">
      ${steps(v, 1)}
      <h1>${t('onbTitle')}</h1>
      <p class="soft">${t('onbSub')}</p>
      <form method="post" action="${u('/welcome')}" class="stack onb-form">
        <input type="hidden" name="next" value="${next}">
        <fieldset class="plainset"><legend>${t('onbQ1')}</legend>
          <div class="onb-pills">${PERSONAS.map((k) => html`<label class="onb-pill"><input type="radio" name="persona" value="${k}" ${who.persona === k ? 'checked' : ''}><span>${t(`p_${k}`)}</span></label>`)}</div>
        </fieldset>
        <fieldset class="plainset"><legend>${t('onbQ2')}</legend>
          <div class="onb-pills">${SOURCES.map((k) => html`<label class="onb-pill"><input type="radio" name="source" value="${k}" ${who.source === k ? 'checked' : ''}><span>${t(`s_${k}`)}</span></label>`)}</div>
        </fieldset>
        <fieldset class="plainset"><legend>${t('onbQ3')}</legend>
          <div class="onb-pills is-3">${PREFS.map((k) => html`<label class="onb-pill"><input type="radio" name="shop_pref" value="${k}" ${(who.shop_pref || 'both') === k ? 'checked' : ''}><span>${t(`sp_${k}`)}</span></label>`)}</div>
        </fieldset>
        <div class="acts onb-acts">
          <button type="submit" class="btn main">${t('onbFinish')} ${icon('arrow')}</button>
          <a class="link" href="${withNext(u('/account/notify'), next)}">${t('onbSkip')}</a>
        </div>
      </form>
    </div>`,
  });
});

account.post('/welcome', async (c) => {
  const f = await c.req.formData(), who = me(c), v = view(c), next = nextOf(str(f, 'next', 300));
  const persona = PERSONAS.find((k) => k === str(f, 'persona', 20)) ?? '';
  const source = SOURCES.find((k) => k === str(f, 'source', 20)) ?? '';
  const pref = PREFS.find((k) => k === str(f, 'shop_pref', 10)) ?? 'both';
  await run('UPDATE users SET persona = ?, source = ?, shop_pref = ?, onboarded_at = ? WHERE id = ?', persona, source, pref, Date.now(), who.id);
  return c.redirect(withNext(v.u('/welcome/done'), next), 303);
});

account.get('/welcome/done', (c) => {
  const v = view(c), { t, u } = v, who = me(c), next = nextOf(c.req.query('next'));
  const target = next ? withNext(u('/account/notify'), next) : u(who.shop_pref === 'men' || who.shop_pref === 'women' ? `/shop/${who.shop_pref}` : '/shop');
  return page(c, {
    title: t('welHead', { brand: config.name, name: who.name }),
    path: '/welcome/done',
    body: html`<div class="wel-stage" data-welcome>
      <span class="wel-ring r1" aria-hidden="true"></span>
      <span class="wel-ring r2" aria-hidden="true"></span>
      <div class="wel-card">
        <div class="wel-badge" aria-hidden="true">${icon('check')}</div>
        <h1>${t('welHead', { brand: config.name, name: who.name })}</h1>
        <p>${t('welSub')}</p>
        <div class="wel-chips">
          ${who.persona ? html`<span class="wel-chip">${t(`p_${who.persona}` as Parameters<typeof t>[0])}</span>` : ''}
          ${who.shop_pref ? html`<span class="wel-chip">${t(`sp_${who.shop_pref}` as Parameters<typeof t>[0])}</span>` : ''}
        </div>
        <a class="btn main wel-cta" href="${target}">${t('welGo')} ${icon('arrow')}</a>
      </div>
    </div>`,
  });
});

/** Free Email OTP verification via Gmail SMTP or Supabase Auth. */
account.post('/account/verify/email', async (c) => {
  const v = view(c), who = me(c), mail = readMail();
  if (!who.email || (!mail && !supabaseAuthReady())) return c.redirect(v.u('/account'), 303);
  limit(`ver-email:${who.id}`, 5, HOUR);
  if (mail) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await run("UPDATE users SET verify_hash = ?, verify_until = ?, verify_kind = 'email' WHERE id = ?", sha(code), Date.now() + 10 * MIN, who.id);
    await sendMail(mail, who.email, `${config.name} verification code: ${code}`, `Your ${config.name} verification code is ${code}. It expires in 10 minutes.`, `<p>Your <b>${config.name}</b> verification code is:</p><h1>${code}</h1><p>Expires in 10 minutes.</p>`).catch(() => {});
    return c.redirect(v.u('/account?ok=codesent'), 303);
  }
  const ok = await supabaseSendEmailOtp(who.email, `${config.origin}${v.u('/account')}`).catch(() => false);
  if (ok) await run("UPDATE users SET verify_hash = NULL, verify_until = ?, verify_kind = 'supabase_email' WHERE id = ?", Date.now() + 30 * MIN, who.id);
  return c.redirect(v.u(`/account?ok=${ok ? 'codesent' : 'codefail'}`), 303);
});
account.post('/account/verify/email/check', async (c) => {
  const v = view(c), who = me(c), code = str(await c.req.formData(), 'code', 130).trim();
  limit(`ver-check:${who.id}`, 10, 15 * MIN);
  const state = await one<{ verify_kind: string; verify_until: number }>('SELECT verify_kind, verify_until FROM users WHERE id = ?', who.id);
  let verified = false;
  if (state?.verify_kind === 'supabase_email' && who.email && state.verify_until > Date.now() && supabaseAuthReady()) {
    const res = await supabaseVerifyOtp(who.email, code, 'email');
    if (res.ok) {
      await run("UPDATE users SET email_verified_at = ?, verify_hash = NULL, verify_until = 0, verify_kind = '' WHERE id = ?", Date.now(), who.id);
      verified = true;
    }
  } else {
    const digits = code.replace(/\D/g, '');
    const hit = digits.length === 6 ? await one<{ id: number }>("UPDATE users SET email_verified_at = ?, verify_hash = NULL, verify_until = 0, verify_kind = '' WHERE id = ? AND verify_kind = 'email' AND verify_hash = ? AND verify_until > ? RETURNING id", Date.now(), who.id, sha(digits), Date.now()) : undefined;
    verified = !!hit;
  }
  if (verified) await qualifyReferral(who.id).catch(() => {});
  return c.redirect(v.u(`/account?ok=${verified ? 'verified' : 'badcode'}`), 303);
});

/** A username or a link to it. Only these characters, because the shop opens a link made from it. */
const tgName = (x: string) => x.match(/^(?:@|(?:https?:\/\/)?t\.me\/)?([A-Za-z]\w{4,31})$/)?.[1] ?? null;
/** WhatsApp may be on a number from any country, written with + or 00. */
const waNumber = (x: string) => phoneNumber(x) ?? x.replace(/[\s()-]/g, '').replace(/^00/, '+').match(/^\+[1-9]\d{7,14}$/)?.[0] ?? null;
/** The one-time code that connects a Telegram chat to this account. Shown only to its owner. */
export const tgKey = async (who: User) => (await one<{ k: string }>('UPDATE users SET tg_key = coalesce(tg_key, ?) WHERE id = ? RETURNING tg_key AS k', randomId(22), who.id))!.k;
/** The button that opens the bot, or the news that it is connected. Nothing when the shop has no bot. */
async function tgBox(v: V, who: User) {
  const bot = readLink()?.bot, { t } = v;
  if (who.contact !== 'telegram' || !bot) return '';
  if (who.tg_chat !== null) return html`<div class="notice linked"><p><b>${t('tgJoinedHere')}</b></p><form method="post" action="${v.u('/account/telegram/off')}"><button class="link">${t('tgOffBtn')}</button></form></div>`;
  return html`<div class="notice"><p>${t('tgWhy')}</p><a class="btn main wide" href="https://t.me/${bot}?start=${await tgKey(who)}" target="_blank" rel="noopener noreferrer">${icon('telegram')}${t('tgJoin')}</a><p class="hint">${t('tgJoinNote')}</p></div>`;
}
const reachText = (v: V, who: User) => (who.contact ? `${v.t(`c_${who.contact}`)}: ${who.contact === 'telegram' ? `@${who.reach}` : localPhone(who.reach)}` : '');

type AcctTab = 'profile' | 'security' | 'orders' | 'payments' | 'notify' | 'preferences';
const memberDate = (lang: Lang, ts: number) => new Intl.DateTimeFormat(lang === 'am' ? 'am-ET-u-ca-ethiopic' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'Africa/Addis_Ababa' }).format(new Date(ts));
const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'U';
  const a = [...parts[0]!][0] ?? 'U';
  const b = parts.length > 1 ? ([...parts.at(-1)!][0] ?? '') : '';
  return (a + b).toUpperCase();
};

async function accountShell(c: C, active: AcctTab, title: string, path: string, body: unknown, opts: { live?: boolean; status?: 200 | 400 } = {}) {
  const v = view(c), { t, u } = v, who = me(c);
  const [orderList, mark] = await Promise.all([ordersOf(who.id, 50), opts.live ? accountMark(who.id) : Promise.resolve('')]);
  const savedCount = c.get('saved').length;
  const pendingPay = orderList.filter((o) => o.status === 'new' && (!o.proof_at || o.refused)).length;
  const navItems: { id: AcctTab | 'saved' | 'owner' | 'seller'; href: string; label: string; ico: string; badge?: number; warn?: boolean }[] = [
    { id: 'profile', href: '/account', label: t('acctProfile'), ico: 'user' },
    { id: 'security', href: '/account/security', label: t('acctMine'), ico: 'lock' },
    { id: 'orders', href: '/account/orders', label: t('orders'), ico: 'box', badge: orderList.length || undefined },
    { id: 'payments', href: '/account/payments', label: t('acctPayments'), ico: 'card', badge: pendingPay || undefined, warn: pendingPay > 0 },
    { id: 'notify', href: '/account/notify', label: t('acctNotify'), ico: 'bell' },
    { id: 'preferences', href: '/account/preferences', label: t('acctPrefs'), ico: 'sliders' },
    { id: 'saved', href: '/saved', label: t('saved'), ico: 'heart', badge: savedCount || undefined },
    { id: 'rewards' as AcctTab, href: '/rewards', label: t('rwTitle'), ico: 'star', badge: who.coins || undefined },
    ...(who.role === 'staff' ? [{ id: 'owner' as const, href: '/owner', label: t('shopPanel'), ico: 'store' }] : [{ id: 'seller' as const, href: '/seller', label: t('sellerApply'), ico: 'store' }]),
  ];
  const trail = active === 'profile'
    ? [{ name: t('home'), path: '/' }, { name: t('accountShort') }]
    : [{ name: t('home'), path: '/' }, { name: t('accountShort'), path: '/account' }, { name: title }];
  return page(c, {
    title,
    path,
    live: opts.live ? ['/account/live', mark, 4] : undefined,
    body: html`<div class="wrap acct-page">${crumbs(v, trail)}
<div class="acct-layout${active === 'profile' ? ' is-hub' : ' is-sub'}">
  <aside class="acct-side" aria-label="${t('account')}">
    <div class="acct-profile-card">
      <div class="acct-avatar-ring" aria-hidden="true">${who.avatar ? html`<img class="acct-avatar-img" src="/avatar/${who.avatar}" width="64" height="64" alt="">` : html`<span class="acct-avatar">${initialsOf(who.name)}</span>`}</div>
      <div class="acct-id">
        <b class="acct-name-row">${who.name}${who.verified_buyer ? html` ${verifiedBadge(t('verBuyerBadge'))}` : ''}</b>
        <span>${localPhone(who.phone)}</span>
        <div class="acct-badges-row">
          <span class="acct-role${who.role === 'staff' ? ' is-staff' : ''}">${t(who.role === 'staff' ? 'acctStaff' : 'acctMember')}</span>
          ${who.verified_buyer || who.phone_verified_at || who.email_verified_at ? html`<span class="ver-pill is-ok">${icon('check')}${t(who.verified_buyer ? 'verBuyerBadge' : 'verBadge')}</span>` : html`<span class="ver-pill">${t('verUnverified')}</span>`}
        </div>
      </div>
    </div>
    <nav class="acct-nav" aria-label="${t('account')}">
      <ul>
        ${navItems.map((it) => html`<li><a class="acct-link${it.id === active ? ' on' : ''}" href="${u(it.href)}"${it.id === active ? html` aria-current="page"` : ''}>
          <span class="acct-ico">${icon(it.ico)}</span>
          <span class="acct-lbl">${it.label}</span>
          ${it.badge ? html`<b class="acct-badge${it.warn ? ' is-warn' : ''}">${it.badge}</b>` : ''}
          <span class="acct-chev" aria-hidden="true">${icon('chevron')}</span>
        </a></li>`)}
      </ul>
      <form method="post" action="${u('/sign-out')}" class="acct-logout-form">
        <button type="submit" class="acct-link is-danger">
          <span class="acct-ico">${icon('logout')}</span>
          <span class="acct-lbl">${t('signOut')}</span>
        </button>
      </form>
    </nav>
  </aside>
  <section class="acct-content" data-part>
    ${active !== 'profile' ? html`<a class="acct-back" href="${u('/account')}">${icon('chevron')}<span>${t('acctBack')}</span></a>` : ''}
    ${body}
  </section>
</div></div>`,
  }, opts.status ?? 200);
}

type News = { contact: string; reach: string; email: string };
async function notifyPage(c: C, next: string, val: News, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v, who = me(c), bad = Object.keys(e).length > 0, saved = !!who.contact && !bad;
  const content = html`<div class="acct-card">${next ? steps(v, 2) : ''}
    <div class="acct-card-head"><h1>${t('newsHead')}</h1><p>${t('newsNote')}</p></div>
    ${saved ? await tgBox(v, who) : ''}
    ${saved && next ? html`<a class="btn ${who.contact === 'telegram' && who.tg_chat === null && readLink() ? '' : 'main'} wide" href="${next}">${t('goOn')} ${icon('arrow')}</a>` : ''}
    ${saved ? html`<p class="acct-meta-line">${reachText(v, who)}${who.email ? ` · ${who.email}` : ''}</p>` : ''}
    <details class="fold" ${saved ? '' : 'open'}><summary ${saved ? '' : 'hidden'}>${t('change')}</summary><form method="post" action="${u('/account/notify')}" class="stack"><input type="hidden" name="next" value="${next}">
      <fieldset class="plainset"><legend>${t('contact')}</legend>${CONTACTS.map((k) => html`<label class="check"><input type="radio" name="contact" value="${k}" required ${(val.contact || 'telegram') === k ? 'checked' : ''}> ${icon(k)} ${t(`c_${k}`)}</label>`)}${e.contact ? html`<p class="err">${t('errChoose')}</p>` : ''}</fieldset>
      ${field(v, { name: 'reach', label: t('reach'), value: val.reach, error: e.reach, hint: t('reachHint'), required: true, attrs: 'maxlength="60" autocapitalize="none" autocomplete="off" spellcheck="false"' })}
      ${field(v, { name: 'email', label: t('email'), value: val.email, error: e.email, hint: t('emailHint'), type: 'email', attrs: 'autocomplete="email" maxlength="120"' })}
      <button class="btn ${saved ? '' : 'main'} wide">${t(saved ? 'saveChanges' : 'saveGoOn')}</button></form></details>
  </div>`;
  return accountShell(c, 'notify', t('acctNotify'), '/account/notify', content, { live: !bad, status: bad ? 400 : 200 });
}
account.get('/account/notify', (c) => {
  const who = me(c);
  return notifyPage(c, nextOf(c.req.query('next')), { contact: who.contact, reach: who.contact === 'telegram' ? `@${who.reach}` : localPhone(who.reach), email: who.email });
});
account.post('/account/notify', async (c) => {
  const v = view(c), who = me(c), f = await c.req.formData(), next = nextOf(str(f, 'next', 300)), e: Record<string, string> = {};
  limit(`news:${who.id}`, 30, HOUR);
  const val = { contact: str(f, 'contact', 10), reach: str(f, 'reach', 80).trim(), email: str(f, 'email', 130).trim() };
  const contact = CONTACTS.find((k) => k === val.contact), reach = contact === 'whatsapp' ? waNumber(val.reach) : tgName(val.reach), email = val.email ? emailAddress(val.email) : '';
  if (!contact) e.contact = 'errChoose';
  else if (!reach) e.reach = contact === 'whatsapp' ? 'errReachWa' : 'errReachTg';
  if (email === null) e.email = 'errEmail';
  if (Object.keys(e).length) return notifyPage(c, next, val, e);
  await tx(async () => {
    await run("UPDATE users SET contact = ?1, reach = ?2, email = ?3, tg_chat = CASE WHEN ?1 = 'telegram' THEN tg_chat END WHERE id = ?4", contact!, reach, email, who.id);
    await run("UPDATE orders SET contact = ?1, reach = ?2, email = ?3, tg_chat = CASE WHEN ?1 = 'telegram' THEN tg_chat END WHERE user_id = ?4 AND status IN ('new', 'confirmed')", contact!, reach, email, who.id);
  });
  const join = contact === 'telegram' && who.tg_chat === null && readLink();
  return c.redirect(join ? withNext(v.u('/account/notify'), next) : next || v.u('/account/notify?ok=changed'), 303);
});
account.post('/account/telegram/off', async (c) => {
  const who = me(c);
  await tx(async () => {
    await run('UPDATE users SET tg_chat = NULL WHERE id = ?', who.id);
    await run('UPDATE orders SET tg_chat = NULL WHERE user_id = ?', who.id);
  });
  return c.redirect(view(c).u('/account/notify?ok=changed'), 303);
});
account.get('/account/live', async (c) => c.text(await accountMark(me(c).id), 200, { 'Cache-Control': 'no-store' }));

/** Mark one notification (order) as read or mark all read (persisted in Postgres across PC & phone). */
account.post('/account/notifications/read', async (c) => {
  const who = me(c), f = await c.req.formData(), id = Number(str(f, 'order_id', 16));
  const back = localPath(str(f, 'back', 200), '/account');
  if (Number.isInteger(id) && id > 0) {
    const allowed = can(c, 'orders.view') || !!(await one('SELECT 1 FROM orders WHERE id = ? AND user_id = ?', id, who.id));
    if (allowed) await markOrderRead(who.id, id);
  }
  if ((c.req.header('accept') || '').includes('application/json')) return c.json({ ok: true, id });
  return c.redirect(view(c).u(back), 303);
});
account.post('/account/notifications/read-all', async (c) => {
  const who = me(c), f = await c.req.formData();
  const back = localPath(str(f, 'back', 200), '/account');
  await markAllNotifsRead(who.id);
  if ((c.req.header('accept') || '').includes('application/json')) return c.json({ ok: true });
  return c.redirect(view(c).u(back), 303);
});

/** Profile tab (/account): summary stats, member since, completeness bar + editable name & email. */
async function profilePage(c: C, val?: { name: string; email: string }, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v, who = me(c);
  const [orders, meta] = await Promise.all([
    ordersOf(who.id, 100),
    one<{ created_at: number }>('SELECT created_at FROM users WHERE id = ?', who.id),
  ]);
  const savedCount = c.get('saved').length, bagCount = c.get('bag').reduce((n, x) => n + x.qty, 0);
  const totalSpent = orders.filter((o) => o.status === 'confirmed' || o.status === 'done').reduce((s, o) => s + o.total, 0);
  const hasBot = !!readLink();
  const checks: { done: boolean; label: string; to?: string }[] = [
    { done: true, label: t('acctCompCreated') },
    { done: !!who.contact, label: t('acctCompContact'), to: u('/account/notify') },
    { done: !!who.email, label: t('acctCompEmail'), to: '#f-email' },
    ...(who.contact !== 'whatsapp' && hasBot ? [{ done: who.tg_chat !== null, label: t('acctCompTg'), to: u('/account/notify') }] : []),
  ];
  const doneCount = checks.filter((x) => x.done).length;
  const pct = Math.round((doneCount / checks.length) * 100);
  const bad = Object.keys(e).length > 0;
  const body = html`<div class="acct-card">
    <div class="acct-card-head">
      <div class="acct-head-row">
        <div><h1>${t('acctProfile')}</h1><p>${t('acctProfileNote')}</p></div>
        ${meta?.created_at ? html`<span class="acct-since">${t('acctMemberSince', { d: memberDate(v.lang, meta.created_at) })}</span>` : ''}
      </div>
    </div>
    <div class="acct-stats is-four">
      <a class="acct-stat" href="${u('/account/orders')}"><b>${orders.length}</b><span>${t('orders')}</span></a>
      <a class="acct-stat" href="${u('/saved')}"><b>${savedCount}</b><span>${t('saved')}</span></a>
      <a class="acct-stat" href="${u('/bag')}"><b>${bagCount}</b><span>${t('bag')}</span></a>
      <a class="acct-stat is-accent" href="${u('/account/payments')}"><b>${money(v.lang, totalSpent)}</b><span>${t('acctTotalSpent')}</span></a>
    </div>
    <div class="acct-completeness" aria-label="${t('acctComplete')}">
      <div class="acct-comp-head"><b>${t('acctComplete')}</b><span>${pct}%</span></div>
      <div class="acct-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span class="acct-progress-fill" data-pct="${pct}"></span></div>
      <ul class="acct-comp-list">${checks.map((ch) => html`<li class="${ch.done ? 'is-done' : ''}">${icon(ch.done ? 'check' : 'plus')}${ch.done || !ch.to ? html`<span>${ch.label}</span>` : html`<a href="${ch.to}">${ch.label}</a>`}</li>`)}</ul>
    </div>
    ${await tgBox(v, who)}
    ${who.email && !who.email_verified_at && (readMail() || supabaseAuthReady()) ? html`<div class="notice verify-box">
      <form method="post" action="${u('/account/verify/email')}" class="acts"><button class="btn">${t('verEmailBtn')}</button><small class="soft">${who.email}</small></form>
      <form method="post" action="${u('/account/verify/email/check')}" class="acts verify-code-row"><input type="text" name="code" inputmode="numeric" maxlength="128" placeholder="123456" required aria-label="${t('verCodeLbl')}"><button class="btn main">${t('verCodeBtn')}</button></form>
    </div>` : ''}
    <div class="acct-avatar-editor">
      <div class="acct-av-prev">${who.avatar ? html`<img src="/avatar/${who.avatar}" width="64" height="64" alt="${who.name}">` : html`<span class="acct-avatar">${initialsOf(who.name)}</span>`}</div>
      <div class="acct-av-controls">
        <b>${t('avatarHead')}</b>
        <small class="soft">${t('avatarHint')}</small>
        <div class="acts">
          <form method="post" action="${u('/account/avatar')}" enctype="multipart/form-data" class="acct-av-form">
            <label class="btn acct-av-pick" for="f-avatar-file">${icon('camera')}<span>${t('avatarUpload')}</span></label>
            <input id="f-avatar-file" class="sr" type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required data-auto-submit>
            <button type="submit" class="btn main" data-auto-button>${t('saveChanges')}</button>
          </form>
          ${who.avatar ? html`<form method="post" action="${u('/account/avatar/remove')}"><button type="submit" class="link">${t('avatarRemove')}</button></form>` : ''}
        </div>
      </div>
    </div>
    <form method="post" action="${u('/account/profile')}" class="stack acct-form">
      ${field(v, { name: 'name', label: t('name'), value: val?.name ?? who.name, error: e.name, required: true, attrs: 'autocomplete="name" maxlength="50"' })}
      ${field(v, { name: 'email', label: t('email'), value: val?.email ?? who.email, error: e.email, hint: t('emailHint'), type: 'email', attrs: 'autocomplete="email" maxlength="120"' })}
      <div class="field"><label>${t('phone')}</label><input type="tel" value="${localPhone(who.phone)}" disabled><p class="hint">${t('acctSavedSync')}</p></div>
      <button class="btn main">${t('saveChanges')}</button>
    </form>
  </div>`;
  return accountShell(c, 'profile', t('account'), '/account', body, { live: !bad, status: bad ? 400 : 200 });
}
account.get('/account', (c) => profilePage(c));
account.post('/account/profile', async (c) => {
  const f = await c.req.formData(), who = me(c), e: Record<string, string> = {};
  limit(`profile:${who.id}`, 20, HOUR);
  const name = oneLine(str(f, 'name', 80));
  const rawEmail = str(f, 'email', 130).trim();
  const email = rawEmail ? emailAddress(rawEmail) : '';
  if (name.length < 2 || name.length > 50) e.name = 'errName';
  if (email === null) e.email = 'errEmail';
  if (Object.keys(e).length) return profilePage(c, { name, email: rawEmail }, e);
  await tx(async () => {
    await run('UPDATE users SET name = ?, email = ? WHERE id = ?', name, email!, who.id);
    await run("UPDATE orders SET email = ? WHERE user_id = ? AND status IN ('new', 'confirmed')", email!, who.id);
  });
  return c.redirect(view(c).u('/account?ok=changed'), 303);
});

/** Profile picture upload (< 2 MB, safely rasterized to 256×256 WebP). */
account.post('/account/avatar', async (c) => {
  const v = view(c), who = me(c);
  limit(`avatar:${who.id}`, 15, HOUR);
  const f = await c.req.formData();
  const file = f.get('avatar');
  if (!file || typeof file === 'string' || !file.size || file.size > MAX_AVATAR_BYTES) {
    return c.redirect(v.u('/account?ok=badavatar'), 303);
  }
  let nextFile = '';
  try {
    nextFile = await storeAvatar(Buffer.from(await file.arrayBuffer()));
  } catch (err) {
    if (err instanceof BadPhoto) return c.redirect(v.u('/account?ok=badavatar'), 303);
    throw err;
  }
  const prev = who.avatar;
  await run('UPDATE users SET avatar = ? WHERE id = ?', nextFile, who.id);
  if (prev && prev !== nextFile) await dropAvatar(prev);
  return c.redirect(v.u('/account?ok=avatar'), 303);
});

account.post('/account/avatar/remove', async (c) => {
  const who = me(c), prev = who.avatar;
  await run("UPDATE users SET avatar = '' WHERE id = ?", who.id);
  if (prev) await dropAvatar(prev);
  return c.redirect(view(c).u('/account?ok=changed'), 303);
});

/** Preferences tab (/account/preferences): appearance switch, language picker, quick links & support. */
account.get('/account/preferences', async (c) => {
  const v = view(c), { t, u } = v, shop = await settings();
  const isDark = getCookie(c, 'theme') === 'dark';
  const body = html`<div class="acct-card">
    <div class="acct-card-head"><h1>${t('acctPrefs')}</h1><p>${t('acctPrefsNote')}</p></div>
    <div class="acct-pref-block">
      <div class="acct-pref-row">
        <div class="acct-pref-txt"><b>${t('acctAppearance')}</b><small>${t('acctDarkHint')}</small></div>
        <div class="gm-theme is-inline" role="none">
          <button type="button" class="gm-theme-ico" data-set-theme="dark" aria-label="${t('themeDark')}">${icon('moon')}</button>
          <button type="button" class="lg-switch" role="switch" aria-checked="${isDark ? 'false' : 'true'}" aria-label="${t('themeLabel')}" data-theme-switch>
            <span class="lg-switch-track" aria-hidden="true"></span>
            <span class="lg-switch-knob" aria-hidden="true"></span>
          </button>
          <button type="button" class="gm-theme-ico" data-set-theme="light" aria-label="${t('themeLight')}">${icon('sun')}</button>
        </div>
      </div>
      <div class="acct-pref-row">
        <div class="acct-pref-txt"><b>${t('acctLanguage')}</b><small>English / አማርኛ</small></div>
        <div class="acct-lang-pills">
          <a class="acct-lang-pill${v.lang === 'en' ? ' on' : ''}" href="${href('en', '/account/preferences')}" hreflang="en"${v.lang === 'en' ? html` aria-current="true"` : ''}>English</a>
          <a class="acct-lang-pill${v.lang === 'am' ? ' on' : ''}" href="${href('am', '/account/preferences')}" hreflang="am" lang="am"${v.lang === 'am' ? html` aria-current="true"` : ''}>አማርኛ</a>
        </div>
      </div>
    </div>
    <h2 class="acct-subhead">${t('acctQuickLinks')}</h2>
    <div class="acct-quick-grid">
      <a class="acct-quick-card" href="${u('/shop')}">${icon('search')}<span>${t('shop')}</span></a>
      <a class="acct-quick-card" href="${u('/bag')}">${icon('handbag')}<span>${t('bag')}</span></a>
      <a class="acct-quick-card" href="${u('/saved')}">${icon('heart')}<span>${t('saved')}</span></a>
      <a class="acct-quick-card" href="${u('/ordering')}">${icon('box')}<span>${t('howTo')}</span></a>
      ${shop.phone ? html`<a class="acct-quick-card" href="tel:${shop.phone}">${icon('phone')}<span>${t('callShop')}</span></a>` : ''}
      ${shop.telegram ? html`<a class="acct-quick-card" href="https://t.me/${shop.telegram}" rel="noopener">${icon('telegram')}<span>${t('telegram')}</span></a>` : ''}
    </div>
  </div>`;
  return accountShell(c, 'preferences', t('acctPrefs'), '/account/preferences', body);
});

/** My Account tab (/account/security): change password, Telegram recovery status, and sign out all devices. */
async function securityPage(c: C, e: Record<string, string> = {}) {
  const v = view(c), { t, u } = v, who = me(c), bad = Object.keys(e).length > 0;
  const tgReady = who.tg_chat !== null && !!readLink();
  const body = html`<div class="acct-card">
    <div class="acct-card-head"><h1>${t('acctMine')}</h1><p>${t('acctSecNote')}</p></div>
    <div class="acct-info-row"><span>${t('phone')}</span><b>${localPhone(who.phone)}</b></div>
    <div class="acct-info-row"><span>${t('email')}</span><b>${who.email || html`<a href="${u('/account')}">${t('acctCompEmail')}</a>`}</b></div>
    <div class="acct-info-row"><span>${t('acctNotify')}</span><b>${who.contact ? reachText(v, who) : html`<a href="${u('/account/notify')}">${t('newsAdd')}</a>`}</b></div>
    <div class="acct-info-row"><span>Telegram recovery</span><b class="acct-rec${tgReady ? ' is-ok' : ''}">${tgReady ? html`${icon('check')}${t('acctTgReady')}` : html`<a href="${u('/account/notify')}">${t('acctTgMissing')}</a>`}</b></div>
    <form method="post" action="${u('/account/password')}" class="stack acct-form">
      <input type="hidden" autocomplete="username" value="${who.phone}">
      ${field(v, { name: 'current', label: t('currentPassword'), type: 'password', error: e.current, required: true, attrs: 'autocomplete="current-password" maxlength="200"' })}
      ${field(v, { name: 'password', label: t('newPassword'), type: 'password', hint: t(who.role === 'staff' ? 'passwordHint' : 'passwordHint8'), error: e.password, required: true, attrs: 'autocomplete="new-password" maxlength="200"' })}
      <button class="btn main">${t('changePassword')}</button>
    </form>
    <div class="acct-danger-zone">
      <div><b>${t('acctSignOutAll')}</b><p>${t('acctSignOutAllNote')}</p></div>
      <form method="post" action="${u('/account/sessions/off')}" data-confirm="${t('acctSignOutAllConfirm')}">
        <button type="submit" class="btn acct-btn-danger">${icon('logout')}${t('acctSignOutAll')}</button>
      </form>
    </div>
  </div>`;
  return accountShell(c, 'security', t('acctMine'), '/account/security', body, { status: bad ? 400 : 200 });
}
account.get('/account/security', (c) => securityPage(c));
account.post('/account/sessions/off', async (c) => {
  await endSessions(me(c).id);
  return c.redirect(view(c).u('/sign-in?ok=sessions'), 303);
});
account.post('/account/password', async (c) => {
  const f = await c.req.formData(), who = me(c), pw = str(f, 'password', 201), staff = who.role === 'staff';
  limit(`confirm:${who.id}`, 8, 15 * MIN);
  if (!(await checkPassword(str(f, 'current', 201), (await one<{ password: string }>('SELECT password FROM users WHERE id = ?', who.id))?.password))) return securityPage(c, { current: 'errCurrent' });
  if (weakPassword(pw, [who.name, who.phone.slice(4)], staff ? 10 : PW_MIN)) return securityPage(c, { password: staff ? 'errPassword' : 'errPassword8' });
  await run('UPDATE users SET password = ? WHERE id = ?', await hashPassword(pw), who.id);
  await endSessions(who.id);
  return c.redirect(view(c).u('/sign-in?ok=password'), 303);
});

/** Orders tab (/account/orders): complete customer order history with filter pills. */
account.get('/account/orders', async (c) => {
  const v = view(c), { t, u } = v, who = me(c);
  const [orders, reviewedRows] = await Promise.all([
    ordersOf(who.id, 100),
    all<{ order_id: number }>('SELECT order_id FROM order_reviews WHERE user_id = ?', who.id),
  ]);
  const reviewedIds = new Set(reviewedRows.map((r) => r.order_id));
  const rawFilter = c.req.query('filter');
  const filter = rawFilter === 'active' || rawFilter === 'done' || rawFilter === 'cancelled' ? rawFilter : 'all';
  const counts = {
    all: orders.length,
    active: orders.filter((o) => o.status === 'new' || o.status === 'confirmed').length,
    done: orders.filter((o) => o.status === 'done').length,
    cancelled: orders.filter((o) => o.status === 'cancelled').length,
  };
  const filtered = filter === 'all' ? orders
    : filter === 'active' ? orders.filter((o) => o.status === 'new' || o.status === 'confirmed')
    : orders.filter((o) => o.status === filter);
  const filters: { id: 'all' | 'active' | 'done' | 'cancelled'; label: string }[] = [
    { id: 'all', label: t('acctFilterAll') },
    { id: 'active', label: t('acctFilterActive') },
    { id: 'done', label: t('acctFilterDone') },
    { id: 'cancelled', label: t('acctFilterCancelled') },
  ];
  const body = html`<div class="acct-card">
    <div class="acct-card-head"><h1>${t('orders')}</h1><p>${t('acctOrdersNote')}</p></div>
    ${orders.length ? html`<nav class="acct-filter-pills" aria-label="${t('filters')}">${filters.map((fl) => html`<a class="acct-fpill${filter === fl.id ? ' on' : ''}" href="${u(fl.id === 'all' ? '/account/orders' : `/account/orders?filter=${fl.id}`)}"${filter === fl.id ? html` aria-current="true"` : ''}><span>${fl.label}</span><b>${counts[fl.id]}</b></a>`)}</nav>` : ''}
    ${filtered.length ? html`<ul class="acct-list">${filtered.map((o) => {
      const hasRev = reviewedIds.has(o.id);
      return html`<li>
      <a class="acct-order-row" href="${u(`/order/${o.pid}`)}">
        <div class="acct-order-main">
          <b>${t('orderNo', { n: o.id })}${o.ticket_code ? html` · <span class="code">${o.ticket_code}</span>` : ''}</b>
          <small>${ago(v.lang, o.created_at)} · ${t(`m_${o.method}`)}${o.deliver_on ? ` · ${dayText(v.lang, o.deliver_on)}` : ''}</small>
        </div>
        <div class="acct-order-end">
          ${o.status === 'done' ? html`<span class="ver-pill${hasRev ? ' is-ok' : ''}">${icon('star')}${t(hasRev ? 'revReviewed' : 'revRateOrder')}</span>` : ''}
          <span class="st ${o.status}">${t(stateKey(o))}</span>
          <b>${money(v.lang, o.total)}</b>
        </div>
      </a>
    </li>`;
    })}</ul>` : html`<div class="acct-empty">${icon('box')}<p>${t('noMyOrders')}</p><a class="btn main" href="${u(orders.length ? '/account/orders' : '/shop')}">${t(orders.length ? 'acctFilterAll' : 'allItems')}</a></div>`}
  </div>`;
  return accountShell(c, 'orders', t('orders'), '/account/orders', body, { live: true });
});

/** Payments tab (/account/payments): KPI summary tiles + receipts, verification states, and pending payments. */
account.get('/account/payments', async (c) => {
  const v = view(c), { t, u } = v, who = me(c), orders = await ordersOf(who.id, 100);
  const totalPaid = orders.filter((o) => o.status === 'confirmed' || o.status === 'done').reduce((s, o) => s + o.total, 0);
  const pendingAmt = orders.filter((o) => o.status === 'new').reduce((s, o) => s + o.total, 0);
  const verifiedCount = orders.filter((o) => o.check_state === 'ok' || o.status === 'confirmed' || o.status === 'done').length;
  const body = html`<div class="acct-card">
    <div class="acct-card-head"><h1>${t('acctPayments')}</h1><p>${t('acctPayNote')}</p></div>
    <div class="acct-kpi-row">
      <div class="acct-stat is-ok"><b>${money(v.lang, totalPaid)}</b><span>${t('acctTotalPaid')}</span></div>
      <div class="acct-stat${pendingAmt ? ' is-warn' : ''}"><b>${money(v.lang, pendingAmt)}</b><span>${t('acctPendingAmt')}</span></div>
      <div class="acct-stat"><b>${verifiedCount}</b><span>${t('acctVerified')}</span></div>
    </div>
    ${orders.length ? html`<ul class="acct-list">${orders.map((o) => {
      const needsPay = o.status === 'new' && (!o.proof_at || o.refused);
      const pillCls = o.check_state === 'ok' || o.status === 'confirmed' || o.status === 'done' ? 'confirmed' : o.status === 'cancelled' ? 'cancelled' : 'new';
      return html`<li><div class="acct-pay-row">
        <div class="acct-order-main">
          <b>${t('orderNo', { n: o.id })} · ${money(v.lang, o.total)}</b>
          <small>${ago(v.lang, o.created_at)}${o.txn ? html` · <span class="code">${o.txn}</span>` : ''}</small>
        </div>
        <div class="acct-order-end">
          <span class="st ${pillCls}">${t(stateKey(o))}</span>
          ${needsPay
            ? html`<a class="gab gab-sm" href="${u(`/order/${o.pid}`)}" data-sweep-link data-pending="${t('paying')}" data-success="${t('paidLabel')}"><span class="gab-lbl">${t('acctPayNow')}</span><span class="gab-drop" aria-hidden="true">${icon('arrowUp')}</span></a>`
            : html`<a class="acct-row-cta" href="${u(`/order/${o.pid}`)}">${t('seeOrder')}</a>`}
        </div>
      </div></li>`;
    })}</ul>` : html`<div class="acct-empty">${icon('card')}<p>${t('acctNoPay')}</p><a class="btn main" href="${u('/shop')}">${t('allItems')}</a></div>`}
  </div>`;
  return accountShell(c, 'payments', t('acctPayments'), '/account/payments', body, { live: true });
});

import { Hono } from 'hono';
import { setCookie } from 'hono/cookie';
import { html } from 'hono/html';
import { HTTPException } from 'hono/http-exception';
import { me, needAccount } from '../auth.ts';
import { config } from '../config.ts';
import type { Env } from '../context.ts';
import { all, one, run } from '../db.ts';
import { ago, money } from '../i18n.ts';
import { readLink, telegram } from '../notify.ts';
import { referralOgImage } from '../og.ts';
import {
  STREAK_REWARDS,
  activeTasks,
  checkinStatus,
  coinBalance,
  completeTask,
  completedTaskIds,
  doCheckin,
  ensureRefCode,
  ensureStarterTasks,
  myPromoCodes,
  parseRedeemTiers,
  recentCoinTxns,
  redeemCoinsForVoucher,
  referralStats,
  rewardConfig,
} from '../rewards.ts';
import { HOUR, limit } from '../security.ts';
import { settings, str } from '../shop.ts';
import { crumbs, eyebrow, icon, page, view } from '../views/layout.ts';

export const taskSocialIcon = (tk: { url?: string; kind?: string; title_en?: string }): string => {
  const s = `${tk.url ?? ''} ${tk.title_en ?? ''}`.toLowerCase();
  if (tk.kind === 'telegram_channel' || /t\.me|telegram/.test(s)) return 'telegram';
  if (/instagram\.com|instagr\.am|instagram/.test(s)) return 'instagram';
  if (/tiktok\.com|tiktok/.test(s)) return 'tiktok';
  if (/wa\.me|whatsapp/.test(s)) return 'whatsapp';
  if (/youtube\.com|youtu\.be|youtube/.test(s)) return 'youtube';
  if (/facebook\.com|fb\.com|facebook/.test(s)) return 'facebook';
  return 'star';
};

export const rewards = new Hono<Env>();

/** Referral landing link: stores ref cookie for 30 days & renders OG meta or redirects to sign-up. */
rewards.get('/r/:code', async (c) => {
  const code = c.req.param('code').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return c.redirect(view(c).u('/'), 302);
  setCookie(c, 'ref', code, { path: '/', maxAge: 30 * 86400, sameSite: 'Lax', httpOnly: true, secure: config.secure });
  const ua = c.req.header('user-agent') || '';
  // Social preview bots (Telegram, WhatsApp, Facebook, X) read the OG tags instead of following a blind redirect.
  if (/TelegramBot|WhatsApp|facebookexternalhit|Twitterbot|Discordbot/i.test(ua)) {
    const owner = await one<{ name: string }>('SELECT name FROM users WHERE ref_code = ?', code);
    const cfg = await rewardConfig();
    return page(c, {
      title: `${owner?.name || 'A friend'} invited you to ${config.name}`,
      desc: `Sign up and get +${cfg.friendBonus} bonus coins on ${config.name}.`,
      path: `/r/${code}`,
      image: `/og/ref/${code}.jpg`,
      imageSize: [1200, 630],
      body: html`<div class="panel"><h1>${owner?.name || 'A friend'} invited you!</h1><a class="btn main wide" href="${view(c).u('/sign-up')}">Create account</a></div>`,
    });
  }
  return c.redirect(view(c).u('/sign-up'), 302);
});

/** Shareable 1200×630 referral card generated with sharp. */
rewards.get('/og/ref/:file', async (c) => {
  const m = c.req.param('file').match(/^([A-Za-z0-9]{4,12})\.jpg$/);
  if (!m) throw new HTTPException(404);
  const code = m[1]!.toUpperCase();
  const owner = await one<{ name: string }>('SELECT name FROM users WHERE ref_code = ?', code);
  const cfg = await rewardConfig();
  const jpg = await referralOgImage(code, owner?.name || 'A friend', `Get +${cfg.friendBonus} bonus coins on your first order`);
  return c.body(new Uint8Array(jpg), 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=3600' });
});

rewards.use('/rewards', needAccount);
rewards.use('/rewards/*', needAccount);

rewards.get('/rewards', async (c) => {
  await ensureStarterTasks();
  const v = view(c), { t, u } = v, who = me(c);
  const [code, bal, checkin, refs, cfg, tasks, doneTasks, openedRows, vouchers, txns, shop] = await Promise.all([
    ensureRefCode(who.id),
    coinBalance(who.id),
    checkinStatus(who.id),
    referralStats(who.id),
    rewardConfig(),
    activeTasks(),
    completedTaskIds(who.id),
    all<{ task_id: number }>('SELECT task_id FROM user_task_opens WHERE user_id = ?', who.id),
    myPromoCodes(who.id),
    recentCoinTxns(who.id, 15),
    settings(),
  ]);
  const openedTasks = new Set(openedRows.map((r) => r.task_id));
  const shareUrl = `${config.origin}${u(`/r/${code}`)}`;
  const brand = (v.lang === 'am' ? shop.siteNameAm || config.nameAm : shop.siteName || config.name);
  const shareTextTg = v.lang === 'am'
    ? `🎁 በ${brand} ተቀላቀሉኝ እና +${cfg.friendBonus} ነፃ ኮይን ያግኙ!\n\n✨ ፋሽን፣ ኤሌክትሮኒክስ፣ ጌጣጌጥ፣ ውበትና የቤት ዕቃዎች\n🚚 ፈጣን ማድረስ በሐዋሳና በመላው ኢትዮጵያ\n🎟 የግብዣ ኮድ፦ ${code}\n\n👇 አሁኑኑ ይመዝገቡና ሽልማትዎን ይቀበሉ`
    : `🎁 Join me on ${brand} and get +${cfg.friendBonus} FREE welcome coins!\n\n✨ Fashion, electronics, jewelry, beauty & home essentials\n🚚 Fast delivery in Hawassa & across Ethiopia\n🎟 Invite code: ${code}\n\n👇 Tap below to claim your bonus & start shopping`;
  const shareTextWa = `${shareTextTg}\n${shareUrl}`;
  const pct1 = Math.min(100, Math.round((refs.qualified / cfg.tier1Invites) * 100));
  const pct2 = Math.min(100, Math.round((refs.qualified / cfg.tier2Invites) * 100));
  const verified = !!(who.phone_verified_at || who.email_verified_at);

  return page(c, {
    title: t('rwTitle'),
    desc: t('rwHeroSub'),
    path: '/rewards',
    body: html`<div class="wrap rw-page">
      ${crumbs(v, [{ name: t('home'), path: '/' }, { name: t('rwTitle') }])}

      <section class="rw-hero">
        <div class="rw-hero-l">
          ${eyebrow(t('rwTitle'))}
          <h1>${bal} <small>${t('rwCoins')}</small></h1>
          <p>${t('rwHeroSub')}</p>
          ${!verified ? html`<p class="rw-note-warn">${t('rwVerifyHint')} <a href="${u('/account')}">${t('accountShort')}</a></p>` : ''}
        </div>
        <div class="rw-hero-r">
          <div class="rw-stat"><b>${refs.qualified}</b><span>${t('rwQualified')}</span></div>
          <div class="rw-stat"><b>${refs.pending}</b><span>${t('rwPending')}</span></div>
          <div class="rw-stat"><b>${vouchers.length}</b><span>${t('rwVouchers')}</span></div>
        </div>
      </section>

      <div class="rw-grid">
        <!-- 7-Day Daily Check-In Streak -->
        <section class="rw-card">
          <div class="rw-card-head">
            <h2>${t('rwStreakHead')}</h2>
            <span class="rw-pill">${checkin.streak} / 7</span>
          </div>
          <p class="soft">${t('rwStreakSub')}</p>
          <div class="rw-days">
            ${STREAK_REWARDS.map((amt, i) => {
              const day = i + 1;
              const isDone = day <= checkin.streak;
              const isNext = !checkin.doneToday && day === checkin.streak + 1;
              return html`<div class="rw-day${isDone ? ' is-done' : ''}${isNext ? ' is-next' : ''}">
                <small>D${day}</small>
                <b>+${amt}</b>
              </div>`;
            })}
          </div>
          <form method="post" action="${u('/rewards/checkin')}">
            <button class="btn ${checkin.doneToday ? '' : 'main'} wide" ${checkin.doneToday ? 'disabled' : ''}>
              ${checkin.doneToday ? t('rwCheckedToday') : t('rwClaimToday', { n: checkin.nextReward })}
            </button>
          </form>
        </section>

        <!-- Invite & Earn + Shareable Card -->
        <section class="rw-card rw-invite">
          <div class="rw-card-head">
            <h2>${t('rwInviteHead')}</h2>
            <span class="rw-pill">+${cfg.inviteCoins} / ${t('rwInviteOne')}</span>
          </div>
          <p class="soft">${t('rwInviteSub', { n1: cfg.tier1Invites, p1: cfg.tier1Percent, n2: cfg.tier2Invites, cap: money(v.lang, cfg.tier2FreeMaxEtb) })}</p>

          <div class="rw-milestones">
            <div class="rw-ms">
              <div class="rw-ms-head"><b>${cfg.tier1Invites} ${t('rwInvites')} → ${cfg.tier1Percent}% off</b><span>${Math.min(refs.qualified, cfg.tier1Invites)}/${cfg.tier1Invites}</span></div>
              <div class="acct-progress"><span class="acct-progress-fill" data-pct="${pct1}"></span></div>
            </div>
            <div class="rw-ms">
              <div class="rw-ms-head"><b>${cfg.tier2Invites} ${t('rwInvites')} → ${t('rwFreeItem')} (${money(v.lang, cfg.tier2FreeMaxEtb)})</b><span>${Math.min(refs.qualified, cfg.tier2Invites)}/${cfg.tier2Invites}</span></div>
              <div class="acct-progress"><span class="acct-progress-fill" data-pct="${pct2}"></span></div>
            </div>
          </div>

          <div class="rw-ref-box">
            <span class="code rw-ref-code">${code}</span>
            <button type="button" class="btn t-copy" hidden data-copy="${shareUrl}" data-done="${t('copied')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>
          </div>
          <div class="rw-share-row">
            <a class="btn rw-share-btn" href="https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareTextTg)}" target="_blank" rel="noopener noreferrer">${icon('telegram')}Telegram</a>
            <a class="btn rw-share-btn" href="https://wa.me/?text=${encodeURIComponent(shareTextWa)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')}WhatsApp</a>
            <a class="btn rw-share-btn" href="/og/ref/${code}.jpg" download="${config.name.toLowerCase()}-invite-${code}.jpg">${icon('upload')}${t('rwSaveCard')}</a>
          </div>
          <img class="rw-og-prev" src="/og/ref/${code}.jpg" width="600" height="315" alt="${t('rwInviteHead')}" loading="lazy">
        </section>
      </div>

      <div class="rw-grid">
        <!-- Tasks -->
        <section class="rw-card">
          <div class="rw-card-head"><h2>${t('rwTasksHead')}</h2></div>
          <ul class="rw-tasks">
            ${tasks.map((tk) => {
              const done = doneTasks.has(tk.id);
              const needsOpen = !!tk.url;
              const opened = !needsOpen || openedTasks.has(tk.id);
              const ico = taskSocialIcon(tk);
              const title = v.lang === 'am' ? tk.title_am || tk.title_en : tk.title_en;
              return html`<li class="rw-task${done ? ' is-done' : ''}">
                <div class="rw-task-lead">
                  <span class="rw-soc-ico is-${ico}" aria-hidden="true">${icon(ico)}</span>
                  <div><b>${title}</b><small>+${tk.coins} ${t('rwCoins')}${!done && !opened ? html` · <span class="rw-lock-hint" data-task-hint="${tk.id}">${t('rwOpenFirst')}</span>` : ''}</small></div>
                </div>
                ${done ? html`<span class="ver-pill is-ok">${icon('check')}${t('rwDone')}</span>` : html`<div class="acts">
                  ${tk.url ? html`<a class="btn${opened ? '' : ' main'}" href="${u(`/rewards/tasks/${tk.id}/go`)}" target="_blank" rel="noopener noreferrer" data-task-open="${tk.id}">${icon(ico)}<span>${t('rwOpen')}</span></a>` : ''}
                  <form method="post" action="${u(`/rewards/tasks/${tk.id}`)}"><button class="btn${opened ? ' main' : ''}" data-task-claim="${tk.id}"${opened ? '' : ' disabled'}>${t('rwClaim')}</button></form>
                </div>`}
              </li>`;
            })}
          </ul>
        </section>

        <!-- Redeem Coins for Vouchers -->
        <section class="rw-card">
          <div class="rw-card-head"><h2>${t('rwRedeemHead')}</h2></div>
          <p class="soft">${t('rwRedeemSub')}</p>
          <div class="rw-vouchers-shop">
            ${parseRedeemTiers(cfg.redeemTiers).map(({ coins: cost, valueEtb: val }) => html`<form method="post" action="${u('/rewards/redeem')}" class="rw-voucher-opt">
              <input type="hidden" name="tier" value="${cost}">
              <div><b>${money(v.lang, val)} off</b><small>${cost} ${t('rwCoins')}</small></div>
              <button class="btn ${bal >= cost ? 'main' : ''}" ${bal < cost ? 'disabled' : ''}>${t('rwRedeemBtn')}</button>
            </form>`)}
          </div>
          ${vouchers.length ? html`<div class="rw-my-vouchers">
            <h3>${t('rwMyCodes')}</h3>
            <ul>${vouchers.map((vc) => html`<li>
              <span class="code">${vc.code}</span>
              <small>${vc.kind === 'free_item' ? `${t('rwFreeItem')} (≤ ${money(v.lang, vc.max_item_price)})` : vc.kind === 'percent' ? `${vc.value}% off` : `${money(v.lang, vc.value)} off`}${vc.used_count >= vc.max_uses && vc.max_uses > 0 ? ' · Used' : ''}</small>
              <button type="button" class="btn t-copy" hidden data-copy="${vc.code}" data-done="${t('copied')}"><span class="t-copy-ico">${icon('copy')}</span><span class="t-copy-done">${icon('check')}</span><span class="t-copy-lbl">${t('copy')}</span></button>
            </li>`)}</ul>
          </div>` : ''}
        </section>
      </div>

      ${txns.length ? html`<section class="rw-card rw-ledger">
        <h2>${t('rwHistory')}</h2>
        <ul class="audit-list">${txns.map((x) => html`<li class="audit-row">
          <div class="audit-main"><b>${x.note || x.kind}</b><p>${ago(v.lang, x.created_at)}</p></div>
          <span class="rw-delta${x.amount > 0 ? ' is-pos' : ' is-neg'}">${x.amount > 0 ? '+' : ''}${x.amount}</span>
        </li>`)}</ul>
      </section>` : ''}
      ${shop.telegramChannel ? '' : ''}
    </div>`,
  });
});

rewards.post('/rewards/checkin', async (c) => {
  const who = me(c);
  limit(`checkin:${who.id}`, 10, HOUR);
  const res = await doCheckin(who.id);
  return c.redirect(view(c).u(`/rewards?ok=${res.ok ? 'checkin' : 'changed'}`), 303);
});

rewards.get('/rewards/tasks/:id{\\d+}/go', async (c) => {
  const who = me(c), id = Number(c.req.param('id'));
  const task = (await activeTasks()).find((x) => x.id === id);
  if (!task || !/^https?:\/\//i.test(task.url)) return c.redirect(view(c).u('/rewards'), 302);
  await run(
    'INSERT INTO user_task_opens (user_id, task_id, opened_at) VALUES (?,?,?) ON CONFLICT (user_id, task_id) DO UPDATE SET opened_at = excluded.opened_at',
    who.id, task.id, Date.now(),
  );
  return c.redirect(task.url, 302);
});

rewards.post('/rewards/tasks/:id{\\d+}', async (c) => {
  const who = me(c), id = Number(c.req.param('id'));
  const task = (await activeTasks()).find((x) => x.id === id);
  if (!task) return c.redirect(view(c).u('/rewards'), 303);
  // Enforce opening the social media link first (server-side, cannot be bypassed).
  if (task.url && /^https?:\/\//i.test(task.url)) {
    const opened = await one<{ opened_at: number }>('SELECT opened_at FROM user_task_opens WHERE user_id = ? AND task_id = ?', who.id, task.id);
    if (!opened) return c.redirect(view(c).u('/rewards?ok=openfirst'), 303);
  }
  // Real auto-check via Telegram bot getChatMember when channel & user's tg_chat are both connected!
  if (task.kind === 'telegram_channel') {
    const link = readLink(), s = await settings();
    const ch = s.telegramChannel ? `@${s.telegramChannel}` : '';
    if (link && ch && who.tg_chat) {
      try {
        const mem = await telegram<{ status?: string }>(link.token, 'getChatMember', { chat_id: ch, user_id: who.tg_chat }, 6);
        if (!mem?.status || mem.status === 'left' || mem.status === 'kicked') {
          return c.redirect(view(c).u('/rewards?ok=joinfirst'), 303);
        }
      } catch { /* fall through gracefully if bot isn't channel admin yet */ }
    }
  }
  await completeTask(who.id, task);
  return c.redirect(view(c).u('/rewards?ok=taskdone'), 303);
});

rewards.post('/rewards/redeem', async (c) => {
  const who = me(c), tier = Number(str(await c.req.formData(), 'tier', 8));
  const cfg = await rewardConfig();
  const match = parseRedeemTiers(cfg.redeemTiers).find((x) => x.coins === tier);
  if (!match) return c.redirect(view(c).u('/rewards'), 303);
  const code = await redeemCoinsForVoucher(who.id, match.coins, match.valueEtb);
  return c.redirect(view(c).u(`/rewards?ok=${code ? 'redeemed' : 'nocoins'}`), 303);
});

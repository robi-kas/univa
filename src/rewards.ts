import { randomId } from './auth.ts';
import { all, one, run, tx } from './db.ts';
import { addisDay } from './orders.ts';
import { saveSetting, settings } from './shop.ts';

export const STREAK_REWARDS = [5, 8, 12, 15, 20, 25, 50];

export type RedeemTier = { coins: number; valueEtb: number };
export const DEFAULT_REDEEM_TIERS = '100:100, 200:220, 500:600';

export function parseRedeemTiers(raw: string | undefined): RedeemTier[] {
  const out: RedeemTier[] = [];
  for (const part of (raw || DEFAULT_REDEEM_TIERS).split(',')) {
    const m = part.trim().match(/^(\d{1,6})\s*:\s*(\d{1,6})$/);
    if (!m) continue;
    const coins = Number(m[1]), valueEtb = Number(m[2]);
    if (coins > 0 && valueEtb > 0) out.push({ coins, valueEtb });
  }
  return out.length ? out.sort((a, b) => a.coins - b.coins) : [{ coins: 100, valueEtb: 100 }, { coins: 200, valueEtb: 220 }, { coins: 500, valueEtb: 600 }];
}

export type RewardConfig = {
  signupCoins: number;
  inviteCoins: number;
  friendBonus: number;
  spendPerCoin: number; // e.g. 50 ETB spent = 1 coin
  tier1Invites: number; // e.g. 5
  tier1Percent: number; // e.g. 15%
  tier1MaxEtb: number;  // e.g. 500
  tier2Invites: number; // e.g. 10
  tier2FreeMaxEtb: number; // e.g. 2000
  coinMaxSharePct: number; // e.g. 30% max of order total paid with coins
  redeemTiers: string; // e.g. "100:100, 200:220, 500:600"
};

export async function rewardConfig(): Promise<RewardConfig> {
  const s = await settings() as Record<string, string | undefined>;
  const n = (k: string, d: number) => {
    const v = Number(s[k]);
    return Number.isFinite(v) && v >= 0 ? Math.round(v) : d;
  };
  return {
    signupCoins: n('rw_signup', 20),
    inviteCoins: n('rw_invite', 50),
    friendBonus: n('rw_friend', 25),
    spendPerCoin: Math.max(1, n('rw_spend', 50)),
    tier1Invites: Math.max(1, n('rw_t1_n', 5)),
    tier1Percent: Math.max(1, Math.min(100, n('rw_t1_pct', 15))),
    tier1MaxEtb: n('rw_t1_max', 500),
    tier2Invites: Math.max(2, n('rw_t2_n', 10)),
    tier2FreeMaxEtb: n('rw_t2_max', 2000),
    coinMaxSharePct: Math.max(5, Math.min(100, n('rw_coin_pct', 30))),
    redeemTiers: (s.rw_redeem_tiers ?? '').trim() || DEFAULT_REDEEM_TIERS,
  };
}

export async function saveRewardConfig(cfg: Partial<RewardConfig>) {
  const map: Record<string, string | undefined> = {
    rw_signup: cfg.signupCoins !== undefined ? String(cfg.signupCoins) : undefined,
    rw_invite: cfg.inviteCoins !== undefined ? String(cfg.inviteCoins) : undefined,
    rw_friend: cfg.friendBonus !== undefined ? String(cfg.friendBonus) : undefined,
    rw_spend: cfg.spendPerCoin !== undefined ? String(cfg.spendPerCoin) : undefined,
    rw_t1_n: cfg.tier1Invites !== undefined ? String(cfg.tier1Invites) : undefined,
    rw_t1_pct: cfg.tier1Percent !== undefined ? String(cfg.tier1Percent) : undefined,
    rw_t1_max: cfg.tier1MaxEtb !== undefined ? String(cfg.tier1MaxEtb) : undefined,
    rw_t2_n: cfg.tier2Invites !== undefined ? String(cfg.tier2Invites) : undefined,
    rw_t2_max: cfg.tier2FreeMaxEtb !== undefined ? String(cfg.tier2FreeMaxEtb) : undefined,
    rw_coin_pct: cfg.coinMaxSharePct !== undefined ? String(cfg.coinMaxSharePct) : undefined,
    rw_redeem_tiers: cfg.redeemTiers !== undefined ? cfg.redeemTiers : undefined,
  };
  for (const [k, v] of Object.entries(map)) {
    if (v !== undefined) await saveSetting(k, v);
  }
}

export async function ensureStarterTasks() {
  const c = await one<{ n: number }>('SELECT count(*) AS n FROM reward_tasks');
  if (c && c.n > 0) return;
  const s = await settings();
  const tgUrl = s.telegramChannel ? `https://t.me/${s.telegramChannel}` : s.telegram ? `https://t.me/${s.telegram}` : 'https://t.me/';
  await run('INSERT INTO reward_tasks (title_en, title_am, coins, url, kind, active, pos) VALUES (?,?,?,?,?,1,0)', 'Join our Telegram channel', 'የቴሌግራም ቻናላችንን ይቀላቀሉ', 25, tgUrl, 'telegram_channel');
  await run('INSERT INTO reward_tasks (title_en, title_am, coins, url, kind, active, pos) VALUES (?,?,?,?,?,1,1)', 'Follow us on Instagram', 'በኢንስታግራም ይከተሉን', 15, s.instagram ? `https://instagram.com/${s.instagram}` : 'https://instagram.com/', 'link');
  await run('INSERT INTO reward_tasks (title_en, title_am, coins, url, kind, active, pos) VALUES (?,?,?,?,?,1,2)', 'Follow us on TikTok', 'በቲክቶክ ይከተሉን', 15, s.tiktok ? `https://tiktok.com/@${s.tiktok}` : 'https://tiktok.com/', 'link');
}

/** Idempotent append-only coin ledger write. Race-condition-proof via UNIQUE (user_id, kind, ref). */
export async function awardCoins(userId: number, amount: number, kind: string, ref: string, note = ''): Promise<boolean> {
  if (!amount) return false;
  return tx(async () => {
    const ins = await one<{ id: number }>(
      'INSERT INTO coin_txns (user_id, amount, kind, ref, note, created_at) VALUES (?,?,?,?,?,?) ON CONFLICT (user_id, kind, ref) DO NOTHING RETURNING id',
      userId, Math.round(amount), kind, ref, note.slice(0, 140), Date.now(),
    );
    if (!ins) return false;
    await run('UPDATE users SET coins = GREATEST(0, coins + ?) WHERE id = ?', Math.round(amount), userId);
    return true;
  });
}

export const coinBalance = async (userId: number) =>
  Number((await one<{ coins: number }>('SELECT coins FROM users WHERE id = ?', userId))?.coins ?? 0);

export type CoinTxn = { id: number; user_id: number; amount: number; kind: string; ref: string; note: string; created_at: number };
export const recentCoinTxns = (userId: number, limit = 20) =>
  all<CoinTxn>('SELECT * FROM coin_txns WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', userId, limit);

export async function ensureRefCode(userId: number): Promise<string> {
  const row = await one<{ ref_code: string | null }>('SELECT ref_code FROM users WHERE id = ?', userId);
  if (row?.ref_code) return row.ref_code;
  const code = randomId(6).toUpperCase();
  const updated = await one<{ ref_code: string }>('UPDATE users SET ref_code = COALESCE(ref_code, ?) WHERE id = ? RETURNING ref_code', code, userId);
  return updated!.ref_code;
}

/* ---------- 7-Day Daily Check-In Streak ---------- */
export async function checkinStatus(userId: number): Promise<{ doneToday: boolean; streak: number; nextReward: number }> {
  const today = addisDay(Date.now());
  const rows = await all<{ ref: string }>('SELECT ref FROM coin_txns WHERE user_id = ? AND kind = \'checkin\' ORDER BY created_at DESC LIMIT 14', userId);
  const days = new Set(rows.map((r) => r.ref));
  const doneToday = days.has(today);
  let streak = 0;
  let cursor = doneToday ? Date.now() : Date.now() - 86_400_000;
  for (let i = 0; i < 7; i++) {
    if (days.has(addisDay(cursor))) {
      streak++;
      cursor -= 86_400_000;
    } else break;
  }
  const idx = Math.min(STREAK_REWARDS.length - 1, doneToday ? Math.max(0, streak - 1) : streak);
  return { doneToday, streak, nextReward: STREAK_REWARDS[idx] ?? 5 };
}

export async function doCheckin(userId: number): Promise<{ ok: boolean; amount: number; streak: number }> {
  const st = await checkinStatus(userId);
  if (st.doneToday) return { ok: false, amount: 0, streak: st.streak };
  const today = addisDay(Date.now());
  const ok = await awardCoins(userId, st.nextReward, 'checkin', today, `Day ${Math.min(7, st.streak + 1)} streak`);
  return { ok, amount: ok ? st.nextReward : 0, streak: ok ? Math.min(7, st.streak + 1) : st.streak };
}

/* ---------- Referrals & Auto Milestones ---------- */
export async function recordReferral(refCode: string, referredUserId: number) {
  const code = refCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(code)) return;
  const referrer = await one<{ id: number }>('SELECT id FROM users WHERE ref_code = ?', code);
  if (!referrer || referrer.id === referredUserId) return;
  await run(
    'INSERT INTO referrals (referrer_id, referred_id, status, created_at) VALUES (?,?, \'pending\', ?) ON CONFLICT (referred_id) DO NOTHING',
    referrer.id, referredUserId, Date.now(),
  );
}

export async function qualifyReferral(referredUserId: number) {
  const ref = await one<{ id: number; referrer_id: number; status: string }>(
    'SELECT id, referrer_id, status FROM referrals WHERE referred_id = ?',
    referredUserId,
  );
  if (!ref || ref.status === 'qualified') return;
  const updated = await run(
    "UPDATE referrals SET status = 'qualified', qualified_at = ? WHERE id = ? AND status = 'pending'",
    Date.now(), ref.id,
  );
  if (!updated.changes) return;

  const cfg = await rewardConfig();
  await awardCoins(ref.referrer_id, cfg.inviteCoins, 'referral', `user:${referredUserId}`, 'Qualified friend invite');
  if (cfg.friendBonus > 0) {
    await awardCoins(referredUserId, cfg.friendBonus, 'ref_bonus', `from:${ref.referrer_id}`, 'Welcome invite bonus');
  }

  const totalQualified = Number((await one<{ n: number }>("SELECT count(*) AS n FROM referrals WHERE referrer_id = ? AND status = 'qualified'", ref.referrer_id))?.n ?? 0);

  // Milestone 1 (e.g. 5 invites -> personal % off promo code)
  if (totalQualified === cfg.tier1Invites) {
    const code = `INV5-${randomId(4).toUpperCase()}`;
    await run(
      "INSERT INTO promo_codes (code, kind, value, max_discount, min_order, max_item_price, max_uses, per_user_limit, owner_user_id, active, ends_at, created_at) VALUES (?, 'percent', ?, ?, 0, 0, 1, 1, ?, 1, 0, ?) ON CONFLICT DO NOTHING",
      code, cfg.tier1Percent, cfg.tier1MaxEtb, ref.referrer_id, Date.now(),
    );
  }
  // Milestone 2 (e.g. 10 invites -> personal Free Product coupon up to cap!)
  if (totalQualified === cfg.tier2Invites) {
    const code = `FREE-${randomId(4).toUpperCase()}`;
    await run(
      "INSERT INTO promo_codes (code, kind, value, max_discount, min_order, max_item_price, max_uses, per_user_limit, owner_user_id, active, ends_at, created_at) VALUES (?, 'free_item', 100, ?, 0, ?, 1, 1, ?, 1, 0, ?) ON CONFLICT DO NOTHING",
      code, cfg.tier2FreeMaxEtb, cfg.tier2FreeMaxEtb, ref.referrer_id, Date.now(),
    );
  }
}

export const referralStats = async (userId: number) => {
  const rows = await all<{ status: string; n: number }>('SELECT status, count(*) AS n FROM referrals WHERE referrer_id = ? GROUP BY status', userId);
  const map = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  const qualified = map.qualified ?? 0;
  const pending = map.pending ?? 0;
  return { qualified, pending, total: qualified + pending };
};

/* ---------- Promo Codes ---------- */
export type PromoCode = {
  id: number; code: string; kind: 'percent' | 'fixed' | 'free_item'; value: number;
  max_discount: number; min_order: number; max_item_price: number; max_uses: number;
  per_user_limit: number; used_count: number; owner_user_id: number | null; active: number; ends_at: number; created_at: number;
};

export const allPromoCodes = () => all<PromoCode>('SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 100');
export const myPromoCodes = (userId: number) => all<PromoCode>('SELECT * FROM promo_codes WHERE owner_user_id = ? AND active = 1 ORDER BY created_at DESC', userId);

export async function validatePromo(rawCode: string, userId: number, itemsTotal: number): Promise<{ promo: PromoCode; discount: number } | { error: string }> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { error: 'Enter a promo code.' };
  const p = await one<PromoCode>('SELECT * FROM promo_codes WHERE code = ?', code);
  if (!p || !p.active) return { error: 'Promo code not found or inactive.' };
  if (p.ends_at > 0 && p.ends_at < Date.now()) return { error: 'This promo code has expired.' };
  if (p.owner_user_id !== null && p.owner_user_id !== userId) return { error: 'This promo code belongs to another account.' };
  if (p.max_uses > 0 && p.used_count >= p.max_uses) return { error: 'This promo code has reached its limit.' };
  if (itemsTotal < p.min_order) return { error: `Minimum order ETB ${p.min_order} required.` };
  if (p.per_user_limit > 0) {
    const used = Number((await one<{ n: number }>('SELECT count(*) AS n FROM promo_uses WHERE promo_id = ? AND user_id = ?', p.id, userId))?.n ?? 0);
    if (used >= p.per_user_limit) return { error: 'You already used this promo code.' };
  }
  let discount = 0;
  if (p.kind === 'fixed') discount = Math.min(itemsTotal, p.value);
  else if (p.kind === 'percent') {
    discount = Math.round((itemsTotal * p.value) / 100);
    if (p.max_discount > 0) discount = Math.min(discount, p.max_discount);
  } else if (p.kind === 'free_item') {
    discount = Math.min(itemsTotal, p.max_item_price || p.max_discount || itemsTotal);
  }
  discount = Math.max(0, Math.min(itemsTotal, discount));
  return { promo: p, discount };
}

export async function consumePromo(promoId: number, userId: number, orderId: number, discount: number) {
  await run('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?', promoId);
  await run('INSERT INTO promo_uses (promo_id, user_id, order_id, discount, created_at) VALUES (?,?,?,?,?)', promoId, userId, orderId, discount, Date.now());
}

/** Called when an order is confirmed paid: awards spend coins & qualifies referral! */
export async function onOrderConfirmedRewards(order: { id: number; user_id: number | null; total: number }) {
  if (!order.user_id) return;
  const cfg = await rewardConfig();
  const earned = Math.floor(order.total / cfg.spendPerCoin);
  if (earned > 0) {
    await awardCoins(order.user_id, earned, 'purchase', `order:${order.id}`, `Order #${order.id}`);
  }
  await qualifyReferral(order.user_id);
}

/* ---------- Tasks ---------- */
export type RewardTask = { id: number; title_en: string; title_am: string; coins: number; url: string; kind: 'telegram_channel' | 'link'; active: number; pos: number };
export const allTasks = () => all<RewardTask>('SELECT * FROM reward_tasks ORDER BY pos, id');
export const activeTasks = () => all<RewardTask>('SELECT * FROM reward_tasks WHERE active = 1 ORDER BY pos, id');
export const completedTaskIds = async (userId: number) =>
  new Set((await all<{ task_id: number }>('SELECT task_id FROM user_tasks WHERE user_id = ?', userId)).map((r) => r.task_id));

export async function completeTask(userId: number, task: RewardTask): Promise<boolean> {
  const ins = await one<{ task_id: number }>(
    'INSERT INTO user_tasks (user_id, task_id, completed_at) VALUES (?,?,?) ON CONFLICT DO NOTHING RETURNING task_id',
    userId, task.id, Date.now(),
  );
  if (!ins) return false;
  await awardCoins(userId, task.coins, 'task', `task:${task.id}`, task.title_en);
  return true;
}

/** Exchange coins for a personal single-use fixed ETB voucher. */
export async function redeemCoinsForVoucher(userId: number, coinsCost: number, valueEtb: number): Promise<string | null> {
  return tx(async () => {
    const bal = await coinBalance(userId);
    if (bal < coinsCost || coinsCost <= 0 || valueEtb <= 0) return null;
    const code = `COIN-${randomId(5).toUpperCase()}`;
    await run('INSERT INTO coin_txns (user_id, amount, kind, ref, note, created_at) VALUES (?,?,?,?,?,?)', userId, -coinsCost, 'redeem', code, `ETB ${valueEtb} voucher`, Date.now());
    await run('UPDATE users SET coins = GREATEST(0, coins - ?) WHERE id = ?', coinsCost, userId);
    await run(
      "INSERT INTO promo_codes (code, kind, value, max_discount, min_order, max_item_price, max_uses, per_user_limit, owner_user_id, active, ends_at, created_at) VALUES (?, 'fixed', ?, ?, 0, 0, 1, 1, ?, 1, 0, ?)",
      code, valueEtb, valueEtb, userId, Date.now(),
    );
    return code;
  });
}

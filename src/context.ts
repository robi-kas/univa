import type { Context } from 'hono';
import type { Lang } from './i18n.ts';
import type { BagLine } from './bag.ts';
import type { Contact } from './orders.ts';
import type { Access } from './roles.ts';

export type User = {
  id: number; role: 'customer' | 'staff' | 'merchant' | 'rider'; name: string; phone: string; contact: '' | Contact; reach: string; email: string; tg_chat: number | null;
  phone_verified_at: number; email_verified_at: number; persona: string; source: string; shop_pref: string; onboarded_at: number; status: string; coins: number; ref_code: string | null;
  avatar: string; verified_buyer: number;
};
export type Env = { Variables: { lang: Lang; /** Anybody signed in. */ account: User | null; /** Only people who run the shop. Every shop tool looks at this one. */ user: User | null; /** The staff roles and permissions of `user` (empty for everybody else). */ access: Access; newOrders: number; bag: BagLine[]; saved: string[] } };
export type C = Context<Env>;

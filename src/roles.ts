/** Who on the team may do what. One list for the whole shop: the admin routes, the menus and the staff powers on public pages all ask here. */
import { HTTPException } from 'hono/http-exception';
import type { MiddlewareHandler } from 'hono';
import type { C, Env } from './context.ts';
import { all } from './db.ts';
import { href } from './i18n.ts';

export const STAFF_ROLES = ['super', 'admin', 'business', 'product', 'delivery', 'finance', 'marketing', 'support'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const isStaffRole = (x: string): x is StaffRole => (STAFF_ROLES as readonly string[]).includes(x);

export type Perm =
  | 'dash.view'
  | 'orders.view' | 'orders.pay' | 'orders.manage' | 'orders.delete' | 'orders.export'
  | 'items.view' | 'items.edit'
  | 'reviews.view' | 'reviews.edit'
  | 'growth.view' | 'growth.edit'
  | 'brand.view' | 'brand.edit'
  | 'delivery.view' | 'delivery.edit'
  | 'users.view' | 'users.edit'
  | 'banks.view' | 'banks.edit'
  | 'settings.view' | 'settings.edit' | 'money' | 'integrations'
  | 'merchants.view' | 'merchants.manage' | 'payouts.view' | 'payouts.manage' | 'orders.refund'
  | 'audit.view' | 'team.manage' | 'tools';

/** Super admin holds every permission, including any added later. */
const GRANTS: Record<Exclude<StaffRole, 'super'>, Perm[]> = {
  admin: ['dash.view', 'orders.view', 'orders.pay', 'orders.manage', 'orders.export', 'items.view', 'items.edit', 'reviews.view', 'reviews.edit', 'growth.view', 'growth.edit', 'brand.view', 'brand.edit', 'delivery.view', 'delivery.edit', 'users.view', 'users.edit', 'merchants.view', 'merchants.manage', 'settings.view', 'settings.edit', 'audit.view', 'tools'],
  business: ['dash.view', 'orders.view', 'orders.export', 'items.view', 'reviews.view', 'growth.view', 'brand.view', 'delivery.view', 'users.view', 'merchants.view', 'merchants.manage', 'payouts.view', 'audit.view'],
  product: ['dash.view', 'items.view', 'items.edit', 'reviews.view', 'reviews.edit', 'tools'],
  delivery: ['dash.view', 'orders.view', 'orders.manage', 'delivery.view', 'delivery.edit'],
  finance: ['dash.view', 'orders.view', 'orders.pay', 'orders.refund', 'orders.export', 'users.view', 'banks.view', 'merchants.view', 'payouts.view', 'payouts.manage', 'audit.view'],
  marketing: ['dash.view', 'items.view', 'growth.view', 'growth.edit', 'brand.view', 'brand.edit', 'tools'],
  support: ['dash.view', 'orders.view', 'orders.manage', 'items.view', 'reviews.view', 'delivery.view', 'users.view'],
};

export type Access = { roles: StaffRole[]; all: boolean; perms: Set<Perm> };
export const NO_ACCESS: Access = { roles: [], all: false, perms: new Set() };

export function accessOf(roles: StaffRole[]): Access {
  if (roles.includes('super')) return { roles, all: true, perms: new Set() };
  return { roles, all: false, perms: new Set(roles.flatMap((r) => (r === 'super' ? [] : GRANTS[r]))) };
}
export async function loadAccess(userId: number): Promise<Access> {
  const rows = await all<{ role: string }>('SELECT role FROM staff_roles WHERE user_id = ?', userId);
  return accessOf(rows.map((r) => r.role).filter(isStaffRole));
}

/** Any of the given permissions. Customers never have any. */
export const can = (c: C, ...perms: Perm[]) => {
  if (!c.get('user')) return false;
  const a = c.get('access');
  return a.all || perms.some((p) => a.perms.has(p));
};
export const isSuper = (c: C) => !!c.get('user') && c.get('access').all;

/** Every admin route and what it needs (any one of the list). A route that is not here is for super admins only. */
type Rule = { m: 'GET' | 'POST'; re: RegExp; any: Perm[] | 'staff' };
const R = (m: Rule['m'], path: string, any: Rule['any']): Rule => ({ m, re: new RegExp(`^${path}$`), any });
const ID = '\\d+', PID = '[^/]+';
const RULES: Rule[] = [
  R('GET', '/owner/live', 'staff'),
  R('GET', '/owner/dashboard', ['dash.view']),
  R('GET', '/owner', ['orders.view']),
  R('GET', '/owner/orders/export\\.csv', ['orders.export']),
  R('POST', `/owner/orders/${PID}`, ['orders.pay', 'orders.manage']), // the handler checks which move it is
  R('POST', `/owner/orders/${PID}/delivery`, ['orders.manage']),
  R('POST', `/owner/orders/${PID}/check`, ['orders.pay']),
  R('POST', `/owner/orders/${PID}/refuse`, ['orders.pay']),
  R('GET', `/owner/orders/${PID}/proof`, ['orders.pay']),
  R('GET', `/owner/orders/${PID}/delivery-photo`, ['orders.view']),
  R('POST', `/owner/orders/${PID}/delete`, ['orders.delete']),
  R('POST', `/owner/orders/${PID}/refund`, ['orders.refund']),
  R('GET', '/owner/items', ['items.view']),
  R('GET', '/owner/items/new', ['items.edit']),
  R('POST', '/owner/items/new', ['items.edit']),
  R('POST', '/owner/items/demo/(hide|delete)', ['items.edit']),
  R('GET', `/owner/items/${PID}`, ['items.view']),
  R('POST', `/owner/items/${PID}`, ['items.edit']),
  R('POST', `/owner/items/${PID}/(hide|show|delete|review)`, ['items.edit']),
  R('GET', '/owner/categories', ['items.view']),
  R('POST', `/owner/categories(/${ID}/(edit|toggle|delete))?`, ['items.edit']),
  R('GET', '/owner/compressor', ['tools']),
  R('GET', '/owner/reviews', ['reviews.view']),
  R('GET', '/owner/banks', ['banks.view']),
  R('POST', `/owner/banks(/${ID}/(edit|toggle|auto|delete))?`, ['banks.edit']),
  R('GET', '/owner/rewards', ['growth.view']),
  R('POST', `/owner/rewards/(config|promo|task)(/${ID}/(edit|toggle|delete))?`, ['growth.edit']),
  R('GET', '/owner/ads', ['growth.view']),
  R('POST', `/owner/ads(/${ID}/(edit|toggle|delete))?`, ['growth.edit']),
  R('GET', '/owner/brand', ['brand.view', 'delivery.view']),
  R('POST', `/owner/brand/zone(/${ID}/(edit|delete))?`, ['delivery.edit']),
  R('POST', '/owner/brand(/reset-logo|/banner|/content|/content/reset)?', ['brand.edit']),
  R('POST', `/owner/brand/hero(/seed|/${ID}/(toggle|edit|delete))?`, ['brand.edit']),
  R('GET', '/owner/users', ['users.view']),
  R('POST', `/owner/users/${ID}/(status|coins|delete)`, ['users.edit']),
  R('GET', '/owner/merchants', ['merchants.view']),
  R('POST', `/owner/merchants/${ID}/(approve|reject|suspend|reinstate|commission)`, ['merchants.manage']),
  R('GET', '/owner/payouts', ['payouts.view']),
  R('POST', `/owner/payouts/${ID}`, ['payouts.manage']),
  R('POST', `/owner/payouts/riders/${ID}`, ['payouts.manage']),
  R('GET', '/owner/dispatch', ['delivery.view']),
  R('POST', `/owner/dispatch/${PID}/(assign|unassign)`, ['delivery.edit']),
  R('GET', '/owner/riders', ['delivery.view']),
  R('POST', `/owner/riders(/add|/promote|/pickup|/vehicles|/vehicles/${ID}|/${ID}/(pause|activate|remove|share))`, ['delivery.edit']),
  R('GET', '/owner/team', ['team.manage']),
  R('POST', `/owner/team(/add|/promote|/${ID}/(roles|remove))`, ['team.manage']),
  R('GET', '/owner/audit', ['audit.view']),
  R('GET', '/owner/settings', ['settings.view']),
  R('POST', '/owner/settings', ['settings.edit']),
  R('POST', '/owner/money', ['money']),
  R('POST', '/owner/(telegram|whatsapp|email)(/off)?', ['integrations']),
];

const ruleFor = (method: string, path: string) => RULES.find((r) => r.m === (method === 'HEAD' ? 'GET' : method) && r.re.test(path));
/** Path without the language prefix and without a trailing slash. */
const bare = (path: string) => (path.replace(/^\/am(?=\/|$)/, '') || '/').replace(/(.)\/+$/, '$1');
export function allowed(c: C, method: string, path: string): boolean {
  if (!c.get('user')) return false;
  const a = c.get('access');
  if (!a.roles.length) return false;
  const rule = ruleFor(method, bare(path));
  if (!rule) return a.all; // not listed: super admins only
  return rule.any === 'staff' || a.all || rule.any.some((p) => a.perms.has(p));
}
/** For menus: may this person open the page? */
export const canOpen = (c: C, path: string) => allowed(c, 'GET', path);

/** Pages people land on first, in order; the first one they may open wins. */
const LANDINGS = ['/owner/dashboard', '/owner', '/owner/dispatch', '/owner/items', '/owner/merchants', '/owner/rewards', '/owner/brand', '/owner/users', '/owner/team'];
export const landingFor = (c: C) => LANDINGS.find((p) => canOpen(c, p));

/** Runs after needUser on every /owner route. Anything not allowed looks like a page that does not exist. */
export const guard: MiddlewareHandler<Env> = async (c, next) => {
  if (allowed(c, c.req.method, c.req.path)) return next();
  // The orders list is the default landing page; send people who cannot see orders to a page they can.
  const land = c.req.method === 'GET' && bare(c.req.path) === '/owner' ? landingFor(c) : undefined;
  if (land) return c.redirect(href(c.get('lang'), land), 303);
  throw new HTTPException(404);
};

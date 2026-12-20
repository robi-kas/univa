/** Sends order messages through WhatsApp's official Cloud API. The token is a secret: it is never logged and never shown on a page. */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { config } from './config.ts';

export type WaLink = { id: string; token: string; template: string; lang: string; number: string; since: number };
const file = `${config.dataDir}/whatsapp.json`, API = process.env.WHATSAPP_API ?? 'https://graph.facebook.com/v23.0';
export function readWa(): WaLink | null { try { return JSON.parse(readFileSync(file, 'utf8')) as WaLink; } catch { return null; } }
export const dropWa = () => rmSync(file, { force: true });
export const saveWa = (l: WaLink) => { dropWa(); writeFileSync(file, JSON.stringify(l), { mode: 0o600 }); };

export class WaError extends Error {
  /** true: this one person cannot be reached. false: the connection itself has a problem, so try later. */
  person: boolean; wait: number;
  constructor(message: string, person: boolean, wait = 600) { super(message); this.person = person; this.wait = wait; }
}
async function call<T>(token: string, path: string, body?: object): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${API}/${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(15_000) });
  } catch { throw new WaError('WhatsApp could not be reached', false, 30); }
  const j = (await r.json().catch(() => ({}))) as T & { error?: { code?: number; message?: string } };
  if (r.ok && !j.error) return j;
  const code = j.error?.code ?? 0, busy = r.status >= 500 || r.status === 429 || [4, 80007, 130429, 131048, 131056].includes(code);
  // 190, 10, 200-299: token or rights. 131031, 131042, 133xxx: account. 132xxx: the message template. Those are ours to fix, not the customer's.
  const ours = busy || r.status === 401 || r.status === 403 || [10, 190, 131031, 131042].includes(code) || (code >= 200 && code < 300) || (code >= 132000 && code < 134000);
  throw new WaError(`WhatsApp said ${code || r.status}: ${String(j.error?.message ?? '').slice(0, 120)}`, !ours, busy ? 60 : 600);
}
export const waNumber = (id: string, token: string) => call<{ display_phone_number?: string }>(token, `${id}?fields=display_phone_number`);
/** WhatsApp lets a shop write first only with a template it has approved. Values may not contain line breaks. */
export const TEMPLATE = 'UNIVA order {{1}}\nStatus: {{2}}\nItems: {{3}}\nTotal: {{4}}\nDelivery: {{5}}\nSee your order: {{6}}\nThank you for shopping with us.';
export const sendWa = (l: WaLink, to: string, values: string[]) => call(l.token, `${l.id}/messages`, {
  messaging_product: 'whatsapp', to: to.replace(/\D/g, ''), type: 'template',
  template: { name: l.template, language: { code: l.lang }, components: [{ type: 'body', parameters: values.map((v) => ({ type: 'text', text: v.replace(/\s+/g, ' ').trim().slice(0, 300) || '-' })) }] },
});

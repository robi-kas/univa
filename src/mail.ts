/** Email to customers who could not be reached on Telegram or WhatsApp. The password is a secret: it is never logged and never shown on a page. */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createTransport } from 'nodemailer';
import { config } from './config.ts';

export type MailLink = { host: string; port: number; user: string; pass: string; since: number };
const file = `${config.dataDir}/email.json`, plain = !config.prod && process.env.MAIL_PLAIN === '1'; // tests only
export function readMail(): MailLink | null { try { return JSON.parse(readFileSync(file, 'utf8')) as MailLink; } catch { return null; } }
export const dropMail = () => rmSync(file, { force: true });
export const saveMail = (l: MailLink) => { dropMail(); writeFileSync(file, JSON.stringify(l), { mode: 0o600 }); };

export class MailError extends Error {
  /** true: this address does not work. false: our own mail account has a problem, so try later. */
  person: boolean;
  constructor(message: string, person: boolean) { super(message); this.person = person; }
}
const transport = (l: MailLink) => createTransport({
  host: l.host, port: l.port, secure: !plain && l.port === 465, requireTLS: !plain, ignoreTLS: plain, auth: { user: l.user, pass: l.pass },
  connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000, disableFileAccess: true, disableUrlAccess: true,
});
/** Only the codes are passed on. A server's own words may repeat the address. */
const why = (e: unknown) => { const x = e as { code?: string; responseCode?: number }; return new MailError(`${x.code ?? 'error'}${x.responseCode ? ` ${x.responseCode}` : ''}`, x.code === 'EENVELOPE' && (x.responseCode ?? 0) >= 500); };
export const checkMail = (l: MailLink) => transport(l).verify().catch((e) => { throw why(e); });
export const sendMail = (l: MailLink, to: string, subject: string, text: string, html: string) =>
  transport(l).sendMail({ from: { name: config.name, address: l.user }, to: { name: '', address: to }, subject, text, html, headers: { 'Auto-Submitted': 'auto-generated' } }).catch((e) => { throw why(e); });

/** One plain address. No lists, names or line breaks, so nobody can add receivers. */
export const emailAddress = (s: string) => { const x = s.trim(); return x.length <= 120 && /^[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,24}$/.test(x) && !x.includes('..') ? x : null; };

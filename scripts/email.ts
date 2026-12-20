/** Connects an email account, so customers who cannot be reached on Telegram or WhatsApp get their order by email. */
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { MailError, checkMail, dropMail, emailAddress, readMail, saveMail, sendMail } from '../src/mail.ts';

const [cmd, arg, hostArg, portArg] = process.argv.slice(2);
const fail = (m: string): never => { console.error(m); process.exit(1); };
const why = (e: unknown) => fail(`Not accepted (${e instanceof MailError ? e.message : 'unknown error'}). For Gmail, use an app password, not your normal password.`);
if (cmd === 'off') { dropMail(); console.log('Email is off.'); process.exit(0); }
const address = emailAddress(arg ?? '') ?? fail('Usage: npm run email -- connect you@gmail.com [smtp server] [port] | test someone@example.com | off');
if (cmd === 'test') {
  await sendMail(readMail() ?? fail('Not connected yet. Run: npm run email -- connect you@gmail.com'), address, 'Test from your UNIVA shop', 'It works.', '<p>It works.</p>').catch(why);
  console.log('Sent. Look in that inbox, and in spam.');
  process.exit(0);
}
if (cmd !== 'connect') fail('Use connect, test or off.');
const known: Record<string, string> = { 'gmail.com': 'smtp.gmail.com', 'yahoo.com': 'smtp.mail.yahoo.com' }, host = hostArg ?? known[address.split('@')[1]!.toLowerCase()] ?? fail('Add your mail server, for example: npm run email -- connect shop@mydomain.com mail.mydomain.com 465'), port = Number(portArg ?? 465);
if (!/^[a-z0-9.-]{3,100}$/i.test(host) || ![465, 587].includes(port)) fail('The port must be 465 or 587.');
if (host === 'smtp.gmail.com') console.log('Gmail needs an app password: turn on 2-Step Verification, then make one at myaccount.google.com/apppasswords');
process.stdout.write('Paste the password here (it stays hidden), then press Enter: ');
const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: !!process.stdin.isTTY });
const typed = await rl.question('');
rl.close();
console.log('');
const l = { host, port, user: address, pass: host === 'smtp.gmail.com' ? typed.replace(/\s/g, '') : typed.trim(), since: Date.now() };
if (!l.pass) fail('No password given.');
await checkMail(l).catch(why);
saveMail(l);
console.log('Connected. You do not need to restart the site. Now try: npm run email -- test you@example.com');
process.exit(0);

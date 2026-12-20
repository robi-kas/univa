/** Connects the shop to WhatsApp's official Cloud API, so customers who chose WhatsApp get their order by themselves. */
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { phoneNumber } from '../src/auth.ts';
import { TEMPLATE, WaError, dropWa, readWa, saveWa, sendWa, waNumber } from '../src/whatsapp.ts';

const [cmd, arg, template = 'univa_order', lang = 'en'] = process.argv.slice(2);
const fail = (m: string): never => { console.error(m); process.exit(1); };
const why = (e: unknown) => fail(e instanceof WaError ? e.message : 'Something went wrong.');
if (cmd === 'off') { dropWa(); console.log('WhatsApp messages are off.'); process.exit(0); }
if (cmd === 'test') {
  const l = readWa() ?? fail('Not connected yet. Run: npm run whatsapp -- connect PHONE_NUMBER_ID'), to = phoneNumber(arg ?? '') ?? fail('Usage: npm run whatsapp -- test 09XXXXXXXX');
  await sendWa(l, to, ['0', 'Test', 'Test from your shop', 'ETB 0', '-', 'https://example.com']).catch(why);
  console.log('WhatsApp accepted the test message. Check that phone.');
  process.exit(0);
}
if (cmd !== 'connect' || !/^\d{6,20}$/.test(arg ?? '') || !/^[a-z0-9_]{1,100}$/.test(template) || !/^[a-z]{2}(_[A-Z]{2})?$/.test(lang)) fail(`Usage: npm run whatsapp -- connect PHONE_NUMBER_ID [template] [language] | test 09XXXXXXXX | off

Before connecting, in Meta for Developers (WhatsApp) create a message template:
  name: univa_order   category: Utility   language: English (en)
  body:
${TEMPLATE}`);
process.stdout.write('Paste the permanent access token (it stays hidden), then press Enter: ');
const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: !!process.stdin.isTTY });
const token = (await rl.question('')).trim();
rl.close();
console.log('');
if (!/^[\w-]{40,600}$/.test(token)) fail('That does not look like an access token.');
const n = await waNumber(arg!, token).catch(why);
saveWa({ id: arg!, token, template, lang, number: n!.display_phone_number ?? '', since: Date.now() });
console.log(`Connected ${n!.display_phone_number ?? ''}. You do not need to restart the site. Now try: npm run whatsapp -- test 09XXXXXXXX`);
process.exit(0);

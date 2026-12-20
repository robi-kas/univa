/** Connects the shop to a Telegram bot, so every new order sends you a message. */
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { randomId } from '../src/auth.ts';
import { TelegramError, dropLink, readLink, saveLink, telegram } from '../src/notify.ts';

const cmd = process.argv[2];
const fail = (m: string): never => { console.error(m); process.exit(1); };
if (cmd === 'off') { dropLink(); console.log('Order messages are off.'); process.exit(0); }
if (cmd === 'test') {
  const l = readLink() ?? fail('Not connected yet. Run: npm run telegram -- connect');
  await telegram(l.token, 'sendMessage', { chat_id: l.chat, text: 'Test from your UNIVA shop.' }).catch((e: Error) => fail(e.message));
  console.log('Test message sent.');
  process.exit(0);
}
if (cmd !== 'connect') fail('Usage: npm run telegram -- connect|test|off');

if (readLink()) { dropLink(); console.log('The earlier connection was removed.'); }
console.log('In Telegram, open @BotFather, send /newbot and follow the steps. It gives you a token.');
process.stdout.write('Paste the token here (it stays hidden), then press Enter: ');
const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: !!process.stdin.isTTY });
const token = (await rl.question('')).trim();
rl.close();
console.log('');
if (!/^\d{5,15}:[\w-]{30,80}$/.test(token)) fail('That does not look like a bot token.');
try {
  const bot = await telegram<{ username: string }>(token, 'getMe');
  // Anyone can find a bot and write to it. Only the person holding this one-time code becomes the receiver.
  const code = randomId(20);
  console.log(`\nOpen this link on the phone that should get the messages, and press Start (10 minutes):\n\n  https://t.me/${bot.username}?start=${code}\n`);
  type Update = { update_id: number; message?: { text?: string; chat: { id: number; type: string } } };
  const end = Date.now() + 600_000;
  let offset = 0, chat: number | undefined;
  while (chat === undefined && Date.now() < end) {
    for (const x of await telegram<Update[]>(token, 'getUpdates', { offset, timeout: 20, allowed_updates: ['message'] }, 35).catch(async (e: TelegramError) => {
      if (e.status !== 409) throw e; // the running site lets go of the bot within half a minute
      await new Promise((r) => setTimeout(r, 3000));
      return [] as Update[];
    })) {
      offset = x.update_id + 1;
      if (x.message?.text === `/start ${code}` && x.message.chat.type === 'private') chat = x.message.chat.id;
    }
  }
  if (chat === undefined) fail('Nobody pressed Start in time. Run this again.');
  await telegram(token, 'sendMessage', { chat_id: chat, text: 'Connected. New UNIVA orders will show up here.\nተገናኝቷል። አዲስ ትዕዛዞች እዚህ ይመጣሉ።' });
  saveLink({ token, chat: chat!, bot: bot.username, since: Date.now() });
  console.log('Connected. You do not need to restart the site.');
} catch (e) { fail(e instanceof TelegramError ? e.message : 'Something went wrong.'); }
process.exit(0);

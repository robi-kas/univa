/** Accounts for the people who run the shop. There is no web page that can make one. `password` and `remove` also work for customers. */
import { createInterface } from 'node:readline/promises';
import { endSessions, hashPassword, phoneNumber, weakPassword } from '../src/auth.ts';
import { all, one, run } from '../src/db.ts';

const fail = (m: string): never => { console.error(m); process.exit(1); };
const [cmd, who = ''] = process.argv.slice(2);
if (cmd === 'list') {
  for (const u of await all<{ name: string; phone: string }>("SELECT name, phone FROM users WHERE role = 'staff'")) console.log(`${u.phone}  ${u.name}`);
  process.exit(0);
}
if (!['create', 'password', 'remove'].includes(cmd ?? '')) fail('Usage: npm run admin -- create|password|remove <phone>, or list');
const phone = phoneNumber(who) ?? fail('Give an Ethiopian mobile number.');
const user = await one<{ id: number; name: string; role: string }>('SELECT id, name, role FROM users WHERE phone = ?', phone);
if (cmd === 'remove') {
  if (!user) fail('No account with that phone.');
  await run('DELETE FROM users WHERE id = ?', user!.id);
  console.log('Account removed.');
  process.exit(0);
}
if (cmd === 'create' && user) fail(user.role === 'staff' ? 'That phone already has an account.' : 'That phone belongs to a customer account. Use another number, or remove that account first.');
if (cmd === 'password' && !user) fail('No account with that phone.');
const rl = createInterface({ input: process.stdin, output: process.stdout }), lines = rl[Symbol.asyncIterator]();
const ask = async (q: string) => { process.stdout.write(q); return ((await lines.next()).value ?? '') as string; };
const name = user?.name ?? ((await ask('Name: ')).trim().slice(0, 50) || 'Owner');
const pw = await ask('Password (shown while you type): ');
if (weakPassword(pw, [name, phone.slice(4)])) fail('Use at least 10 characters that are hard to guess.');
const hash = await hashPassword(pw);
if (user) { await run('UPDATE users SET password = ? WHERE id = ?', hash, user.id); await endSessions(user.id); }
else {
  // Made on the command line by whoever runs the server: a super admin, who can then hand out other roles in /owner/team.
  const made = await one<{ id: number }>("INSERT INTO users (role, name, phone, password, created_at) VALUES ('staff',?,?,?,?) RETURNING id", name, phone, hash, Date.now());
  await run("INSERT INTO staff_roles (user_id, role, granted_at) VALUES (?, 'super', ?) ON CONFLICT DO NOTHING", made!.id, Date.now());
}
console.log(user ? 'Password changed. Everyone signed in to it is signed out.' : 'Account created. Sign in at /sign-in');
process.exit(0);

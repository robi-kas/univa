# Medeb architecture

Medeb is the website of one clothing store, in English and Amharic. It began as a marketplace; since 2026-12-18 only the shop sells.

    browser -> (TLS proxy) -> Hono app -> PostgreSQL (compose.yaml)
                                      \-> photos (data/photos, re-encoded WebP)

One Node process, server-rendered HTML, runtime packages hono, @hono/node-server, sharp, pg, nodemailer and parse5. Every flow works without JavaScript.

| File | Job |
|---|---|
| `src/app.ts`, `src/server.ts` | Middleware order, errors, start |
| `src/security.ts`, `src/auth.ts` | Headers, origin check, limits; staff passwords and sessions |
| `src/db.ts` | Schema and connection |
| `src/catalog.ts` | Categories, sizes, conditions |
| `src/shop.ts` | Items, stock, search, shop settings |
| `src/bag.ts`, `src/orders.ts` | Bag and saved cookies; placing and moving orders |
| `src/notify.ts` | Telegram message for new orders, retried until accepted |
| `src/photos.ts` | Photo checking, re-encoding, storage |
| `src/routes/public.ts`, `src/routes/account.ts`, `src/routes/owner.ts` | Customer pages; sign-up, sign-in, news, account; shop tools |
| `src/i18n.ts`, `src/views/` | Text in both languages; templates (escaped by default) |

URLs: `/`, `/shop`, `/shop/:category`, `/item/:slug-:id`, `/bag`, `/saved`, `/order/:key`, `/owner/...`, and the same under `/am`.

## Orders and stock
`new -> confirmed -> done`, or `cancelled` from the first two. Every order is paid with telebirr first; without a telebirr number
in Settings the site takes no orders. Cancelling puts the pieces back.

The pieces are taken when the order is made and held for 60 minutes (`held`, `hold_until`). Without proof
they go back on sale; the customer can hold them again if they are still there. Sending proof keeps them until the shop decides. Money that arrives
after the hold is never turned away: the proof is stored and the shop sees that the pieces are not held. Unpaid orders close after two days.

## Threat model
| # | Threat | Decision |
|---|---|---|
| 1 | Taking over the shop account | Signing up always makes a customer (`role` is never read from a request); staff only from the command line; scrypt; limits per address and per account; password change ends all sessions |
| 2 | Reaching shop tools | One guard on `/owner` and everything below it. `c.get('user')` is set for staff only; customers are `c.get('account')` and get 404 |
| 3 | CSRF | SameSite=Lax plus an origin check on every non-GET |
| 4 | Customer changes prices or stock | The bag cookie holds item codes only; price and stock are read again inside the order transaction |
| 5 | Same order twice, or two confirms at once | Unique form key; status is part of the UPDATE; stock cannot go below zero |
| 6 | Reading other people's orders | 22-character random address; the page shows no phone, address, name or note; no-store, referrer only within the site |
| 7 | Fake orders | An account is needed; limit per address, three open orders per account, pieces held for 60 minutes only |
| 8 | Stored XSS through orders or items | Escaping templates, CSP without inline script or style, JSON-LD escaped |
| 9 | SQL or search syntax injection | Bound parameters, fixed sort list, quoted search words |
| 10 | Bad uploads, GPS data in photos | Decode and re-encode with a pixel cap; metadata dropped |
| 11 | Memory or CPU exhaustion | Body limits, bounded hashing and image queues |
| 12 | Spoofed X-Forwarded-For | Ignored unless TRUST_PROXY is set, then only the last hop |
| 13 | Order messages leak or go to a stranger | No personal details in the message; the receiver must hold a one-time code; token in a 0600 file, never logged or shown |
| 14 | Fake payment proof | Only telebirr's own receipt confirms an order (`src/telebirr.ts`): completed, right amount, receiver number and name, paid after the order was made. A number pays once, for ever (`used_txns`, taken in the same transaction as the confirmation). Everything else waits for the shop |
| 15 | Somebody changes where money is sent | Own form that needs the password, with limited guesses |
| 16 | Payment screenshots leak | Separate 0700 folder, re-encoded, only behind the staff sign-in, never cached, deleted with the order |
| 17 | Upload abuse without an account | Only for an existing unpaid order, checked before the body is read; one file, size and rate limits |
| 18 | Holding all stock without paying | 10 holds an hour per address, three waiting orders per account, 60 minutes |
| 19 | Reading another customer's order through the bot | Needs the secret order address; the first chat is linked and cannot be replaced |

### Accepted for now
- Customer phone numbers are not checked by SMS, so somebody can sign up with a number that is not theirs. For that reason old orders are never attached to an account by phone number. Signing up also tells whether a number already has an account. The shop confirms only after finding the payment.
- Eight wrong passwords lock sign-in for that phone for 15 minutes, so someone could keep the owner out on purpose.
- Someone with many addresses and phone numbers can still hold pieces for an hour, or longer with false proof. Cancel such orders.
- Telegram learns what was ordered and for how much.
- Every staff account can do everything. Limits live in memory and reset on restart.
- Editing an item overwrites its stock numbers, so a confirm made while the form is open can be undone by saving it.

## Look and glass

The look was made with the `/design-mom` skill: the shop as a window. White ground, plum-black text, one oxblood colour for actions, upright 4:5 photos, Familjen Grotesk for headings. `scripts/art.ts` makes the hero, icon and share pictures.

Real glass is drawn in two places only, the home pane and the bar that appears when pieces are selected. `public/app.js` loads `public/glass.js` (50 KB compressed) only on screens from 860 px wide, with a real graphics chip, and without data saver, reduced motion or raised contrast. Everyone else gets a plain white pane, and the page works without any script.

The glass kit adds one `<style>` element. The content security policy allows exactly that text by its SHA-256 hash (`src/glass-hash.ts`, written by `npm run glass`), so `style-src` still has no `unsafe-inline`.

Small photos are 480 x 600 (`<id>-p.webp`). `node scripts/recrop.ts` makes them for photos added before this change.

## Checking payments

`src/verify.ts` is a queue in the database (`check_state`, `check_at`), one call at a time, so a restart loses nothing. "telebirr did not answer" and "unknown number" are asked again on a growing delay; a wrong amount, receiver, name or date waits for a person. telebirr hides the middle of the receiver's number, so the last four digits and the name must both fit. The telebirr part comes from the owner's et-verify project.

Left over: a person who learns somebody else's fresh transaction number and sends it first, for an order of the same or a lower amount, would be confirmed. The real payer then shows up under Pending payments as "already used".

## Live pages and messages

Pages ask `/live/shop`, `/live/order/<key>` or `/owner/live` for a short mark (a hash, `src/live.ts`). When it changes, the script fetches the page again and replaces the elements marked `data-part`, unless a form there is being filled in. Without scripts pages work as before.

`tellCustomers` in `src/notify.ts` tries the customer's chat first, then email. A refusal by the person's account moves on at once; a fault on our side waits, and email takes over after ten minutes. `told` records the way that worked. Because anybody can type an address, the delivery address is repeated in messages only once the order is confirmed, and one email address gets at most 12 emails a day. The password is in `data/email.json` (mode 600).

## Database and accounts

`src/db.ts` holds the schema and four helpers (`all`, `one`, `run`, `tx`). The site signs in to PostgreSQL as `medeb`, which owns one database and is not an administrator. Transactions take one advisory lock and so run one after another: fine for one shop, and two customers cannot take the same last piece. Tests make and drop their own database beside the real one.

Search uses a `tsvector` filled by our own word splitter (`itemWords`), because PostgreSQL's does not know Amharic punctuation. Anything that writes `title` or `description` must write `words` too.

Connecting Telegram: the account page shows a random code in a `t.me` link. Pressing Start sends it to the bot, which stores the chat on the account and on its open orders, then deletes the code. Password links go only to that chat, are stored hashed, last 30 minutes, work once and never exist for staff.

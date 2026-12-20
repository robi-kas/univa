# Medeb (መደብ)

The website of one clothing store in Addis Ababa, in English and Amharic. Customers make an account, choose Telegram or WhatsApp for news about their orders, then pay to the shop's telebirr number and send proof on the site. Until that number is in Settings, nobody can order. Design notes and the threat model are in `docs/`.

## Run it here
    npm install
    npm run db        # PostgreSQL in Docker, only reachable from this computer
    npm run seed      # optional samples, clearly marked
    npm start         # http://localhost:4600

`npm test` runs the security tests. `npm run check` checks types. Node 24 or newer.

## Run the shop
    npm run admin -- create 0911234567

Then sign in at `/sign-in`, the same page customers use; staff land on the Orders page. Accounts made on the site are always customers and cannot open the shop tools.

- **Orders**: new orders wait here. Call the customer, then press Confirm. Confirming takes the pieces out of stock; cancelling puts them back.
- **Items**: add, edit, hide or delete clothes, with the number you have in each size.
- **Settings**: shop phone, Telegram, address and opening hours, shown to customers.

**telebirr:** put the number and account name under Settings (it asks for your password). Customers then have 60 minutes to pay, and send the transaction number and a screenshot. The site then asks telebirr for that receipt (`transactioninfo.ethiotelecom.et/receipt/<number>`). If it is completed, for the right amount, to your number and name, made after the order and never used before, the order is confirmed by itself and the customer is told. Anything else goes to **Orders > Pending payments** with the reason; look in your own telebirr messages before you confirm one by hand. The name in Settings must be the one telebirr shows. The site has to run on a computer in Ethiopia, because telebirr's receipt page may not answer to foreign addresses. "Payment not found" asks the customer to send it again. Refunds are made by you, in telebirr.

**Customer accounts:** 1. name, phone and password, 2. Telegram or WhatsApp for news (and an email if they like), 3. order and pay. With the bot connected, step 2 shows "Connect Telegram"; after pressing Start once, every order and change arrives there. Without the bot they are only asked for their username.

**A customer lost the password:** with Telegram connected they help themselves ("Forgot your password?"). Otherwise run `npm run admin -- password 09...` and tell them the new one. Make sure it is really them.

**Customer messages:** For WhatsApp, and for Telegram without the bot, the Orders page opens a chat with the message written; you press send.

**Who is told, and how:** every change of an order (pending, confirmed, delivery day, completed, cancelled) goes to the customer's Telegram or WhatsApp. If that is not connected or refuses, it goes to their email, if they gave one. A confirmed order carries the delivery address and day, or the shop's address and hours for pickup. The Orders page says how each customer was told, or "has not been told yet".

**Email:** `npm run email -- connect you@gmail.com` (Gmail needs an app password), then `npm run email -- test someone@example.com`.

**Delivery day:** "Days until delivery" in Settings fills it in by itself when an order is confirmed. On a confirmed order you can change the day and time; the customer is told again.

**Open pages update themselves** every few seconds: orders for you and the customer, stock on the shop pages.

**Automatic WhatsApp:** needs Meta's official WhatsApp Cloud API: a Meta business account, a phone number for it, and an approved message template. `npm run whatsapp` prints the template to create; `npm run whatsapp -- connect PHONE_NUMBER_ID` then asks for the access token. Meta charges per message. Until it is connected, you press "Send order on WhatsApp" yourself.

**Order messages:** `npm run telegram -- connect` links a Telegram bot, and every new order then sends you a message. `test` sends a trial, `off` stops it.
The message holds the pieces and the total, not the customer's name, phone or address. The bot token is kept in `telegram.json` in the data folder: treat it like a password.

`npm run admin` also has `password`, `remove` and `list`. The first two also work for customers.

## Database
PostgreSQL 17 (`compose.yaml`), started by `npm run db`. It starts again with the computer. The passwords are in `data/db.env`: keep that file private and do not lose it.

**Backup:** `npm run db -- backup` writes `data/backups/medeb-<time>.dump`. Copying the `data` folder alone does not save the orders any more. Keep a copy of the dump, `data/photos` and `data/proofs` on another disk. To put one back, with the site stopped: `docker compose exec -T db pg_restore -U postgres -d medeb --clean --if-exists < data/backups/FILE.dump`

`scripts/import-sqlite.ts` moved the shop from the earlier database file (`data/shop.db`) on 2026-12-19.

## Going live
Set these, and put it behind HTTPS (Caddy, nginx or a host that does it for you):

| Setting | Meaning |
|---|---|
| `NODE_ENV=production` | Required |
| `SITE_ORIGIN=https://your-domain` | Required. Cookies, the origin check, canonical links and the sitemap use it |
| `TRUST_PROXY=1` | Only when one proxy of yours sits in front and adds to `X-Forwarded-For` |
| `DATABASE_URL` | Required with Docker or another database server: `postgres://user:password@host:5432/medeb` |
| `DATA_DIR` | Photos, payment screenshots and connections. Back this folder up, and the database too |

With Docker: `docker build -t medeb .` then run it with a volume on `/data` and the settings above.
Samples: `node scripts/seed.ts --remove` takes them out. Seeding is refused in production.

## Before a public launch
- Have the terms and privacy pages read by a lawyer, and the Amharic by a second reader.
- Connect Telegram for new orders, or check the Orders page often.
- Put in the shop phone and address under Settings, and check the delivery, payment and exchange wording.
- Check that the name is free as a domain and a trademark.

Fonts: Familjen Grotesk, Geist and Noto Sans Ethiopic, SIL Open Font License (texts in `public/fonts`).

Glass panes: Liquid Glass UI by bilalgursen (MIT, unchanged copy in `glass/liquid-glass`), with Preact (MIT). After changing anything in `glass/`, run `npm run glass`.

Photos: the home page photo (`scripts/hero.jpg`) and the sample photos (`scripts/sample-photos`) come from Unsplash (the first five were chosen in the `security-test-review-medeb` design). Replace them with your own before launch if you want local pictures.

## Production Checklist & Automated Daily Backups

1. Set `NODE_ENV=production` and `SITE_ORIGIN=https://yourdomain.com` (enables `__Host-sid`, `Secure` cookies, and `HSTS`).
2. Change the initial staff password at `/account/security`.
3. Schedule daily PostgreSQL backups using `scripts/backup-cron.sh`:
   ```cron
   0 3 * * * /home/its-robi/Documents/gulit/scripts/backup-cron.sh >> /home/its-robi/Documents/gulit/data/backups/cron.log 2>&1
   ```
   The script keeps the newest 14 backup files in `data/backups/`.

# What jiji.com.et does (observed 2026-12-18)

Public pages only, fetched slowly, signed out. Nothing was submitted and no security testing was done on Jiji.
Nothing from Jiji (logo, text, photos, listings, code) is used in Medeb.

## Pages seen
| Page | URL shape | What is on it |
|---|---|---|
| Home | `/`, `/am` | Search with region picker, 17 categories with counts, trending ads |
| Category | `/vehicles`, `/cars` | Breadcrumb, price bands, brand tiles, long filter column, ad grid (24 per page) |
| Make / model | `/cars/suzuki`, `/cars/suzuki-swift-2020` | Landing pages per attribute value |
| Ad | `/<area>/<category>/<title>-<random id>.html` | Photos, price, negotiable, attributes, views, seller card, tips |
| Seller | `/sellerpage-<id>` | Linked from the ad, not opened |
| Help | `/safety-tips.html`, `/faq`, `/rules.html`, `/privacy.html`, `/billing-policy.html` | |

## Flows seen or implied
- Signed out you can browse, search and filter. Making an offer, reporting and posting link to sign-in.
- An ad offers: show contact (number masked until clicked), start chat, make an offer, request a call back, save, mark unavailable, report.
- The FAQ shows that ads are reviewed and can be declined, with a reason (title, price, photos, category).
- Paid visibility: badges such as VIP, DIAMOND, ENTERPRISE, and "Promoted".

## Data model implied by the pages
- Ad: title, price, negotiable, description, photos, region, category, views, posted time, promotion tier, per-category attributes.
- Car attributes: make, model, year, condition, transmission, fuel, body, colour, mileage, registered, features.
- Phone attributes: brand, condition, storage, RAM, colour, exchange possible.
- Seller: name, time on site, reply speed, feedback.

## Technology
Nuxt (Vue) with server rendering behind Cloudflare. CSP with form-action and frame-ancestors, HSTS, nosniff.

## SEO
- Good: readable URLs, canonical tags, Amharic twin at `/am`, titles with price and place.
- Gaps found: no JSON-LD on the home, car category or ad pages fetched; `/sitemap.xml` returns 404; robots.txt names no
  sitemap and advertises an `/llms.txt` that returns 404; the viewport blocks zoom (`maximum-scale=1`).

## Not known
Anything behind sign-in (posting form, chat, billing), ranking rules, moderation tools, real traffic.

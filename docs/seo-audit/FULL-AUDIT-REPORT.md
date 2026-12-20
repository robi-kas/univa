> Written for the earlier marketplace version. The pages changed when Medeb became a clothing store, so run the audit again before using these numbers.

# SEO audit of Medeb, 2026-12-18

Run on the local copy at http://localhost:4600 with sample ads. Type: classifieds marketplace.
Pages: 320 crawled, all answered 200. 138 are open to search engines, which is every address in the sitemap.

**Health score: 90 / 100.** The category scores are judgement, based on the evidence listed. Rankings, indexing, real-user speed
and backlinks cannot be measured until the site is public.

| Area | Weight | Score | Evidence |
|---|---|---|---|
| Technical | 22% | 98 | Canonicals, sitemap and robots agree. Filters, search and thin pages are noindex. English and Amharic link to each other |
| Content | 23% | 78 | Help pages are specific, but there are only sample ads and no named company or address yet |
| On-page | 20% | 94 | No duplicate titles or descriptions. One H1 per page. Titles up to 62 characters |
| Structured data | 10% | 92 | WebSite, Organization, BreadcrumbList; Product with Offer on real ads (confirmed in the test suite, not with Google's tool) |
| Performance | 10% | 97 | Lighthouse mobile, simulated: largest paint 0.8 to 1.0 s on home and ad |
| AI search | 10% | 85 | Plain HTML, question and answer pages, crawlers allowed |
| Images | 5% | 95 | WebP, fixed sizes, lazy loading, alt text |

Lighthouse SEO is 100 on home and category. Sample ads score 66 only because they are kept out of search on purpose.

## Fixed during the audit
- Headings skipped a level on 124 listing pages.
- The category page jumped while loading on phones (layout shift 0.53).
- Category titles were generic. They now say prices and photos.

## Ahead of Jiji on
Jiji's home, car category and ad pages had no JSON-LD, `/sitemap.xml` was missing, and zoom is blocked on phones.
Jiji is far ahead on what matters most: about 900,000 ads and years of links.

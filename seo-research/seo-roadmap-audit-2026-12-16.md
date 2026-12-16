# Spice & Sail — SEO roadmap audit (16 Dec 2026)

Your 26-step roadmap checked against live evidence (GSC/GA4 APIs, live-site
crawl, mobile Chromium measurements, repo tests). Where an item was genuinely
missing, it was fixed today — not just marked.

**Tally: Done 18 · Partial 5 · Pending owner 2 · Blocked by data history 1.**

New evidence pulled for this audit:

- **Technical crawl**: 473 HTML pages, **310 indexable**, 0 broken internal
  links (after today's fix), 0 duplicate titles, 0 duplicate descriptions,
  0 pages without exactly one H1, 0 images without alt text, 1,091 JSON-LD
  blocks all parsing cleanly.
- **Titles**: 310/310 indexable pages carry the brand in `<title>`; all ≤60
  characters (brand-preserving clamp shipped today).
- **Core Web Vitals (mobile Chromium, lab)**: homepage **CLS 1.002 → 0.002**
  and `/hotels/` **CLS 1.002 → 0.002**, measured live before/after; every
  sampled page now CLS 0.002. LCP on the live Tanzania connection is unchanged
  at ~3.3s (home) / ~2.5s (`/hotels/`) because TLS + first-byte to the edge
  costs ~1.1–1.7s; local measurement after the fix is 1.1s. The remaining LCP
  cost is network-bound, not layout-bound. PSI API quota was exhausted, and
  CrUX field data needs traffic volume, so GSC's Core Web Vitals report is the
  field check.
- **GSC history**: the domain property only has data from **17 Nov 2026**
  (28 days). A prior-90-day query returns 0 rows, so content-decay detection
  cannot start yet; the monthly automation will compare periods once enough
  history exists.
- **GA4 90 days**: `whatsapp_click` 373 events / 59 users;
  `whatsapp_conversion_click` 14 / 8; `transfer_quote_calculated` 13 / 6;
  `lead_submitted` 1. All are already marked key events. Money-intent pages:
  `/` (8 WhatsApp conversions + 7 quotes), `/transfers` (3 + 3), tour pages
  (1 each), `/contact` (1 lead).
- **Cannibalization**: 15 queries show 2+ URLs at ≥8 impressions/28d. Most are
  expected hub-vs-detail overlap (e.g. `/hotels/` vs `noindex` hotel pages).
  Both 2025 packing URLs already 301 to `/packing-guide/`; the airport-cost
  guide already links prominently to the `/zanzibar-airport-transfer/` money
  page.

## What changed today

1. **Brand-preserving 60-char title clamp** — 0 brandless titles across 310
   indexable pages; brand-first titles on `/pricing/` and `/budget-calculator/`.
2. **Source-of-truth rate paragraph** on `/pricing/` so AI answers and
   comparison sites can quote the published rate correctly.
3. **CLS regression removed** — `content-visibility:auto` on sections and hotel
   cards under-estimated real heights (800px/430px), causing late expansion
   and CLS 1.0. Removed on both; all sampled pages now 0.002.
4. **New `/transfers/airport-to-kizimkazi/` page** (published $50 per vehicle,
   70–100 min, meet & greet, flight tracking, no night surcharge), fixing the
   last 2 broken internal links and adding a real south-coast route page.
   Sitemap 309 → 310, resubmitted with 0 errors.
5. **CITED vs MENTIONED tracking** in `ai_citation_rerun.py`, so the monthly
   AEO rerun distinguishes a source-list citation from an actual brand mention.

## The 26 items

| # | Roadmap item | Status | Evidence / next |
|---|---|---|---|
| 1 | Set up search tracking | Partial | GSC domain property live; sitemap 310 submitted 16 Dec, 0 errors/0 warnings. Bing Webmaster still needs the owner's verification code (`msvalidate.01`) — the tag is already supported in `seo.njk`. |
| 2 | Technical SEO audit | Done | Custom crawl today: 0 broken links, 0 duplicate titles/descriptions, one H1 per page, all images have alt, JSON-LD valid. No Ahrefs/Screaming Frog licence needed. |
| 3 | Research competitors | Done | Hello Zanzibar and Taxi Trip published rate cards checked 15 Dec; `/vs/*` pages concede where competitors win; Brave citation share measured (GetYourGuide 7/19 answers). |
| 4 | Keyword research | Done | GSC 28-day queries + 50-question buyer set + Serper `gl=tz` dataset; questions stored in `seo-research/ai-questions-50.csv`. |
| 5 | Understand search intent | Done | Every commercial cluster mapped to a page type (pricing / vs / route / guide); top-10 results reviewed for the 50-question set. |
| 6 | Target commercial keywords | Done | `/pricing/`, `/vs/hello-zanzibar-tours/`, `/vs/taxi-trip-zanzibar/`, `/alternatives/`, route pages, hotel pages with transfer prices. |
| 7 | Build topical authority | Partial | 310 indexable pages across tours, transfers, hotels, safaris, areas and guides; 156 thin hotel pages deliberately `noindex,follow` until evidence justifies promotion. |
| 8 | Structure the website | Done | Clean URLs, hub pages, breadcrumbs; 0 orphan URLs in sitemap (test enforced). |
| 9 | On-page SEO | Done | 310/310 brand-carrying titles ≤60 chars, unique descriptions, exactly one H1 per page, keyword use natural. |
| 10 | Fix crawling/indexing | Done | robots.txt allows search + AI bots; canonicals self-referencing; sitemap test in build; earlier new pages show PASS in GSC URL Inspection, and the Kizimkazi page was submitted in the 310-URL sitemap today. Request Indexing has no public API and remains an owner UI click. |
| 11 | Optimize for mobile | Done | All CWV checks run at 390×844 mobile; mobile/dark fixes shipped earlier (`4af6605`); no horizontal overflow in sampled pages. |
| 12 | Improve Core Web Vitals | Done (lab) | CLS 1.002→0.002 on home and `/hotels/`; inner pages CLS 0.002. LCP remains ~3.3s live on a Tanzania mobile connection (TLS/edge latency); local LCP 1.1s. Field CrUX/GSC report is the next confirmation. |
| 13 | JavaScript SEO | Done | Eleventy static HTML; 62 prices server-rendered on `/pricing/`; no JS-gated primary content. |
| 14 | Create original content | Partial | Rate intelligence, route-specific drive times/prices, chat-derived FAQs and bylined guides; a public price-index research asset is still a candidate, not published. |
| 15 | Focus on E-E-A-T | Partial | Founder byline/role + Person schema, `/about/`, registration and contact details. External author profiles (TourHQ/LinkedIn) and review proof remain owner actions. |
| 16 | Build free tools | Done | `/budget-calculator/` and the `/transfers/#transfer-calculator` fare calculator; 13 quote calculations in 90 days. |
| 17 | Build internal links | Done | Hub → detail links, route tables, related guides; 0 orphan sitemap URLs enforced by test. |
| 18 | Build quality backlinks | Pending owner | No bought links. Listing pitch pack ready (TourRadar, SafariBookings, TourHQ, best-X listicles); owner sends/claims. |
| 19 | Add structured data | Done | Organization/LocalBusiness sitewide, FAQPage 14, Service 9, BlogPosting 38, BreadcrumbList 254; all 1,091 blocks parse. Rich Results Test spot-check is optional owner UI. |
| 20 | Optimize for AI search | Done (implementation) | AI crawlers allowed, `/pricing/`, `/vs/*`, `/alternatives/`, canonical definition, `llms.txt`, monthly Serper rerun. Outcome still 0/50 top-10 and 0/18 Brave citations — distribution, not on-page, is the gap. |
| 21 | Get more brand mentions | Pending owner | GBP/Bing Places/TripAdvisor/Trustpilot/ChatGPT Hub claims and pitch emails; drafts and copy are ready. |
| 22 | Optimize for search features | Done | Short-answer-first blocks, FAQ sections with schema, comparison tables, lists; pricing queries already rank #1–3. |
| 23 | Check keyword cannibalization | Done | 15 overlapping queries reviewed; hub-vs-noindex hotel overlap is intentional; packing URLs already 301; airport guide links to the money page. No merge needed. |
| 24 | Find quick SEO wins | Done | GSC 28-day cycle: 226 position-10–30 rows / 839 impressions; CTR-leak CSV; hotel FAQs upgraded with catalogue drive-time + price; visa/Prison Island/Kuza Cave FAQ additions. |
| 25 | Fix content decay | Blocked (history) | GSC property starts 17 Nov 2026; prior 90 days return 0 rows, so decay cannot be measured yet. Monthly automation will compare periods from Jan/Feb 2027. |
| 26 | Track what makes money | Partial | WhatsApp conversions and transfer quotes are tracked by landing page (home 8 conversions, `/transfers` 3, tours 1 each); key events exist. Actual booking revenue/value is not imported into GA4 yet — owner would need to send values or a booking export. |

## Remaining owner actions (in order)

1. **Bing Webmaster Tools** — verify the domain and send the `msvalidate.01`
   code; search tracking is the only roadmap item still half-done because of it.
2. **GSC Request Indexing** for `/blog/zanzibar-visa-guide-2026/`,
   `/attractions/prison-island-changuu/`, `/hotels/spice-island-hotel-resort/`
   (API cannot do this), and a glance at GSC → Crawl Stats.
3. **Claims/listings** — ChatGPT Business Hub, GBP fields, Bing Places,
   TripAdvisor, Trustpilot, Apple Business Connect; then send the pitch emails.
4. **Reviews** — post-tour asks using the GBP place ID; target the first 10
   genuine reviews. No review text is fabricated.
5. **Revenue values** — if you want true ROI by page, send booking values or a
   monthly export; otherwise WhatsApp conversions remain the proxy.
6. **Wait for history** — content-decay comparison becomes meaningful once the
   property has ~3 months of data; the 13 Jan automation will start the series.

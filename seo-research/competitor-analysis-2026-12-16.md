# Zanzibar competitor gap analysis — verified data only (16 Dec 2026)

Scope: benchmark `spiceandsail.com` against the two direct local operators
already compared on `/vs/` pages — **Hello Zanzibar Tours**
(`hellozanzibartours.co.tz`) and **Taxi Trip Zanzibar** — using only data we
can re-verify: public HTML/sitemap crawls, our built `dist/`, GSC 28-day
query-page data (18 Nov–15 Dec 2026), and the rates recorded on 15 Dec 2026.
No search-volume, keyword-difficulty or backlink numbers are asserted;
no Semrush/Ahrefs access exists on this system.

## 1. Verified snapshot

| Metric (16 Dec 2026 crawl) | Hello Zanzibar Tours | Spice & Sail Zanzibar |
|---|---|---|
| Sitemap URLs | 67 (29 pages + 7 posts + 30 booking + 1 category) | 310 |
| Homepage visible words | 5,531 | 3,004 |
| Homepage unique internal links | 76 | 74 |
| Homepage JSON-LD | 3 blocks: LocalBusiness/Organization, WebSite, WebPage, Article, FAQPage, TravelAgency, BreadcrumbList, ItemList, HowTo | 2 blocks: TravelAgency/LocalBusiness/Organization + WebSite; FAQPage |
| Airport-transfer destination page | `/zanzibar-airport-transfers/` — 4,041 words, title “No Taxi Rank Chaos: Zanzibar Airport Transfers From $15” | `/transfers/` hub 2,619 words + `/zanzibar-airport-transfer/` money page 1,466 words, title “Zanzibar Airport Transfer: Fixed Prices \| Spice and Sail” |
| Kuza Cave page | `/kuza-cave-tour/` — 2,514 words, title “Kuza Cave Tour Jambiani: Easy Secret Swim, 20 Min from Paje” | `/attractions/kuza-cave/` 1,261 words + `/tours/kuza-cave-seaweed/` | 
| Prison Island page | `/prison-island-in-zanzibar/` — 3,221 words, title “Prison Island Tour Zanzibar 2026 \| Big Tortoise & Snorkeling” | `/attractions/prison-island-changuu/` 1,205 words + tour pages |
| Jozani / Rock / Freddie Mercury | Dedicated pages for Jozani Forest, Rock Restaurant, Freddie Mercury Museum | Attraction pages for Jozani (1,114w) and The Rock (1,115w); no dedicated Freddie Mercury page |
| Safari hub | `/tanzania-safaris/` — 4,645 words, 14+ safari URLs | `/safaris/` — 2,135 words, 16 sitemap URLs containing “safari” |
| Visible price model | “From” prices in titles/metas and on page (e.g. transfers from $15, tours from $25, Safari Blue from $70, spice farm $20, Stone Town $25, Nakupenda $55, Mnemba $65 pp — checked 15 Dec) | Published USD ranges/tables via catalogue: 62 prices on `/pricing/`, 36 price mentions on homepage, 41 on airport-transfer page |
| About page | `/about-us/` — 1,573 words | `/about/` — 1,863 words, 4-question brand FAQ + FAQPage schema |

Second benchmark, Taxi Trip Zanzibar (checked 15 Dec, full comparison on
`/vs/taxi-trip-zanzibar/`): fixed per-vehicle transfer pricing from $15
(Stone Town), $40 (Paje/Jambiani, Matemwe/Kiwengwa), $50 (Kizimkazi),
vehicles up to 28 passengers, M-Pesa/Yas/card/cash. Their edge is headline
price + fleet size; our counter is published tiered pricing, zero-deposit
transfers, flight tracking and one team for transfers + tours.

## 2. Where we already lead (do not copy their weaknesses)

- **Price transparency architecture**: 62 catalogue-sourced static prices on
  `/pricing/`, price tables by pickup zone and group size; `tests/pricing-integrity.test.js`
  prevents drift. Competitor shows single “from” figures.
- **Schema coverage**: Product + AggregateOffer + TouristTrip on tours,
  Service + FAQPage on transfers, TouristAttraction + FAQPage on attractions,
  BreadcrumbList, WebSite and Organization with registration/address/sameAs.
  Do **not** add HowTo schema for rich-result hopes (Google retired HowTo
  rich results in 2023); keep FAQPage only where content is genuinely Q&A.
- **Inventory breadth**: 57 attraction URLs, 43 indexable hotel pages with
  transfer price blocks, 37 transfer route pages, 9-language hreflang.
- **Conversion path**: WhatsApp-first, zero-deposit transfers, `transfer_quote_calculated`
  and key events live in GA4; hello Zanzibar still relies on generic contact/booking forms.

## 3. Verified gaps → prioritised actions

### P0 — Airport-transfer money page depth (this cycle's blitz page)

Evidence: GSC 28d shows `zanzibar airport transfers` (10 impressions, avg
pos 86.1) and `zanzibar airport transfer` (7 impressions, pos 77.2) landing
on the **blog** cost guide, while the money page `/zanzibar-airport-transfer/`
only has 4 impressions at pos 29.3 (`zanzibar taxi prices`). Competitor's
dedicated transfer page is 4,041 words and puts “From $15” in its title/meta.

Actions:
1. Expand `/zanzibar-airport-transfer/` from 1,466 to ~2,500–3,000 genuinely
   useful words: full route→price table (sedan/van, already 41 price tokens),
   terminal meeting-point instructions, flight-delay/60-min wait rule, child
   seat and luggage limits, payment methods, Stone Town vs beach-zone night
   arrival notes, and 6–8 FAQs generated from the real WhatsApp questions in
   the bot playbook. Keep all numbers generated from `catPrice`/catalogue.
2. Keep the blog cost guide (`/blog/zanzibar-airport-transfer-cost-2026/`)
   as the research-intent page, with contextual links to the money page in
   each price section; do not canonicalise it away. Monitor which URL GSC
   assigns to the head terms at the 13 Jan cycle.
3. Verified price-in-meta-description only (“from $18 per sedan”, already
   present) — keep the brand-preserving ≤60-char title clamp; do not copy
   their keyword-stuffed “No Taxi Rank Chaos” title style.

**Implemented 16 Dec 2026**: `/zanzibar-airport-transfer/` rebuilt to 2,843
main-content words (target 2,500–3,000), with a six-zone route→price table
(sedan/van via `catPrice`), destination-route links, arrival/terminal steps,
flight-delay and 60-minute wait rule, luggage/child-seat limits, payment
methods, night-arrival rules, honest pre-booked-vs-taxi-vs-shuttle table,
booking checklist and 13 FAQs (visible + FAQPage schema). All page prices and
Service `AggregateOffer` bounds now derive from the catalogue
(`lowPrice` 18, `highPrice` 50; `catMin`/`catMax` fixed to span vehicle
prices). The blog cost guide's Matemwe row now uses the Matemwe slug, the
Kizimkazi/Michamvi row uses the Kizimkazi slug with 70–100 min, passenger/
luggage wording matches sedan 1–3 / van 4–6, unsourced dollar claims were
removed, and it now carries 6 contextual links to the money page. Title 56
chars with brand; meta description 138 chars; 219/219 tests pass.

### P1 — Attraction pages: title specificity + depth on two proven queries

Evidence: Kuza Cave queries drive 32 impressions at pos 60.4 (plus 4 at 60.8
for `kuza cave zanzibar`) to `/attractions/kuza-cave/` (1,261 words, 3x
thinner than competitor's 2,514-word page). `prison island` has 9 impressions
at pos 10.0, while `prison island zanzibar` has 4 impressions at pos 67.0.
Our attraction titles used generic “— Location | Spice & Sail” patterns.

Shipped in this commit:
- `/attractions/prison-island-changuu/` title → “Prison Island Zanzibar: Tortoises & Tours | Spice & Sail” (56 chars)
- `/attractions/jozani-chwaka-bay-nat-park/` title → “Jozani Forest Zanzibar: Red Colobus & Tours | Spice & Sail” (58 chars)
- `/attractions/the-rock-restaurant/` title → “The Rock Restaurant Zanzibar: Menu & Views | Spice & Sail” (57 chars)

Next (measure after 28 days before writing more):
1. Expand `/attractions/kuza-cave/` with verified logistics (entry fee already
   published, opening hours, Jambiani/Paje access, what to bring, combo with
   seaweed farm) and 4–6 FAQs; link prominently to `/tours/kuza-cave-seaweed/`
   for booking intent. Target the planning query; let the tour page own
   booking query.
2. Add a concise “Prison Island vs Nakupenda” decision block on the Prison
   Island attraction page linking `/blog/prison-island-vs-nakupenda/` and the
   tour pages; do not duplicate the 3,221-word structure of the competitor.
3. Watch whether the title fixes move `prison island zanzibar` / `jozani forest`
   in GSC before adding content.

### P2 — Safari hub & “from” snippets

- `/safaris/` is 2,135 words vs competitor's 4,645-word `/tanzania-safaris/`,
  but we have 16 safari-related sitemap URLs and comparable `Product`/`Offer`
  schema. If GSC shows safari impressions clustered on the hub (check 13 Jan),
  add a park-comparison table and fly-in logistics rather than new pages.
- Add genuine “from $X” phrasing to meta descriptions on tour pages where the
  catalogue range exists (e.g. Safari Blue from $85, Kuza tour from $15 if
  catalogue confirms), staying ≤158 chars; keep titles brand-complete.
- No new Freddie Mercury page this cycle: it would be a zero-demand guess
  without GSC evidence; revisit only if GSC/Serper shows queries.

### P3 — Entity/brand queries

Competitor brand queries are not the constraint for us; our own brand SERP is
(see `brand-identity-optimization.md` §5). External profiles (TripAdvisor,
Bing Places, Apple Maps, ChatGPT Hub) and genuine post-tour reviews are the
highest-leverage off-site actions, all owner-login gated.

## 4. Measurement plan (13 Jan 2027 cycle)

Rerun `build_keyword_map.py` on the next 28-day GSC window and compare:
`zanzibar airport transfers`, `zanzibar airport transfer`, `zanzibar taxi prices`,
`kuza cave`, `kuza cave zanzibar`, `prison island`, `prison island zanzibar`,
`jozani forest`, and brand queries. Success = money page replaces blog for at
least one airport head term, Kuza/Prison attraction pages gain impressions or
average position, and no new cannibalisation rows.

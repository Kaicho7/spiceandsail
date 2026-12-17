# Zanzibar spice tour — keyword research & outranking plan (17 Dec 2026)

Scope: win organic visibility for spice-tour queries in Zanzibar (TZ) and
English-speaking source markets (US/UK), then convert that visibility to
direct WhatsApp/concierge bookings on `spiceandsail.com`. Genuine Google
reviews and review generation are handled separately by the owner and are
**out of scope** here; this plan never invents ratings or testimonials.

Evidence sources (all re-checkable, no invented volumes):

- **SERP:** Serper Google top-10 organic results for 18 spice queries, TZ and
  US (`gl=tz` / `gl=us`, `hl=en`, `num=10`), pulled 17 Dec 2026
  (`/tmp/opencode/spice-serp-research.json`, raw script
  `/tmp/opencode/spice_research.py`).
- **Autocomplete:** Google autocomplete for 9 spice seeds in TZ and US, 17 Dec
  2026 (`/tmp/opencode/spice-autocomplete.json`). Suggestions are demand
  *modifiers*, not search volumes.
- **Competitor pages:** 15 ranking pages fetched and parsed 17 Dec 2026 into
  `/tmp/opencode/spice-comp/` (titles, metas, headings, word counts, schema,
  FAQs, images, visible prices; summary in
  `/tmp/opencode/spice-comp/analysis.txt`).
- **GSC:** 28-day cycle 18 Nov–15 Dec 2026 (`/root/spiceandsail-gsc28-cycle-2026-12-16/`:
  `query-28d.json`, `page-28d.json`, `query-page-28d.json`).
- **Site:** built `dist/` and source at commit `b6331a6` (17 Dec 2026).

Limits: no Semrush/Ahrefs access on this system, so no keyword-difficulty or
search-volume figures are asserted. Visible competitor prices are what those
pages published on the crawl date, not verified rates.

## 1. Where spiceandsail.com stands today

- **SERP:** `spiceandsail.com` is **absent from the top 10 for all 18
  researched queries** in both TZ and US (36 SERP pulls). OTAs
  (TripAdvisor, GetYourGuide, Viator) plus local farm brands and 3–4 travel
  blogs own every result set.
- **GSC (28 days):** the English spice cluster is tiny but real — 5 spice
  queries, 15 impressions, 0 clicks, average position 52.4. Examples:
  `zanzibar spice tour price` (5 imp, pos 75.7, Google shows `/tours/`),
  `spice farm zanzibar` (4 imp, pos 53.0, shows `/de/tour/spice-farm/`),
  `spice farm` (4 imp, pos 25.3, shows `/de/tour/spice-farm/`),
  `book spice tour zanzibar` (1 imp, pos 87.0, shows `/tours/`).
  `/tours/spice-farm/` itself has only one recorded impression
  (`spice farm zanzibar`, pos 64).
- **Indexing legacy:** the retired `/spice-farm-cultural/` URL still collects
  occasional GSC impressions (pos 1–8 on some long-tail queries) but 301s to
  `/tours/spice-farm/`; it must stay removed and never be revived.
- **Brand gap:** full-name branded queries (`Spice & Sail Zanzibar`,
  `spice and Sail Zanzibar`) did not surface the site in the top 10 on
  16 Dec; `spiceandsail` ranks #1 with sitelinks and an AI Overview quoting the
  combo catalogue price ($75–$165). Zero genuine Google reviews (Knowledge
  Panel confirmed), so review stars cannot be used as a ranking lever.
- **Root cause:** `/tours/spice-farm/` was a ~1,100-word product page with
  generic FAQ schema (not matching visible FAQs), no price/farm comparison
  tables, no standalone informational guide, and weak internal links from
  blog/informational content. Competitors beating it are either OTAs with
  domain authority or farm/blog pages with deeper, more specific answers.

## 2. Competitor teardown (15 pages, 17 Dec 2026)

| Competitor page | Type | Words (main) | Title / promise | Schema | What wins for them |
|---|---|---:|---|---|---|
| TripAdvisor attraction page | OTA | — | "All You SHOULD Know Before Going (2026 Reviews)" | review/rating stack | Domain authority, review snippets, freshness year |
| GetYourGuide / Viator listings | OTA | — | "Spice Farm Tour…" with price, free cancellation | Product/Offer/Review | Marketplace authority, booking UX, prices |
| Blue-Green Zanzibar Tours (`bluegreenzanzibartours.com`) | Local operator | 4,448 | "Zanzibar Spice Farm Tour \| Price From $10 Per Person 2026" | TouristTrip + FAQPage + Offer + AggregateRating | #1 for `zanzibar spice tour price` (US) and `zanzibar spice farm entrance fee` (US); 14 FAQs, price table, 16 H2s, pickup details |
| Zanzibar Spice Co. (`zanzibarspice.com`) | Local farm | 725 | "Zanzibar Spice Farm Tours & Cooking Classes \| Authentic Village Experience" | LocalBusiness | #1 for `spice farm zanzibar` (US) and `spice plantation zanzibar` (US) despite short copy — exact-match brand, village story, named tours + cooking classes, images |
| Colors of Zanzibar (`colorsofzanzibar.com`) | Local operator | ~0 main / 509 body | "Best Spice Tour \| Zanzibar Fruit & Spice Tour \| Colors of Zanzibar" | BreadcrumbList + WebPage | #1 for `spice tour zanzibar` (TZ); domain strength and image-rich booking page |
| Siso Spice Farm (`sisospicefarm.com`) | Local farm | 841 | "Siso Spice Farm Zanzibar \| Spice Tours, Cooking Classes & Organic Products" | TouristAttraction + BreadcrumbList | Ranked on `best spice farm zanzibar` (TZ #1) and `spice farm zanzibar` (TZ #3); exact brand + activities + prices from $5 |
| Duma Explorer (`dumaexplorer.com`) | Operator/blog | 4,156 | "Zanzibar Spice Tour 2026 Guide: Glossary, Costs, Tips" | Article + FAQPage + LocalBusiness | 18 H2s incl. spice glossary, farm comparison, mistakes, group vs private, itinerary; ranks for price/entrance-fee queries |
| That Travel (`thattravel.co.uk`) | Blog | — | "The Best Spice Tour in Zanzibar: How to Choose the Right One" | Article | #1 US for `zanzibar spice tour`; comparison/choice intent |
| Never Ending Footsteps (`neverendingfootsteps.com`) | Blog | 2,903 | "Yes, You Should Take a Spice Tour in Zanzibar" | Article | Ranks US/TZ for head terms and "worth it" intent |
| Johnny Africa (`johnnyafrica.com`) | Blog | 2,109 | "The Ultimate Zanzibar Spice Tour Guide: A Must Do Activity" | BlogPosting | Named farms, booking, is-it-worth-it; ranks for `stone town spice tour`, `spice tour zanzibar` |
| Nomado Travel (`nomadotravel.app`) | Blog | 1,988 | "Zanzibar Spice Tour Guide: What to Expect & Best Farms" | Article + FAQPage | TL;DR + Kizimbani/Kidichi/Dole section + pricing tiers + seasonal table + itinerary |
| Plain Safaris (`plainsafaris.com`) | Local operator | 2,030 | "Zanzibar Spice Farm Tour Excursion: 3-Hour Itinerary" | Article | Price ($25), duration, pickup, itinerary; ranks for `zanzibar spice farm entrance fee` (US #10) |
| Zanzibar Best Spice Tours (`zanzibarbestspicetours.com`) | Local guide | 808 | "Home - Zanzibar best spice tours" | TravelAgency | Private tours, cooking classes, village walk |
| Zito Spice Farm (`zitospicefarm.com`) | Local farm | 1,082 | "Zito Spice Farm – Exploring a Spice Farm" | none | Farm brand + restaurant + hours |
| Shadows of Africa (`shadowsofafrica.com`) | Operator | — | "Zanzibar Spice tour" | LocalBusiness | Route detail (Kibweni Palace → Kidichi → Muruhubi ruins), add-ons |
| Zanzibar Star Tours / Zanziworld | Local operators | 858 / 191 | Tour operator homepages | sparse | Weak pages that still rank on exact keywords and local signals |

### The winning formula we can copy (without faking anything)

1. **Exact-match title/H1 + a concrete promise** (price, duration, entrance
   fee, year) in the title tag and first screen.
2. **Long-form answer pages (2,000–4,600 words)** on the *informational* URL,
   with a money page one click away.
3. **Price/entrance-fee tables** that answer "how much / what is included"
   before the fold — Blue-Green wins price queries with a dedicated price H2,
   "Price Includes" block and 14 FAQs.
4. **Named-farm comparison** (Kizimbani, Kidichi, Jozani, Jambo, Siso,
   Zanzibar Spice Co.) so the page can answer "best / which farm" queries.
5. **Structured data that matches visible content** — FAQPage on questions
   actually shown, TouristTrip/Offer with real catalogue prices and durations.
   We must **not** add AggregateRating or review schema until genuine reviews
   exist.
6. **Freshness signals** — "2026", updated dates, current prices.
7. **Strong internal links** between guide ↔ tour page ↔ combo ↔ Stone Town ↔
   Jozani ↔ attraction pages, with descriptive anchor text.
8. **Direct-action UX** — visible WhatsApp/booking CTA on every screen,
   transparent deposit/payment terms, real pickup zones.

## 3. Keyword clusters and page map

Queries below come from GSC (real impressions), autocomplete modifiers
(TZ/US) and the 18 SERP pulls. Autocomplete terms are listed as demand
modifiers, not volumes.

| Cluster | Representative queries / modifiers (evidence) | Intent | Who ranks | Our target URL | Primary action |
|---|---|---|---|---|---|
| Price & entrance fee | `zanzibar spice tour price` (GSC), `spice tour zanzibar price`, `spice tour zanzibar price per person`, `spice farm zanzibar entrance fee`, `spice farm zanzibar price`, `jozani spice farm entrance fee` | Commercial research | Blue-Green (#1 US price/fee), Colors of Zanzibar, blogs | `/tours/spice-farm/` | Dedicated H2 "price & entrance fee (2026)" + table; exact $40/$75/$25/lunch/combo facts |
| Tour product / booking | `zanzibar spice tour`, `spice tour zanzibar`, `spice farm zanzibar tour`, `zanzibar spice farm tour`, `book spice tour zanzibar`, `private spice tour zanzibar` | Transactional | TripAdvisor, GetYourGuide, Zanzibar Spice Co, local operators | `/tours/spice-farm/` | Exact-match H1 "Zanzibar Spice Farm Tour", price in title, booking panel, zero-deposit reassurance, pickup table |
| Farm comparison / "best" | `best spice farm zanzibar`, `best spice farm tour zanzibar`, `kizimbani spice farm`, `kidichi spice farm`, `jozani spice farm`, `jambo spice farm zanzibar`, `spice plantation zanzibar` | Commercial investigation | Local farm brands, Facebook/Reddit/IG, blogs | `/blog/zanzibar-spice-tour-guide/` + `/tours/spice-farm/` | Named-farm comparison table and honest "which farms we visit" framing |
| Informational / planning | `zanzibar spice tour` head variants, `spice tour zanzibar location`, `spice tour zanzibar stone town`, `spice tour zanzibar reddit` (reputation/forum intent), `spice farm zanzibar location`, `spice farm zanzibar nungwi`, `spice tour zanzibar paje`, `spice garden zanzibar`, `zanzibar spices list`, `zanzibar spice market` | Research / inspiration | Blogs (That Travel, NEF, Johnny Africa, Duma, Nomado), YouTube | `/blog/zanzibar-spice-tour-guide/` | 2,500+ word guide: what happens, spice glossary, seasonality, getting there, worth it, safety/scams |
| Combo / itinerary | `stone town spice tour`, `stone town and spice farm tour`, `stone town spice farm prison island`, `stone town spice tour prison island`, `spice tour zanzibar and beach holiday`, `jozani forest and spice farm` | High-intent bundling | GetYourGuide, TripAdvisor, local operators | `/tours/stone-town-spice-prison-combo/` + guide section | Combo pricing ($75–$165), full-day itinerary, links from guide and spice page |
| Cooking class | `zanzibar spice tour and cooking class`, `zanzibar spice tour cooking class`, `spice farm zanzibar cooking class` | High-intent niche | Zanzibar Spice Co (#1 US), Siso, Airbnb Experiences | Guide section → WhatsApp / concierge | Honest explanation that our standard product is farm walk + tasting; cooking class quoted on request (no invented product page) |
| Local/backpacker & market | `spice farm zanzibar stone town`, `stone town spice market`, `stone town spice farm`, `stone town zanzibar spice market` | Local logistics / shopping | OTAs, Zanzibar Star Tours, blogs | Guide section "Stone Town spice market vs spice farm" + `/areas/stone-town/` | Clarify Darajani market ≠ farm experience; link to farm tour |
| Localized German | `spice farm`, `spice farm zanzibar` currently show `/de/tour/spice-farm/`; `spice farm sansibar` (pos 56.5), `ferme aux épices zanzibar` (pos 58) | Localized commercial | Local sites | `/de/tour/spice-farm/` (and fr) | P1: mirror new price table, FAQ and guide links on German/French pages; strengthen English canonical signals first |

### Current priority mismatches from GSC

| Query | Impr. | Pos | Google shows | Target | Action |
|---|---:|---:|---|---|---|
| zanzibar spice tour price | 5 | 75.7 | `/tours/` | `/tours/spice-farm/` | Repoint via price/entrance H2 + internal anchors; request indexing |
| spice farm zanzibar | 4 | 53.0 | `/de/tour/spice-farm/` | `/tours/spice-farm/` | English page depth + guide links; later fix German/English hreflang targeting |
| spice farm | 4 | 25.3 | `/de/tour/spice-farm/` | `/tours/spice-farm/` | Same as above |
| book spice tour zanzibar | 1 | 87.0 | `/tours/` | `/tours/spice-farm/` | Booking anchors + CTA copy |
| spice farms | 1 | 8.0 | `/spice-farm-cultural/` (301) | `/tours/spice-farm/` | Keep redirect; check Google finishes reprocessing |

## 4. P0 — shipped in this cycle (17 Dec 2026)

### 4.1 Money page expansion: `/tours/spice-farm/`

- **Title/description aligned to price intent:** `Zanzibar Spice Farm Tour ($40–$75)`
  + meta with entrance fee/guide/tasting included and WhatsApp booking.
- **H1:** `Zanzibar Spice Farm Tour` (exact-match), meta row with duration,
  farms and pickup.
- **New "Zanzibar spice tour at a glance" answer box** with duration, location,
  price/child/deposit, best time, what you taste and pairings.
- **New price & entrance-fee section + 5-row table** sourced from
  `concierge-catalogue.json`: $40 walking (no transfer), $75 private (2 guests,
  transfer; zone pickup supplements Stone Town +$20/vehicle and north/east/south
  +$40–$55 round trip, Kizimbani none), $25 child 6–14, under-6 free, optional
  lunch $5–$10 cash, combo $75–$165 (20% deposit). Explains that our rate
  includes farm visit, guide and tasting — no separate gate fee — and compares
  honest market ranges ($5–$15 entry/walking to $60–$100+ private with transfer,
  observed Dec 2026).
- **Spice glossary table** (cloves, nutmeg & mace, cinnamon, black pepper,
  vanilla, cardamom, ginger & turmeric, lemongrass) with Swahili names and
  harvest/season notes.
- **Farm comparison table** (Kizimbani/Kidichi, Jozani, Jambo, Siso, Zanzibar
  Spice Co.) with transparent "farms we visit" statement.
- **New sections:** spice tour vs Stone Town combo vs cooking class; honest
  is-it-worth-it pros/cons; best time of day and season; getting there/pickup;
  inclusions.
- **Internal links:** combo, Stone Town walk, Jozani Forest, Kidichi
  attraction, Princess Salme Spice Garden, Stone Town area, new guide.
- **FAQ consolidation:** hardcoded duplicate FAQPage script removed from the
  page. Visible FAQs now live in `src/data/tourContent.json` (`spice-farm`) and
  the single site-wide `FAQPage` in `src/_includes/seo.njk` mirrors exactly the
  questions/answers rendered by `src/_includes/tour-faq.njk` (including "Is the
  Zanzibar spice tour worth it?").

### 4.2 New comprehensive guide: `/blog/zanzibar-spice-tour-guide/`

- Target title: `Zanzibar Spice Tour Guide: Farms & Prices` (59 chars with
  brand suffix); meta ≤160 chars; ~3,000 words; `BlogPosting` + visible
  `FAQPage` schema; hero image via `blogSlugMap`.
- Covers: short answer, quick facts, step-by-step tour experience, spice
  glossary, farm-by-farm comparison (Kizimbani, Kidichi, Jozani, Jambo, Siso,
  Zanzibar Spice Co, Stone Town market), 2026 prices/entrance fees, seasonal
  calendar, is-it-worth-it, cooking classes, Stone Town market vs farm, getting
  there/pickups, itinerary pairings, scams/scams avoidance, practical tips,
  FAQs.
- Transparent sourcing: competitor/price ranges labelled as market ranges
  observed Dec 2026; our own rates match the catalogue; no fake reviews or
  AggregateRating.

### 4.3 Secondary pages & internal links

- `/attractions/spice-farm-tour-kidichi/`: retitled to target `Kidichi Spice
  Farm Tour`, H1 aligned, custom content with links to the tour, the guide and
  Princess Salme; replaces generic/inaccurate "Explore Kidichi / Kizimbani
  area guide → `/areas/stone-town/`" with direct tour + guide links.
- `/attractions/princess-salme-spice-garden/`: title polished to
  `Princess Salme Spice Garden, Kidichi: Guide | Spice & Sail` (H1
  `Princess Salme Spice Garden`), custom internal links to Kidichi, the spice
  tour and the guide.
- Add contextual link to the new guide from `/tours/stone-town-spice-prison-combo/`
  and the Stone Town walking guide page.

## 5. P1 — next 30 days (after this deploy)

1. **Reindex & resubmit:** verify live `/tours/spice-farm/` and
   `/blog/zanzibar-spice-tour-guide/` (title/meta/H1/schema/FAQ parity),
   resubmit sitemap, IndexNow ping, request indexing for both URLs in GSC.
2. **Internal link sweep:** add links to `/tours/spice-farm/` and the new guide
   from remaining blog posts (e.g. `zanzibar-in-rainy-season`,
   `private-vs-shared-tours-zanzibar`, `best-time-to-visit-zanzibar-2026`,
   `zanzibar-itinerary-3-days`/`5-days`/`7-days`) and key area pages (Nungwi,
   Paje, Kendwa, Jambiani, Kiwengwa, Matemwe) using "Zanzibar spice tour guide"
   / "spice farm tour from $40" anchors.
3. **German/French parity:** bring `/de/tour/spice-farm/` and
   `/fr/tour/spice-farm/` up to the English page's price table, at-a-glance box
   and FAQ depth; resolve the GSC mismatch where Google shows the German URL
   for English queries `spice farm` / `spice farm zanzibar` by strengthening
   English internal links and ensuring hreflang self-reference.
4. **Combo page enrichment:** expand `/tours/stone-town-spice-prison-combo/`
   price breakdown by group size and day plan (Stone Town → spice farm lunch →
   Prison Island boat), matching combo modifiers from autocomplete.
5. **Siso/Jambo/Kizimbani brand-adjacent content:** add a named-farm section
   on the Kidichi page for `Kizimbani spice farm` and `Kidichi spice farm`
   queries; avoid creating thin duplicate farm pages for farms we don't
   operate.
6. **Cooking-class intent:** after confirming an operator partner/rate,
   evaluate a dedicated `/tours/spice-farm-cooking-class/` page (or add-on
   section) with a real price; until then keep the honest "quote on request"
   answer in the guide.
7. **Image/IP polish:** add prices to image filenames/alt only where factual
   (no keyword stuffing); add guide images with descriptive alts from the
   existing canonical catalogue.

### P1 execution status (17 Dec 2026, second sprint)

- [x] Internal link sweep: added `Zanzibar spice tour guide` and `spice farm tour from $40`
  links to `zanzibar-in-rainy-season`, `private-vs-shared-tours-zanzibar`,
  `best-time-to-visit-zanzibar-2026`, 3/5/7-day itineraries, and the Nungwi, Paje,
  Kendwa, Jambiani, Kiwengwa and Matemwe area pages. Fixed the itinerary 3-day
  claim that farm lunch was included (it is optional $5–$10 cash).
- [x] German/French parity: `/de/tour/spice-farm/` and `/fr/tour/spice-farm/`
  now mirror the English page with the 2026 price table, at-a-glance box,
  farm comparison, seasonality, inclusions, 10-question visible FAQ and matching
  FAQPage schema, plus canonical gallery images and links to `/de/transfers/`
  and `/fr/transferts/`. No localized links point at missing localized combo pages.
- [x] Combo page enrichment: `/tours/stone-town-spice-prison-combo/` now has a
  price-by-group-size/day-plan table, child rate $30, 20% deposit disclosure,
  clarified what entry fees are/are not included (fixed contradictions in
  "Entry fees to all sites included" and "Zero booking deposit"), a canonical
  spice image, and an added price FAQ in `tourContent.json` (visible + schema).
- [x] Named-farm section: `/attractions/spice-farm-tour-kidichi/` now has a
  "Kidichi spice farm and Kizimbani spice farm: what is the difference?" section
  and a matching FAQ, added via `attractionContent.json` + generator support.
- [x] Image/IP polish: added canonical gallery images to FR and a captioned
  canonical spice image/figure to the combo page, using existing catalogue assets.
- [ ] Not started (blocked): dedicated cooking-class page (no confirmed operator/rate).
- [ ] Owner UI action: Request Indexing for `/tours/spice-farm/`,
  `/blog/zanzibar-spice-tour-guide/`, `/attractions/spice-farm-tour-kidichi/`,
  `/attractions/princess-salme-spice-garden/` — Search Console UI only.

## 6. P2 — 60–90 days

- **Content refresh cadence:** quarterly price/season refresh with
  `dateModified` updates (both pages already display 2026). Re-pull Serper and
  GSC each 28-day cycle.
- **Comparison assets:** add one useful comparison (spice tour vs cooking class
  vs Stone Town walk) only if it has real visitor questions; keep cannibalization
  low — money queries stay on `/tours/spice-farm/`, informational on
  `/blog/zanzibar-spice-tour-guide/`.
- **Earned citations:** pitch the spice glossary / farm comparison as a source
  to Zanzibar forums and travel communities where Google already shows
  Reddit/Facebook/Quora threads (follow `reddit-serp-queue-2026-12-16.md`
  rules — no URL drops, disclose affiliation, no exclamation marks).
- **Genuine reviews (owner-owned):** only when verified guests leave real
  reviews may we add `AggregateRating`/review schema and Knowledge Panel
  review content. Never fabricate.
- **Localized expansion:** if German/French spice impressions grow, create
  localized guide equivalents (not just product pages).

## 7. KPI & measurement

Tracked every 28-day GSC cycle and at 14 days after deploy:

| KPI | Baseline 18 Nov–15 Dec 2026 | Target (90 days) |
|---|---|---|
| GSC spice-cluster queries with impressions | 5 | ≥ 25 |
| GSC spice-cluster impressions | 15 | ≥ 500 |
| GSC spice-cluster clicks | 0 | ≥ 15 |
| `/tours/spice-farm/` + guide indexed | 1 URL (tour, 1 imp) | 2 URLs indexed, ≥ 20 queries each |
| Average position, `zanzibar spice tour price` / `spice farm zanzibar` | 75.7 / 53.0 | Top 30 (then top 20) |
| Serper top-10 appearances (18 queries × TZ/US) | 0 / 36 | ≥ 1 (long-tail first), ≥ 5 by 90 days |
| Rich results eligible | Product/Offer; FAQPage fixed | FAQPage + BlogPosting + Product/TouristTrip valid in Rich Results Test |
| Direct conversion (WhatsApp clicks / concierge opens on spice pages) | baseline from GA4 `seo-research/data/ga4_*` | ≥ 10% of spice-page sessions start a WhatsApp/booking interaction |
| Schema hygiene | duplicate FAQPage on tour page | 0 duplicate FAQPage, visible/schema parity on all tour pages |

Guardrails: every price on-page must exist in
`src/data/concierge-catalogue.json` (or be explicitly labelled as an observed
market range with date); no invented volumes/difficulties; no rating/review
schema without genuine reviews; no aggressive redirects of localized URLs.

## 8. Files changed in this cycle

- `src/pages/tours/spice-farm.njk` — expanded money page, removed duplicate FAQPage.
- `src/data/tourContent.json` — spices FAQs incl. worth-it, price, entrance fee, farms, cooking, best time.
- `src/_includes/seo.njk` — single FAQPage mirrors visible `tour-faq.njk` content for all tour/package pages.
- `src/pages/blog/zanzibar-spice-tour-guide.njk` (new) — comprehensive guide.
- `.eleventy.js` — blog hero mapping for new guide.
- `src/pages/attractions/spice-farm-tour-kidichi.njk`,
  `src/pages/attractions/princess-salme-spice-garden.njk` (regenerated at
  build time via `scripts/generate-detail-pages.py`).
- `src/data/attractionContent.json` — Kidichi/Princess Salme custom content,
  links and FAQs (existing `attractions.json` descriptions retained).
- `scripts/generate-detail-pages.py`, `scripts/templates/attraction-detail.html` — display-name/title overrides, Kidichi/Kizimbani zone link replacement, trusted HTML paragraphs.
- `src/_includes/tour-faq.njk` — park/conservation fee wording aligned with combo quote transparency.
- `src/pages/tours/stone-town-spice-prison-combo.njk`,
  `src/pages/blog/stone-town-walking-tour-guide.njk`,
  `src/pages/blog/how-many-days-in-zanzibar.njk`,
  `src/pages/areas/stone-town.njk` — contextual links to the guide/tour.
- `src/pages/llms.txt.njk`, `src/pages/llms-full.txt.njk` — new guide indexed for LLM crawlers.
- `seo-research/keyword-map.md` (regenerated; CSV unchanged),
  `seo-research/scripts/build_keyword_map.py` (informational spice → guide rule),
  `seo-research/data/serp_dominance.csv` (18 spice SERP rows, US) — spice
  targets/evidence recorded.
- `seo-research/spice-tour-outranking-plan-2026-12-17.md` — this plan.

## 9. Deployment and reindexing (17 Dec 2026)

- Commit `f0c7979` pushed to `master`; Cloudflare Pages deployment went live
  and was verified with cache-busted requests:
  - `/tours/spice-farm/` → 200, title 51 chars, meta description 144 chars,
    H1 `Zanzibar Spice Farm Tour`, one FAQPage, visible "Is the Zanzibar spice
    tour worth it?" FAQ present, links to the guide.
  - `/blog/zanzibar-spice-tour-guide/` → 200, title 58 chars, meta description
    144 chars, H1 `Zanzibar Spice Tour Guide: Farms, Prices & What to Expect`,
    one FAQPage + one BlogPosting, no missing internal links.
  - `/attractions/spice-farm-tour-kidichi/` → 200, title 54 chars, H1
    `Kidichi Spice Farm Tour`; `/attractions/princess-salme-spice-garden/` →
    200, title 58 chars.
- Build/test gate: `npm run build` (311 sitemap URLs) and `npm test` (219/219
  passing); JSON-LD parse check across `dist/**/*.html` found 0 invalid blocks,
  0 duplicate FAQPages and 0 visible/schema FAQ mismatches on tour pages.
- Search Console sitemap resubmitted via API: HTTP 204; sitemap status shows
  311 submitted URLs, 0 errors, 0 warnings, last downloaded 17 Dec 03:14 UTC.
- IndexNow submitted 311 URLs (HTTP 200).
- Follow-up `d886161` aligned pickup-supplement wording on the tour page, guide,
  Kidichi page and FAQs with `concierge-catalogue.json` (Stone Town +$20/vehicle;
  north/east/south +$40–$55 round trip; Kizimbani none; confirmed in quote).
  Rebuilt (`npm test` 219/219), verified live, and resubmitted to Search Console
  (HTTP 204) and IndexNow (311 URLs, HTTP 200).
- Remaining UI-only step: Search Console **Request Indexing** for the tour page
  and new guide (tracked in `seo-research/owner_todo.md`).

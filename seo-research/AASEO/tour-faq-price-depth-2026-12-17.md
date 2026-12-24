# Tour & safari price-FAQ depth + self-drive pricing render fix (17 Dec 2026)

Context: the 43-service SERP sweep (US, 17 Dec) saved at
`seo-research/data/all-services-serp-2026-12-17.{csv,json}` found
`spiceandsail.com` outside the top 10 for every tested service query (0/43).
OTAs and established local operators own those surfaces, so distribution and
authority remain the primary gap — but several non-spice tour pages were also
missing explicit price and inclusion answers that competitors show.

## What changed

- **`src/data/tourContent.json`** — added cost and "what is included" FAQs to
  15 tour slugs, all sourced from `src/data/concierge-catalogue.json` and
  `src/data/tours.json` (display rates, child rates, deposit percentages,
  pickup supplements, durations and inclusions):
  - Tours expanded from 4 to 6 FAQs: `stone-town-walking-tour`, `safari-blue`,
    `mnemba-snorkeling`, `prison-island-nakupenda`, `nakupenda-sandbank`,
    `sunset-dhow-cruise`, `jozani-forest`, `kizimkazi-dolphin-tour`.
  - Tours with no prior content FAQs, now with 5–6 FAQs: `chumbe-island`,
    `kuza-cave-seaweed`, `mikumi-nyerere-day-safari`,
    `saadani-national-park-safari`, `selous-nyerere-fly-in-safari`,
    `serengeti-3day-flyin`, `village-community-tour`.
  - Deposit dollar examples are omitted where the catalogue's percentage and
    legacy `depositAmount` disagree, so the visible answer stays accurate.
- **Visible/schema parity** — `src/_includes/seo.njk` already builds the single
  `FAQPage` from `tourContent[tour_slug].faqs`; all 23 English tour/package
  pages now emit matching FAQ markup (4 package pages without content FAQs use
  the shared default set).
- **`.eleventy.js`** — `catInfo` formats numeric catalogue fields with en-US
  thousands separators.
- **`src/pages/self-drive.njk`** — removed stray literal `$` prefixes before
  `catInfo("display")`, `catInfo("tieredDisplay")` and `depositPercent` so
  prices render once (e.g. `$1,050` monthly, `20%` deposit, no `$$` or `$20%`).
- **`seo-research/data/all-services-serp-2026-12-17.{csv,json}`** — raw
  43-service Serper/autocomplete sweep committed as evidence.

No ratings, reviews, search volumes or non-catalogue rates were added.

## Verification

- `npm run build`: exit 0 — sitemap 311 URLs OK, all image references resolve.
- `npm test`: 219/219 passing.
- Full `dist/**/*.html` audit: 474 HTML files, 1,096 JSON-LD blocks, 0 invalid;
  323 pages with FAQPage, 0 duplicate FAQPage; 0 visible-vs-schema FAQ
  mismatches on tour pages.

# Independent Verification — PR #3 (`seo-research`)

**Date:** 2026-12-15 · **Verifier:** mercury-3 (read-only session; the only file written is this one)
**Scope:** PR #3 (https://github.com/Kaicho7/spiceandsail/pull/3), branch `seo-research` vs `master`.

---

## Item 1 — Secrets scan: **PASS (none found)**

Commands used:
```
git diff master...seo-research | grep -inE "AIza[0-9A-Za-z_-]{20,}|gho_[0-9A-Za-z]{20,}|cfat_[A-Za-z0-9]{20,}|github_pat_|-----BEGIN [A-Z ]*PRIVATE KEY-----|private_key|client_email|service_account|steady-life|SERPER_API_KEY=.{8,}|FIRECRAWL_API_KEY=.{8,}|APIFY_API_KEY=.{8,}|TAVILY_API_KEY=.{8,}|EXA_API_KEY=.{8,}|CLOUDFLARE_API_TOKEN=.{8,}|STAFF_PASSCODE|G-XXXX|apify_api_|tvly-|fc-[0-9a-f]{20,}|e2c6bb90"
git log -p master..seo-research | grep -inE "..."   # same pattern set
git diff master...seo-research | grep -cE "df9f[0-9a-f]{36}"     # -> 0
git log -p master..seo-research | grep -cE "df9f[0-9a-f]{36}"     # -> 0
git ls-files | grep -iE "\.env|credential|service-account|key\.json"
git check-ignore .env .env.local seo/CREDENTIALS-ACCESS.md
```

Results:
- **All pattern hits are code/path references only**, never values: the GSC key file *path* (`~/Downloads/steady-life-515917-r7-74d7bf342049.json`), Python imports (`from google.oauth2 import service_account`), and env-var *names* inside loader regexes (`CLOUDFLARE_API_TOKEN=`, `SERPER_API_KEY=`).
- Zero occurrences of the 40-hex Serper key format, `gho_`/`cfat_`/`AIza`/`github_pat_` tokens, PEM private keys, service-account JSON fields, or passcodes.
- `.env`, `.env.local`, `seo/CREDENTIALS-ACCESS.md` are all confirmed **ignored** (`git check-ignore` exit 0) and not tracked; only `.env.example` is tracked.
- **Partner rate/contract data**: no `ratesStatus`, `"partner": true`, deposit/commission numbers, or contract JSON content appears anywhere in the PR diff, branch history, or new pages. New pages only say commission/net-rate terms are “agreed directly” and carry `TODO_OWNER` placeholders. (File `src/data/hotel-contracts.json` is pre-existing on master and untouched by this branch — I verified `git diff master...seo-research -- src/data/hotel-contracts.json` is empty.)

---

## Item 2 — Cloudflare 84.6%: **PASS (semantics clarified)**

What it measures: **84.6% = the share of zone *requests* (last 30 days, Nov 15–Dec 15 2026) that Cloudflare classified with `requestSource = "eyeball"`** — i.e., requests from a genuine end-user browser as seen at the edge. It is **not** a bot/crawler share. The remaining 15.4% are edge/CDN machine flows: `earlyHintsCache` (14.9%, automated early-hints cache prefetch) and `edgeWorkerFetch` (0.5%, our Workers/edge calls) — these are not humans, but they are also not search-engine bots.

Exact query + fields (`seo-research/scripts/pull_cloudflare.py` lines 61–68, 92–96, 103–108):
```
query { viewer { zones(filter:{zoneTag:"0d5fc7ee0d4ef04cd5ba675e032a22bd"}) {
  httpRequestsAdaptiveGroups(limit:10000, filter:{datetime_geq:"2026-11-15T00:00:00Z", datetime_lt:"2026-12-15T00:00:00Z"}) {
    count dimensions { clientRequestPath clientCountryName requestSource }
  } } } }
```
- `count` = number of zone requests per group.
- `dimensions.requestSource` = Cloudflare's classification of the request source.
- Aggregation in script: `sources[s] += n`; `eyeball = sources.get('eyeball', 0)`; share = `100*eyeball/total`.

Computed from `data/cf_request_source.csv` (renamed from `cf_bot_share.csv`; label changed from “bot share” to “non-eyeball edge traffic”):
```
eyeball        111022  84.615
earlyHintsCache 19542  14.894
edgeWorkerFetch    645   0.492
total           131209 → eyeball share = 111022/131209 = 84.6%
```
> Caveat: the earlier label “bot share” was wrong and has been renamed to **non-eyeball edge traffic**. Cloudflare's `requestSource` is an edge classification, **not** a bot-detection score; **no real bot figure exists** from this data. Only `requestSource=eyeball` (84.6%) represents human-browser requests.

---

## Item 3 — GSC totals & anonymized-query test: **PASS (measured, not guessed)**

Re-pulled read-only, same window (2025-08-15 → 2026-12-15), property `sc-domain:spiceandsail.com`:
```
QUERY-LEVEL: rows=733 clicks=3 impressions=2525
PAGE-LEVEL : rows=347 clicks=55 impressions=5445
```
- **Correction (per prepare-for-merge task):** the GSC Search Analytics API **never returns anonymized rows** (empty-key rows are not produced by this API). Therefore “zero empty-key rows” is **not evidence** and the earlier phrasing is withdrawn.
- The gap is real: query-level totals (3 clicks / 2,525 impressions) ≠ page-level totals (55 clicks / 5,445 impressions). **52 of 55 clicks have no query attached at the query level**; the page-only dimension carries ~2,760 extra impressions with no query-level record at all.
- Cross-check: combined [query,page] pull totals ≈ query-level (2,685 impressions / 3 clicks), confirming the query-side numbers.
- Distribution check: 438 queries have exactly 1 impression; 190 have 2–4; total from low-volume queries is small vs the gap → consistent with GSC omitting low-volume/aggregated web impressions from the query dimension (privacy aggregation), but this cannot be *proven* from the API. Per-search-type test shows the extra page impressions are **web** (image adds a separate 380 impressions; video/news/discover/googleNews = 0), so it is not an image/search-type artifact.
- Consequence: `keywords_ranked.csv` rests on ~3 clicks of query data → **page-level GSC data is the primary prioritization source**; the query file is used for topic mapping only.
- Note: dimension totals otherwise disagree (countries/devices = 4,169 impressions / 24 clicks), a known quirk of GSC dimension sampling on this property.

---

## Item 4 — GA4 tracking wiring: **PASS (code verified; 0 explained)**

How each conversion is tracked (file:line evidence):
| Funnel step | Event(s) | Location |
|---|---|---|
| Enquiry form (contact) | `lead_submitted` + `enquiry_submit` | `public/js/main.js:262,269` (after `POST /api/lead` success) |
| Enquiry form (airport) | `lead_submitted` + `enquiry_submit` | `public/js/main.js:399-400` |
| WhatsApp click (any `wa.me` link) | `whatsapp_conversion_click` + `whatsapp_click` (+ `_transfer`/`_tour` variants) | `public/js/main.js:524-526` |
| “Check price & book” button | `quote_started` + `booking_click` | `public/js/main.js:491,495` |
| Booking form submit | `concierge_booking_opened` + `booking_click` + `enquiry_submit` | `public/js/eco-swahili.js:54` |
| Phone link (`tel:`) | `phone_call_click` | `public/js/main.js:531` |
| Event whitelist | all of the above listed | `public/js/sns-ga4-config.js:13-22` |

**Why `lead_submitted` shows 0 in `data/ga4_events.csv`:** GA4 only runs after consent (`sns-analytics-consent === 'granted'`; `sns-ga4-config.js`), and the 16-month tracked traffic is tiny (313 `page_view`, 100 `session_start`, 55 users). Only **3** `form_start` events ever fired, and none completed a tracked form in that window — so 0 `lead_submitted` is **consistent with no successful tracked submission**, not with a broken send. The site **does** send it: the call fires inside the success branch of the `/api/lead` fetch (`main.js:262`), and `lead_submitted` is in the GA4 event whitelist. (Remote GA4 key-event settings are an owner-side UI action, not code.)

---

## Item 5 — New-page factual claims: **PASS with findings (unsourced → TODO_OWNER)**

Sources consulted: `src/data/site.json` (address/hours), `src/_includes/seo.njk` (licence), `src/data/hotel-contracts.json` (partner statuses/areas), `src/data/tours.json` + tour pages (`src/pages/tours/*.njk`), attraction pages (`dist/attractions/…`), safari pages (`src/pages/safaris.njk`, `src/pages/blog/safari-from-zanzibar-guide.njk`), area pages (`src/pages/areas/*.njk`).

| Page | Claim | Source status |
|---|---|---|
| `/areas/mbuzini/` | “hear based here… office in Mbuzini”, “human confirmation from Mbuzini” | **Sourced** — `site.json.address.short`; trust line in `whatsapp-booking-panel.njk` |
| | Weather seasons Jan–Feb/Jun–Oct dry; Mar–May/Nov–Dec wet | **Sourced** — same season table in area pages (e.g. `src/pages/areas/paje.njk`) |
| | “sits on the south-west coast … quieter, less touristy … fishing, farming” | **Unsourced** — no repo geodata/claim |
| | “easy base for exploring south and west” | **Partly unsourced** (editorial) |
| `/blog/where-to-stay-in-zanzibar/` | Partner areas (Stone Town View, The Island Stonetown, Mkeka, Le Paradis, The One) | **Sourced** — `hotel-contracts.json` (areas/status) |
| | “Paje kite hub; winds Jun–Sep & Dec–Mar” | **Sourced** — `src/pages/areas/paje.njk` wind block |
| | “Jambiani quieter / fishing village” | **Sourced** — `src/pages/areas/jambiani.njk` |
| | “Nungwi livelier… Kendwa quieter long wide beach” | **Unsourced** |
| | “Kiwengwa widest stretch of resort beach” | **Unsourced** |
| | “Matemwe best base for snorkelling/diving” | **Unsourced** |
| | “Jambiani low-tide pools” / “long reef lagoon” | **Unsourced** |
| `/blog/sunset-dhow-cruise-guide/` | 2–3 hours; fruit/drinks; departures Nungwi/Kendwa/Stone Town; weather guarantee; marine fees upfront | **Sourced** — `src/pages/tours/sunset-dhow-cruise.njk` (lines 19,40-42,74,83,106) |
| `/blog/prison-island-vs-nakupenda/` | Changuu: tortoises “some over a century old”, 19th-century prison/quarantine, peacocks; Nakupenda: white sandbar at low tide, snorkelling, seafood lunch; boats from Stone Town | **Sourced** — `src/pages/tours/prison-island-nakupenda.njk` (“192 years old”, “Over a century”); `dist/attractions/prison-island-changuu/index.html` (1893 quarantine); `dist/attractions/nakupenda-sandbank/index.html` (seafood lunch, low-tide sandbar); veg option: `src/pages/tours/nakupenda-sandbank.njk` “optional upgrade” (wording differs slightly) |
| `/blog/zanzibar-2-day-safari-guide/` | Fly ZNZ→park; return flights, 4x4, park entry, meals/lodge, transfers included | **Sourced** — `src/pages/safaris/mikumi-day-trip.njk` (return flights, 4x4, park passes, guide, lunch); 2-day Southern Circuit exists in `src/pages/blog/safari-from-zanzibar-guide.njk` |
| | Mikumi wildlife (lions, elephants, giraffes, buffalo) | **Sourced** — Mikumi card (“Excellent for lions, elephants, Cape buffaloes, giraffes…”) |
| | Selous/Nyerere: “Africa’s largest game reserve”, Rufiji boat safaris | **Sourced** — `src/pages/safaris.njk:118` |
| | Saadani closest (~25 min) | **Sourced** — safari guide flight table (~25 min Saadani) |
| | “Mikumi most accessible big-game park” (wording) | **Partly unsourced** — repo says “most popular island add-on”, not “most accessible” |
| `/groups-corporate/` | Operated by Phima East Africa Ltd, reg Z0000093570, Mbuzini base; runs tours/transfers/packages | **Sourced** — `src/_includes/seo.njk` (legalName + identifier), `site.json.address`, tours data |
| | B2B/net-rate/commission terms | **Placeholder only** (TODO_OWNER), no numbers |
| `/hotel-partners/` | Five partner hotels + areas | **Sourced** — `hotel-contracts.json` (all five have `partner:true`; areas match) |
| | “verified/confirmed partners” | **Sourced** — statuses `contracted`/`confirmed` in contract file |
| `/packages/stay-and-sail-le-paradis/` | Le Paradis confirmed partner in Kibigija, Jambiani | **Sourced** — `hotel-contracts.json` |
| | Package structure (3 nights + spice farm + Safari Blue) | **Sourced components** — all tours/hotel exist; structure is proposal |
| | Price | **Placeholder only** (TODO_OWNER) |

**Unsourced claims (recommended TODO_OWNER additions — owner_todo.md NOT modified per read-only instruction):**
1. Mbuzini geographic character (“south-west coast, quieter, fishing/farming”).
2. Nungwi/Kendwa/Kiwengwa/Matemwe/Jambiani characterizations (livelier/quieter/widest/best base/low-tide pools/reef lagoon).
3. “Mikumi most accessible” phrasing (missing “most popular” if desired).

---

## Item 6 — Build & tests: **PASS**
```
npm run build   → BUILD_EXIT=0   (459 pages; sitemap OK — 284 URLs)
npm test        → TEST_EXIT=0    (tests 219, pass 219, fail 0)
```

---

## Item 7 — Change scope & master untouched: **PASS**

Complete change set vs `master` (merge-base `2e6c69e`):
- Config: `.gitignore` (only `seo-research/.venv/` + pre-existing owner entry).
- Site code: `public/js/main.js`, `public/js/eco-swahili.js`, `public/js/sns-ga4-config.js` (GA4 events), `src/pages/tours/safari-blue.njk` (removed dead meta key).
- New pages: `src/pages/areas/mbuzini.njk`, `src/pages/blog/{where-to-stay-in-zanzibar,sunset-dhow-cruise-guide,prison-island-vs-nakupenda,zanzibar-2-day-safari-guide}.njk`, `src/pages/groups-corporate.njk`, `src/pages/hotel-partners.njk`, `src/pages/packages/stay-and-sail-le-paradis.njk`.
- Deliverables: `seo-research/**` only.
- **Nothing else**: no `.env*`, no `dist/` (ignored), no `node_modules`, no `src/data/*` changes, no root docs.

Master: local `master` still at `2e6c69e` (unchanged by us — `git branch -v` shows behind 8). **Note:** `origin/master` advanced to `a02f3bc` with 8 commits *after* this branch was created (external work: transfers, visa-guide links, GBP review CTA, etc.). We did not touch them; PR #3 may need a rebase/merge of current master before merging (owner decision).

---

## Verdict

| Item | Result |
|---|---|
| 1 Secrets | **PASS** — none found (commands above) |
| 2 Cloudflare 84.6% | **PASS** — measures `requestSource=eyeball` share (human browser), not bots |
| 3 GSC gap | **PASS** — gap real; query-level data omits 52/55 clicks (GSC privacy aggregation; the API never returns anonymized rows, so “zero empty-key rows” is not evidence); page-level GSC is the primary prioritization source |
| 4 GA4 tracking | **PASS** — all four paths wired; `lead_submitted`=0 explained by consent-gated, tiny tracked traffic (3 form_start, 0 completions), code sends it |
| 5 New-page claims | **PASS with findings** — 3 claim-groups unsourced → owner_todo recommendations (not edited) |
| 6 Build/tests | **PASS** — build 0, tests 219/219, exit 0 |
| 7 Scope/master | **PASS** — only listed files changed; local master untouched; origin/master advanced externally |

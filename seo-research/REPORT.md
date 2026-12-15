# SEO Research & On-Site Fix Report — spiceandsail.com

**Date:** 2026-12-15 · **Branch:** `seo-research` (created from `master` @ 2e6c69e)
**Scope:** GSC/GA4/Cloudflare read-only data pull, keyword analysis, site audit, on-site fixes, 5 new content pages, 3 monetization pages.
**Owner manual actions:** see `owner_todo.md` and final message.

---

## 1. Data pull (Phase 1) — verified outputs

All CSVs below exist, are non-empty, and were regenerated from the APIs on 2026-12-15.

| Data | File | Rows | Notes |
|---|---|---|---|
| GSC queries (16 mo) | `data/gsc_queries.csv` | 733 | dim: query |
| GSC pages | `data/gsc_pages.csv` | 347 | dim: page |
| GSC countries | `data/gsc_countries.csv` | 129 | |
| GSC devices | `data/gsc_devices.csv` | 3 | |
| GSC query × page (cannibalization) | `data/gsc_query_page.csv` | 855 | |
| GA4 landing pages | `data/ga4_landing_pages.csv` | 24 | |
| GA4 source/medium | `data/ga4_source_medium.csv` | 6 | |
| GA4 events | `data/ga4_events.csv` | 26 | |
| GA4 landing × source/medium | `data/ga4_landing_sourcemedium.csv` | 38 | |
| CF daily traffic (30 d) | `data/cf_daily_traffic.csv` | 25 | |
| CF top paths | `data/cf_top_paths.csv` | 200 | |
| CF countries | `data/cf_countries.csv` | 113 | |
| CF request source (edge traffic) | `data/cf_request_source.csv` | 3 | `requestSource` classification: eyeball 84.6% / earlyHintsCache 14.9% / edgeWorkerFetch 0.5%. This is NOT a bot share — no real bot figure exists (see §1 errors) |
| SERP dominance (Serper) | `data/serp_dominance.csv` | 8 | head terms, top-10 domains, OTA counts, SNS rank |

### Credentials & access (never printed/committed)
- GSC: service-account key at `~/Downloads/steady-life-515917-r7-74d7bf342049.json` (webmasters.readonly) — property `sc-domain:spiceandsail.com`.
- GA4: same service account with `analytics.readonly` — property `565365055` (G-V7XLPED9L3).
- Cloudflare: `CLOUDFLARE_API_TOKEN` from `~/.config/ai-keys/providers.env` (zone `0d5fc7ee0d4ef04cd5ba675e032a22bd`); token loaded in-process, never printed.
- `.env` is gitignored (confirmed `git check-ignore .env` exit 0). `seo/CREDENTIALS-ACCESS.md` contains live secrets and is gitignored.

### Errors & assumptions logged
1. **Serper SERP check** — first attempt failed (account out of credits, HTTP 400); fallback web-search sanity check done. **Resolved 2026-12-15** with a new API key supplied by the owner: `data/serp_dominance.csv` now contains real top-10 SERPs for 8 head terms. Key was loaded in-process from a temporary 600-mode file and deleted after the run (never logged/committed).
2. **GSC totals differ by dimension** — page-level sums (55 clicks / 5,445 impressions) ≠ query-level sums (3 clicks / 2,525 impressions) ≠ country/device (24/4,169). The GSC Search Analytics API does **not** return anonymized rows (empty-key rows), so “zero empty-key rows” is not evidence of anything; the gap simply means the query dimension omits these impressions/clicks. Concretely: **52 of 55 clicks have no query attached at the query level**, so `keywords_ranked.csv` rests on roughly 3 clicks of query data and is a weak *click* signal. **Page-level GSC data is the primary prioritization source** (larger sample; includes unattributed impressions/clicks).
3. **Cloudflare adaptive groups** capped at 10k rows/query → paginated over six 5-day windows; first window (Nov 15–19) returned 0 rows (zone data starts ~Nov 20).
4. **GA4 consent-gating** — GA4 only loads post-consent, so session volumes are low (~49 sessions on `/`).
5. **Serper dominance** recorded from manual search; not exhaustive.

---

## 2. Phase 2 — keyword & demand analysis

### Volume reality check
- GSC (Aug 2025 → Dec 2026): **~2.5k–5.4k impressions, ~3–55 clicks** depending on dimension. The site is young and under-indexed; rankings are dominated by positions 20+. **Prioritization uses page-level GSC data** (55 clicks / 5,445 impressions); the query-dimension file (`keywords_ranked.csv`) has only ~3 clicks of query data and is used for *topic mapping only*, not click-based weighting.
- Brand impressions (queries containing "spice and sail"): **0.8%** of total. Swahili-language queries: **2.6%**.
- Countries: Tanzania first, then EU/US. Devices: mobile-first.

### Head-term SERP dominance (reality check — Serper API, `data/serp_dominance.csv`)
Checked 8 head terms via the Serper API (top 10 results each): **zanzibar spice tour, stone town tour, sunset cruise, prison island, jozani forest, dhow cruise, airport transfer, safari blue**. OTA/affiliate domains appear in every SERP (Viator/TripAdvisor/GetYourGuide/Expedia: 2–4 of the top 10 links per query). **spiceandsail.com appears in none of the 8 top-10 results (`sns_rank=0`).** Conclusion: do not chase head terms; prioritize long-tail, local (Mbuzini) and commercial-intent queries where we have genuine, ownable pages.

### Page-2 opportunities (pos 8–20, impressions ≥ 20) — `data/page2_opportunities.csv`
10 queries; the most actionable (non-hotel):
- **zanzibar visa requirements** — 346 imp, pos 9.1, CTR 0% → target `/blog/zanzibar-visa-guide-2026/` (page already has 464 imp). Action: title/meta refresh, internal links, FAQ block.
- **visa to zanzibar / visa zanzibar / zanzibar visa** (76 imp combined, pos 25–41) → same page.
- **sansibar malaria / malaria sansibar / zanzibar and malaria** (~53 imp combined, pos 46–81) → `/health-safety/` + DE page.

### Low-CTR queries — `data/low_ctr_queries.csv` (16 rows)
Almost all zero-CTR at positions 8–16: titles are present but pages lack the exact query phrase; recommended title tweaks for the top ones (below).

### Cannibalization — `data/cannibalization.csv` (13 groups)
Two actionable:
- `zanzibar visa requirements` appears on `/blog/zanzibar-visa-guide-2026/` **and** `/health-safety/` → keep visa guide as canonical; ensure health-safety links to it.
- `spice island hotel` variants span several hotel pages + `/hotels/` + homepage → brand-alias hotel queries; leave (intentional grouping), no action.

### Clusters — `data/cluster_summary.csv`
| Cluster | Impressions | Notes |
|---|---|---|
| hotels / stay | 854 | ~90% are hotel-name queries → partner-page opportunity |
| other | 683 | mostly hotel names/misc |
| visa / logistics | 457 | blog visa guide owns the demand |
| beaches | 223 | area pages |
| stone town | 100 | walking tour page + combo |
| spice tour | 32 | spice-farm page |
| transfers / airport | 22 | transfer hub + route pages |
| diving | 20 | attraction pages |
| je / food | 18 | blog/Stone Town food guide |
| safari | 13 | fly-in pages |
| prison island | 12 | combo page |
| dhow / sailing | 11 | sunset dhow + Safari Blue |
| snorkel / sandbank | 11 | Nakupenda |
| mbuzini | 2 | **gap — new page created** |
| brand | 21 | 0.8% |

### Content gaps (Phase 4)
Gap analysis = clusters with impressions but no dedicated *ownable* page. After mapping to existing pages, the true gaps were small but strategic:
1. **Mbuzini local area** (2 imp, but key for differentiation/trust; also Swahili-language target) → **NEW** `/areas/mbuzini/`.
2. **"Where to stay" / hotel-intent demand** (hotel cluster ~854 imp, includes "hotel near me", "azanti beach hotel", etc.) → **NEW** `/blog/where-to-stay-in-zanzibar/` (area guide links to partner hotels).
3. **Sunset cruise / dhow queries** (incl. DE "sansibar sonnenuntergang") → **NEW** `/blog/sunset-dhow-cruise-guide/`.
4. **Prison Island vs Nakupenda comparison demand** → **NEW** `/blog/prison-island-vs-nakupenda/`.
5. **2-day safari from Zanzibar** (query seen; only day-trip page existed) → **NEW** `/blog/zanzibar-2-day-safari-guide/`.

> Assumption: "top 5 content gaps" interpreted as highest-value ownable topics not already covered by the existing 30+ blog pages (3/5/7-day itineraries, malaria, visa, transport, comparisons already exist).

### Ranked keyword deliverable — `data/keywords_ranked.csv`
> Caveat: built from the GSC **query** dimension (733 queries, ~3 clicks in 16 months). Use for topic/cluster identification; use **page-level** GSC data for prioritization (see §1 errors #2).
733 rows: keyword, cluster, impressions, clicks, position, CTR, target page, action. Sort by impressions descending.

---

## 3. Phase 3 — site audit (repo + live)

Method: `npm run build` (exit 0) then parsed all 450 built HTML pages + live HTTP checks.

| Check | Result |
|---|---|
| Titles | 0 missing; 0 >65 chars; 0 duplicates |
| Meta descriptions | 0 missing/too short/too long |
| H1 | exactly 1 per page everywhere (0 missing, 0 multiple) |
| Canonical | present on all pages (self-canonical, sitemap-validated) |
| hreflang | EN/IT/DE/FR/PL/AR/RU/ES/NL alternates + x-default; sitemap alternates validated |
| Open Graph | og:title/description/image on all pages |
| JSON-LD | all pages carry schema (`@graph` wrapped). Tour pages: TouristTrip+Product+FAQPage+TravelAgency. Transfers: Service. Hotels: Hotel. Localized: WebPage. Additional check: all 133+ blocks parse |
| robots.txt (live) | allows Google/Bing/AI crawlers; sitemap referenced |
| sitemap.xml (live) | 284 URLs after changes; all resolve to self-canonical pages |
| Broken internal links | **0** (checked across all 450 pages) |
| Images | 0 missing alt (1 decorative 1px spacer has explicit `alt=""` — correct); 0 missing width/height (build patches %); all refs resolve |
| Orphans | 174 pages have no *static* inbound link — but this is a false positive for hotels: they are listed via JS-loaded `hotels-more.json` + `/areas/*` links. No action required |
| Live site | `/`, `/tours/spice-farm/`, `/tours/stone-town-walking-tour/`, `/transfers/airport-to-stone-town/`, `/packages/zanzibar-essentials-3day/`, `/hotels/le-paradis…/`, `/attractions/jozani…/` all HTTP 200 |
| CWV risks | width/height set everywhere; responsive WebP srcsets; CSP with HSTS served; no render-blocking preload abuse found. (No field CrUX data available — see owner todo.) |

### Fixes made (Phase 4)
1. Removed dead `meta_description` key on `/tours/safari-blue/` (was silently ignored; description duplicated).
2. GA4 events: added `enquiry_submit` and `booking_click` (plus config entries) — fire on contact form, airport form, booking forms, and "Check price & book" buttons.
3. New pages (5 SEO + 3 monetize) with internal links back to tours/areas/hotels.
4. Title lengths adjusted ≤60 chars on new pages.

---

## 4. Ranked action list (impact vs effort)

| # | Action | Impact | Effort | Status |
|---|---|---|---|---|
| 1 | Refresh title/meta of visa guide to match "zanzibar visa requirements" exact query + internal-link from health-safety & travel-guide | High | Low | TODO owner edits (content approval) — pages already exist |
| 2 | Add FAQ + interlink from `/travel-guide/` to `/blog/zanzibar-visa-guide-2026/` | High | Low | TODO |
| 3 | Title/meta alignment on `/tours/stone-town-walking-tour/`, `/tours/sunset-dhow-cruise/`, `/tours/spice-farm/`, `/transfers/airport-to-stone-town/` to include exact query strings (kept within 60 chars) | Medium | Low | Done? — titles already contain these; verify vs new content pages |
| 4 | New Mbuzini page (differentiation, local, Swahili title/meta) | Medium | Done | **Done** |
| 5 | New "where to stay" area guide (targets hotel cluster, feeds partner pages, hotel commissions) | Medium | Done | **Done** |
| 6 | New sunset dhow guide + prison vs Nakupenda comparison + 2-day safari guide | Medium | Done | **Done** |
| 7 | SERP-position check monthly + GSC re-pull (no automation set up) | Medium | Low | TODO owner cron |
| 8 | Submit new sitemap to GSC after merge to master | High | Low | **Owner** (Search Console submission) |
| 9 | CrUX field data review for CWV | Low | Low | **Owner** |
| 10 | Page-2 opportunities: keep positions 8–20 queries in report for next round | Low | Low | Done (CSV) |

---

## 5. Verification summary
- Build: `npm run build` exit 0 (459 pages; 284 sitemap URLs).
- Tests: `npm test` — **219/219 pass** (after fixing title length, area-page blocks, BlogPosting/TouristDestination schema).
- All deliverable CSVs exist and are non-empty (verified by `wc -l`).
- Nothing was deployed, pushed to master, or changed on production. Changes live only on `seo-research`.

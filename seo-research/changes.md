# changes.md — every file changed and why (SEO task)

Branch `seo-research`; commits `51bae9a..db1b44e` (+ monetize commits listed separately in `changes_monetize.md`).

| File | Change | Why |
|---|---|---|
| `.gitignore` | added `seo-research/.venv/`, kept owner's `seo/CREDENTIALS-ACCESS.md` entry | never commit venv / secrets |
| `seo-research/scripts/pull_gsc.py` | new | read-only GSC pull (16 mo, queries/pages/countries/devices) |
| `seo-research/scripts/pull_ga4.py` | new | read-only GA4 pull (landing, source/medium, events) |
| `seo-research/scripts/pull_cloudflare.py` | new | read-only CF pull (daily traffic, paths, countries, request-source split: eyeball vs non-eyeball edge traffic — no real bot figure) |
| `seo-research/scripts/analyze.py` | new | Phase-2 analysis → ranked keywords, page-2, low-CTR, cannibalization, clusters, gaps |
| `seo-research/scripts/audit_site.py` | new | Phase-3 audit of built dist (titles, metas, H1, schema, links, orphans) |
| `seo-research/scripts/serp_check.py` | new | SERP dominance check (blocked: Serper out of credits; fallback used) |
| `seo-research/data/*.csv` | new (12 files) | all API outputs — verified non-empty |
| `src/pages/tours/safari-blue.njk` | removed duplicate `meta_description` front-matter key | dead key was ignored; risk of stale meta |
| `public/js/sns-ga4-config.js` | added `enquiry_submit`, `booking_click` to tracked-event map | conversion visibility |
| `public/js/main.js` | fire `enquiry_submit` on contact + airport forms; fire `booking_click` on "Check price & book" | conversion tracking |
| `public/js/eco-swahili.js` | fire `booking_click` + `enquiry_submit` on booking-form handoff | conversion tracking |
| `src/pages/areas/mbuzini.njk` | **new page** `/areas/mbuzini/` | content gap: local Mbuzini guide (Swahili title/meta), includes Weather Guide + partner-hotel card section per repo conventions |
| `src/pages/blog/where-to-stay-in-zanzibar.njk` | **new page** (blog) | content gap: area-by-area stay guide linking to partner hotels |
| `src/pages/blog/sunset-dhow-cruise-guide.njk` | **new page** (blog) | content gap: sunset dhow demand |
| `src/pages/blog/prison-island-vs-nakupenda.njk` | **new page** (blog) | content gap: comparison demand |
| `src/pages/blog/zanzibar-2-day-safari-guide.njk` | **new page** (blog) | content gap: 2-day safari from Zanzibar |
| `seo-research/REPORT.md` | new | findings, assumptions, errors, ranked actions |
| `seo-research/keywords_ranked.csv` (+ data files) | new | ranked keyword deliverable |
| `seo-research/PR_DESCRIPTION.md` | new | PR description (see file) |

## 2026-12-26 — Semrush MCP session (live API data)

New: Semrush MCP server wired into OpenCode (`~/.config/opencode/opencode.json`, key at `~/.config/ai-keys/semrush.key`, chmod 600). All data below is live Semrush API data pulled 2026-12-26 (US database).

| File | Change | Why |
|---|---|---|
| `seo-research/data/disavow-2026-12-26.csv` | new | 5 spam link-seller domains linking to spiceandsail.com with per-link evidence (Semrush backlinks report) |
| `public/disavow.txt` | new | Google disavow file (domain-level). **Owner action: submit manually at search.google.com/search-console → Disavoy Links** |
| `src/pages/areas/stone-town.njk` | new "Explore Other Zanzibar Areas" section linking nungwi/kendwa/paje/jambiani/matemwe/chake-chake + where-to-stay guide | `stone town` (9,900/mo), `stone town zanzibar` (3,600/mo) — colorsofzanzibar ranks 43/48, we're absent; internal links to area pages |
| `src/pages/tours/stone-town-walking-tour.njk` | Old Fort mention now links `/attractions/old-fort-cultural-desk/` | `old fort zanzibar stone town` (70/mo, pos 72) — pass authority to the ranking page |
| `src/pages/blog/stone-town-walking-tour-guide.njk` | Old Fort links to attraction page; new intro link to `/areas/stone-town/`; dateModified bumped | same keyword cluster + area-page authority |
| `src/pages/blog/where-to-stay-in-zanzibar.njk` | Jambiani section now links Kuza Cave + Kuza Cave & Seaweed tour; dateModified bumped | `kuza cave` (110/mo, pos 49) needs internal links from strong pages |
| `src/pages/travel-guide.njk` | "Where Is Zanzibar?" paragraph now includes "map of Zanzibar, Tanzania" phrasing | `zanzibar tanzania map` (2,400/mo, KD 33), `map of zanzibar` (590/mo) — zantours ranks 15/30, we're absent |

### Semrush findings logged (data in this commit)

- **Domain overview** (10 units): AS 6, rank 16.49M, 30 keywords, 0 traffic, 6 Local Pack keywords, 25 AI Overview keywords.
- **Backlink overview** (40 units): 391 backlinks / 237 refdomains, 86% nofollow. 5 spam link-seller neighbours (AS 2): authority-links.website, backlink-deals.shop, high-da-backlinks.shop, seo-packages.shop, editorlinks.xyz → disavow list. Evidence: fabricated testimonials ("sales doubled after guest posting") + auto-generated PBN pages.
- **Keyword gap vs local competitors** (1,600 units): naruzanzibar.com / zantours.com / colorsofzanzibar.com / mipangotours.com own all head terms (zanzibar 90.5k, zanzibar tanzania 14.8k, stone town 9.9k, where is zanzibar 6.6k, map of zanzibar etc.); we hold 0 of them. Easiest wins identified: `zanzibar where is` (1,300/mo, KD 5), `zanzibar island tanzania` (880/mo, KD 12), `nungwi` (720/mo, KD 16 — own area page exists), `zanzibar visa requirements` (720/mo, KD 46 — our guide exists, naruzanzibar ranks 30).
- **Unit spend this session**: 5,700 of 50,010 (44,390 left) — all reports itemized above.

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

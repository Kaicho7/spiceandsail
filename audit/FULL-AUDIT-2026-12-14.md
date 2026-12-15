# Full Audit: spiceandsail.com — 2026-12-14

**Scope:** codebase (`/home/efatha/spiceandsail`, branch `master`) + live site `https://spiceandsail.com`.
**Method:** full pipeline `npm run build` + `npm test`; live HTTP header/redirect/robots/sitemap checks; 12-page head-content extraction (title/desc/canonical/H1/schema/hreflang); sitemap↔build coverage diff; 114-URL internal-link crawl; live OG/Twitter/asset checks; fresh GSC query via service account. Read-only — nothing changed, pushed, or deployed.

---

## Executive Summary

**Score: 94 / 100.** The site is in its best state of all five recorded audits. All 219 tests pass with the full build pipeline, the live site serves correct security headers, redirects, meta, hreflang and schema, and Search Console shows accelerating growth. Remaining items are operational (release hygiene, header drift, one transient 500), not structural.

| Area | Result |
|---|---|
| Build | ✅ 459 pages, 1000 files copied, 29.5 s, exit 0 |
| Tests | ✅ **219/219 pass, 0 fail** |
| Live security headers | ✅ HSTS, CSP, nosniff, XFO, permissions-policy, referrer-policy |
| Redirects | ✅ http→https 301, www→apex 301, missing-slash 308, junk→404 |
| robots.txt | ✅ allows Google + all AI answer engines (GPTBot, ClaudeBot, PerplexityBot, …) |
| Meta / canonical / single H1 | ✅ 12/12 sampled pages clean |
| hreflang | ✅ 91 alternate blocks, fully symmetric, 0 dangling |
| Structured data | ✅ per-page: Product, Offer, FAQPage, BreadcrumbList, TouristTrip, AggregateRating, LodgingBusiness… |
| Sitemap | ✅ 276 URLs, all built, 0 dangling; local == live |
| Internal links | ✅ 114 sampled links from /, /tours/, /transfers/, /hotels/ — 100% 200 |
| OG/Twitter/og:image/favicon | ✅ complete and reachable |
| GSC (90 days, API) | ✅ 54 clicks / 5,240 impressions, data through 2026-12-12 |

---

## Findings

### ⚠️ 1. Uncommitted work on `master` (release hygiene)
Working tree: **20 modified files (+1409/−637)** plus untracked `public/videos/` and 3 new Mnemba images. Since push to `master` auto-deploys to production, the tree holds unverified, undeployed changes (dark-mode contrast, travel-guide dorm pricing, hotels filter, videos passthrough). Recommendation: finish, run `npm run build && npm test`, commit and push per project policy — or stash. Files include `.eleventy.js` (+1 line: videos passthrough — safe), `seo.njk`, 5 tour/page templates, 6 public JS/CSS assets, 1 test.

### ⚠️ 2. `_headers` ↔ live drift
Live response differs from the committed `_headers` file:
- Live HSTS lacks `preload` (file has `; preload`).
- Live CSP lacks `media-src 'self'` (file has it).
Cause: Cloudflare dashboard rules (Transform/Page Rules) partially override the file. With `public/videos/` now shipping, confirm video responses still satisfy CSP. Recommendation: pick one source of truth (either the file or dashboard rules) and reconcile.

### ⚠️ 3. Transient 500 on `/zanzibar-cultural-experiences/`
2 of 3 requests returned **500** at ~18:53–18:57 UTC; then 200 on 12/12 retries (TTFB ~0.3 s). Page is built, in sitemap, linked from 5 nav pages. Most likely a transient Cloudflare Pages function/worker error. Action: check the Pages project error log; re-probe in 24 h.

### ℹ️ 4. 168 hotel detail pages built but absent from sitemap
`/hotels/<name>/` pages (168) are indexable (no noindex) and internally linked, but not in `sitemap.xml` (276 entries). Excluded utility/redirected routes (`/admin/` — correctly `noindex,nofollow`; `/payment/` — 404; `/safety-health-guide/` — 301; `/tours/mikumi-nyerere-day-safari/` — 301) are all correct. Hotel-detail exclusion looks deliberate; if not, add them for faster discovery. **Decision point, not an error.**

### ℹ️ 5. Localization coverage is partial (by design)
13 EN pages are translated into 7–9 locales (91 blocks). Non-translated routes (e.g. `/it/tour/`) 301 to the EN canonical — consistent, no dangling alternates. Note for content planning: `/tours/`, `/hotels/`, `/safaris/`, `/experiences/`, `/about/` have no localized versions.

### ℹ️ 6. Heavy index pages
`/hotels/` = 244 KB HTML (57 imgs, 48 lazy-loaded — acceptable), `/transfers/` 112 KB, homepage 102 KB. Watch LCP on mobile; consider pagination/virtualization on `/hotels/` only if field data shows pain.

### ✅ 7. Resolved vs prior audits
- 2026-11-22 P0s (cross-page pricing, van capacity, hotel count 198, Mnemba fee, office location, business hours, phone) — **all hold**: `pricing-integrity`, `package-price-integrity`, `photo-integrity`, `hreflang-integrity` tests green.
- 2026-12-03 items (contact address interpolation, hours unification, payment-link error path, review bounds, workflow fix) — green.
- `llms.txt`, hours, email all render from `src/data/site.json` — single source of truth respected. (The "Mon–Sat 09:00–17:00" note in AGENTS.md §7 is outdated; live source of truth is Mon–Sun 06:00–23:00.)

### ✅ 8. Search momentum
GSC last 90 days: **54 clicks, 5,240 impressions** (33 days with data, latest 2026-12-12). Prior audit baseline (Sep 1–Nov 30): 16 clicks / 1,609 imps → ~3.3× growth in both. The older "0 indexed in sitemap summary" discrepancy should be re-read; sampled URL inspections all pass.

---

## Verification evidence

```
npm run build   → 459 files written, 1000 copied, 29.5 s, exit 0
npm test        → 219 pass / 0 fail (34.6 s), exit 0
curl -I /       → 200 + HSTS, CSP, nosniff, XFO, permissions-policy
sitemap.xml     → 276 <loc>, 0 dangling vs 450 built pages
GSC API         → clicks=54, impressions=5240 (2026-09-15..12-14)
```

**Note on method:** running bare `npx eleventy` (per AGENTS.md verification step 1) produces false test failures (`img-dimensions`, CSS minification) because those gates require the post-processing scripts in `npm run build` (`add-img-dimensions.js`, `minify-dist.js`). Verified: after the full pipeline, both pass. **Recommend updating AGENTS.md §1 step 1 to `npm run build`.**

---

*Auditor: OpenCode session, 2026-12-14. Read-only; no files modified except this report. Not committed (project policy: commits are for verified fixes).*

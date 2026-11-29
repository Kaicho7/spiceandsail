# Spice & Sail — Full Audit (Local Codebase + Live Site)

**Date:** 2026-11-29 · **Auditor:** OpenCode session (read-only; no commits, no pushes)
**Local repo:** `/home/efatha/spiceandsail` (master @ `7f82031`, clean tree) · **Live:** https://spiceandsail.com (Cloudflare Pages, edge `server: cloudflare`)

---

## 1. Verdict

The site is in **good health**: build and full test suite pass, all 189 sitemap URLs return 200, live deploy matches local `master` HEAD, security headers are strong, and SEO fundamentals are excellent (Lighthouse SEO 100, Best Practices 100). Most items from the Nov 21–28 audit trail are genuinely fixed.

Material issues remain in four areas:
1. **Internal commercial data exposed to the public** (API responses + inline JSON on every page) — highest priority.
2. **Mobile performance (Lighthouse 57)** driven by Style & Layout cost and a 62 KB catalogue JSON inlined on all 388 pages.
3. **Review pipeline is broken end-to-end**: post-trip automation 503s in production, and newly approved reviews never reach the static site.
4. **Contradictory operational documentation** (deployment target, canonical WhatsApp number) that will misdirect future agents/coders.

---

## 2. Scorecard (all measured this session)

| Check | Result | Evidence |
|---|---|---|
| `npm run build` | **PASS** exit 0 | "✓ all image refs in dist/ resolve · ✅ Sitemap OK — 189 URLs" |
| `npm test` | **PASS 158/158** exit 0 | `ℹ tests 158 / pass 158 / fail 0` (see §6.13 for first-run anomaly) |
| Live URL sweep | **189/189 HTTP 200** | `urls.txt` from live sitemap, parallel curl |
| Lighthouse mobile (simulated) | **Perf 57 · A11y 91 · BP 100 · SEO 100** | FCP 5.7 s, LCP 5.9 s, TBT 200 ms, CLS 0, initial weight 329 KiB / 24 requests |
| Security headers | **Good** | CSP (self + allowlists), HSTS preload, X-Frame-Options, nosniff, referrer-policy, permissions-policy |
| Dotfile exposure | **Clean** | `/.env`, `/.git/config`, `/package.json`, `/.eleventy.js`, `/src/data/site.json` → all 404 |
| Redirects | **Correct** | http→https 301, www→apex 301, `/about.html`→`/about/` 301, retired `/it/hotels/`→`/hotels/` 301, `/tours`→`/tours/` 308, unknown → real 404 (branded, 73 links) |
| hreflang | **Reciprocal + self-canonical** | 8 alternates (en/it/de/fr/pl/ar/ru/x-default) on EN and IT homepages; sitemap xhtml:links validated by tests |
| Live == local HEAD | **Yes** | Fetched homepage vs fresh `dist/index.html`: identical asset refs (live differs only by Cloudflare's injected email-protection script) |
| Contact number integrity | **OK** | No banned fake numbers in src/dist; all 697 `wa.me` links use one number (see §6.7 for docs mismatch) |
| GA4 | **Consent-gated** | No inline `gtag(`; config via `/js/sns-ga4-config.js` behind `/js/sns-consent.js` |

---

## 3. Findings

Severity: **H**igh / **M**edium / **L**ow / **I**nfo. All evidence commands were run this session; outputs in §7.

### F1 — H: Competitor pricing intelligence served by public APIs
`GET /api/catalogue` and `GET /api/quote` (no auth, CORS echo for site origin) return `pricing.basisNote` for services, e.g.:

> `"basisNote": "per person; group tour meets at Forodhani; … anchored at AAA/TripCanvas $29 group, $60-100 private (Tulia Zanzibar); market scan: zanzibarguides group $20-30, JoyTrekking $45, Navin $25"`

This is internal rate-anchor/market-scan data (from `RATE_INTELLIGENCE_DATASET.json` work) exposed to anyone who calls the endpoints — including competitors.
**Fix:** field-allowlist at the API boundary in `src/lib/api/catalogue.js` / `quote.js` (drop `basisNote`, `verified`, internal notes); keep only guest-relevant pricing.

### F2 — M: Inline catalogue JSON on all 388 pages carries internal fields and bloat
Every page embeds `<script id="sns-catalogue-data" type="application/json">` (61.8 KB on the homepage ≈ **38% of homepage HTML**, why pages run 90–400 KB). The embedded copy strips `basisNote`/market scans (verified 0 occurrences) but still contains, for all 43 services:
- `savingsVsViator` / `savingsPercent` (internal competitor-delta math)
- internal operational notes (e.g. `"Tipping pressure: some guides take visitors to craft shops — we only work with transparent operators"`)

No cost/wholesale-price data is present (checked: `wholesale` = customer copy, `margin` = CSS).
**Fix:** sanitize the embedded payload (guest-facing fields only) and/or fetch it on demand (it's already served by `/api/catalogue`) instead of inlining on 388 pages. This also directly improves F4.

### F3 — M: Corrupted marketing copy shipped site-wide and fed to the chatbot
`src/data/concierge-catalogue.json:276`: *"…from the Sultan's palace to the **bustling-forbidden** market scene, the House of Wonders…*" (likely mangled "bustling Darajani market").
Because the catalogue is inlined on **all 388 dist pages** (incl. live EN/IT/RU homepages) and powers the Island Concierge bot, the broken phrase is publicly visible in page source and can be quoted to guests by the chat.
**Fix:** correct the string (needs your sign-off on intended wording), rebuild, redeploy.

### F4 — M: Mobile performance 57 — Style & Layout is the bottleneck
Lighthouse (mobile, simulated throttling): FCP 5.7 s, LCP 5.9 s, Speed Index 8.6 s — despite a light initial payload (329 KiB, 24 requests, TTFB 190 ms, CLS 0, TBT 200 ms). Main-thread breakdown: **Style & Layout 9.3 s of 10.8 s**; script evaluation only 225 ms.
What's already right: LCP hero is `loading="eager" fetchpriority="high"` with responsive WebP `srcset` (480w…), `font-display: swap`, lazy loading on 23/24 images, immutable 1-year image caching at the CF edge.
What drives the score: 164 KB HTML (incl. the 62 KB inline JSON — see F2) processed by a large stylesheet/DOM on throttled mobile.
**Fix order:** 1) strip/externalize inline catalogue (F2), 2) audit `eco-swahili.css` selector complexity + consider `content-visibility` for below-fold sections, 3) trim unused italic font faces (4 italic woff2 ≈ 123 KB total — verify actual use), 4) `apple-touch-icon.png` is 62 KB (should be ~2–5 KB).
Real-world caveat: simulated 4G throttling is pessimistic for Zanzibar visitors on decent networks; real TTFB measured 0.52 s (JNB edge).

### F5 — M: Review pipeline is dead in production
- `POST /api/review-capture` returns **503 "Review links are not configured"** — `GBP_REVIEW_LINK` / `TRIPADVISOR_REVIEW_LINK` are not set in Cloudflare env, so the post-trip review-request automation can never send. (Probed live this session.)
- The dynamic widget is no longer used: **0** dist pages reference `/api/reviews`; all pages render static reviews from `src/data/reviews.json` (8 seeded, 4.9 avg — correctly deduped, verified live).
- Consequence: reviews submitted via the app → moderated to `approved` in KV → **never appear on the site** (static build only reads `reviews.json`). The pipeline is disconnected after moderation.
**Fix:** set the two env links (or remove the endpoint), and either add a KV→`reviews.json` sync step or restore a live widget on key pages.

### F6 — M: Blog keyword cannibalization + stale "2025" content (Nov 2026)
Sitemap contains overlapping pairs targeting the same queries, all indexable:
- `/blog/best-time-to-visit-zanzibar/` ↔ `/blog/best-time-to-visit-zanzibar-2025/`
- `/blog/zanzibar-airport-transfer-cost-2026/` ↔ `/blog/zanzibar-airport-transfer-guide/`
- `/blog/zanzibar-marine-fees-explained/` ↔ `/blog/zanzibar-marine-park-fees-2025/`
- `/blog/zanzibar-packing-guide/` ↔ `/blog/zanzibar-packing-list-2025/`

Plus five pages with **"2025" in the title/slug in November 2026** (malaria-health-guide-2025, visa-guide-2025, marine-park-fees-2025, packing-list-2025, best-time-2025) — factual freshness risk for visa/insurance/fees content.
**Fix:** consolidate each pair (keep one, 301 the other — pattern already exists in `_redirects`), refresh facts and years; this site has strong GSC history so redirects will carry signal.

### F7 — M: Operational documentation contradicts reality (future-agent risk)
| Source | Says | Reality (verified) |
|---|---|---|
| `AGENTS.md` §1 | Cloudflare Pages, push = auto-deploy | ✓ matches (`wrangler.toml`, live `server: cloudflare`) |
| `CLAUDE.md` §1 | "Netlify manual dispatch… push must not be treated as a production deploy" | ✗ stale |
| `README.md` | "Node 22 pinned in `.nvmrc` and `netlify.toml"` | `netlify.toml` **does not exist**; `.nvmrc` = 22 ✓ |
| `AGENTS.md`/`CLAUDE.md` §4 | Canonical WhatsApp `+255 672 450 934` | `src/data/site.json` `contact.whatsapp` = `255707939265` (+255 707 939 265), used by all 697 `wa.me` links and all API modules; commit `c71e70c` deliberately switched it |
| `.env.example` | `BUSINESS_WHATSAPP=255672450934` | stale vs site.json |
| `vercel.json` (32 B) | leftover `outputDirectory: dist` | unused |

A future agent reading `CLAUDE.md` will be told not to push (contradicting `AGENTS.md`) and may reintroduce the "wrong" WhatsApp number.
**Fix:** single source of truth — update `CLAUDE.md`/`README`/`.env.example` to CF Pages + current numbers; delete `vercel.json`. **Needs your decision** on which WhatsApp number is canonical (evidence says `255707939265`).

### F8 — L/M: `review-capture.js` has a weaker origin policy + no rate limit
Unlike the shared `security.js` (exact-host allowlist), `src/lib/api/review-capture.js` allows **any `*.pages.dev`** host, `localhost`, `127.0.0.1`, and applies **no rate limit**. Confirmed live: `Origin: https://evil.pages.dev` passes the origin gate (request then 503s only because the links are unconfigured — fails closed by accident). Impact today is low (endpoint only builds a WhatsApp message) but it becomes an open cross-origin endpoint the moment env links are set (see F5).
**Fix:** reuse `isAllowedOrigin` + `checkRateLimit` from `src/lib/concierge/security.js`.

### F9 — L/M: Accessibility 91 — three concrete failures
- `color-contrast`: spans in `div.cards-…` article cards below ratio
- `label`: `input#sns-travelers` (trust-bar input) has no associated label
- `target-size`: consent checkboxes `#sns-consent-contact` / `#sns-consent-marketing` below 44 px touch target
**Fix:** label/`aria-label`, contrast bump, `min-height: 44px` targets. Cheap wins → A11y 100.

### F10 — L: Structured-data polish gaps (carried over)
- Tour `Product.image` is a plain URL string (no `ImageObject`); offers lack `priceValidUntil` (prior audit 2.9/2.10 still open)
- Partner hotels use `LodgingBusiness` (5 entries, indexable) — acceptable; Google's hotel rich-result doc prefers `Hotel`; low priority
- FAQ JSON-LD is still the **same 4 questions templated with the tour name** on every tour (verified: Stone Town vs Safari Blue differ only in name). Partially addressed prior item 4.2/4.3; FAQ rich results are also restricted by Google, so value is content-side: add 1–2 genuinely tour-specific Q&As.
- **No "Related Tours" cross-sell** on tour pages (prior item 4.4 still missing) — conversion opportunity.

### F11 — L: Localized homepages are image-less and review-less
`/it/`, `/de/`, `/fr/` (and pl/ar/ru) homepages: **0 `<img>` tags** (hero is a CSS gradient + background image only), no reviews section, ~90 KB text. EN homepage has 24 images + "8 reviews" trust block. Non-EN visitors (real traffic for IT/DE) get a markedly weaker conversion surface.
**Fix:** mirror the EN hero/cards/reviews block with translated copy (translations infra + `canonicalAlt` filters already exist).

### F12 — L: Repo hygiene
- `.git` pack is **536 MiB** (1618 tracked files; history bloat from past image-heavy commits; the 447 MB push incident referenced in `AGENTS.md`). Clone cost for every future agent/CI. Consider a one-time history rewrite **only if** you accept the coordination cost — not recommended casually.
- `apple-touch-icon.png` 62 KB (see F4).
- 4 italic webfont faces (~123 KB) — verify usage.

### F13 — L: Tests can trigger parallel builds (latent flake)
`tests/privacy.test.js:12` and `tests/concierge-gate-tests.test.js:25` run `execSync('npm run build')` in `test.before` **when `dist/` is missing**; `node --test` runs files in parallel, so a cold checkout could start two full builds racing on `dist/`. CI is safe (`.github/workflows/deploy.yml` builds before tests). This session's first local `npm test` produced an image-integrity failure dump while `dist/` was being rewritten by an external process (mtimes 14:42–14:44 local, before the audit's own build); the immediate re-run passed 158/158. **External rewriter identity: not verified** (no build process was present when checked). **Fix:** drop in-test builds (rely on prebuilt dist) or add a build lock.

### F14 — I: Notes (no action required)
- CSP includes `'unsafe-inline'` (script+style) — weakens CSP but required by current inline patterns; revisit if F2 externalizes the JSON.
- Origin checks are skipped for requests with **no** `Origin` header (non-browser clients); rate limits (chat 100/day/IP + 50/session, payment-link 20/h, admin 20/h) still apply. Acceptable.
- DPO merchant token appears in payment redirect URLs — inherent to DPO's redirect design.
- `payment-link.js` is well-designed: server-side quote (never client price), idempotency key, rate limit, origin check.
- `admin-leads.js`: `STAFF_PASSCODE` + `timingSafeEqual`, 503 fail-closed when unset.
- Review POSTs land as `status: 'pending'` (moderation required) — no fake-review injection path.
- Lead POST requires consent + validation (verified live 400 with field details).
- KV missing → honest 503 + WhatsApp fallback (no silent data loss).
- Hotel directory strategy (193 `noindex,follow` pages, 5 contracted hotels indexable + sitemapped) is deliberate, tested (`indexable-hotels.test.js`) and verified live — **not** a gap.

---

## 4. Prior-audit status (from `spiceandsail-audit-todo.md`, re-verified live/code)

| Item | Prior status | Now |
|---|---|---|
| 1.1–1.3, 1.5, 1.6 reviews load/sync/render | MISSING | ✅ **Fixed** — 8 reviews static + KV, 4.9 avg, deduped (live `/api/reviews` + rendered pages) |
| 1.7 / 2.8 fake 4.8/127 aggregateRating | MISSING (hardcoded fake) | ✅ **Fixed** — real per-tour `aggregateRating` (e.g. Stone Town 5.0/1); no fake numbers in dist |
| 2.7 / 5.1 Hotel schema | MISSING | 🔄 **Partial** — 5 `LodgingBusiness` blocks on `/hotels/`; no `Hotel` type; directory noindex by design |
| 2.9 `priceValidUntil`, 2.10 `ImageObject` | PARTIAL/MISSING | ❌ Still missing (F10) |
| 3.1 noscript fare fallback | MISSING | ✅ **Fixed** — 2 `<noscript>` blocks on `/transfers/` |
| 4.2/4.3 per-tour FAQ | PARTIAL | 🔄 **Partial** — questions templated with tour name only (F10) |
| 4.4 related tours cross-sell | MISSING | ❌ Still missing (F10) |
| 5.3 hotel directory data | PARTIAL | ✅ Stable — 198 directory pages all 200, noindex gated by test |
| Reviews pipeline (new finding) | — | ❌ Broken in prod (F5) |

---

## 5. Recommended priority order

1. **F1+F2** — sanitize API responses and inline catalogue (guest-facing allowlist). Business-confidentiality; small change at two API modules + one build-time embed.
2. **F3** — fix the "bustling-forbidden" string (needs your wording sign-off).
3. **F5** — set `GBP_REVIEW_LINK`/`TRIPADVISOR_REVIEW_LINK` (or remove endpoint) + connect KV→`reviews.json` sync.
4. **F4** — performance: benefits of 1–2 first, then CSS/`content-visibility`, icons, fonts.
5. **F7** — reconcile docs (needs your decision on WhatsApp number + deploy story).
6. **F6** — consolidate 4 blog pairs, refresh 2025-dated pages.
7. **F8/F9** — harden `review-capture`, fix 3 a11y failures.
8. **F10/F11** — schema polish, related-tours cross-sell, localized homepage parity.

---

## 6. Not done / scope limits

- No Lighthouse run on interior pages (homepage only) — mobile scores will differ per page (hotels page HTML is 391 KB).
- No Core Web Vitals **field** data checked (needs GA4/PSI API access) — scores above are lab/simulated.
- No load test on `/api/chat` (would consume LLM quota + write to KV).
- No visual/design review of rendered pages (no browser screenshots this session).
- No git-history analysis for past secret leaks beyond current tree (hygiene tests cover tracked files; history contains prior images — see F12).

## 7. Evidence appendix (key outputs, this session)

- `npm test` → `TEST_EXIT=0`, `ℹ tests 158 / pass 158 / fail 0` (log: `/tmp/opencode/sns-audit/tests.log`)
- `npm run build` → `BUILD_EXIT=0`, "✓ all image refs in dist/ resolve · ✅ Sitemap OK — 189 URLs" (log: `/tmp/opencode/sns-audit/build.log`)
- Sitemap sweep: 189 URLs → `sort | awk` count: `200 189` (`/tmp/opencode/sns-audit/url_status.tsv`)
- Lighthouse: `/tmp/opencode/sns-audit/lh-home.json` (Perf 57 / A11y 91 / BP 100 / SEO 100; FCP 5.7 s; LCP 5.9 s; Style&Layout 9.3 s of 10.8 s main thread; 329 KiB / 24 req)
- Live API probes: `/api/reviews` → 8 approved, avg 4.9, unique ids; `/api/catalogue` + `/api/quote` → `basisNote` w/ "market scan: zanzibarguides group $20-30, JoyTrekking $45, Navin $25"; `/api/review-capture` (Origin `https://evil.pages.dev`) → passed origin gate, 503 "Review links are not configured"; `/api/lead` `{}` → 400 validation; `/api/chat` bad JSON → 400
- Headers: HSTS `max-age=31536000; includeSubDomains; preload`, full CSP, `server: cloudflare`; assets: CSS `max-age=86400` CF HIT, images `max-age=31536000, immutable`
- Redirects: http→https 301 · www 301 · /about.html 301 · /it/hotels/ 301 → /hotels/ · /tours 308 · unknown 404 (branded, 73 links)
- `savingsVsViator` count in live homepage HTML: 1 service block × 43 services = 43; `basisNote`/"market scan"/TripCanvas in HTML: 0; "bustling-forbidden" in **388** dist files; source `src/data/concierge-catalogue.json:276`
- Live vs local: homepage 163,136 B (live) vs 162,682 B (fresh dist); ref-set diff = Cloudflare email-protection only
- Hotel detail `/hotels/abuso-inn/`: `noindex,follow`, self-canonical (strategy verified against `tests/indexable-hotels.test.js`)
- IT/DE/FR homepages: 0 `<img>`, CSS gradient hero, no reviews widget
- `.git` pack 536.19 MiB, 2500 objects, 1618 tracked files

# Full Audit: spiceandsail.com (codebase + live site)

**Audit date:** 30 November 2026
**Repo:** /home/efatha/spiceandsail (master, last commit 45cf5ac)
**Auditor:** OpenCode agent (automated + manual verification)
**Scope:** Complete codebase (src, scripts, tests, functions, data) and live site (https://spiceandsail.com) including HTTP headers, robots, sitemap, key pages, 404 handling.

---

## 1. Executive summary

**Overall status: Healthy / launch-ready.** Build and full test suite pass with zero failures. Live site returns 200 on apex, 301 www→apex, valid robots.txt and sitemap, 404 handled. Security headers are strong (HSTS, CSP with object-src 'none', frame-ancestors 'self', X-Frame-Options, nosniff, permissions-policy). Remaining work is concentrated in two unchecked P1 items and four P2 quality items, none of which blocks launch.

Key verified facts:
- `npm run build` → exit 0; 385 HTML files; sitemap 184 URLs, all mapping to real self-canonical pages.
- `npm test` → 162/162 pass, 0 fail.
- Live apex `https://spiceandsail.com` → HTTP/2 200, server: cloudflare, cf-cache-status: DYNAMIC.
- `https://www.spiceandsail.com` → HTTP/2 301 → apex (no duplicate-content split).
- `/robots.txt` allows all plus explicit AI crawlers (GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot, Google-Extended); references sitemap.
- `/llms.txt` and `/llms-full.txt` live and contain canonical WhatsApp number.
- `/this-page-should-not-exist-404-test/` → 404.
- No tracked `.env` secrets; only `.env.example` tracked.
- No source image > 1 MB; 0 images > 1MB in public/.
- 0 TODO/FIXME markers in src (excluding scripts).

Open items from TASKS.md: 2 unchecked P1 + 4 unchecked P2 (see §6).

---

## 2. Codebase audit

### 2.1 Build & tests
| Check | Command | Result |
|---|---|---|
| Build | `npm run build` | exit 0; 385 HTML; 184 sitemap URLs; "✅ Sitemap OK" |
| Tests | `npm test` | 162 pass / 0 fail |
| Image refs | build step | all image refs in dist/ resolve |
| Img dimensions | build step | 676 patched, 0 without resolvable intrinsic size |
| Node | `.nvmrc` | 22 |

### 2.2 Git state
- Branch: master, up to date with origin/master.
- Untracked: `opportunities.md` only. Working tree otherwise clean.
- Recent history shows steady P3–P7 SEO work through 2026-11-30 (commit 45cf5ac).
- No force-push or history rewrite performed.

### 2.3 Security
- `.env` (with secrets) is not tracked; only `.env.example` is tracked.
- `.gitignore` includes `!.env.example` (per P0-6).
- Live CSP: `default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'`; `unsafe-inline` remains only in style-src/script-src (P1 open item). `.headers` contains 2 `unsafe-inline` references.
- HSTS: `max-age=31536000; includeSubDomains; preload`.
- Permissions-Policy: `camera=(), microphone=(), geolocation=()`.
- X-Frame-Options: SAMEORIGIN; X-Content-Type-Options: nosniff.

### 2.4 Functions (Cloudflare Pages Functions)
- 7 API endpoints under `functions/api/`: chat, lead, quote, catalogue, reviews, review-capture, payment-link.
- All use `export const onRequest = adapter.makeOnRequest(mod)` (Cloudflare Pages Functions format), not legacy `exports.handler` at the function boundary.
- The 14 `exports.handler` references are in `src/lib/api/*` (legacy adapter modules) — P2 migration target before July 2027. Not a launch blocker.

### 2.5 Data & content
- 385 built HTML pages (tours, hotels, areas, blog, locales).
- 184 sitemap URLs, all self-canonical and resolving.
- Source images: 0 files > 1 MB in public/.
- No banned placeholder strings (CREATE_YOUR) in src/netlify.
- Concierge model: `GEMINI_MODEL=gemini-3.6-flash` (P0-5 resolved; no retired gemini-2.0-flash).

### 2.6 Tests coverage
162 tests across redirects, international pages, privacy, concierge gates, image integrity, SEO/social bindings, hreflang integrity, pricing integrity, img dimensions. All pass.

---

## 3. Live site audit (https://spiceandsail.com)

### 3.1 Reachability & routing
| Check | Result |
|---|---|
| Apex GET | HTTP/2 200, content-type text/html; charset=utf-8 |
| www GET | HTTP/2 301 → https://spiceandsail.com/ (no duplicate) |
| 404 (unknown path) | 404 returned |
| robots.txt | 200, valid, allows all + AI crawlers, sitemap referenced |
| sitemap.xml | 200, 184 URLs, hreflang alternates |
| llms.txt | 200, contains canonical WhatsApp +255 707 939 265 |
| llms-full.txt | 200 (referenced in TASKS P3) |

### 3.2 Headers (apex)
- strict-transport-security, content-security-policy, permissions-policy, referrer-policy, x-content-type-options, x-frame-options all present.
- server: cloudflare; cf-cache-status: DYNAMIC.
- cache-control: public, max-age=0, must-revalidate (HTML not long-cached; appropriate for dynamic content).

### 3.3 SEO signals (live homepage)
- Title: "Zanzibar Tours, Transfers & Packages | Spice and Sail" (within 70 chars).
- Meta description present (within 160 chars).
- JSON-LD present (FAQPage, LocalBusiness/TravelAgency per tests).
- Canonical and hreflang alternates (en/it/de/fr/pl/ar/ru/x-default).

### 3.4 Observations / not verified
- Core Web Vitals (LCP/CLS on mobile) not measured this session (P3 item 27).
- Structured-data Rich Results not re-validated live this session (P3 item 28).
- GA measurement ID live value not verified (still placeholder in .env.example; production env var unknown) — P1 open item.
- Sitemap lastmod dates are all 2026-11-30 (blanket date) — P1 item 4.1 / P1-9 test passes on format but not per-page accuracy.

---

## 4. Open tasks (from TASKS.md, unchecked)

### P1
- [ ] Confirm the GA measurement ID with the owner. (`G-SNSZNZ2026` still unverified; .env.example uses `G-XXXXXXXXXX` placeholder.)
- [ ] Tighten CSP fully. `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`, `form-action 'self'` set; `unsafe-inline` remains in style-src/script-src until inline scripts/styles are extracted.

### P2
- [ ] Centralize the 252 hardcoded prices.
- [ ] Label static FX rates as indicative.
- [ ] Migrate functions off legacy `exports.handler` before July 2027 (14 modules in src/lib/api/*).
- [ ] Add behavioural tests for links, redirects, and functions.

### P3 (all checked) — Growth/AI visibility complete.
### P4–P7 (all checked) — Money-page, transfer, research mining complete.

---

## 5. New / additional findings this session

1. Build/test baseline is green; no regressions detected vs. TASKS claims.
2. Live deployment is on Cloudflare Pages (server: cloudflare), consistent with README/CLAUDE.md. Some older docs still reference Netlify; not a functional issue but worth reconciling (low priority).
3. `.env.example` still carries placeholder GA/GTM IDs (`G-XXXXXXXXXX`, `GTM-XXXXXXX`) — production must set real values; GA unverified (P1).
4. 2 `unsafe-inline` references remain in `_headers` (CSP) — P1 open item.
5. No source images > 1 MB; image-weight goal met.
6. 385 built HTML pages; sitemap 184 URLs — large but consistent.
7. No TODO/FIXME in src; scripts contain only loop-variable names, not outstanding work.

---

## 6. Priority recommendations

### Do now (P1, low effort, trust/SEO impact)
1. Confirm real GA4 measurement ID with owner; set in Cloudflare Pages env; update .env.example example value. (P1)
2. Extract inline scripts/styles to remove CSP `unsafe-inline`. (P1)

### Next (P2, medium effort)
3. Centralize the ~252 hardcoded prices into a single rate card feeding all page types (transfers, hotel tables, blog, /experiences/). (P2)
4. Label static FX rates as indicative. (P2)
5. Migrate 14 `src/lib/api/*` modules off legacy `exports.handler` before July 2027. (P2)
6. Add behavioural tests for links, redirects, functions. (P2)

### Optional / growth
7. Measure Core Web Vitals on mobile; compress/lazy-load hero images if LCP at risk. (P3-27)
8. Validate structured data in Search Console Rich Results. (P3-28)
9. Reconcile stale Netlify references in older docs (cosmetic).

---

## 7. Verification commands run (evidence)

```
$ npm run build  → exit 0 (385 HTML, 184 sitemap URLs, "✅ Sitemap OK")
$ npm test       → 162 pass / 0 fail
$ git status     → clean except untracked opportunities.md
$ curl -sI https://spiceandsail.com          → HTTP/2 200, server: cloudflare
$ curl -sI https://www.spiceandsail.com      → HTTP/2 301 → apex
$ curl -s https://spiceandsail.com/robots.txt → allows all + AI crawlers, sitemap ref
$ curl -s -o /dev/null -w '%{http_code}' https://spiceandsail.com/this-page-should-not-exist-404-test/ → 404
$ curl -s https://spiceandsail.com/llms.txt   → 200, canonical WhatsApp present
$ find public -type f -size +1M | wc -l      → 0
$ grep -rn 'exports.handler' src/...          → 14 legacy adapter modules (P2)
```

---

*End of audit. Report saved to audit/FULL-AUDIT-2026-11-30.md.*

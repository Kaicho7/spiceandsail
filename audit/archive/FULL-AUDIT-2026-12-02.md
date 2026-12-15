# Full audit — spiceandsail.com

**Date:** 2 December 2026  
**Scope:** public site, current `master` (`3a46eae`), rendered production build, functions, security posture, search snapshot and local Lighthouse artifacts.  
**Changes made:** none. This report does not alter deployable code or the four pre-existing untracked work files.

## Executive assessment

**Overall: 7.5/10 — technically solid, commercially credible, but conversion consistency and organic acquisition need attention.**

The site has a healthy static architecture: the current source renders 385 HTML documents with complete title, description, canonical, H1 and language coverage; its 184-URL sitemap resolves to real self-canonical pages; image references and dimensions validate. The active Pages Functions are thin adapters around shared handlers and have meaningful coverage for CORS, KV persistence, consent and moderation.

The immediate business risk is **contact-channel drift in the public crawl**. Current source uses `+255 707 939 265` as WhatsApp and `+255 672 450 934` as the office phone, but live crawls still resolve WhatsApp CTAs on `/experiences/` and `/contact/` to `+255 672 450 934`. That may be an old cached render, but it must be treated as a production verification failure until the canonical number is confirmed in a real browser after a fresh deployment.

The local three-month GSC export contains **1 click from 800 impressions across 311 query/page rows**. It is a snapshot rather than a live GSC pull in this audit, but it makes search acquisition the largest commercial opportunity.

## Verified positives

| Area | Evidence |
|---|---|
| Render/build integrity | Eleventy completed successfully; downstream responsive-image, alt normalization, image-dimension, image-reference and sitemap validation all passed. The final sitemap has 184 URLs, all real and self-canonical. |
| Indexing fundamentals | All 385 HTML files have a title, meta description, canonical link, H1 and `lang` attribute. |
| Image delivery | 958 of 962 rendered images have responsive `srcset`; all image references resolve; none of the public source images is over 1 MB. |
| Security design | `_headers` specifies HSTS, `nosniff`, frame protections, restrictive permissions policy, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and a scoped CORS/origin allowlist in the API code. |
| API protections | Lead/chat handlers validate input, require contact consent, apply bot signals and per-IP limits, reject foreign origins, and fail lead persistence honestly when KV is absent. Review rendering HTML-escapes author/text values. |
| Accessibility/performance baseline | Existing local Lighthouse runs score 88–99 performance, 96–100 accessibility, 96 best practices and 100 SEO across home, tours, transfers and hotels. These are local lab results, not field Core Web Vitals. |
| Hotel SEO intent is controlled | The directory has 198 properties, but 193 details are explicitly `noindex,follow`; the 5 contracted partner-hotel detail pages are indexable and in the sitemap. This avoids indexing low-differentiation pages. |

## Findings and recommended order

### P1 — verify and correct live WhatsApp routing

**Evidence:** current source centralizes WhatsApp at `255707939265` in `src/data/site.json`. However, the audited live crawler followed the Experiences CTA and Contact CTA to `wa.me/255672450934`, while the live home and tours header point to `wa.me/255707939265`.

**Impact:** a visitor can be routed to a different inbox depending on entry page, which risks unowned leads, slower response and lower trust.

**Action:** use a real browser/Cloudflare deployment check to click all header, footer and page-specific WhatsApp CTAs on `/`, `/contact/`, `/experiences/`, `/tours/` and `/transfers/`. Confirm each uses the business owner’s chosen WhatsApp number, invalidate HTML cache or redeploy if any still uses `672`, and add a rendered-HTML regression test that rejects `wa.me/255672450934` while allowing it only in `tel:` office links.

### P1 — turn search impressions into qualified clicks

**Evidence:** `_gsc_last3months.json` has 800 impressions and 1 click. Highest sampled pages are `/hotels/` (103 impressions), `/health-safety/` (65), hotel detail pages and the Stone Town tour (35). Many sampled queries are positions 8–80 and have zero clicks.

**Impact:** the site is being seen but not yet capturing material organic demand.

**Action:** prioritize pages already near page one: hotel/area terms at positions 8–20, Kuza Cave, horse-riding, and the airport-transfer landing page. Rewrite titles/descriptions to state the exact service, location, price basis and booking outcome; link each from its relevant hub. Re-pull GSC after 28 days and track clicks, CTR and average position by landing page—not aggregate totals alone.

### P2 — consolidate commercial price facts

**Evidence:** 599 dollar-denominated strings remain in Nunjucks pages/includes. `TASKS.md` also records the unresolved centralization of 252 hardcoded prices. Some are genuine editorial context, but calculators, packages, blogs and conversion pages can diverge when a rate changes.

**Impact:** stale price claims damage conversion and create operational disputes.

**Action:** move sellable rates, deposits, park fees, FX assumptions and effective-date metadata into an approved rate-card module. Render from it everywhere and test one sample per service across tour pages, packages, calculators, JSON-LD and FAQs. Keep external/illustrative estimates visibly labelled as estimates with a source/date.

### P2 — remove the reason for CSP `unsafe-inline`

**Evidence:** the CSP correctly blocks objects and constrains origins, but retains `'unsafe-inline'` for scripts and styles. The rendered output contains 15 inline executable scripts and 46 inline style blocks.

**Impact:** an HTML-injection defect has a larger blast radius than under nonce/hash-based CSP.

**Action:** extract page scripts and component styles to versioned static assets, then use hashes/nonces for the few unavoidable structured blocks. Preserve the present allowlist and deploy/report-only CSP first to catch regressions.

### P2 — decide the hotel-directory SEO strategy explicitly

**Evidence:** 193 hotel details are intentionally noindexed and omitted from the sitemap; the listing page itself is indexable and visibly distinguishes the five contracted properties with verified rates.

**Trade-off:** this is defensible anti-thin-content protection, but it means property-name search demand cannot become durable organic entry pages except for the five partners.

**Action:** retain `noindex` for generic listings, but promote a small, verified tranche only after each has distinct firsthand copy, current imagery, accurate facilities, an editorial comparison/use case and a meaningful booking path. Do not bulk-index the remaining 193 pages.

### P3 — modernize/verify 25 outgoing `http://` partner links

**Evidence:** 25 rendered external links use HTTP, mainly in hotel/attraction records. They are navigational links rather than mixed-content assets and include `noopener` where opened in a new tab.

**Action:** verify each partner’s official canonical HTTPS URL, update only verified records, and remove dead or low-confidence sites. Do not mass-rewrite `http` to `https` without checking the destination.

### P3 — make the test suite portable

**Evidence:** `npm test` returned 23 passing and 2 failing test files in this sandbox. The two failures are environmental: `hygiene.test.js` and the `grep` assertion in `privacy.test.js` use `execSync`, and Node receives `spawnSync /bin/sh EPERM` even though their child commands produced the expected data. The privacy test’s other 7 assertions pass; direct repository and content checks confirm the intended hygiene conditions.

**Action:** replace shell-outs in tests with `fs`, `child_process.execFileSync` where Git is essential, or pure Node scans. That preserves CI coverage while avoiding a false-red suite in restricted runners.

## Live-site observations

- The home page clearly communicates tours, transfers, packages, hotel directory scope and a WhatsApp-first booking flow.
- The transfer content exposes vehicle-vs-person pricing, waiting time and payment flow clearly. Reconfirm all business promises (fees, refund policy, multilingual availability and insurance notices) against operations on a scheduled basis.
- The hotel hub correctly differentiates 198 directory entries from five directly contracted properties; this is a strong trust distinction.
- The site is discoverable in search for the core transfer and tour pages, but currently has low organic throughput according to the local GSC snapshot.

## Limits of this audit

- No live lead, payment or review submission was made; doing so would create real customer/operational data.
- Raw live HTTP headers, Cloudflare deployment state, KV binding and real user analytics were not available in this restricted audit environment. Validate them from Cloudflare/GA4/GSC before declaring the production checks green.
- `npm audit` could not reach the npm advisory service because this environment cannot resolve `registry.npmjs.org`; dependency-vulnerability status therefore remains unverified here.

## Re-run record

```text
repo: /home/efatha/spiceandsail
commit: 3a46eae40413faac3a441b5ec1654aed74052f83
render: npx eleventy + all package build post-processing stages passed
tests: 23/25 files pass; 2 test harness failures caused by restricted child-process execution
live pages sampled: /, /tours/, /transfers/, /packages/, /hotels/, /experiences/, /contact/
```

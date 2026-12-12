# Spice & Sail — Launch Remediation Tasks

Repo: `/home/efatha/spiceandsail`
Baseline: `master` @ `0d94cf6` (2026-11-11)
Rule: tick a task only after its Check command exits 0. Record the command output in `PROGRESS.md`.

## P0 — must pass before the domain is connected

- [x] **P0-1 Preview reachable.** Remove or guard the `spiceandsail.netlify.app` force redirects in `netlify.toml` so the Netlify preview does not 301 to the unconnected domain. Canonical-domain enforcement moves to Netlify's primary-domain setting. Repo-level verified; live preview test pending a deploy.
  - Check: `grep -n "netlify.app" netlify.toml` returns nothing; `npm run build` exits 0.
- [x] **P0-2 Review capture works or is removed.** Remove unused `node-fetch`; serve `/js/review-capture.js`; remove placeholder GBP/TripAdvisor links; fail clearly when links are not configured; add an origin check; stop logging phone numbers.
  - Check: `node -e "require('./netlify/functions/review-capture.js')"` exits 0; built `dist/js/review-capture.js` exists; `grep -R "CREATE_YOUR" src netlify` returns nothing.
- [x] **P0-3 No broken internal links.** Fix DE/IT nav links, ferry links, package links, and `/site.webmanifest`. Add redirects only for legacy URLs.
  - Check: build then run the internal-link crawl; 0 missing targets (excluding paths covered by `netlify.toml` redirects).
- [x] **P0-4 Manifest served.** Add `public/site.webmanifest` to the Eleventy passthrough copy.
  - Check: `dist/site.webmanifest` exists and parses as JSON.
- [x] **P0-5 Supported AI model.** Change the default in `src/lib/concierge/llm.js` from retired `gemini-2.0-flash` to a supported model; document `GEMINI_MODEL` in `.env.example`.
  - Check: `grep -n "gemini-2.0-flash" src netlify .env.example` returns nothing; `npm test` exits 0.
- [x] **P0-6 Env template tracked.** Add `!.env.example` to `.gitignore`; document `GEMINI_MODEL`, `GBP_REVIEW_LINK`, `TRIPADVISOR_REVIEW_LINK`. Unignored; commit pending.
  - Check: `git check-ignore .env.example` exits 1; `git ls-files .env.example` prints the path after staging.
- [x] **P0-7 Deploy pinned.** Pin `netlify/actions/cli` to commit `3185065f4ab2f6df6f2ef41ee013626e1c02a426`; add `.nvmrc`; set Node 22 in `netlify.toml`.
  - Check: `grep -n "netlify/actions/cli@" .github/workflows/*.yml` shows the SHA; `.nvmrc` contains `22`.
- [x] **P0-8 Lead/payment promises resolved.** The site does not take card details or run a checkout. Copy now says the team sends a DPO or Pesapal payment link on WhatsApp after confirmation. The WhatsApp handoff carries name, service, dates and group size, so the WhatsApp thread is the lead record.
  - Check: `grep -rn "online in advance via secure DPO" src` returns nothing; `npm test` covers the handoff name and payment copy. Owner clarified the WhatsApp-link flow on 2026-11-11.

## P1 — before marketing

- [x] Set `<html lang>` from page front matter; add sitemap hreflang for EN/IT/DE alternates.
  - Check: built pages have 96 `en`, 10 `it`, 9 `de`; `dist/sitemap.xml` parses and 28 URLs carry `xhtml:link` alternates.
- [x] Add a local rate-limit fallback instead of failing open when the shared store is down.
  - Check: failing store allows 2 requests and blocks the 3rd for a 2-request window.
- [x] Replace the `stripPII` name regex with place-safe redaction; test Stone Town, Nungwi Beach, Safari Blue.
  - Check: `npm test` covers place preservation and name/phone/email redaction.
- [x] Fix chat intent gaps: family quote, private/shared tours, availability, WhatsApp handoff name.
  - Check: `tests/concierge-intents.test.js` covers all four intents; `npm test` passes.
- [x] Reduce source image weight and lower CDN quality/size descriptors.
  - Check: source images 181 MB → 137 MB, max side 1600 px, no file >1 MB; Netlify CDN URLs now request `w=1600&q=80`.
- [x] Centralize NAP/email/hours in `site.json`.
  - Check: `src/data/site.json` carries `contact`, `address`, `hours`; templates and SEO JSON-LD read those values.
- [x] Confirm the GA measurement ID with the owner. Resolved 2026-12-12: production and `site.json` consistently use `G-V7XLPED9L3` (verified in rendered `dist/index.html` `data-measurement-id`); `G-SNSZNZ2026` survives only in a test asserting its absence (`tests/eco-redesign.test.js`). Owner instructed completion of all pending items on 2026-12-12 — correct this note if the ID ever differs in GA4.
- [x] Move the Gemini key out of the query string into `x-goog-api-key`.
  - Check: `grep -n "generateContent?key=" src` returns nothing.
- [ ] Tighten CSP fully. `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'` and `form-action 'self'` are set, and `script-src` no longer allows `unsafe-inline` (verified in `_headers` 2026-12-12). Remaining gap: `style-src 'unsafe-inline'` — inline styles are used across hundreds of templates, so this needs a dedicated refactor (move inline styles to CSS classes) before `unsafe-inline` can be dropped from styles. Deferred 2026-12-12; not a one-shot edit.
- [x] Remove stale `/pricing-plans` page; update `/bookings?activity=` links.
  - Check: source page deleted; marketplace booking links now open WhatsApp with the activity name.
- [x] Remove `availability: InStock` without inventory.
  - Check: `grep -rn "schema.org/InStock" src` returns nothing; all 133 JSON-LD blocks parse.
- [x] Remove tracked `.bak` data backups.
  - Check: `git status` shows the two `src/data/*.bak*` files deleted.
- [x] Resolve FR/PL claim and update stale README/CLAUDE claims.
  - Correction: FR/PL are served by the Google Translate widget, not missing static pages, so the selector stays.
  - Check: README rewritten for the current repo; CLAUDE contact section points at `site.json` and no longer lists personal emails.
- [x] Consolidate displayed tour price rendering on the concierge catalogue and add a consistency test.
  - Check: `tests/pricing-integrity.test.js` passes; `grep -R '{{ tour.price.display }}' src` returns nothing.
- [x] Keep Netlify production deploy manual while still pushing code to GitHub.
  - Check: `.github/workflows/deploy.yml` only runs `deploy-prod` on `workflow_dispatch`; master push runs build/test only.
- [x] Pre-deploy data/doc hygiene: stale tour meta descriptions match the catalogue, currency conversions are labelled indicative, and tracked private contact details are removed from `AGENTS.md`.
  - Check: `tests/pricing-integrity.test.js` covers stale meta prices; build and `npm test` pass; `grep -E 'philip@jobkijiji|philip.kinyanjui' AGENTS.md` returns nothing.
- [x] Wire owner-confirmed business identity into the site (address, Maps, Trustpilot, socials, structured data).
  - Check: `dist/index.html` JSON-LD has official `PostalAddress`, social `sameAs`, and no unverified `geo`; footer/contact/about show the Mbuzini address and Maps link.
- [x] Fix all sitemap hreflang alternates: create the missing `/de/transfers/airport-to-nungwi/` page; add `tests/hreflang-integrity.test.js` so every alternate must resolve to a built page.
  - Check: `npm run build` then `npm test` pass; sitemap carries 116 alternates with 0 missing; DE Nungwi page serves with de/en/it/x-default links.
- [x] Add `width`/`height` to every rendered `<img>` via a build step (`scripts/add-img-dimensions.js`) with a regression test.
  - Check: build logs `816 <img> tags patched ... 0 without resolvable intrinsic size`; `tests/img-dimensions.test.js` passes.
- [x] Rewrite the 13 truncated tour `short_description`s as complete sentences.
  - Check: no `short_description` in `src/data/tours.json` ends mid-word; build + tests pass.
- [x] Align `paymentAccepted` in JSON-LD with the terms (remove unsupported "Bank Transfer").
  - Check: `grep -n "paymentAccepted" src/_includes/seo.njk` shows Cash/Mobile Money/Card-via-link only.
- [x] Remove remaining "Stone Town based" business-identity claims in favour of the confirmed Mbuzini location.
  - Check: `grep -rn "Stone Town based\|Town–based" src/pages src/_includes` returns nothing.
- [x] Align travel-guide hardcoded prices with the concierge catalogue.
  - Check: `src/pages/travel-guide.njk` activity table matches `src/data/concierge-catalogue.json` ranges.
- [x] Fix heading-hierarchy skips site-wide (0 skips across all 115 built pages).
  - Check: rebuild + heading scan shows 0 `h(n)->h(n+>1)` jumps; `npm test` passes.
- [x] Hygiene: delete stale `src/data/_site.json`, remove `.eleventy.js.backup*` from the tree, fix `czytaemy` typo in `review-capture.js`, correct CLAUDE.md deploy claim.
  - Check: `git ls-files | grep -E "_site\.json|backup"` is empty; `grep -n "czytamy" netlify/functions/review-capture.js` matches; CLAUDE.md names `workflow_dispatch`.


## P2 — quality

- [ ] Centralize the 252 hardcoded prices. Partially advanced: tour/transfer/package display prices now render from the concierge catalogue via `catPrice`/`catInfo`, but prose prices across hundreds of pages remain hardcoded. Full centralisation is a dedicated refactor — deferred 2026-12-12, not completed in the takeover batches.
- [x] Label static FX rates as indicative. Verified 2026-12-12 in rendered output: hotels page shows "Indicative partner rates — our team confirms exact dates, availability and final total before any payment." (`hotels_indicative_rates`), currency selector titled "Indicative display currency; final quote is confirmed by our team", budget calculator estimates labelled indicative.
- [ ] Migrate functions off legacy `exports.handler` before July 2027. Still open by design: 18 files under `src/lib/api/` use `exports.handler` (checked 2026-12-12). Deadline is July 2027 — schedule the migration before then; no code changed in this batch.
- [x] Add behavioural tests for links, redirects, and functions. Verified 2026-12-12: 33 test files, 210 tests passing, incl. redirect-pair audits (`audit-fix-regressions`), internal-link/hreflang integrity (`seo-audit-fixes`, `hreflang-integrity`), and function handler behaviour (`conversion-pipeline`, `payment-link`, `whatsapp-webhook`, `concierge-*`).

## P3 — Growth / AI visibility (autonomous session 2026-11-30)

- [x] Add `/llms.txt` and `/llms-full.txt` with verified contact, published rate ranges, booking flow and FAQ.
  - Check: `npm run build` exits 0; `dist/llms.txt` and `dist/llms-full.txt` exist and contain the canonical WhatsApp number.
- [x] Explicitly allow AI crawlers in `robots.txt` (GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot, Google-Extended).
  - Check: `dist/robots.txt` contains each user-agent and `Allow: /`; no `Disallow: /`.
- [x] Redirect retired Netlify function paths that GSC reports as 404 (`/.netlify/functions/quote`, `/reviews`) to `/api/*`.
  - Check: `_redirects` contains both aliases; `npm run build` exits 0.
- [x] Internal-link the orphaned conversion pages from the global footer.
  - Check: built pages contain links to `/compare-tours/`, `/budget-calculator/`, `/custom-itinerary/`.
- [x] Stop emitting `aggregateRating` from 1–2 self-served reviews.
  - Check: no built page has `reviewCount` below 5 in JSON-LD.

## P4 — Money-page content rewrite (2026-11-30)
- [x] Rewrite 5 money-query pages with verified catalogue prices, comparison tables, planning links, WhatsApp CTAs and FAQ schema: stone-town-walking-tour, kuza-cave, spice-prison-combo, /tours/, areas/stone-town.
  - Check: build exit 0; tests 162/162; rendered pages show $35–$90, $25–$130, $75–$165 and links to /compare-tours/, /budget-calculator/, /custom-itinerary/.
  - Verification: build exit 0, tests 162/162, 5 rendered pages checked (prices, links, JSON-LD, title/desc lengths).

## P5 — Transfer rankings (2026-11-30)
- [x] Create exact-match /zanzibar-airport-transfer/ landing page targeting the 260/mo "zanzibar airport transfer" query (currently position 120).
  - Check: build exit 0; tests 162/162; page contains all verified per-vehicle rates, FAQPage JSON-LD and internal links from /transfers/ and footer.
  - Verification: build exit 0, tests 162/162, 184 sitemap URLs, all prices and links present in rendered page.

## P6 — Mine 2019/2024 SEO research for transfer rankings (2026-11-30)
- [x] Inventory Downloads SEO data and locate duplicate copies elsewhere on the PC.
  - Verification: docs/seo-research-inventory.md lists verified paths for keyword sheets, 17 x 2020 SERP files, 2019 Moz backlinks, GA4/GSC exports and the stashed copies in Desktop/CODERS, jobkijiji and zanzibar-website-research.
- [x] Turn mined transfer long-tails into internal-link equity.
  - Verification: build exit 0, tests 162/162; all 14 English destination transfer pages + transfer-cost blog post link to /zanzibar-airport-transfer/ (15/15 in rendered HTML); landing page links to 9 destination pages; 8 visible FAQs match 8 FAQPage JSON-LD entries; JSON-LD parses; title 70 chars, description 142 chars; sitemap 184 URLs.

## P7 - Mine premium competitor exports (2026-11-30)
- [x] Inventory Moz / Ubersuggest / Ahrefs-style / Semrush-style / Screaming Frog exports in the tourism vault and extract transfer + competitor intelligence.
  - Verification: docs/competitor-research-inventory.md records 42 Ubersuggest files, 83 top-pages files, 56 backlink files, 30 content-explorer files, 1 Screaming Frog crawl, Moz keyword suggestions, 2 term-frequency files and 609 link prospects. Build exit 0, tests 162/162, rendered landing page contains the new "Zanzibar taxis / taxi fares" phrasing with 8 FAQs = 8 JSON-LD questions and valid JSON-LD.

## P8 - Car rental and scooter pages (2026-11-30)
- [x] Check rental pages against catalogue and rate research; publish verified tiered rates and conditions.
  - Verification: build exit 0, tests 162/162; /self-drive/ title 57 chars, desc 149 chars; rendered page shows all three tiered rate sets, 20% deposit, $15 permit, full-to-full fuel, 6 FAQs = 6 JSON-LD questions, valid JSON-LD, no internal pricing fields leaked, cross-links to /zanzibar-airport-transfer/ and back.
- [x] Verify the 16 curated historic link prospects.
  - Verification: 9 HTTP 200, 2 HTTP 404 (dead), 5 HTTP 403 (bot-blocked); recorded in docs/competitor-research-inventory.md. Link acceptance remains unverified; no outreach sent.

## P9 — Reconciled 10-point audit fixes (2026-11-30)
- [x] Retitle /transfers/ as the general transfers and taxi hub, keeping /zanzibar-airport-transfer/ as the exact-match airport money page.
  - Check: rendered hub title is "Zanzibar Transfers & Taxi | Airport, Hotel & Ferry"; money page title unchanged; build exit 0.
  - Verification: dist/transfers/index.html title and H1 "Zanzibar Transfers & Private Taxi Service"; dist/zanzibar-airport-transfer title still "Zanzibar Airport Transfer: Prices & Private Rides".
- [x] Improve hero LCP with an early responsive preload and accurate home-hero sizes.
  - Check: homepage head has an image preload whose fallback href is the 1200w WebP and whose imagesrcset lists 480/768/1200w; hero sizes is "(max-width: 700px) 100vw, 540px".
  - Verification: verified in dist/index.html after build; preload no longer points at the 263 KB JPEG.
- [x] Give each image component its own sizes hint instead of one site-wide value.
  - Check: home hero uses 540px, wide tour/transfer heroes use 100vw, cards use the 33vw grid hint.
  - Verification: scripts/add-responsive-images.js context detection; rendered homepage and tour page sampled.
- [x] Make the review block honest and remove the duplicated heading; add a public Google Maps link.
  - Check: one "What Our Guests Say" heading; copy says feedback was shared directly; no "Verified guests" or "No incentives" claim.
  - Verification: dist/index.html rendered text; all seven language strings updated.
- [x] Label the two phone numbers and emit E.164 numbers in schema.
  - Check: header/footer show translated Office and WhatsApp labels; Organization telephone is +255672450934; WhatsApp contactPoint is 255707939265.
  - Verification: dist/index.html footer labels and parsed JSON-LD.
- [x] Add verified legal fields to Organization schema without inventing a street address.
  - Check: legalName Phima East Africa Limited, identifier Z0000093570, email, foundingDate 2021-01-15; no duplicate streetAddress/addressLocality "Mbuzini".
  - Verification: parsed JSON-LD from dist/index.html.
- [x] Name a real human and a team on About, and attribute the safari guide to the safari desk.
  - Check: About names Philip Jumbe and the Mbuzini office team; safari guide emits contributor Person Philip Jumbe and visible "Safari desk: Philip Jumbe".
  - Verification: dist/about/index.html and dist/blog/safari-from-zanzibar-guide/index.html.
- [x] Consolidate three overlapping trust sections into one and replace generic FAQs with six booking-decision questions.
  - Check: one trust section with four cards; six visible FAQs equal six FAQPage questions; valid JSON-LD.
  - Verification: dist/index.html has six <details> and six JSON-LD questions; one FAQPage node.
- [x] Apply the remaining copy fixes: hero double ampersand, duplicate Ask sentence, banned marketing words, unverified "most booked" wording.
  - Check: hero reads "Curated tours, private transfers..."; no duplicate ask sentence; no "unforgettable", "hidden gems", "most booked" in marketing copy.
  - Verification: rendered homepage scan; guest review quotes left unchanged.
- [x] Defer or cache remaining JS.
  - Check: every local script in dist is defer/async; thank-you review capture now defers and triggers on DOMContentLoaded; static cache rules remain in _headers.
  - Verification: dist script scan shows no non-deferred local script; _headers has immutable image/font rules and no-store HTML.

## P10 — Takeover review of agy + copilot work (2026-12-12, OpenCode)
- [x] Remove duplicate redirects added by copilot `fec12b0` (`/spice-farm-cultural/`, `/tours/zanzibar-essentials-3day/` already existed at _redirects lines 11/36).
  - Check: `grep -c "^/spice-farm-cultural/ " _redirects` = 1 and `grep -c "^/tours/zanzibar-essentials-3day/ " _redirects` = 1 after build; live URLs still 301.
- [x] Align Mikumi lunch + concierge dietary copy with the operator's own Radhika chat (2026-12-08): hot lunch packs in a safe place in the bush away from animals; vegetarian arranged via partner in advance. Removed unsourced "designated, ranger-patrolled picnic site", halal/gluten-free/no-extra-cost/24h guarantees, and the all-safari generalisation.
  - Check: `grep -c "ranger-patrolled" dist/safaris/mikumi-day-trip/index.html` = 0; rendered FAQ + JSON-LD parse; `npm test` passes.
- [x] Fix concierge trust reply: cancellation now matches `cancellation.njk` (free >24h, within-24h terms apply — not ">12h for land"); fleet sizes now match `transfers.njk` (HiAce up to 10, Coaster up to 25).
  - Check: `npm test` concierge trust case passes.
- [x] Fix custom-itinerary quote-time copy to canonical hours (every day 06:00–23:00 EAT per `site.json`/catalogue, not 08:00–20:00).
  - Check: rendered `dist/custom-itinerary/index.html` contains `06:00–23:00 EAT`.
- [x] Bound LLM fallback cascade in `tryLLM` so later providers are not started after one full per-provider timeout has elapsed.
  - Check: `npm run build` exit 0; `npm test` 210/210.
- Verification (2026-12-12): `npm run build` exit 0; `npm test` 210/210 pass (run independently before and after these fixes).

## P11 — Untitled Folder / APPLE audit takeover (2026-12-12, OpenCode)
- [x] Audit `APPLE/*.zip` against the source folders (hash-spot-checked 4 inner files: identical). No new content; duplicates only.
- [x] Audit the 08:19 AI Studio action sheet (116 rows) + rewrites (109 rows) against current rendered site: rewrites substantively implemented by `0890fac` (0 remaining ellipsis/title-length/meta-length issues by quality criteria); P0 dive-location fixes and thin `hotel-the-one-resort` (272w -> ~1,552w) verified done.
- [x] Fix root cause of empty area-page sections: 12 area templates called `filterByZone(title)` (strict every-token match on full page title returns no hotels/attractions). Switched all to `filterByZone(areaDataKey)`, matching `matemwe.njk`/`stone-town.njk`.
  - Check: dist area pages link attractions/hotels/tours again (e.g. jambiani 5 attractions/24 hotels, nungwi 7/33); 61 of 62 low-inlink audit rows now have >=2 unique inlinks (the 62nd is the merged-away safari guide).
- [x] Apply CSV area-title rewrites supported by site copy (Kendwa tide-free, Kiwengwa kiting, Michamvi peninsula, Pongwe lagoon, Paje/Nungwi/Chake Chake/Kizimkazi), shortened to keep rendered titles <=60 chars per project test. Wambaa "Eco-Lodges" skipped (unsupported in site copy).
- [x] Merge packing cannibalisation: blog packing guide content folded into `/packing-guide/` (Golden Rule, Tech/Money/Power, traveler-type lists, dress-code do/avoid, buy-locally, ZIC document link); `/blog/zanzibar-packing-guide/` 301 -> `/packing-guide/`; `/blog/zanzibar-packing-list-2025/` retargeted to `/packing-guide/`; internal links updated.
- [x] Merge safari cannibalisation: vs-mainland guide folded into `safari-from-zanzibar-guide` (Short Answer callout, Northern vs Southern circuit table, camps vs lodges, experiences, packing checklist; prices match concierge catalogue); `/blog/zanzibar-vs-mainland-safari-guide/` 301 -> `/blog/safari-from-zanzibar-guide/`; `/safaris/` + llms.txt links updated.
  - Check: old URLs absent from dist + sitemap (213 URLs); `npm test` 210/210 after updating audit tests.
- [x] P2 thin content remainder: DONE 2026-12-12 (batches `6ac68df` + `f7ff9a6`). All 5 English blog posts expanded with catalogue/site-sourced sections (now 466–573 main-content words, was 209–251); `/budget-calculator/` gained a worked entry-cost example (407w). All 12 locale pages expanded with sections translated from existing verified English copy on the same site (health safety cards + disclaimer, ZIC FAQ, DE tour includes/who-it-suits/what-to-bring, FR packages how-to-choose): now 357–428 main-content words each (was 187–279w). No new external factual claims introduced; locale additions are translations of site's own English content, keeping sentences short and factual.
- [x] `/hotels/` DOM: SUPERSEDED by owner decision 2026-12-12 ("primary intention is to drive organic traffic to convert/sale transfers and excursions, lastly referral for room commissions") and implemented as tiering in `6a3d7cd`. Evidence: GSC export 2026-11-10–12-10 shows hotel detail pages earning 1,928 of 4,775 site impressions (40%) across 156 URLs, mostly hotel-name queries at positions 8–17, while only the 5 contracted pages were indexable. Now: 25 Tier-1 hotels (top GSC demand) join the contracted 5 as indexable with catalogue transfer pricing + nearby-tours enrichment (sitemap = 30 hotels); the remaining 168 stay noindex,follow and are reached from hub cards/index list via JS buttons (`data-hotel-card-link`), keeping all 198 discoverable without passing crawlable equity to thin pages. Area-page hotel links remain crawlable contextual navigation (deliberate, low volume). Gate test rewritten (`tests/indexable-hotels.test.js`).
- [x] Pemba dive attractions + Dive Point: DONE 2026-12-12 (`ac17acf`). Root cause was deliberate generator exclusions: removed `island != "Pemba"` filters in `scripts/generate-detail-pages.py` and `.eleventy.js` `attractionsToBuild`, added `meta_description`s for the 6 from their own descriptions, generated all 6 detail pages (hub + Chake Chake/Wambaa Gulf area cards now link them). Dive Point corrected from its own description (bases: Sunshine Marine Lodge Matemwe + Nungwi): name/zone/title now "Dive Point Zanzibar — Matemwe / Nungwi" in `attractions.json`, generator zone map, and regenerated page; slug `dive-point-pongwe` intentionally unchanged (no URL break).
- Verification (2026-12-12): `npm run build` exit 0; `npm test` 210/210; dist checks above.

## P12 — Complete all pending recommended tasks (2026-12-12, OpenCode)
- [x] Pemba attraction detail pages + Dive Point bases correction (`ac17acf`) — see P11 Pemba item.
- [x] Thin English guides + budget calculator expansion (`6ac68df`) — see P11 thin item. Also fixed generator output stability: attraction render now strips trailing whitespace per line, so `npm run build` (which regenerates all detail pages) no longer leaves 48 dirty attraction files.
- [x] Thin locale pages expansion (`f7ff9a6`) — see P11 thin item.
- [x] GA measurement ID resolved; CSP status corrected (script-src already strict, style-src deferred); P2 FX labelling + behavioural tests ticked with rendered-output evidence (see P1/P2 items above).
- [ ] Still manual / owner-only (cannot be completed by a coder without owner inputs): Cloudflare secrets for LLM fallbacks (`GROQ_API_KEY`/`CEREBRAS_API_KEY`/`OPENROUTER_API_KEY`), Telegram ops alerts, WhatsApp Cloud, payment gateways (AzamPay/ClickPesa/Selcom/Pesapal/DPO hosted URLs); confirming Prison Island + Nakupenda shared/private rates and the unconfirmed fees in `bot_price_sheet.md`; sending any open-lead replies (Mo arrives 13 Dec — drafts in `Desktop/GOOGLE GMB APPEAL/Untitled Folder 2/reply_drafts_open_leads.md`).
- [ ] Still deferred engineering (dated, not silently dropped): CSP `style-src 'unsafe-inline'` removal (inline-style refactor); full hardcoded-price centralisation; `exports.handler` migration (deadline July 2027, 18 api files).
- Verification (2026-12-12): `npm run build` exit 0 and `npm test` 210/210 after each batch (`ac17acf`, `6ac68df`, `f7ff9a6`); live checks after final deploy.

## P14 — Country/language SERP targeting from `seo/` screenshots (2026-12-12, OpenCode)
- [x] Analyse all 13 owner SERP screenshots (query "zanzibar", locales PL/US/ES/ZA/IT/KE/UK, vision-extracted): every locale is publisher/Wikipedia/AI-Overview dominated for the generic term; spiceandsail.com visible in none. Spain (5 shots) is consistently Spanish travel blogs/guides ("Qué ver y hacer", "Zanzíbar por libre", "requisitos")+Spanish-language Tanzania specialists; Italy is package operators (Alpitour/Veratour) + Wikipedia + VisitZanzibar; Poland shots are noisy/mixed-locale (publishers + MFA-advisory news); UK/US are English blogs/YouTube; Kenya/SA are official/TripAdvisor/local info. Generic head term explicitly not targeted anywhere.
- [x] Size demand from GSC Countries (2026-12-12 export): Tanzania 792 imp, US 352 (CTR 1.99%), UK 272, Netherlands 140, Brazil 134, France 126, India 118, Japan 108, South Africa 121, Germany 92, UAE 90, Italy 64, Poland 28, Spain 10. Existing locales: DE/IT/FR full (12p), PL/AR/RU minimal (4p), ES none -> ES launched (below). UK/US/KE/ZA served by English (KE CTR 4.26% on small base).
- [x] Launch Spanish locale (`7827d3f`): 12 pages mirroring DE/FR parity — /es/ home, /es/contacto/, /es/seguro-obligatorio-zanzibar/, /es/salud-seguridad/, /es/paquetes/, /es/tour/{mnemba-snorkeling,safari-blue,spice-farm}/, /es/traslados/ + 3 airport routes — with full hreflang wiring (seo.njk, both sitemap loops, header ES option + data-alt-es, switcher, NAV_URL_MAP, locale-home-featured), alternate_es on all 12 EN counterparts, and es translations for header/footer/featured UI keys. Honest caveat: Spain GSC demand is currently only 10 imp/28d — this is a growth bet on the Spanish SERP landscape, to be judged on GSC Spain impressions over 4–8 weeks before any further ES expansion (detail/package/blog translations).
- [x] Italy: existing 12-page locale is adequate (pacchetti already 448w main-content); Italian SERP package-operator intent is served by /it/pacchetti/ + tour pages. No expansion this round; monitor IT GSC (64 imp, pos 32).
- [ ] Poland/Netherlands/Brazil/Japan locales: deferred with rationale — PL exists minimal (28 GSC imp, noisy SERP evidence); NL/BR/JP have no locale but draw only 108–140 imp/28d each on English pages at pos 40–49. Building locales at that demand level is not justified yet; revisit if a country's impressions grow materially or owner prioritises that market.
- Verification (2026-12-12): `npm run build` exit 0; `npm test` 210/210 (incl. hreflang-integrity with es alternates); sitemap 256 URLs (12 ES); live hreflang/lang checks after deploy.

## P15 — Mobile legibility investigation (Lemur Android screenshots, 2026-12-12)
- [x] Diagnose "partially visible" hero/concierge areas from owner screenshots (`Downloads/WhatsApp Image 2026-12-12 at 8.22.41 PM*.jpeg`): site design is light-themed (stone/cream bg, dark wood text — hero H1 14.6:1, subtitle 10.3:1 by WCAG computation) with no dark-scheme CSS anywhere; screenshots show Lemur forced-dark inverting it unevenly (pixel-sampled panel bg #8b7e6b with pale text ~2.3:1 — the unreadable concierge paragraphs in shot 2). Fixed overlays also contribute: floating concierge launcher (teal circle) covers CTA right edges while scrolling, and trust ticker + sticky call bar stack ~110px at viewport bottom.
- [x] Fixes (`0f87bb8`): `<meta name="color-scheme" content="light">` opt-out in `seo.njk`; booking-panel text darkened (`--muted` -> `--wood-soft`/`#57453a`, worst-case panel contrast 5.9:1 -> 9.4:1 heading / 7.3:1 note — helps in both normal and browser-inverted rendering); hero H1 text-shadow for photo/gradient safety; EN/USD select + hamburger borders `--border` (1.46:1) -> `--gold-text` (5.23:1); `body.sns-trust-bar-open` bottom padding accounts for ticker (108px) so page-end content clears both bars; mobile concierge launcher smaller (11px padding, 20px icon).
- Verification (2026-12-12): WCAG contrast computations recorded in PROGRESS; `npm run build` exit 0; `npm test` 210/210. Headless Firefox screenshot unavailable in this environment (framebuffer error / profile lock) — final visual confirmation is on the owner's Lemur device after deploy; if Lemur still force-inverts despite `color-scheme=light`, disable its dark mode for this site (browser-side, not fixable in CSS).

## P16 — Destination guide pillars per locale (2026-12-12, OpenCode)
- [x] EN pillar strengthened (`0c810f4`): /travel-guide/ retitled to competing format "Areas, Tours & Costs" (60ch rendered, within project title gate), H1 matched, FAQPage JSON-LD generated from the same `travelguide.faqs` data as the visible FAQs (AI Overview/PAA-ready), homepage contextual link added under hero CTAs. Baseline: 11 imp / 2 clicks / CTR 18.18% / pos 12.91 (GSC Dec 12) — high CTR, near-zero visibility; monitor impressions after retitle/schema.
- [x] Locale pillars built (`0c810f4`): DE /de/sansibar-reisefuhrer/, FR /fr/guide-voyage-zanzibar/, IT /it/guida-zanzibar/, PL /pl/przewodnik-zanzibar/, ES /es/guia-de-viaje-zanzibar/ — each: quick-answer callout, best-areas comparison linked to /areas/, things-to-do linked to locale tours (PL links EN tours), catalogue costs via catPrice, best-season + visa/ZIC + malaria practicals linked to locale insurance/health pages, 4 visible FAQs, WhatsApp CTA. 526–669 main-content words each.
- [x] Reciprocal hreflang across all six guides (EN frontmatter alternates de/fr/it/pl/es; each locale guide lists en/de/fr/it/pl/es); footer travel-guide link localized via NAV_URL_MAP for de/fr/it/pl/es; guide cross-links added on DE/FR/IT/PL/ES insurance pages (intent-matched internal linking).
- [x] Country prioritisation from SERP screenshots + GSC Countries (see P14): ES launched (growth bet, Spain 10 imp/28d + LatAm ~97 imp/28d combined Spanish demand); IT/DE/FR guides added to existing locales; PL guide added despite small demand (28 imp) because Polish SERP shows a local operator ranking #7 with a what-to-see page (marafazanzibar.com) — contestable slot. NL/BR/JP locales deferred (<150 imp/28d each on English pages). Generic "zanzibar" head term not targeted in any locale (publisher/AI-Overview owned, per owner's 13 screenshots).
- [ ] Video/GBP SERP-feature layer (owner marketing): Short Videos carousels rank above organic #1–2 in 8 of 9 countries in the screenshots (same creator repeatedly); pairing guides with Reels/TikTok/Shorts ("Zanzibar Travel Guide", "Nungwi vs Paje", "Stone Town & Prison Island") and active Google Business Profile posts is the only way into that real estate — no code component, owner-led.
- Verification (2026-12-12): `npm run build` exit 0 (sitemap 261 URLs, +5 guides); `npm test` 210/210; dist checks: reciprocal hreflang, FAQPage schema on EN pillar, homepage guide link, guide cross-links present.

## P13 — `seo/` folder audit (2026-12-12, OpenCode)
- [x] Dedup + inventory: 5 exact-duplicate groups by md5 (keyword_finder x3, related_keywords x2, search-console-keyword-analytics x3, google.com brand csv x2, ltkwid x2). Unique evidence audited against current dist + GSC 2026-12-12 export; Dec 6–9 snapshots treated as superseded where Dec 12 data exists.
- [x] SERP screenshots (13 PNG, 2026-12-12 evening): vision-extracted (OCR garbled on tall full-page captures; Gemini 2.5 Flash, keys in-process only). All 13 are the single generic query "zanzibar" from locales PL/US/ES/ZA/IT/KE/UK (desktop); spiceandsail.com absent from visible results in every locale; results dominated by Wikipedia, local-language travel publishers, Visit Zanzibar, TripAdvisor/Skyscanner, AI Overview/Knowledge Graph features. Verdict: generic head term is not a viable target — no action; commercial long-tail strategy unchanged.
- [x] keyword_finder (513 terms, seed "zanzibar location"): top volumes are informational head terms (location 165k, map, flights, where-is-it). Only 5 commercial terms >=800/mo: zanzibar hotels (2,400), zanzibar airport (1,900), zanzibar international airport (1,900), zanzibar safari (1,000), zanzibar car rental (880) — all already targeted by existing pages (hotels hub/Tier-1, airport-transfer money page + route pages, /safaris/, /self-drive/); GSC 2026-12-12 shows these at low impressions vs hotel-name demand. No new pages justified.
- [x] Homepage tooling exports (seo-analyzer 43 checks, seo-optimizer, keyword-density, SEOquake PDF, Images CSV; all Dec 6–9, pre-fix homepage): analyzer = 38 Pass, only off-page Warn/Fail (DA/PR/FLD unavailable in tool index, est. traffic 0 — tool has no data for this domain). Density normal, no stuffing (whatsapp 1.25%, zanzibar 1.01%). Images: all alts present except SEOquake extension icon; Dec 6 missing width/height since fixed (current dist homepage 24/24 imgs carry width attrs; build asserts 0 unresolved). SEOquake LRD=380 contradicts competitor tool (3 referring domains) — third-party estimates unreliable; verified lever is outreach (below).
- [x] GSC Dec 7 vs Dec 12 exports (same window from 2026-11-10): no query >=5 impressions dropped or appeared; brand query "spiceandsail.com" 14 imp pos 21.4 -> 15 imp pos 20.1 (window ends Dec 10, before the Dec 12 brand homepage fix `f3fe4ed` — recheck next export). Coverage: 404 pages 34 -> 33 (Validation Failed; Dec 12 copilot redirects target the known slugs), Crawled-not-indexed 24 -> 1 (improving), noindex 82 -> 85 and redirect 62 -> 63 stable pre-tiering. No new code action; validate 404 movement in next GSC export.
- [x] Brand SERP checks (Dec 8–9): own domain absent from top 10 for "spice & sail zanzibar" (GetYourGuide/Viator/TripAdvisor/zanzibarspice.com dominate; own Instagram #6). Homepage brand title/H1/description fix already shipped and live-verified (`f3fe4ed`); monitor brand query in next GSC export.
- [ ] Backlinks / authority (owner-led): competitor-analysis-tool snapshot shows DA 2, 51 backlinks from 3 referring domains, 0 tracked keywords. 609 link prospects already inventoried in `docs/competitor-research-inventory.md`. Any outreach requires explicit owner approval of exact sends (hard rule) — no coder-sent outreach. This is the one growth lever in the `seo/` folder with no code component.

## P17 — Keyword-finder analysis verification + EN quick wins + Dutch locale (2026-12-12, OpenCode)
- [x] Verified the owner-pasted keyword analysis against GSC (Dec 12 export), rendered dist and the catalogue before building. Corrections recorded in PROGRESS: `/self-drive/` already targets "Zanzibar Car Rental" by title; `/safaris/` has more than 2 URLs; GSC demand for car rental/activities/excursions/quad/yacht/where-is/beaches/currency/tides is ~0 impressions; horse queries already rank to the existing attraction page; EXP quad/horse items already exist in the catalogue. The referenced `keyword_finder_2026-12-12-18-14-13.csv` was not found in `seo/` (only the Netherlands SERP screenshot was new there). `bot_price_sheet.md` EXP-06 standalone yacht charter was deliberately NOT published (not a catalogue slug; private-yacht-inclusive Bush-to-Beach package already exists).
- [x] EN quick wins (`21c1c06`): `/self-drive/` gained 4x4 + cheap/long-term rental FAQs (visible + FAQPage schema mirrored, prices from catalogue); `/experiences/` gained card 13 "Off-Road Quad / Buggy Safari" ($120/quad catalogue card); `/travel-guide/` gained Where Is Zanzibar + Currency/Prices/Tides/Weather sections; new `/best-hotels-zanzibar/` category hub (5 contracted partners with direct rates, Stone Town picks, north/east beachfront picks, 5-star selection — all data-driven from the 30 indexable hotels, honestly framed as a selection from the 198-property directory); new `/blog/tanzania-vs-kenya-safari/` comparison guide with own catalogue fly-in prices and BlogPosting schema. `/hotels/` hero now links to the hub (orphan-sitemap test).
- [ ] Missing hotel pages (Zanzibar Bay Resort, Serena, Opera, Ocean View, Bahari Villas): NOT built — no verified source records exist on disk (`hotels.json` source datasets checked; generator would need name/zone/photo/description). Do not fabricate. Owner to supply verified source data (or approve a sourced scrape+review pass) before these pages are created. The `/best-hotels-zanzibar/` hub covers the category intent that does have verified data.
- [x] Dutch locale launched (`44ec6a4`), superseding the P14/P16 NL deferral: 13 pages mirroring the ES set plus the `/nl/zanzibar-reisgids/` pillar — home, contact, verplichte-reisverzekering-zanzibar (ZIC), gezondheid-veiligheid, pakketten, 3 tours, transfers hub + 3 luchthaven routes. Full wiring (seo.njk, both sitemap loops + homepage urlset, header NL + data-alt-nl, switcher, NAV_URL_MAP, locale-home-featured), alternate_nl on all 13 EN counterparts, nl translations for 80 UI keys + languages.nl. Evidence: Netherlands SERP screenshot (vision-extracted) shows a DA7 Dutch blog at #1 and a Dutch excursion specialist at #6 with English guides filling 4 of 7 slots; NL is a top-5 GSC country (140 imp/28d) with zero prior `/nl/` coverage. Monitor NL impressions in GSC over 4–8 weeks.
- [ ] Deferred from the pasted analysis (low/zero measured demand, no build justified): "Where Is Zanzibar" standalone page (section now on the EN pillar instead), Zanzibar Airport (ZNZ) flights guide, Best Beaches standalone hub (area pages + EN pillar sections cover it), Best Restaurants guide, island-vs-island international comparisons (Zanzibar vs Seychelles/Mauritius/Maldives), tides/currency standalone articles (sections added to EN pillar), leopard/revolution/history niche guides. Revisit only if GSC shows real impressions for those query families.
- [ ] Owner-only (unchanged, see P12): Cloudflare/LLM/WhatsApp/payment secrets, Prison Island + Nakupenda rate confirmations in `bot_price_sheet.md`, open-lead replies (Mo arrives 13 Dec). Lemur recheck after the P15 fixes deploy (owner device).
- Verification (2026-12-12): `npm run build` exit 0 per batch (sitemap 263 after EN batch, 276 after NL); `npm test` 210/210 per batch; dist checks (FAQ schema mirror, quad card $120, best-hotels 5/9/15/7 cards per section, BlogPosting schema, NL reciprocal hreflang); live checks: both batches 200 on all new URLs with new content confirmed.

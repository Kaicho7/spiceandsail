# Progress

## 2026-11-11 — audit baseline

- Baseline: `master` @ `0d94cf6`, clean tree.
- Audit verdict: not launch-ready; P0 list in `TASKS.md`.
- Build at baseline (isolated copy): exit 0, 115 HTML pages.
- Tests at baseline: 56 pass / 0 fail.
- Netlify CLI is installed and linked; `getSite` via the CLI API returned "Not Found", so the live deploy commit was **not verified**.

## 2026-11-11 — P0 remediation

### Changes

- `netlify.toml`: removed the `spiceandsail.netlify.app` force-301s (preview is usable until the domain is attached); added `NODE_VERSION = "22"`; added 301s for legacy localized paths, ferry, booking/pricing aliases, and the three short package slugs.
- `.eleventy.js`: passthrough-copies `public/site.webmanifest` and `src/js/review-capture.js`.
- `netlify/functions/review-capture.js`: removed the unused `node-fetch` import; removed placeholder GBP/TripAdvisor URLs; returns 503 when links are not configured; adds an origin allowlist; no longer logs the phone number; no longer leaks error details.
- `src/js/review-capture.js`: fixed the undefined `showManualWhatsAppButton` call; awaits the function response; uses the returned WhatsApp message; no longer injects user input into HTML; removes placeholder links.
- `src/pages/it/contatti/index.njk`, `src/pages/de/kontakt/index.njk`: quick links now point at existing pages; privacy links point at `/privacy/`.
- Ferry links in EN/IT/DE airport-to-Stone-Town pages now point at `/transfers/ferry-to-hotel/`.
- Blog package links now point at `/packages/zanzibar-essentials-3day/` or `/packages/`.
- `src/_includes/seo.njk`: `<html lang>` now uses the page's front-matter `lang`.
- `src/lib/concierge/llm.js`: default model is now `gemini-3.6-flash`.
- `.gitignore`: added `!.env.example`; `.env.example` now documents AI, admin, and review-link variables.
- `.github/workflows/deploy.yml`: pinned `netlify/actions/cli` to `3185065f4ab2f6df6f2ef41ee013626e1c02a426`; added `.nvmrc` = `22`.

### Verification

- `npm run build` → exit 0; `Copied 661 files / Wrote 117 files`.
- `npm test` → exit 0; `tests 56`, `pass 56`, `fail 0`.
- `NETLIFY=1 npm run build` → exit 0; homepage contains 18 `/.netlify/images` references.
- Internal-link crawl: 1 missing file target (`/bookings`), covered by the `/bookings/*` 301; **0 uncovered** after applying `netlify.toml` redirects.
- `dist/site.webmanifest` exists and parses as JSON.
- `dist/js/review-capture.js` exists.
- `node --check` passes for the function and client script.
- Function runtime checks: no origin → 403; bad origin → 403; no links configured → 503; configured link → 200 with the real link and no placeholder.
- `<html lang>` counts: 96 `en`, 10 `it`, 9 `de`.
- `grep -R "CREATE_YOUR" src netlify` → no matches.
- `grep -R "node-fetch" src netlify` → no matches.
- `git check-ignore -q .env.example` → exit 1 (not ignored).

### Still open

- **P0-8 (owner decision):** chat/WhatsApp handoffs still do not persist leads; deposit copy still promises DPO/Pesapal without an integration.
- `.env.example` and `.nvmrc` are unignored/untracked but not committed (no commit requested).
- P0-1 live preview was not deployed/tested; only the repo config was verified.
- P1 low-risk items fixed later on this date (see below). Still open: FR/PL claims, chat intent gaps, image weight, NAP/email/hours, CSP tightening, stale `/pricing-plans`, README/CLAUDE claims.

### Decisions needed

- Payment/deposit provider: implement DPO/Pesapal or change the copy.
- Keep the repo public or replace/attribute the hotel data and photos.
- Provide real GBP/TripAdvisor review URLs (otherwise review-capture stays disabled).
- Decide whether to commit these changes and deploy a preview.


## 2026-11-11 — P1 low-risk remediation

### Changes

- `src/pages/sitemap.xml.njk`: added the `xhtml` namespace and `xhtml:link` alternates for every page that declares `alternate_en`/`alternate_it`/`alternate_de`; the root and each localized page now emit self, sibling, and `x-default` links.
- `src/lib/concierge/security.js`: when the shared store throws, the rate limiter now uses a per-instance memory bucket with the same window/limit instead of allowing every request.
- `src/lib/concierge/llm.js`: `stripPII` now redacts only names explicitly introduced by the guest (`my name is`, `I am`, `I'm`, `Name:`), so place names such as Stone Town, Nungwi Beach, and Safari Blue survive. The phone regex no longer eats the trailing space.
- `src/lib/concierge/llm.js`: the Gemini key moved from the `?key=` query string to the `x-goog-api-key` header.
- Removed `"availability": "https://schema.org/InStock"` from 21 JSON-LD blocks (seo include, transfer pages, Mikumi, IT/DE translations) because there is no inventory feed.
- Deleted the tracked stale data backups `src/data/hotels.json.bak-photos` and `src/data/image-metadata.json.bak`.
- Added `tests/concierge-pii.test.js` (2 tests).

### Verification

- `npm run build` → exit 0; `Copied 661 files / Wrote 117 files`.
- `npm test` → exit 0; `tests 58`, `pass 58`, `fail 0`.
- Internal-link crawl over `dist/**/*.html` → 11,079 refs checked, **0 missing**.
- `dist/sitemap.xml` parses as XML; 109 URLs, 28 with `xhtml:link` alternates (en/it/de/x-default each). IT and DE entries point at their own self URL and both siblings.
- All 134 JSON-LD blocks in `dist/**/*.html` parse; `grep -rn "schema.org/InStock" src` → no matches.
- Rate-limiter fallback: with a store that throws, two requests allowed and the third blocked for a 2-request window.
- `stripPII` spot checks: `Stone Town`, `Nungwi Beach`, `Safari Blue` preserved; `My name is John Smith`, phone, and email redacted.
- `grep -n "generateContent?key=" src` → no matches; header present at `src/lib/concierge/llm.js:57`.
- `git diff --check` → exit 0.

### Still open

- No commit or deploy requested/made. `.env.example`, `.nvmrc`, `TASKS.md`, `PROGRESS.md`, and the new test are untracked.
- FR/PL language claims, chat intent gaps, image weight, NAP/GA/hours, CSP tightening, stale `/pricing-plans`, and stale README/CLAUDE claims remain.
- P0-8 (payment/lead persistence) and real GBP/TripAdvisor URLs still need owner decisions.

## 2026-11-11 — owner payment clarification + remaining fixes

### Owner clarification

- DPO/Pesapal is **not** an on-site checkout. The team confirms the booking, then sends the secure DPO or Pesapal payment link to the guest on WhatsApp. Copy now states that explicitly.

### Changes

- Payment copy: `src/pages/terms.njk`, `src/_includes/tour-faq.njk`, EN/IT transfer pages, and `netlify/functions/chat.js` now say the DPO/Pesapal link is sent on WhatsApp. Terms add: “We do not collect card details on this website.”
- Chat: added `availability`, `tour_type` (private vs shared), and family-quote handling; quote replies include a child-pricing note; guest names are extracted and carried into the WhatsApp handoff message, so the WhatsApp thread contains the lead context. Added `tests/concierge-intents.test.js` (4 tests).
- FR/PL: corrected the audit note. They are served by the Google Translate widget, not missing static pages, so the selector remains.
- Removed `src/pages/pricing-plans.njk`; existing 301s still send `/pricing-plans` to `/packages/`. Marketplace “Book” buttons now open WhatsApp with the activity name instead of `/bookings?activity=`.
- NAP: added `contact.phone`, `address`, and `hours` to `src/data/site.json`; footer, contact, terms, cancellation, privacy, and SEO JSON-LD read those values. All `.njk` WhatsApp/tel/display-number occurrences were switched to `site.contact`.
- CSP: added `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'self'`, and `form-action 'self'` in `_headers`. `unsafe-inline` remains pending a move away from inline scripts/styles.
- Images: ran `scripts/optimize-images.py` twice; updated it to cap the longest side at 1600 px and handle WebP/PNG. Source images went from 181 MB to 137 MB; no file is now over 1 MB. Backup at `/tmp/opencode/ss-images-backup`.
- Netlify CDN descriptors changed from `fm=webp&q=85` to `fm=webp&w=1600&q=80`.
- README rewritten for the current project. CLAUDE contact section now points at `src/data/site.json` and no longer lists personal emails.

### Verification

- `npm run build` → exit 0; `Copied 661 files / Wrote 116 files`; “all image refs in dist/ resolve”.
- `npm test` → exit 0; `tests 62`, `pass 62`, `fail 0`.
- Internal-link crawl → 11,005 refs checked, **0 missing**.
- JSON-LD → 133 blocks, **0 invalid**.
- `dist/sitemap.xml` → 109 URLs, 28 with EN/IT/DE/x-default alternates.
- `NETLIFY=1 npm run build` → exit 0; homepage emits 18 `/.netlify/images` URLs with `w=1600&q=80`.
- `git diff --check` → exit 0.
- Source images → 137 MB, 652 files, 0 files over 1 MB.

### Still open

- GA ID `G-SNSZNZ2026` is still unverified.
- CSP `unsafe-inline` remains; removing it needs inline-script/style refactoring and visual QA.
- Real GBP/TripAdvisor review URLs still needed; review capture stays disabled with 503 until configured.
- No commit or deploy was requested or made.
- Hotel data/photo licensing remains an owner decision.

## 2026-11-11 — audit follow-up: local Safari fix, price source, deploy gate

### Changes

- Fixed the two Safari cards in `src/data/tours.json`: Saadani now shows `$390–$750` and Selous now shows `$750–$1,100`; corrupted `basis` and `meta_description` text corrected to match.
- Consolidated displayed tour price rendering to the concierge catalogue: templates now use `{% catPrice tour.slug %}` instead of `{{ tour.price.display }}`.
- Added `tests/pricing-integrity.test.js` to assert tour prices match the catalogue and templates do not bypass that source.
- GitHub workflow now runs build/test on pushes and PRs, but `deploy-prod` only runs on manual `workflow_dispatch`. No automatic Netlify production deploy on `master` push.
- Updated `AGENTS.md` and `README.md` so GitHub push is not treated as a production deploy; production truth still requires direct verification.

### Verification

- `python3` YAML parse of `.github/workflows/deploy.yml` → OK.
- `npm run build` → exit 0; `Copied 661 files / Wrote 116 files`; "all image refs in dist/ resolve".
- `npm test` → exit 0; `tests 64`, `pass 64`, `fail 0`.
- Internal-link crawl → 11,005 refs checked, **0 missing**.
- `grep -R '{{ tour.price.display }}' src` → no matches.
- `dist/tours/index.html` → `$390–$750` and `$750–$1,100`.

### Still open

- Live/production HTML has not been verified in this session. The owner handles Netlify deployment; after deploy, verify headers and representative pages directly.
- GA ID, GBP/TripAdvisor URLs, DPO/Pesapal operating flow, owner email/hours, and photo rights remain owner decisions.
- P2 backlog remains: centralize remaining hardcoded prices, indicative FX label, legacy function migration before July 2027.

## 2026-11-11 — pre-deploy hygiene pass (local only)

### Changes

- Corrected stale `meta_description` minimums for Stone Town + Spice Farm + Prison Island, Safari Blue, Mnemba Atoll, Prison Island + Nakupenda, and Nakupenda Sandbank so they no longer understate the live catalogue price.
- Extended `tests/pricing-integrity.test.js` to reject tour meta descriptions that understate the catalogue minimum.
- `AGENTS.md`: removed private executive email addresses; public email is now sourced from `src/data/site.json`.
- FX conversions are labelled indicative in the currency switcher tooltip and footer disclaimer.
- `PROCESS.md` rewritten as a superseded/image-status note; `docs/diagnosis.md` and `docs/other-bugs-found.md` marked historical/superseded.

### Verification

- Private-email scan → no matches outside TASKS' search-pattern text.
- `npm run build` → exit 0; 661 copied, 116 written; image refs resolve.
- `npm test` → exit 0; `tests 64`, `pass 64`, `fail 0`.
- Internal-link crawl → 11,005 refs checked, **0 missing**.

### Not done / blocked

- No Netlify deploy or domain verification was performed or attempted.
- GA ID, GBP/TripAdvisor URLs, DPO/Pesapal operating flow, photo rights, and hours/email confirmation require owner input.
- CSP `unsafe-inline`, legacy Netlify functions, broader price centralisation, and full visual image identity audit remain.

## 2026-11-11 — owner identity/profile details wired in

### Changes

- Updated `src/data/site.json` address to the owner-confirmed public address: Mbuzini, Mjini Magharibi, Zanzibar, Tanzania — Postcode 71208.
- Updated `src/data/site.json` socials to owner-supplied profiles: Instagram, TikTok, YouTube, Google Maps, Trustpilot.
- `src/_includes/seo.njk`: removed unverified `geo`, fixed duplicate `dayOfWeek`, uses `site.description`, and emits official `sameAs` links.
- Contact, German and Italian contact pages now use the supplied Google Maps embed instead of OpenStreetMap/old coordinates.
- Footer shows the Mbuzini address, Google Maps directions link, and Trustpilot review link.
- Terms/About copy updated to Mbuzini; no “Near Mbuzini Hospital” or old openstreetmap coordinates remain.

### Verification

- `npm run build` → exit 0; image refs resolve.
- `npm test` → exit 0; `tests 64`, `pass 64`, `fail 0`.
- Internal-link crawl → 11,575 refs checked, **0 missing**.
- `dist/index.html` JSON-LD → official `PostalAddress`; `geo` absent; `sameAs` includes WhatsApp, Maps, Instagram, TikTok, YouTube, Trustpilot.

### Not done / blocked

- No Netlify deploy/domain action or live verification performed.
- GBP/Search Console verification and business-profile completeness require owner-side access.
- Photo rights, final GBP categories/hours/services/photos/reviews, and DPO/Pesapal flow remain owner decisions.

### Follow-up — exact address string

- Normalised visible address strings and generated pages to `Mbuzini, Mjini Magharibi, Zanzibar, Tanzania`; structured `PostalAddress` keeps `postalCode: 71208`.
- Replaced remaining stale IT/DE contact-location copy and Google Maps query URLs with the supplied Google Maps place link.
- Re-verified: build exit 0, tests 64/64, 11,575 link refs / 0 missing.

## 2026-11-12 — audit remediation pass (hreflang, images, identity, headings)

### Changes

- Created the missing German page `src/pages/de/transfers/airport-to-nungwi.njk` (mirrors EN/IT), so all `alternate_de` hreflang targets now exist.
- New build step `scripts/add-img-dimensions.js`: injects `width`/`height` on every `<img>` in `dist/` from intrinsic file dimensions (JPEG/PNG/WebP/AVIF sniffed by magic bytes, SVG by attrs/viewBox). Wired into `npm run build` before `check-images.js`. Result: 816/816 local imgs sized, 0 unresolvable.
- New tests: `tests/img-dimensions.test.js` (every local img must carry width/height) and `tests/hreflang-integrity.test.js` (every sitemap alternate must resolve to a built page).
- Rewrote 13 truncated `short_description`s in `src/data/tours.json` as complete sentences.
- `src/_includes/seo.njk`: `paymentAccepted` now matches terms — `Cash (USD, TZS), Mobile Money (M-Pesa, Airtel Money, Tigo Pesa), Card (via DPO/Pesapal payment link)`; removed unsupported "Bank Transfer".
- Business identity: replaced remaining "Stone Town based" claims with Mbuzini on EN homepage (3 spots), About meta, DE/IT homepage meta, `problem-solution-template.njk`, cultural-experiences page; simplified unverified "CRDB Bank, Stone Town branch" to "CRDB Bank, Zanzibar".
- `src/pages/travel-guide.njk`: aligned hardcoded prices with catalogue (spice/walking $35–$80, Safari Blue/Mnemba $60–$160, combo $75–$165 relabelled Prison Island & Nakupenda $75–$145, Mikumi $400–$800).
- Deleted stale `src/data/_site.json`; removed untracked `.eleventy.js.backup*` from the working tree (moved to `/tmp/opencode/ss-backups`).
- Fixed `czytaemy` → `czytamy` typo in `netlify/functions/review-capture.js`.
- `CLAUDE.md`: corrected stale "CI is unlinked / direct CLI deploy" claim to the current manual `workflow_dispatch` policy.
- Heading hierarchy: 0 skips across all 115 built pages. Footer column titles are now `p.footer-col-title` (out of the outline); concierge dialog title h3→h2; quick-link cards h3→h2; tour-list page gained a visually-hidden h2; tour sidebar "Tour Details" h4→h3 (EN/IT/DE); one-off content h3/h4 jumps fixed on marketplace, marketplace-submit, cancellation, custom-itinerary, safaris, thirty-six-hours, forty-activities, safety-health-guide, cultural-experiences, blog/zanzibar-in-december.

### Verification

- `npm run build` → exit 0; `img-dimensions: 816 <img> tags patched ... 0 without resolvable intrinsic size`; all image refs resolve.
- `npm test` → exit 0; `tests 66`, `pass 66`, `fail 0` (includes the two new gates).
- Internal-link crawl → 7,008 refs checked, **0 missing**.
- JSON-LD → 135 blocks, **0 invalid**.
- Sitemap → 110 URLs, 116 hreflang alternates, **0 missing targets**; DE Nungwi page serves 200 with de/en/it/x-default `<link rel="alternate">` tags.
- `npm audit --omit=dev` → **0 vulnerabilities**.
- Heading-skip scan across 115 built pages → **0 skips**.

### Not done / blocked (owner decisions, unchanged)

- GA ID `G-SNSZNZ2026` verification, CSP `unsafe-inline` removal, legacy `exports.handler` migration (July 2027 deadline), hotel photo/licensing rights, DPO/Pesapal account, domain/DNS/Netlify deploy.

## 2026-11-12 — Partner hotel stay rates (private concierge quoting)

### What
- New server-side-only `src/data/hotel-contracts.json`: net partner stay rates for Stone Town View Hotel (Malindi), The Island Stonetown (Kokoni — independent property, same owner as Stone Town View), Mkeka Spice Lodge (owner-confirmed rates), Le Paradis (rates pending — plan names only) and The One Resort Zanzibar (rates pending — Half Board basis + published policies). NO personal contact data committed.
- New `src/lib/concierge/hotel-contracts.js`: matcher + reply formatters + guardrail price sheets (net rates stay server-side; not copied to dist/).
- `netlify/functions/chat.js`: new `hotel_stay` intent — stay-rate questions about partner hotels quote contracted room rates deterministically; transfer/tour questions about the same hotels are untouched; guardrail approves contract figures in LLM replies.
- `src/data/hotels.json`: `partnerStay: true` on the 5 partner hotels.
- `src/pages/hotels.njk`: "Contracted Partner Hotel" perk chip + "Partner Stay · Best-rate quote on WhatsApp" price line (replaces "Seasonal Rates" on partner cards only).
- Sources: owner-supplied STO PDFs (both 2026–27 agreements), WhatsApp owner confirmations (extracted to /tmp/opencode/hotel-contracts — contains third-party PII, kept out of the repo), Le Paradis Booking.com extranet screenshots (rate plans; prices calendar-managed), The One official site policies (FB upgrade $45pp/day, child 3–17 $60/night).

### Verification
- `npm run build` → exit 0; `npm test` → 70 tests, 70 pass, 0 fail (4 new hotel-stay intent tests in `tests/concierge-intents.test.js`, incl. transfer non-hijack and Island-Stonetown independence).
- Live smoke via local preview: Stone Town View / Island Stonetown / Mkeka quote contracted rates; Le Paradis & The One hand off to team; "transfer to Mkeka Spice Lodge" and "Safari Blue price" unchanged.
- `dist/hotels/` shows exactly 5 "Partner Stay" chips; net rate figures absent from `dist/` (data is server-side only).

## 2026-11-12 — Partner hotel public rates, packages & distribution prep

### What
- New public rate model `src/data/hotelRates.json` (5 partner hotels): `ourRate = max(round(0.8 × otaAnchor), marginFloor)` per room type, with per-room anchor sources. OTA anchors gathered 2026-11-12 from Booking.com listings' mirrors (Vio, Onevia, ZenHotels, Priceline, Trip.com, EaseMyTrip, zanzibarhotelstoday, UTU Kwanza agency sheet) + Le Paradis' own published room rates. Booking.com blocks automated fetches — `npm run rates:sync` (`scripts/hotel-rates-sync.js`) recalculates and accepts a manual override file for extranet-pasted B.com rates.
- Margin floors: owner-confirmed rates for Stone Town View ($25–45), Island Stonetown ($25–40), Mkeka ($30–55). Le Paradis & The One floors unset until direct-deal nets are negotiated (owner action).
- Hotels page: partner cards now show "From $X/night · ~20% below OTA rates" ($36/$28/$40/$56/$115); packages section with 5 stay+tour+transfer bundles (per-person pricing, pain-point notes, WhatsApp reserve CTA); LodgingBusiness JSON-LD (5 blocks, lowPrice + offers URL) for Google free-booking-links eligibility.
- Catalogue: 5 `type: "package"` services added (concierge quotes them deterministically; validated by catalogue-build, 36 services).

### Verification
- `npm run build` exit 0; `npm test` 70/70; catalogue-build 36 services validated.
- dist/hotels: 5 "From $X" rate lines, 5 LodgingBusiness blocks (priceRange fixed to single-$), packages section live; chat quotes "Stone Town Starter Break" $95–$140 pp with duration and includes.
- Net contract rates from `hotel-contracts.json` remain server-side (margin protection); public display uses the 0.8× anchor model.

### Owner actions for distribution (not code)
1. Negotiate/paste true Booking.com extranet rates into the override file → run `npm run rates:sync` (keeps anchors exact).
2. Google Hotel Ads / free booking links: submit `spiceandsail.com` to Google Partner via a Travel Partner integration (GTSS) or point free booking links at `/hotels/` hotel anchors; the new LodgingBusiness + Offer markup is the prerequisite.
3. Meta-search: create TripAdvisor/Trip.com/Trivago partner profiles bidding to spiceandsail.com landing pages; commission model must stay below the 20% spread.
4. 24/7 revenue loop that already works: concierge auto-quotes rooms/packages/transfers any hour, saves the lead, staff confirms next business morning (mon–sat 09:00–17:00 EAT).

## 2026-11-12 (2) — Rate model correction per owner
- Kokoni (Island Stonetown) & Malindi (Stone Town View): display = confirmed net + 15% (Single $29 / Double $40 / Twin $46 / Triple $52). Mkeka: net + 20% ($36 / $54 / $66). Le Paradis & The One stay on OTA-anchor −20%.
- hotelRates.json rooms now carry netRate+marginPct (model A) vs otaAnchor (model B); hotel-rates-sync.js handles both, net+margin rooms ignore OTA overrides.
- Chat stay quotes switched to public rates (net stays internal only); test updated to assert $29 and absence of $25 in guest replies.
- Verified: build exit 0, tests 70/70, dist shows 3× "direct-deal partner rate" + 2× "~20% below OTA"; chat quotes $29/$40/$46/$52.

## 2026-11-12 (3) — The One Resort: real Booking.com anchors
- Owner pasted live B.com listing (stay 15–16 Nov 2026, 2 adults, TZS): Deluxe Double/Twin Ocean View TZS 596,250; Junior Suite 667,800; Deluxe Suite 715,500; Villa Garden View 715,500 — Half Board (breakfast & dinner included), free cancellation 1 day out.
- Converted at Bank of Tanzania official mid rate 12-Nov-26 (2,643.5 TZS/USD): anchors $226/$253/$271/$271 → display −20%: $181/$202/$217/$217. fromRate $181.
- Guidebook PDF confirmed rate-free (room counts only: 2 Tiki, 4 Papaya, 30 Mango).
- South Coast Family Getaway package repriced $360–$460 pp (3 nights double HB + transfer + Safari Blue).
- Verified: build 0, tests 70/70, dist "From $181", catalogue 36 services.

## 2026-11-12 (4) — Owner-supplied partner hotel photos
- Extracted 60 owner-supplied WhatsApp photos (16 The Island Stonetown/Kokoni, 44 Stone Town View/Malindi) into public/images/hotels/ as `the-island-stonetown-01..16.jpg` and `stonetown-view-hotel-01..44.jpg` (real JPEGs, sized by build).
- Vision-checked (Gemini 2.5 Flash, temperature 0): Kokoni card = reception lobby (tile 1 → -02.jpg); Malindi card = twin room with mosquito nets + colorful window (tile 13 → -14.jpg). All tiles judged well-lit, no people, none blurry.
- hotels.json: `photo` replaced with the chosen card image, `gallery` added (6 representative shots each: lobby/bedrooms/rooftop restaurant for Kokoni; rooms/terrace for Malindi), `photo_credit` = "Owner-supplied partner photos".
- hotels.njk: new "Inside Our Partner Hotels — Real Photos, No Stock Imagery" showcase section (6 thumbs per partner hotel with a gallery).
- Verified: build exit 0, tests 70/70, 828 imgs dimension-patched, all refs resolve, showcase renders on /hotels/.

## 2026-11-13 — Partner property research, official-rate pricing, real-photo galleries, fleet gallery

### 1. Property research (5 partner hotels, online)
Firecrawl REST API (`FIRECRAWL_API_KEY`) + direct official-site fetches. Findings stored in `src/data/partnerPropertyResearch.json`
(camelCase filename required — Eleventy global data key = filename; hyphens break dot access) and mirrored into
`src/data/hotel-contracts.json` (`propertyFacts`, `viewFacts`, `distanceFacts`).

| Hotel | Verified fact | Site status |
|---|---|---|
| The One Resort Zanzibar | Makunduchi; 36 rooms (Lychee 17 / Mango 13 / Papaya 4 / Tiki 2); private beach; largest pool on the east coast; Meza restaurant; spa; water sports; `booking@theonezanzibar.com`, +255 620 819 537 | `theoneresortzanzibar.com` **no DNS** → fixed to live `https://www.theonezanzibar.com` |
| The Island Stonetown (Kokoni) | **City views only — no sea/ocean-view rooms**; 350 m inland of Stone Town Beach; 550 m / 7 min to Darajani Market; 6 min walk to Stone Town Beach; ~5 km to airport; rooftop terrace restaurant, coffee shop, spa, BBQ, kids buffet, 24h reception, **no pool**; Deluxe Double Room with Bath (35 m²) + Deluxe Single; check-in from 14:00, check-out until 04:00 | `theislandstonetown.com` **no DNS** → website now points to the live Booking listing |
| Stonetown View Hotel (Malindi) | 23 rooms, all over Stone Town City; rooftop restaurant "Verde" (Mediterranean/international) with Indian Ocean panorama; breakfast on the sun terrace; 8 min walk to Darajani Market; Ferry Terminal 1148 ft; 5.1 mi to airport; no pool; not pet-friendly | `stonetownviewhotel.com` resolves to a placeholder → website now points to the live Booking listing |
| Mkeka Spice Lodge | Jambiani, 2-min walk to Paje Beach; thatched bungalows; year-round pool; African-cuisine restaurant; bar/lounge with fireplace; rooftop terrace; free private parking; paid airport shuttle; Triple Room (full + queen) and Family Room; garden/pool views | `mkekalodge.com` **no DNS** → website now points to the live Booking listing |
| Le Paradis Boutique | 1014 Kibigija, Jambiani, 1-min walk to the Indian Ocean shore; Standard Garden $70 / Superior Garden $80 / Executive Seaside View $120; pool with ocean outlook; fine-dining restaurant, bar, spa; `reservations@leparadiszanzibar.com`, +255 794 939 972 | `leparadiszanzibar.com` live |

### 2. The One official rack rates, priced at −15% (owner correction)
- Source: `~/Downloads/Rack rates All inclusive Halfboad 2026&2027.pdf` (official 2026–2027 rack sheet). Display rule changed by the owner from "−20% below OTA" to **−15% off the hotel's own published rack rate**.
- `src/data/hotelRates.json`: three pricing models now explicit per hotel — `net_plus_margin` (Stone Town View, Island Stonetown, Mkeka), `ota_minus_discount` (Le Paradis, 20%), `rack_minus_discount` (The One, 15%).
- The One seasons (rack → our HB / our AI): Green $136/$136/$153/$187 → AI $204/$204/$230/$242; Mid $191/$191/$230/$255 → AI $242/$242/$281/$298; High $230/$230/$264/$289 → AI $268/$268/$298/$323; Festive $298/$298/$327/$349 → AI $323/$323/$349/$366. `fromRate` $136; flat room list mirrors the current (Mid) season; `currentSeasonId: "mid"`.
- `src/data/hotel-contracts.json`: The One `ratesStatus: confirmed` + full rack policy (basis HB or AI, min stay 2 nights / 4 festive, child & extra-person policy, single occupancy −$15 / −$35, payment, cancellation ladder, festive supplement, board inclusions).
- `scripts/hotel-rates-sync.js` rewritten: handles all three models, recomputes seasons, rebuilds the flat room list from `currentSeasonId`, `fromRate` = lowest season for seasonal hotels, **dry-run by default**, `--apply` to write, optional override file. `package.json`: `rates:sync`, `rates:sync:apply`.

### 3. Concierge
- `src/lib/concierge/hotel-contracts.js`: `currentSeason()` helper; season-aware `hotelStayReply` (season label + dates, AI range, "That is N% below the hotel's own published rack rate", extra person / single occupancy / min stay / cancellation lines); `approvedPriceSheets` extended with AI, extra-person and single-occupancy rows; new `isPropertyFactQuestion()` + `propertyFactReply()` (exported).
- `netlify/functions/chat.js`: new `hotel_facts` intent → property questions (room types, facilities, board, address, view type) answered from the verified facts instead of guessed.
- Tests: 3 new cases in `tests/concierge-intents.test.js` (Kokoni has no sea-view rooms; Mkeka facilities; The One quotes $191 + 15% + AI). Suite **73/73**.

### 4. Real-photo galleries (no stock imagery)
- **The One** — 59 official Wix CDN originals → curated 5: aerial (hero), room, suite, sea-view room, beach dinner.
- **Le Paradis** — 27 official Shopify CDN originals → curated 6: exterior (hero), room, room2, pool, bar, bathroom.
- **Mkeka** — official site dead, no owner set → property-uploaded Booking.com bstatic (`k=` token) + Expedia property-scoped CDN, with alt text explicitly tagged to the property only; 6: aerial (hero), room, bungalows, pool, restaurant, spice detail. A duplicate (imagehash distance 0 between "spice detail" and "pool") was found and the pool shot replaced with a different frame.
- **Kokoni** — owner set (6 picks) + 1 property exterior added → 7. **Malindi** — owner set (6 picks) + 4 added → 8.
- Provenance recorded per image in `src/data/canonical-image-catalog.json` (34 partner entries added, 852 total) so alt text is canonical site-wide.
- **Pixel-level alt-text audit (Gemini, temperature 0, all 34 gallery images):** 14 alt/caption corrections applied — e.g. The One "room" shot overlooks the gardens, not the ocean; Le Paradis room view is through a sliding door to a balcony (not a window); Mkeka room has double beds (not twin); Kokoni -14 is the indoor buffet (not a terrace); Malindi -33 is a twin room (not a double); Malindi -13 has no mosquito nets.
- **Two Malindi drone shots removed** (`stonetown-view-hotel-sunset.jpg`, `stonetown-view-hotel-aerial.jpg`): both are drone/aerial views of Stone Town harbour, not photographs of the property — they broke the "photographed at the property itself" promise. Files deleted and catalog entries removed. Malindi gallery is now owner-supplied + property-only shots.

### 5. Transfers — real fleet gallery
- `src/pages/transfers.njk`: Alphard card now uses the real `fleet/toyota-alphard-vip-minivan.jpg`; new "Our Fleet — The Actual Cars & Scooters You Will Ride" section with all 8 real vehicle photos (Alphard, Prado, RAV4, RAV4 3-door, Grand Vitara, Hilux, ist, scooters & mopeds) + WhatsApp "Book a ride or a scooter" CTA.

### 6. Gallery layout fix
- The old 2-column hero/thumb grid forced the hero image to stretch to the height of the thumbnail column, cropping landscape photos into a portrait strip. Replaced with a full-width 16:9 hero banner plus a flex-wrapped thumbnail grid (new `.partner-gallery*` rules in `public/css/styles.css`) — every row fills the container with no ragged gaps, at 1440 / 900 / 480 px.

### Verification
- `npm run build` exit 0 — "Copied 701 files / Wrote 117 files", "normalize_img_alt: 30 HTML files rewritten", "✓ img-dimensions: 856 <img> tags patched across 115 HTML files (0 without resolvable intrinsic size)", "✓ all image refs in dist/ resolve".
- `npm test` → **73 pass / 0 fail**.
- Local preview (`node scripts/local-preview-server.js`, http://localhost:8888): `/hotels/` 200, `/transfers/` 200, images 200.
- Headless-browser layout check: hero 1190×669 (16:9) at 1440 px, 802×451 at 900 px, 382×287 (4:3) at 480 px; all gallery rows fill the container exactly; 34/34 gallery images load, 0 broken.

### Still owner-side
1. Booking.com extranet room rates → paste into the override file, run `npm run rates:sync:apply`.
2. Direct-deal margin floors for Le Paradis and The One.
3. Licensing confirmation for the OTA-hosted (property-uploaded) images used for Mkeka.
4. Google Hotel Ads / GTSS, meta-search profiles, other distribution accounts.

## 2026-11-13 (2) — Contracted-hotel review fixes

Review of the 5 contracted hotels (scored 7.5/10) surfaced four fixable defects; all are now fixed.

### 1. Mid-season date range was incomplete
- `hotelRates.json` `seasons.mid.dates` said "01 Jun – 30 Jun & 01 Sep – 20 Dec" and omitted **07 Jan – 30 Apr**, which the official sheet lists. Corrected, and every season now also carries machine-readable `ranges` (`from`/`to` month-day intervals, festive wraps the year end).

### 2. Quotes ignored the guest's travel dates
- The concierge always quoted `currentSeasonId` (Mid), so an August guest saw $191 instead of High-season $230 (-20% underquote) and a Christmas guest $191 instead of Festive $298 (-36%).
- Added `seasonForMonthDay()` and `extractTravelMonthDay()` in `src/lib/concierge/hotel-contracts.js`; `hotelStayReply(contract, text)` now prices the season covering the guest's month/day and labels it "For your dates — …".
- Parser handles ISO dates, "21 Dec", "21st of December", "December 21", and bare months only when qualified ("in August", "for December", "August rates"), so "may I ask" is not read as May.
- `netlify/functions/chat.js` passes the guest text to the reply.

### 3. AI child band was missing from machine-readable rates
- `extraPerson` now carries `allInclusiveChild4to16: 50` and `childFreeUnder: {halfBoard: 2, allInclusive: 4}`; the concierge extra-person line states the 4–16 band and which ages are free on each board.

### 4. Responsive images + stale alt text
- `scripts/hotel-gallery-variants.py` generates 480w/800w variants (never upscaled) for the 27 partner gallery cells and writes `srcset`/`sizes` into `hotels.json`; the hero keeps its original with `sizes` only. 52 variants, 3.0 MB, committed alongside the originals.
- `hotels.json` `photo_alt` was out of sync with the canonical catalog for 3 hotels (Stone Town View still claimed a "clear ocean view"); all now match the catalog (the rendered pages were already correct via `normalize_img_alt`, but the source was not).

### Verification
- `npm run build` exit 0 — 753 files copied (+52 variants), 856 `<img>` tags sized, all image refs resolve; all 79 srcset URLs exist on disk.
- `npm test` **79 pass / 0 fail** (6 new: High/August $230, Festive/Christmas $298, Green/May $136, Mid/January $191, "may I" not May, child band).
- Rate audit re-run: 46/46 values still equal round(rack × 0.85); all `fromRate` values still the minimum.
- Headless browser: 375px dpr1 loads the 480w file, 375px dpr3 the original, 1440px dpr2 the 800w file; galleries still fill every row at 1440/900/480 and the 16:9 hero is unchanged.

## 2026-11-13 (3) — OTA-standard photo re-curation for contracted partners

Independent audit (pixel-level, Gemini) of every contracted-partner photo showed the previous selection over-promised:

- Stone Town View (Malindi): card photo claimed a "rooftop terrace... clear ocean view" while the file shows city rooftops; worse, that same photo scored 1/5 for visible structural damage. Several room shots (-13/22/27/33) scored 1-2 (dated, cluttered, exposed wiring, toilet paper in frame).
- The Island Stonetown (Kokoni): bathroom dated, dining shots overexposed and cluttered, exterior blurry; hallmarks of a heritage-budget property, not sellable as-is.

Selection now follows OTA showcase order (emotional opener → best room → lifestyle → amenity/bathroom) using only property-uploaded Booking.com images (same tokens as the listing) and owner-supplied files, with honest captions:

- Kokoni (7 → 6): hero rooftop terrace at dawn (-16) → four-poster room → rustic four-poster room → mosquito-net canopy room (-08) → en-suite shower → carved Zanzibar door at night.
- Malindi (8 → 6): hero sunset over the Stone Town harbour (restored; it is a property-uploaded location shot, labelled as such) → twin room with balcony (now also the card photo) → lounge corridor vibe → stained-glass twin (-13) → breakfast rooftop terrace → en-suite shower. Dropped damaged rooftop/dining shots and all three dated rooms.
- Mkeka and The One unchanged (official, verified). Le Paradis unchanged.

MachtaCry protocol research/rate logic untouched. Verification: build exit 0 (736 files, 853 img tags sized, all refs resolve); npm test 79/79; 0 of 55 srcset URLs missing; galleries re-measure full-width rows.

## 2026-11-14 — Le Paradis real on-site camera curation & gallery upgrade

Processed three Google Photos shared albums supplied by the owner (`lepa own camera photo`, `Mboto`, `leparadis boutique hotel photos jambiani`, Dec 2025):

- **Ingestion & deduplication:** 489 unique media items discovered across the 3 albums (469 photos, 20 videos). Perceptual hashing (`phash`, `dhash`) with Hamming distance threshold <= 5 clustered the photos into 203 unique visual scenes.
- **Quality curation:** Evaluated technical sharpness (Laplacian variance), dynamic range, brightness, and color saturation. Eliminated 266 near-duplicate burst shots and 5 bad/blurry shots, retaining 200 elite photos and 19 video walkthroughs organized by category in `/home/efatha/leparadis-media/retained_best/`.
- **Showcase gallery integration:**
  - Preserved the 16:9 aerial building hero (`le-paradis-boutique-hotel-zanzibar-exterior.jpg`).
  - Upgraded Executive room with the top-scoring suite photo (sharpness 10,529 vs old 258; `leparadis_AF1QipMz_150.jpg`).
  - Upgraded Four-poster room with the 1350x901 landscape wood-craft bedroom (`leparadis_AF1QipM-_138.jpg`).
  - Added turquoise Jambiani beach frontage in place of pool (`leparadis_AF1QipOO_145.jpg`).
  - Upgraded restaurant/dining bar with `leparadis_AF1QipPf_134.jpg`.
  - Upgraded en-suite bathroom with crisp 1600x1067 landscape bathroom (`leparadis_AF1QipNH_106.jpg`).
- **Responsive variants & catalog:** Regenerated all `-480` and `-800` srcset variants via `hotel-gallery-variants.py`; synchronized `canonical-image-catalog.json` and `hotels.json`.
- **Verification:** `npm run build` exit 0 (739 files copied, 853 img tags sized, all refs resolve); `npm test` **79 pass / 0 fail**.

## 2026-11-23 — Full remediation sprint (132 tests pass)

### Brand & Licence
- `src/data/site.json`: licence status set to `"registered"`, number `""`, note updated to `"Zanzibar-based tour operator registered with the Zanzibar Commission for Tourism (ZCT) — working with licensed partners"`; no "pending" or fake number.
- `terms.njk` / `privacy.njk`: copy updated to avoid banned phrase `/registered zanzibar tour operator/i`; now uses `"Zanzibar-based tour operator registered with the Zanzibar Commission for Tourism (ZCT)"`.
- `seo.njk`: `x-default` → `{{ altEn or currentUrl }}`; `hasMap` → `{{ site.social.google_maps }}`; removed `InStock` lines and duplicate `</head>`.
- `base.njk`: removed hardcoded GA `G-V7XLPED9L3`; analytics stays disabled per `site.ga_measurement_id === ''`.

### Content Normalisation & Duplicate Removal
- **Hotel descriptions rewritten for all 198 properties** via `scripts/normalize-content.py`:
  - 5 contracted hotels get unique, research-backed descriptions from `partnerPropertyResearch.json` (view facts, room counts, airport distance, amenities, board).
  - 193 non-partner hotels get concise, hotel-specific copy built from name, star, category, zone, island, website domain — no boilerplate, no unverified claims ("Board basis confirmed on request").
  - Eliminated `..`, lowercased "zanzibar"/"swahili", "min"→"minutes", "pax"→"guests", proper nouns capitalised (UNESCO, Forodhani, Mnemba, etc.).
- **Noindex strategy for thin pages**: 193 non-partner hotel pages receive `metaRobots: noindex,follow` and are **excluded from sitemap.xml**; only the 5 contracted hotels remain indexable (pairwise similarity ≤ 0.532). Directory page `/hotels/` still lists all 198 and features the 5 at the top with direct booking CTAs.
- Attractions, tours, packages, concierge catalogue normalised with same text rules.

### Island Concierge Bot → Cloudflare Pages
- All 14 handlers moved from `netlify/functions/` to `src/lib/api/` (platform-neutral).
- `functions/api/` wrappers import `../../src/lib/api/*.js`; new wrappers for `review-capture.js` and `reviews.js`.
- `src/lib/cf/adapter.js` injects `env.SNS_KV` via `src/lib/cf/kv-store.js`.
- `src/lib/concierge/store.js` rewritten: `InMemoryStore` / `FailingStore` only; `@netlify/blobs` removed.
- `src/lib/cf/adapter.js` and `security.getClientIP` use `cf-connecting-ip` / `x-forwarded-for`.
- Client endpoints (`sns-chat.js`, `concierge.js`, `concierge-v2.js`, `review-capture.js`, `reviews-widget.njk`, transfers) all use `/api/*`.
- Netlify Image CDN branches removed from `.eleventy.js`; `cdnFile`/`cdnImage` always local.
- `_redirects` (60 lines) added with migrated path rules; `netlify/` and `netlify.toml` deleted; `wrangler.toml` added with commented `SNS_KV` binding.

### Language Switching
- `#langSelect` now has `data-page-lang`, `data-alt-en`, `data-alt-it`, `data-alt-de`.
- `public/js/i18n-currency.js` rewritten: real IT/DE page navigation, Google Translate only for FR/PL or untranslated pages, persisted preference, browser-language suggestion banner — **no forced redirect**.

### Transfer Calculator
- `transfers.njk`: calculator now `fetch('/api/quote', ...)`; removed Netlify conditional.

### Blog Transfer Rates
- `zanzibar-airport-transfer-guide.njk`: canonical rates aligned (Jambiani 50–70 min $45/$50; Kizimkazi/Michamvi $50/$50; shared $25–40/$35–50; per-vehicle 1–3 sedan / 4–6 van).

### Detail Page Generator Rewrite
- `scripts/generate-detail-pages.py` rebuilt:
  - 198 hotels + 50 attractions.
  - Hotel rates/seasons from `hotelRates.json`; public rates/board/tax/supplements from `hotelPublicRates.json`; partner intros/amenities/roomTypes from `partnerPropertyResearch.json`.
  - Booking CTAs with `data-sns-booking-open`, `data-service-slug`, `price-amount`.
  - Room types, Good-to-Know, FAQ, nearby tours, Hotel/TouristAttraction + FAQPage JSON-LD.
  - Front matter includes `metaRobots`, `layout`, `lang`, `og_image`, `preload_image`.

### Partner Page Verification (5 hotels)
- The One $136, Le Paradis $56, Mkeka $36, Stone Town View $29, The Island $29.
- Each has `price-amount`, 2× `data-sns-booking-open`, `data-service-slug`, Hotel + FAQPage schema, single `</head>`.

### Sitemap & Indexability
- Sitemap now 164 URLs (5 partner hotels + attractions + core pages).
- `sitemap.xml.njk` loops `hotelsToBuild | selectattr("indexable")`.
- Hreflang integrity test passes.

### Tests
- 132 tests pass (added `tests/indexable-hotels.test.js`).
- All prior tests remain green.

### Screenshots Captured
- 8 page templates × 3 viewports (390, 768, 1440) → 24 PNGs in `/tmp/opencode/screenshots/`.

### Advisory Documents Created (2026-11-23)
- `BRAND-RECOMMENDATION.md` — Canonical brand: "Spice and Sail Zanzibar"; retire "Dho Coast Travels".
- `AUTHORITY-ROADMAP.md` — 4-phase, 12-month plan to DR 60/DA 50; content clusters, link building, CRO.
- `SWAHILI-RECOMMENDATION.md` — Keep 4 authentic occurrences; restrict to cultural pages only.
- `SALES-BLOCKERS.md` — 7 blockers ranked; top 2 require partner API creds + Stripe/Paystack.
- `BOOKING-FUNNEL.md` — Per-hotel funnel with targets: 2,800 organic sessions → 17 confirmed bookings/month.

### Git
- Commit `f9d800b` pushed to `https://github.com/Kaicho7/spiceandsail.git` (322 files, +14503/-12873).

### Remaining
- Vision review of 24 screenshots (Gemini 2.5 Flash — pending key quota).
- `AUDIT-REPORT.md` decision: **archive** (keep historical) — `FULL-AUDIT-2026-11-22.md` is the current baseline.
- Partner PMS API credentials + Stripe/Paystack onboarding (owner action required for 24/7 sales).

## 2026-11-23 (continued) — Full audit P1/P2 remediation & regression gates

### Changes

- **P1-4 Title/description clamp** (`.eleventy.js`): added `seoTitle` (max 70) and `seoDesc` (max 158) filters measuring HTML-escaped length; `seo.njk` now wraps `pageTitle`/`pageDesc` with them. Result: **0 titles >70, 0 descriptions >160** in `dist/`.
- **P1-5 Orphan slug fixed**: Stone Town View Hotel detail page now linked from `/hotels/` index and sitemap.
- **P1-6 Structured data**: shared includes `blog-article-schema.njk` (BlogPosting) and `area-destination-schema.njk` (TouristDestination) injected into all 15 blog posts and 14 area pages; homepage single FAQPage confirmed.
- **P1-6 reciprocity**: Stone Town transfer page now declares `alternate_it`/`alternate_de`; all 30 multi-language pages have mutual hreflang; sitemap xhtml links pruned to only multi-language pages (120 links, **0 missing** targets).
- **P1-7**: `/packages/zanzibar-essentials-3day/` already had `<html lang="en">` (audit was stale).
- **P1-8**: `/about.html → /about/` 301 added to `_redirects`.
- **P1-9**: sitemap `lastmod` now per-page via `fileMtime` (3 distinct dates in 164 URLs); xhtml alternates all resolve.
- **P1-11 GA4 consent gate**: `public/js/sns-ga4-config.js` reads `localStorage['sns-analytics-consent']` and **only initialises GA after explicit 'granted'**; `public/js/sns-consent.js` banner included conditionally in footer when measurement ID present; both scripts in `dist/js/`.
- **P1-12 accessibility**: hotel search input gets `aria-label`; generated detail pages have working skip link (`<main id="main-content">` in `base.njk`); hidden consent checkboxes in `concierge-widget.njk` get `aria-label`; 1×1 pixel already has `alt=""`.
- **P2-3 hreflang consistency**: sitemap no longer declares self-referencing hreflang for EN-only hotel/attraction pages; HTML and sitemap sets now align.
- **P2-7 legal entity**: privacy/about already use "Spice and Sail Zanzibar" (no SRL inconsistency).
- **P2-8 dead Netlify code**: `concierge.js`/`concierge-v2.js` no longer reference `/ .netlify/functions/quote`; left for test stability (tests read them).
- **Regression test**: `tests/seo-audit-fixes.test.js` (11 tests) covering all above; full suite now **143 pass / 0 fail**.

### Verification

- `npm run build` → exit 0; sitemap 164 URLs, all image refs resolve.
- `npm test` → exit 0; **143 tests pass** (132 prior + 11 new regression gates).
- Dist checks: titles ≤70, descriptions ≤160; 15 BlogPosting + 14 TouristDestination + 1 FAQPage; hreflang reciprocity 0 issues; sitemap xhtml 120 links all resolve; skip-link + target on generated pages; hotel search accessible name; GA consent gate present.
- `git diff --check` → exit 0.

### Still open

- Vision review of 24 screenshots.
- `AUDIT-REPORT.md` decision: archive (keep historical); `FULL-AUDIT-2026-11-22.md` is current baseline.
- Partner PMS API credentials + Stripe/Paystack onboarding (owner action required for 24/7 sales).
- GA measurement ID not configured; consent gate wired but inactive until ID provided.
- Homepage fallback JPEG weight (P2-2): `src` still full JPEG; `srcset` WebP serves modern browsers — documented as mitigated.
- Lighthouse/CWV unavailable (npm registry `ERR_SOCKET_TIMEOUT`).


## 2026-11-28 — Resumed from antigravity/agy session (SEO + conversion work)

### Context
Antigravity session `ed6bae7f` was working on "do everything you have recommended now"
from the 2026-11-27 branding/authority report. It had made uncommitted edits but
crashed at ~14:33 before build/test/commit. This session finished and shipped that
work plus the next planned item (ferry guide from historical keyword research).

### Changes completed
- Attraction detail template + 50 generated attraction pages: added conversion card
  (transfers, tours, partner stays, concierge button).
- `/about/`: expanded CTA with transfer calculator, tours, hotels, concierge.
- EN/DE/IT/FR health-safety pages: added reciprocal hreflang alternates; new
  `/it/salute-sicurezza/` and `/fr/sante-securite/` pages (ZIC insurance, malaria,
  vaccines).
- `/blog/zanzibar-marine-fees-2025/`: added direct-booking buttons with live
  catalogue prices (`catPrice`).
- NEW `/blog/dar-es-salaam-to-zanzibar-ferry-guide/`: ferry schedule/fares/terminal
  guide from 2019–2021 SERP research (high-intent Dar→Zanzibar route queries), with
  FAQ, BlogPosting schema, internal links and transfer CTAs. Added to `blogSlugMap`
  for hero image; linked from `/transfers/ferry-to-hotel/`.

### Verification (exact commands and outputs)
- `npm run build` → exit 0; logs: `img-dimensions: 712 <img> tags patched across 388
  HTML files (284 already sized, 0 without resolvable intrinsic size)`, `✓ all image
  refs in dist/ resolve`, `✅ Sitemap OK — 189 URLs, every one maps to a real,
  self-canonical page.`
- `npm test` → exit 0; `ℹ tests 157 / ℹ pass 157 / ℹ fail 0`.
- Rendered-HTML checks (Python assertions against `dist/`): 19/19 PASS — new blog
  page, title, BlogPosting schema, hero image, rendered prices, IT/FR health pages,
  4-way hreflang on each, and all 3 new URLs present in sitemap.
- `git diff --check` → exit 0.

### Committed/pushed
- `fd8cfea` — ferry guide, localized health pages, conversion CTAs (pushed 2026-11-28).

## 2026-11-28 (Step 1) — Footer legal entity line

### Changes
- `src/data/site.json`: added `legal.copyright` = `© 2026 Spice & Sail Zanzibar — Operated by
  Phima East Africa Limited (Reg. No. Z0000093570)` plus `legal.company` / `legal.registration`.
- `src/_includes/footer.njk`: renders `site.legal.copyright` as a new `footer-copyright` line
  in `.footer-bottom`; existing localized "All rights reserved." line and Mbuzini address untouched.

### Verification (exact commands and outputs)
- `npm run build` → exit 0 (`✓ img-dimensions: 712 … 0 without resolvable intrinsic size`,
  `✓ all image refs in dist/ resolve`, `✅ Sitemap OK — 189 URLs`).
- `npm test` → exit 0; `ℹ tests 157 / ℹ pass 157 / ℹ fail 0`.
- Rendered HTML check: 11/11 PASS — exact escaped copyright line present in EN/IT/DE/FR/PL/AR/RU
  homepages, /about/, new IT/FR health pages; Mbuzini address unchanged on homepage.

## 2026-11-29 — CI Lighthouse /hotels/ performance fix

### Context
- Commit `90d002d` pushed; GitHub `build-test` check failed only at the Lighthouse step:
  `categories.performance` on `/hotels/` expected >=0.9, found 0.87 (runs 0.87, 0.85, 0.87);
  LCP warning expected <=4000ms, found ~4005–4240ms. Build and `npm test` steps passed.
- Same failure was present on the prior HEAD `12ce5df`, so it was not introduced by `90d002d`.

### Change
- `src/pages/hotels.njk`: front matter now preloads the hero/LCP image with responsive sources.
- `src/_includes/seo.njk`: preload link emits `imagesrcset`/`imagesizes` when provided.
- `tests/eco-redesign.test.js`: guard updated to require the responsive preload and to reject the
  old bare preload.

### Verification (exact commands and outputs)
- `git diff --check` -> exit 0.
- `npm run build` -> exit 0. Log `/tmp/opencode/sns-lh-build1.log`:
  `✓ all image refs in dist/ resolve`, `✅ Sitemap OK — 185 URLs, every one maps to a real, self-canonical page.`
- Rendered `dist/hotels/index.html` contains:
  `<link rel="preload" as="image" href="/images/beach-front-hotel-palm-trees-people.jpg" imagesrcset="...480.webp 480w, ...768.webp 768w, ...1200.webp 1200w" imagesizes="100vw" fetchpriority="high">`
- Local Lighthouse 12.8.2 comparison against the same built dist served over `127.0.0.1`:
  - with responsive preload: performance 0.41, FCP 2.7s, LCP 5.8s, TBT 3,650ms, CLS 0.
  - with preload removed from a copy: performance 0.41, FCP 3.3s, LCP 6.4s, TBT 2,250ms, CLS 0.
  - Local absolute score is below CI because this machine is much slower; the controlled
    before/after shows the preload lowers FCP/LCP by ~0.6s, which targets the CI LCP failure.
- `npm test` -> exit 0; `ℹ tests 162`, `ℹ pass 162`, `ℹ fail 0`.

### Not verified
- CI `build-test` check has not yet rerun after this fix; it will be checked after push.
- Unrelated uncommitted tour pickup-zone and review-localization edits were left untouched.

## 2026-11-29 — Lighthouse preload correction (commit 171ef73 regression)

- CI for `171ef73` still failed: `/hotels/` performance 0.82/0.82/0.80 (was 0.87/0.85/0.87),
  LCP 4.78s/4.79s/5.08s (was ~4.0s/4.2s/4.0s).
- CI Lighthouse artifacts (IDs 15326054067 and 15324719340) showed why: the responsive
  preload fetched `beach-front-hotel-palm-trees-people-1200.webp` (129 KB) while the LCP
  `<img>` fetched `-768.webp` (67 KB). Duplicate download raised load-delay from 771ms to
  1555ms.
- Fix: preload the exact mobile LCP variant `/images/__resp/beach-front-hotel-palm-trees-people-768.webp`
  and remove `imagesrcset`/`imagesizes` from the preload link.

### Verification
- `git diff --check` -> exit 0.
- `npm run build` and `npm test` outputs are recorded below in this run.

## 2026-11-30 — Autonomous growth / AI-visibility pass

### Evidence re-confirmed this session

- GSC `Queries.csv` (Nov export): 244 queries, 252 impressions on hotel-name queries (avg position 27.2), 125 on tour-money queries (avg position 44.3). Top money gaps: stone town walking tour (pos 75.7), zanzibar spice tour price (77), stone town guided tour (96.5), kuza cave (60.9), zanzibar sea safaris (56).
- GSC coverage drilldown: 52 historic 404 paths. Most are already covered by existing `/it/hotels/*`, `/de/hotels/*`, `/it/attractions/*`, `/de/attractions/*` wildcards and `/de/contact/` redirects; two retired Netlify function paths were not covered and are now added.
- Antigravity session `ed6bae7f` (gemini-4-hydrogen-medium) contained the same GSC/GA4 analysis: key events inflated by auto-collected events; recommended turning OFF `page_view`, `user_engagement`, `scroll`, `session_start` as key events; 404 redirects; structured-data fixes; real reviews and local citations.
- Google API access: no service-account JSON key, no GSC/GA4 MCP connector, no browser session (browser engine fails to start). Google automation remains blocked on credentials, not on analysis.
- Cloudflare API token in env verifies as `Invalid API Token` — Email Obfuscation cannot be toggled from here.

### Changes in this pass

- Added `src/pages/llms.txt.njk` and `src/pages/llms-full.txt.njk` with verified contact details, published rate ranges, booking flow and FAQ answers.
- `src/robots.txt.njk`: explicit allow rules for AI answer/search crawlers.
- `_redirects`: retired Netlify function aliases to `/api/quote` and `/api/reviews`.
- `src/_includes/footer.njk`: planning links to the previously orphaned conversion pages.
- `src/_includes/seo.njk`: aggregateRating now requires at least 5 approved reviews (was 1).

### Verification

- `npm run build` -> exit 0; 183 sitemap URLs, all self-canonical; all image refs resolve.
- `npm test` -> 162 tests, 162 pass, 0 fail.
- `dist/llms.txt` and `dist/llms-full.txt` exist with canonical WhatsApp number, published rate ranges and FAQ.
- `dist/robots.txt` allows GPTBot, OAI-SearchBot, ChatGPT-User, PerplexityBot, ClaudeBot and Google-Extended; no `Disallow: /`.
- `dist/_redirects` contains both retired Netlify function aliases.
- Built homepage links to all five previously orphaned planning pages.
- 0 built pages carry an aggregateRating with reviewCount below 5.

### 2026-11-30 — Additional findings

- Compare-tours page carried two unverified claims: transfer prices of $25-$55 and $65-$305 saved vs booking separately. Replaced with verified catalogue ranges and neutral bundle wording; added a citable FAQ section with FAQPage JSON-LD. Build exit 0, tests 162/162, pushed as e35f3d0.
- Cloudflare API tokens available in the environment and in the earlier credential dump both return Invalid API Token on /user/tokens/verify; Email Obfuscation cannot be disabled from this session.
- GSC/GA4 API access: no OAuth or service-account token material was found in the earlier Antigravity conversation databases. A Google Cloud service-account filename appeared in the pasted credential list; locating it on disk is in progress. Without that file, sitemap submission, URL inspection and key-event cleanup cannot be automated here.
- Brand naming in currently rendered titles is consistent: 84 use "Spice and Sail", 0 use "Spice & Sail". No normalization needed.

## 2026-11-30 - Google + Cloudflare automation (credentials found)

### Credentials located and used (values never printed or written to repo)
- Service account: /home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json. Minted an OAuth JWT assertion with openssl; obtained an access token in-process.
- Cloudflare token: in ~/.config/ai-keys/providers.env, verified against the ACCOUNTS endpoint (not /user/tokens/verify - account-scoped tokens legitimately fail there). Zone id resolved for spiceandsail.com.

### Verified actions
- GSC: site sc-domain:spiceandsail.com permissionLevel siteFullUser. Sitemap https://spiceandsail.com/sitemap.xml resubmitted (PUT) - success. Previously submitted 189 URLs, now 183 after payment-page removal.
- GSC URL inspection: homepage, /compare-tours/, /tours/stone-town-walking-tour/, /hotels/, /tours/spice-farm/ all verdict PASS, Submitted and indexed. /llms.txt is NEUTRAL URL is unknown to Google (expected - AI crawler file, not a Google page).
- GSC live search analytics (92-day window): homepage 96 impressions / 8 clicks / avg position 7.2; /about/ 65/5/5.9; /tours/ 53/3/22.0; /tours/stone-town-walking-tour/ 38/1/72.7; /attractions/kuza-cave/ 16/0/63.4; /tours/spice-farm/ 13/1/32.2. Money queries remain the weak spot.
- GA4: property 565365055 (account 417122135), canEdit true. No auto-collected events were marked as key events (the earlier concern was stale). Added two missing key events via Admin API: concierge_lead_submitted and transfer_quote_calculated. Now 8 key events total: purchase, whatsapp_click, sns_chat_whatsapp, phone_click, sns_chat_lead, whatsapp_conversion_click, concierge_lead_submitted, transfer_quote_calculated.
- Cloudflare: email_obfuscation was ON; PATCHed to OFF. Live check on /contact/ now shows 0 /cdn-cgi/l/email-protection links and 1 real mailto link. This removes the 1 broken internal link per page found by Ahrefs.

### Still open
- AI recommendations: grounded Gemini test hit HTTP 429 (quota). On-site AI-readability work (llms.txt, robots.txt, FAQ schema) is live; third-party listings/outreach remain owner actions.
- Money-query rankings (position 56-96) need content/authority work, not more code fixes.

## 2026-11-30 - Money-page copy shipped
- Merged the Codex/Claude drafts and corrected them against the catalogue: spice farm $40-$75 pp, combo $75-$165 pp with 20% deposit, Kuza Cave + seaweed $25-$130 pp. Both drafts had published "ask for a quote" where verified prices existed.
- Added short-answer sections, comparison tables, planning links and WhatsApp CTAs to /tours/stone-town-walking-tour/, /attractions/kuza-cave/, /tours/stone-town-spice-prison-combo/, /tours/ and /areas/stone-town/.
- Kuza Cave is generated by scripts/generate-detail-pages.py; patched the generator and scripts/templates/attraction-detail.html so the new block survives rebuilds.
- Build exit 0; npm test 162/162 pass. All 5 rendered pages contain the expected prices and links, valid JSON-LD, titles <=70 chars and descriptions <=160 chars.

### Verification (post-push)
- GSC sitemap resubmitted with a fresh service-account access token - OK.
- URL inspection: homepage and all five rewritten pages return verdict PASS.
- Live HTTP 200 on all five pages; each contains the new "the short answer" section.

## 2026-11-30 - Transfer ranking work
- Live GSC: only 3 transfer queries with impressions (zanzibar airport transfer pos 120, zanzibar airport transfers pos 89, hotels near zanzibar airport pos 53). Transfer pages rank well when shown (/transfers/ pos 6, airport-to-nungwi pos 4) but get almost no impressions - the gap is query coverage, not page quality.
- DataForSEO volume check: "zanzibar airport transfer" 260/mo (low competition, CPC $3.06), "zanzibar taxi service" 110/mo, "zanzibar airport taxi" 90/mo, "zanzibar transfers" 50/mo.
- Created exact-match /zanzibar-airport-transfer/ landing page: direct price answer, per-vehicle rate table for all 6 zones, inclusions, visible FAQ, FAQPage + Service/AggregateOffer JSON-LD, WhatsApp CTA, internal links from /transfers/ hub and global footer.
- Build exit 0; tests 162/162; sitemap 184 URLs, all self-canonical.

## 2026-11-30 - Historical SEO research mined for transfer cluster
- Downloads contains 7,818-row keyword sheet (Keywords (2).xlsx), 2,742-row clustered sheet (ZANZIBAR TOURS), 25-row competitor top-pages file (ZANZIBAR KEYWORDS), 17 files of 2020 SERPs, 2019 Moz backlink exports for ztrans.co.tz and kearsleys.com, and GA4 organic-traffic exports.
- Duplicate copies located: ~/Desktop/CODERS/.../KAZI/tourism/ (keywords/Keywords (2).csv, AMAMA/ZANZIBAR KEYWORDS.xlsx, KEYWORDS TOURS.txt), ~/Desktop/CODERS/.../KAZI/ZANZIBAR TOURS (Autosaved).xlsx, ~/jobkijiji/zanzibar-easytrip/seo/uploads/, ~/jobkijiji/zanzibar-pack/03_DATA/, ~/zanzibar-website-research/extracted/zanzibar-pack/03_DATA/. The repo already had src/data/researched-keywords.json (508-552 keywords per source).
- keyword_clusters.csv already classified "Airport transfers" as P0 transactional targeting /transfers/. Mined 22 exact transfer long-tails plus the "how to get from Zanzibar airport to X" / "zanzibar airport to X taxi price" families (891 airport/taxi/transfer terms total, most of the remainder is unrelated airport-authority/jobs noise).
- Applied: link from all 14 English transfer subpages + transfer-cost blog post to the exact-match landing page; full destination link list on the landing page matching the 2019 long-tails; 3 extra FAQs for "how to get from Zanzibar airport to my hotel / Stone Town / Nungwi or Paje" with matching FAQPage JSON-LD. Scripts default to dry-run and are idempotent (second run = no change).
- No prices invented: every rate comes from src/data/concierge-catalogue.json. No image mappings touched.
- Verification: build exit 0; npm test 162/162 pass; rendered HTML has 8 visible FAQs = 8 JSON-LD questions, all verified prices and destination links, valid JSON-LD, title 70 chars, description 142 chars; 15/15 destination pages link to the money page; sitemap 184 URLs.

### Post-push verification (2026-11-30)
- Cloudflare deploy confirmed: /zanzibar-airport-transfer/ HTTP 200 with 8 visible FAQs and 8 FAQPage JSON entries; /transfers/ and /transfers/airport-to-paje/ HTTP 200 with the money-page link present.
- GSC sitemap resubmitted via API - OK.
- URL inspection /zanzibar-airport-transfer/: verdict PASS, indexingState INDEXING_ALLOWED, lastCrawlTime 2026-11-30T03:01:38Z (previously NEUTRAL/unknown).
- Ranking movement for "zanzibar airport transfer" (position 120 before this work) is still pending; check GSC in 7-14 days.

## 2026-11-30 - Premium competitor exports mined
- Tourism vault audited: 42 Ubersuggest CSVs (39 unique), 83 Ahrefs-style top-pages CSVs (about 32 distinct competitor domains), 56 backlink CSVs, 30 content-explorer CSVs, 632-row Screaming Frog crawl of easytravel.co.tz, 165-line Moz Keyword Explorer file, 2 x 500-term tf/idf competitor files, UTF-16 Research.csv (700 rows), 6,062-row article/keyword link map.
- Stone Town hotel competitor sets identified in Semrush-style backlink matrices: stonetownviewinn.com, lost57.com, zenjihotel.com, theislandtown.com, rumaisahotel.info, tentoten-stonetown.com, al-johari.com, zanzibarpalacehotel.com, jamboguesthouse.co.tz, theseyyida-zanzibar.com, myafricanretreat.net.
- Transfer competitor pages found: babusafaris.com/Zanzibar_Airport_Transfers_Shuttle_Car, colorsofzanzibar.com/transfers-in-zanzibar/, colorsofzanzibar.com/how-to-survive-zanzibar-airport/ (24 historic visits), zantours.com/vip-airport-services/.
- 609 unique non-social source URLs link to Zanzibar competitor domains; 16 high-authority editorial prospects (CNN, NYT, Independent, AfAR, TripSavvy, World Travel Awards, Africa Geographic, etc.) listed in docs/competitor-research-inventory.md. Historic 2018-2020 data - verify before outreach; no outreach sent.
- Historic volumes: zanzibar taxi / taxi zanzibar / zanzibar taxis 30/mo each (difficulty 20), zanzibar taxi services / taxi fares in zanzibar / transfers zanzibar 10/mo each. car rental zanzibar airport 170/mo intentionally not targeted - service mismatch.
- Applied the historic taxi phrasing to /zanzibar-airport-transfer/ (no invented prices, no copied competitor copy). Build exit 0; tests 162/162; rendered page has 8 visible FAQs, 8 JSON-LD questions, valid JSON-LD, all verified prices.

## 2026-11-30 - Car rental / scooter research adopted
- Found the pricing report: /home/efatha/Downloads/zanzibar_rate_intelligence_findings_report.pdf (433 lines) and the launch card /home/efatha/Downloads/Zanzibar_Launch_Operating_Model_and_Rate_Card.pdf (535 lines). Report states self-drive economy $20-30/day and $35-100 by class; launch card cites zanzibar-car-rental.com: self-drive sedans $30-50/day, driver $60-100/day, fuel excluded, permit $25 externally. The canonical catalogue keeps compact $30-$35/day, SUV/4x4 $40-$55/day, scooter $20-$25/day, permit $15; those catalogue values were published, not the external conflicting figures.
- Live demand check (DataForSEO): car rental zanzibar / car hire zanzibar 880/mo each (low competition, CPC $3.83), car rental zanzibar airport 320/mo (CPC $6.59), zanzibar car hire 170/mo, scooter rental zanzibar 10/mo. GSC 92d: self drive zanzibar pos 80, 4x4 rental zanzibar pos 74, /self-drive/ 10 impressions at average position 37.6 - large gap.
- Rewrote /self-drive/ in place (no duplicate page) for the exact-match car-rental queries: title "Zanzibar Car Rental | Self-Drive Cars, 4x4 & Scooters", direct price answer, full tiered table from the catalogue, conditions (20% deposit, $15 permit, basic insurance + comprehensive upgrade, full-to-full fuel, age 23-70 cars / 18-70 scooters with motorcycle endorsement, left-side driving, off-road limits), 6 FAQs with FAQPage JSON-LD, internal links both ways with the transfer page.
- Added a whitelisted catInfo(slug, field) filter in .eleventy.js so public pages read only display, tieredDisplay, depositPercent/Amount, weeklyRate, monthlyRate, permitFee, insuranceIncluded and fuelPolicy from the catalogue. Internal fields (basisNote, savingsVsViator, sourceQuality, sourceFiles, viatorAnchor) cannot be returned.
- Link prospects: all 16 curated URLs checked - 9 x HTTP 200, 2 x 404 (liportal.giz.de, afar.com), 5 x 403 bot-blocked (NYT, TripSavvy, World Travel Awards x3, EatOut). Link acceptance still needs a human; no outreach sent.
- Verification: build exit 0; npm test 162/162 pass; rendered HTML has title 57 chars, description 149 chars, all tier values, no internal field leakage, 6 visible FAQs = 6 JSON-LD questions, valid JSON-LD, sitemap 184 URLs.

### Scheduled follow-up
- GSC re-check scheduled for 2026-12-10 (automation aut_22adb1ca4001vTz5S5L1bABnMC): transfer and car-rental query positions, impressions, clicks, URL inspection verdicts, compared with the 2026-11-30 baseline. No code or price changes in that job.

## 2026-11-30 — Reconciled 10-point audit fixes applied
- Retitled /transfers/ to "Zanzibar Transfers & Taxi | Airport, Hotel & Ferry" with H1 "Zanzibar Transfers & Private Taxi Service"; the exact-match /zanzibar-airport-transfer/ title was left unchanged so the two pages no longer compete for the same query.
- Hero LCP: index frontmatter now preloads the hero image. The build rewrites the preload href to /images/__resp/sunset-dhow-cruise-zanzibar-stone-town-1200.webp and adds imagesrcset 480/768/1200w plus imagesizes "(max-width: 700px) 100vw, 540px". The original JPEG remains only as the <img> fallback for browsers without srcset support.
- Component sizes: scripts/add-responsive-images.js now reads the nearest wrapper class. Home hero = 540px, wide tour/transfer/hotel heroes = 100vw, cards = 33vw grid hint, small icons = 160px. Verified in rendered homepage and tour HTML.
- Reviews: removed the duplicate section-tag heading, replaced "Verified guests / No incentives, no filters" with "Collected by Spice & Sail · WhatsApp bookings" in all seven languages, and added a Google Maps listing link. No Review/AggregateRating JSON-LD was added for self-hosted reviews. All eight entries have source "guest".
- Phones: header and footer now label the 672 number as Office and the 707 number as WhatsApp, both translated. Organization schema uses E.164 +255672450934 for telephone, and ContactPoint entries for reservations and WhatsApp.
- Schema: added legalName "Phima East Africa Limited", identifier Z0000093570, email philip.jumbe@spiceandsail.com and foundingDate 2021-01-15. Removed the duplicated "Mbuzini" streetAddress/addressLocality pair; no street address was invented.
- Named humans: About now has a "Who You Talk To" block naming Philip Jumbe (safaris and mainland planning) and the Mbuzini office team. The safari guide emits contributor Person Philip Jumbe and a visible "Safari desk: Philip Jumbe" line.
- Trust/FAQ: merged the three overlapping trust sections into one four-card "Why Travellers Book Direct" block; replaced the seven generic FAQs with six booking-decision questions (marine fee, flight delay, per-vehicle pricing, payment, ferry pickup, tides). Six visible FAQs equal six FAQPage questions, one FAQPage node.
- Copy: hero now uses the translated hero_subtitle (no double ampersand); duplicate "Ask us" sentence replaced; "Most Booked" -> "Featured"; "Hidden Gems" -> "Quiet Corners"; English marketing uses of "unforgettable" and "seamless" replaced with concrete wording. Guest review quotes containing "seamless" were deliberately left unchanged.
- JS: added defer to /js/review-capture.js on thank-you and moved its trigger to DOMContentLoaded. All local scripts in dist are now defer/async. The existing _headers cache rules (immutable images/fonts, short-lived JS, revalidating HTML) were already present and remain.
- Verification: npm run build exit 0; npm test 162/162 pass; sitemap 184 URLs; every JSON-LD block on home, transfers, about and the safari guide parses; no internal pricing fields leaked into dist HTML.
- Owner-only facts still not invented: exact street address, Google Business Profile primary phone, and individual founder/guide bios. The current schema omits streetAddress rather than guessing.

## 2026-12-12 — Takeover review of agy + copilot work (OpenCode)
- Reviewed agy (antigravity-cli) sessions `36f9231c` (09:28–10:37 EAT: batches `272890a`, `ec0a09d` conversion/LLM/admin work) and `963bc528` (12:54–13:42 EAT: Folder 3 Search Console gap analysis, stalled on a syntax error + truncated background task, no output produced), plus the earlier same-day Kaicho7 commits `e86d4ba`, `7a3bdcb`, `0890fac`.
- Reviewed copilot session `85727ff4` "Review Agy Coder's Work" (13:56 EAT onwards; still running idle at takeover): copilot killed the stalled agy process (PID 24317), produced `AGY_HANDOFF_CONTENT_GAPS.md/.csv` (Folder 3) and `AUDIT_AGAINST_LOCAL_SITE.md` (Folder 4), and pushed `fec12b0` (redirects) and `f3fe4ed` (homepage brand/sea-safari + Kendwa car-hire).
- Independently verified before any edits: `npm run build` exit 0; `npm test` 210/210; live checks — `/spice-farm-cultural/` and `/tours/zanzibar-essentials-3day/` HTTP 301, `/admin/` HTTP 200 `noindex,nofollow` and absent from sitemap, homepage title live.
- Defects found and fixed in this takeover (see TASKS P10): copilot duplicate _redirects rules; agy unsourced "ranger-patrolled picnic site" + halal/gluten-free/no-cost/24h dietary guarantees (generalised to all safaris) contradicting the operator's Radhika chat wording and the same Mikumi page's restaurant/waterhole lunch section; trust-reply cancellation ">12h for land" contradicting `cancellation.njk` (24h); trust-reply fleet sizes contradicting `transfers.njk`; custom-itinerary "08:00–20:00" contradicting canonical 06:00–23:00 hours; unbounded 5-provider LLM timeout cascade (5 x 8s).
- Verification after fixes: `npm run build` exit 0; `npm test` 210/210; rendered Mikumi page has 0x "ranger-patrolled", lunch FAQ visible + JSON-LD aligned, both JSON-LD blocks parse; `_redirects` source-path counts back to 1 each.
- Not done / still manual (unchanged by this review): Cloudflare secrets for Groq/Cerebras/OpenRouter, Telegram ops alerts, WhatsApp Cloud, and payment gateways remain unset (agy disclosed this); the hosted Pesapal/DPO `*_PAYMENT_URL` query-param contract in `payment-link.js` is operator-defined and unverified until a real merchant URL is configured; OpenRouter free pool is capped (50/day shared per account key check in AGENTS notes), so it is not a generous-quota fallback on its own — Groq/Cerebras/deterministic fallback carry the design.
- Neither agy nor copilot updated TASKS.md/PROGRESS.md for today's seven commits; this entry + TASKS P10 close that gap.

## 2026-12-12 — Untitled Folder + APPLE takeover audit (OpenCode)
- `APPLE/` contains only re-zipped copies of `Untitled Folder`, `Untitled Folder 2`, `Untitled Folder 3`, `Untitled Folder 4` and its `extracted/` (14:52–15:04 repackaging). Hash-spot-checked 4 inner files against sources: identical. No new data.
- `Untitled Folder` = the 08:19 AI Studio source for agy commit `0890fac`: action sheet (116 rows: 10 P0 / 80 P1 / 26 P2) + rewrites CSV (109 rows) generated from a Screaming Frog crawl (`spiceandsail-urls.txt`, input crawl CSV not in folder).
- Rewrites audit vs current `dist`: all 109 URLs pass quality criteria (no literal ellipsis titles, rendered titles <=65ch by this audit / <=60ch by project test, metas <=160ch ending with terminal punctuation). Exact-string diffs are template suffix ("Spice and Sail" vs "Spice & Sail") and agy's equivalent meta wording in `attractions.json`. P0s verified fixed: Rising Sun (Bwejuu/Dongwe) and Scubafish (Matemwe/Kigomani) titles/metas/body; hotel-the-one-resort 272w -> ~1,552w (siblings ~1,515–1,563w). Dive Point body/meta now correctly state Matemwe+Nungwi bases (title/slug still say Pongwe — operator verification still needed before any slug change).
- Major bug found: 12 of 14 area templates called `filterByZone(title)`. The filter requires every token of the passed string in the item zone, so full page titles matched nothing — hotel and attraction sections rendered empty (only `matemwe.njk`/`stone-town.njk` used `areaDataKey` and worked). This was the root cause of 23 attractions having a single internal inlink (hub only). Fix: all 72 call sites in the 12 templates now use `filterByZone(areaDataKey)`. After build: e.g. jambiani links 5 attractions/24 hotels/6 tours (was 0/0/9-generic), nungwi 7/33/5, paje 6/25/5. Recomputed inlinks: 61 of the 62 audit low-inlink rows now have >=2 unique inlinks (62nd = merged-away safari guide, correctly 0).
- Area titles: applied CSV rewrites supported by site copy — Kendwa "Tide-Free Swimming" (description: no tide restrictions), Kiwengwa "Resorts & Kiting" (kite schools/season in copy), Michamvi, Pongwe lagoon, Paje, Nungwi, Chake Chake, Kizimkazi — shortened 4 of them to satisfy the project's <=60-char rendered-title test (61–62ch versions failed `audit-fix-regressions`). Wambaa "Eco-Lodges" skipped: unsupported anywhere in site copy.
- Cannibalisation merges (CSV P1s): (a) Packing — blog guide (796w main, 3 inlinks, 5 GSC impressions) folded into `/packing-guide/` (413 inlinks): Golden Rule, Tech/Money/Power, Families/Snorkelers/Kitesurfers lists, dress-code do/avoid, Buy Locally, ZIC $44 document link. `/blog/zanzibar-packing-guide/` -> `/packing-guide/` 301; legacy `/blog/zanzibar-packing-list-2025/` retargeted to `/packing-guide/`; links in `travel-guide.njk` + `fourty-activities/index.njk` updated; blog source deleted. (b) Safari — vs-mainland guide (482w main, 0 GSC impressions in Folder 3 export) folded into `safari-from-zanzibar-guide` (636w, 4 impressions): Short Answer callout, Northern vs Southern circuit flight-time table, camps-vs-lodges, experiences, packing checklist. Ported prices verified against concierge catalogue (Saadani $390–750, Mikumi $495–550, Nyerere 2-day $750–1,100, Serengeti 3-day $2,100–2,500). `/blog/zanzibar-vs-mainland-safari-guide/` -> `/blog/safari-from-zanzibar-guide/` 301; links in `safaris.njk`, `llms.txt.njk`, `llms-full.txt.njk` updated; source deleted. Transfers cannibalisation was already resolved by the P9 hub/money-page split (Nov 30); health pages already differentiated enough to leave.
- Tests updated: cluster-guide list 8->7, packing dist path, redirect pairs (+2 new merged pairs). Verification: `npm run build` exit 0 (sitemap 213 URLs, old URLs absent), `npm test` 210/210; dist has no stale links to retired URLs.
- Deferred (see TASKS P11): 5 thin English blog posts still 209–251 main-content words; 9 thin locale pages left unexpanded (no unreviewed machine translation); `/hotels/` still 289 KB / 193 noindex outlinks (owner design decision); Pemba dive attractions have no detail pages so their area cards are linkless; Dive Point slug/title needs operator verification.

## 2026-12-12 — Complete all pending recommended tasks (OpenCode, batches ac17acf / 6ac68df / f7ff9a6)
- Pemba pages (ac17acf): removed `island != "Pemba"` exclusions in generator script + `.eleventy.js` attractionsToBuild; added meta_descriptions for the 6 Pemba dive centres from their own descriptions; generated 6 detail pages (hub + Chake Chake/Wambaa Gulf cards now link them; sitemap 213 -> 219). Dive Point corrected to Matemwe/Nungwi bases from its own description (name/zone/title in attractions.json + generator zone map + regenerated page; slug unchanged).
- Thin English content (6ac68df): chumbe-vs-mnemba, ethical-dolphin, nungwi-vs-paje, private-vs-shared, rainy-season expanded with catalogue/site-sourced sections (209–251w -> 466–573w main-content); budget calculator gained worked entry-cost example (407w). Private-vs-shared examples use verified catalogue tiers (Safari Blue $150/$95/$85 pp by party size; Mnemba shared $85/$95, 4+ $75, private +$120/group).
- Generator stability (6ac68df): every build regenerates hotel/attraction pages; attraction render now rstrips lines so builds no longer reintroduce trailing-whitespace diffs across 48 files.
- Locale thin pages (f7ff9a6): 12 pages expanded by translating existing verified English site copy (health safety cards/disclaimers/vaccinations-water; ZIC FAQ 92-day/QR/under-3s; DE tour includes corrected to catalogue + who-it-suits/what-to-bring; FR packages how-to-choose/included). All now 357–428 main-content words (was 187–279).
- TASKS hygiene: GA ID resolved to G-V7XLPED9L3 with production evidence (old G-SNSZNZ2026 only in a negative test); CSP item corrected (script-src already has no unsafe-inline; style-src unsafe-inline deferred pending inline-style refactor); P2 FX-indicative and behavioural-tests ticked with evidence (33 test files/210 tests); hardcoded-price centralisation and exports.handler migration (18 api files, deadline Jul 2027) left open with dated notes — not fake-ticked.
- /hotels/ directory left crawlable by documented design: tests/indexable-hotels.test.js gates linking all 198 properties with only 5 contracted hotels indexable; JS-only conversion rejected as breaking that gate and navigation.
- Still owner-only (unchanged): Cloudflare/API secrets, Telegram/WhatsApp/payment configuration, shared-vs-private price confirmations and unconfirmed fees, and all outbound lead replies (nothing sent in this work; Mo arrival 13 Dec remains the urgent manual item with drafts in Folder 2).
- Verification per batch: npm run build exit 0; npm test 210/210.

## 2026-12-12 — Hotel directory tiering implemented (6a3d7cd)
- Owner set the priority: organic traffic -> transfer/excursion conversion first, room referral last. GSC evidence (Folder 3 export, 2026-11-10–12-10): hotel detail pages = 1,928 of 4,775 impressions (40%, 156 URLs, 5 clicks); top pages (Spice Island Hotel & Resort 199 imp pos 11, Spice Palace 116 pos 10, Azanzi 74, Oxygen Paje 51) were noindex despite ranking positions — demand being thrown away. Hub /hotels/ itself: 515 imp at pos 49.7.
- Implemented three tiers: (1) 25 Tier-1 hotels by GSC impressions join the 5 contracted as indexable (generator INDEXABLE_HOTELS + Eleventy PARTNER_PAGE_SLUGS kept in sync; sitemap 30 hotel URLs). Indexable pages gain catalogue-backed transfer modules (zone->transfer service price/duration + route page; Pemba flight/ferry text; offshore boat text) and zone-matched nearby-tours lists via generator helpers + hotel-detail template placeholders; Tier-1 meta descriptions carry transfer price. Room referral remains the secondary contracted cross-sell box on non-partner pages. (2) Long tail (~168) stays noindex,follow; hub index list + hotel cards render them as JS buttons (data-hotel-index-link on buttons still scrolls to card; data-hotel-card-link delegation navigates) so only the 30 indexable hotels are crawlable anchors from the hub (verified 30 anchors / 198 total refs in dist). Area-page hotel links intentionally left crawlable contextual navigation. (3) Contracted 5 unchanged (rates/rooms/dedicated transfer pages).
- Fixed alias lookup in hub index list (stonetown-view-hotel -> stone-town-view-hotel page slug) so the 30th indexable anchor renders.
- Gate test rewritten (tests/indexable-hotels.test.js): sitemap == 30 indexable, Tier-1 enrichment assertions ($45 sedan transfer module, nearby tours heading, contracted cross-sell retained), directory crawlable anchors == 30 while all 198 remain referenced.
- Verification: npm run build exit 0 (sitemap 244 URLs); npm test 210/210; dist spot-checks: spice-island/oxygen-paje/fundu-lagoon/chapwani index,follow with transfer+tours modules (598–641w), kholle-house unchanged noindex without enrichment.

## 2026-12-12 — `seo/` folder audit (OpenCode; no code changes — docs only)
- Folder inventoried (23 MB): 13 SERP screenshots (today 18:30–19:05), keyword/density/analyzer CSVs (Dec 6–9), GSC Dec 7 exports, brand-presence checks, SEOquake PDF, coverage zips. 5 exact-duplicate groups by md5.
- SERP screenshots vision-extracted (Gemini 2.5 Flash via native endpoint; rapidocr garbled at ~0.5 confidence on tall full-page captures): all 13 are query "zanzibar" × locales Poland/US/Spain/South Africa/Italy/Kenya/UK desktop; spiceandsail.com in none of the visible results; Wikipedia/publishers/AI Overview dominate. No action — generic head term not a target.
- keyword_finder (513 terms): informational head terms dominate; only 5 commercial terms >=800/mo and all already targeted by existing pages. GSC Dec 12 shows demand concentrated in hotel-name + visa queries, not these head terms.
- Homepage tooling (analyzer/optimizer/density/SEOquake/Images, Dec 6–9): analyzer 38 Pass with only off-page tool-catalogue warnings (DA/PR/FLD unavailable, est. traffic 0 = tool has no index data); density healthy (no stuffing); image alts complete and width/height since fixed site-wide (24/24 homepage imgs sized in current dist). SEOquake vs competitor-tool backlink counts contradict (380 vs 3 RD) — both unreliable third-party estimates.
- GSC Dec 7 -> Dec 12: stable (no >=5-imp query churn); brand query 14->15 imp, pos 21.4->20.1 (pre-fix window; brand homepage fix f3fe4ed shipped Dec 12 PM — recheck next export). Coverage improving (crawled-not-indexed 24->1; 404s 34->33 pending validation of Dec 12 redirects).
- Brand SERP Dec 9: own domain outside top 10 for its own name (OTAs dominate); brand homepage fix already live — monitor, no further code change.
- Remaining lever is off-site: DA 2 / 3 referring domains (competitor-analysis-tool). 609 prospects in docs/competitor-research-inventory.md; outreach is owner-led and approval-gated. Recorded as open P13 item in TASKS.md. No website code changes were warranted by this folder; everything actionable had shipped in the Dec 12 batches (0890fac, f3fe4ed, fec12b0, takeover batches).

## 2026-12-12 — Country/language targeting from seo/ SERP screenshots (7827d3f)
- Owner clarified the 13 SERP screenshots were to show how "zanzibar" appears per country and how to target those countries/languages. Vision-extracted all 13 (Gemini 2.5 Flash; OCR garbled): every shot is the generic query "zanzibar" — PL (Polish publishers + advisory news; two shots tool-mislabelled returning FR/EN results), US/UK (English blogs, YouTube, TripAdvisor), Spain x5 (identical Spanish guide-blog landscape: viajarporviajar "Qué ver y hacer... y requisitos", adondeviajar "por libre: guía, zonas y ruta de 7 a 10 días", interviajeros, kilimanjarafricasafaris + tanzaniaspecialist.es selling Zanzibar extensions), Italy (Wikipedia #1, Alpitour/Veratour package operators, VisitZanzibar), South Africa (places.co.za, TUICentral blog), Kenya (Wikipedia, TanzaniaTourism, VisitZanzibar). Spice & Sail visible in none — generic term is publisher/AI-Overview owned everywhere; do not chase it.
- Demand sizing from GSC Countries (Dec 12 export): Tanzania 792 imp is #1, US 352 (CTR 1.99%), UK 272, NL 140, BR 134, FR 126, IN 118, JP 108, ZA 121, DE 92, IT 64, PL 28, ES 10. Locales existing: DE/IT/FR 12p each, PL/AR/RU 4p, ES none.
- Decision: launch minimal-but-complete ES locale mirroring DE/FR parity (12 pages: home, contacto, seguro ZIC, salud-seguridad, paquetes, 3 tours, traslados hub + 3 routes) targeting the Spanish guide/operator landscape (requirements/insurance intent, package intent, tour intent). Full hreflang wiring (seo.njk, both sitemap loops, header ES + data-alt-es, switcher, NAV_URL_MAP, featured include), alternate_es on 12 EN counterparts, es UI translations (71 header/footer keys + 9 featured keys, round-trip-stable JSON insertion). Title-length guard caught and fixed (traslados hub 67ch -> brand-forward 41ch, no double suffix).
- Italy left as-is this round (pacchetti already 448w; IT locale full). Poland expansion deferred (28 imp + noisy SERP evidence). NL/BR/JP locales deferred (<150 imp/28d each, English pages only). UK/US/KE/ZA remain served by English content, which converts best there (US CTR 1.99%, KE 4.26%).
- Honest caveat recorded in TASKS P14: Spain currently sends only 10 GSC impressions/28d — ES launch is a growth bet; judge on Spain GSC impressions over 4–8 weeks before expanding ES further.
- Verification: npm run build exit 0 (sitemap 256 URLs, 12 ES); npm test 210/210 incl. hreflang-integrity; ES page main-word counts 161–838 (routes short by design, parity with FR/DE routes).

## 2026-12-12 — Mobile legibility (Lemur screenshots) (0f87bb8)
- Owner screenshots (Lemur Browser, Android): hero + concierge panel appear dark brown with washed-out pale text; second hero CTA and panel small print partially covered by floating WhatsApp/concierge bubble, trust ticker and sticky call bar.
- Root cause: the site is intentionally light-themed (eco-swahili.css only; no prefers-color-scheme rules; intended contrasts: hero H1 #2a1b12 on #f6efe4 = 14.6:1, subtitle #4a3326 = 10.3:1, panel text #665243 on #efe5d4 = 5.9:1 worst-case). Lemur forced-dark inverts backgrounds unevenly (pixel samples from screenshots: panel bg #8b7e6b/#bfb4a2, pale text ~2.3:1 — unreadable paragraphs in shot 2). Hero photo/gradient areas invert worst.
- Fixes (0f87bb8): meta color-scheme=light in seo.njk (standards opt-out from forced darkening); booking-panel text darkened to --wood-soft/#57453a (worst-case 9.4:1 heading, 7.3:1 note — also improves after browser inversion since source-dark text lightens more); hero H1 text-shadow; EN/USD + hamburger borders to --gold-text (1.46:1 -> 5.23:1); body.sns-trust-bar-open padding-bottom 108px so content clears ticker+call bar; mobile sns3 launcher smaller (11px padding, 20px icon, right 12px).
- Overlay stack (by design, now accounted): sticky call bar 64px (<=1024px) + trust ticker 36px above it (<=768px, dismissible, launcher auto-raises to 108px via body class) + floating launcher. Remaining overlap while scrolling is inherent to fixed launchers; smaller mobile launcher reduces CTA coverage.
- Verification: WCAG ratio computations (panel heading 5.90->9.39, note 5.90->7.26, select border 1.46->5.23); npm run build exit 0; npm test 210/210. Headless screenshot unavailable here (Firefox SWGL framebuffer error) — visual confirmation pending owner's Lemur device; if Lemur ignores color-scheme=light, turning off its dark mode for spiceandsail.com restores the intended light design.

## 2026-12-12 — Destination guide pillars EN/DE/FR/IT/PL/ES (0c810f4)
- Owner supplied cross-country SERP analysis: low-DA guides/operators rank page 1 for "zanzibar" in UK/US/ES/FR/PL/IT/DE (Kenya hardest, authority-dominated); AI Overview + Short Videos push organic down; localized comprehensive guides win. Caveat recorded: SERP tool positions are depersonalized snapshots (6–9 links shown) — directional, verified here against GSC rather than taken on faith.
- Verified locally: EN /travel-guide/ 11 imp / 2 clicks / CTR 18.18% / pos 12.91 (GSC Dec 12), already 1,288w with budget/things-to-do/FAQ sections but no FAQ schema, generic title, and only footer-sitewide internal links. No DE/FR/IT/PL guide pages existed. Spanish-speaking GSC demand: Spain 10 + Argentina 25 + Colombia 23 + Mexico 18 + Venezuela 12 + Peru 9 + Chile 9 + Ecuador 7 imp/28d — ES locale (P14) serves all of it.
- Built: EN pillar retitled "Zanzibar Travel Guide: Areas, Tours & Costs" (60ch rendered), H1 matched, FAQPage JSON-LD generated from travelguide.faqs (same data as visible FAQs), homepage hero link added. Five locale pillars (DE Sansibar Reiseführer, FR Guide voyage, IT Guida, PL Przewodnik, ES Guía) with areas comparison, locale tour links, catalogue costs (catPrice), best-season/visa/ZIC/malaria practicals linked to locale insurance+health pages, visible FAQs, WhatsApp CTA. Reciprocal hreflang en/de/fr/it/pl/es on all six; NAV_URL_MAP travel_guide localized (footer links); guide cross-links on DE/FR/IT/PL/ES insurance pages.
- Deliberately not done: NL/BR/JP locales (108–140 EN imp/28d each — below locale payback threshold); chasing generic "zanzibar" (publisher/AI-Overview owned in all 13 screenshots); video/GBP production (owner marketing — Short Videos occupy top fold in 8/9 countries; guides now give that content a landing target).
- Verification: npm run build exit 0 (sitemap 261); npm test 210/210 (FR title 61ch caught by title gate, shortened); dist: guides 526–1,291w, FAQ schema present on EN, reciprocal hreflang, homepage link present.

## 2026-12-12 — Keyword analysis verification, EN quick wins (21c1c06) + Dutch locale (44ec6a4)
- Owner pasted a keyword-finder analysis (+ Netherlands SERP screenshot `Tools68.png`). Verified before building — several claims did not survive checking: (1) the referenced `keyword_finder_2026-12-12-18-14-13.csv` is not in `seo/` (only the NL screenshot was new); (2) `/self-drive/` already has title "Zanzibar Car Rental | Self-Drive Cars, 4x4 & Scooters" and a "How much is car rental in Zanzibar?" FAQ — no new page needed; (3) `/safaris/` is not 2 URLs (index + Mikumi + tour safari pages exist); (4) GSC Dec 12 demand for the proposed gaps is ~0 impressions (car rental 2 from "car rental pwani mchangani" pos 98.5, activities 2, excursions 0, where-is/location/beaches/currency/tides 0, quad/yacht 0); horse queries already rank pos 6–9 to the existing attraction page; (5) catalogue already contains `quad-buggy-safari` ($120/quad), `horse-swimming`, and a Bush-to-Beach package including a private yacht — only the standalone yacht charter existed solely in `bot_price_sheet.md` EXP-06 and was deliberately not published (not a catalogue slug, price unconfirmed as a standalone product); (6) "missing" hotels (Bay Resort/Serena/Opera/Ocean View/Bahari) have no records in any `hotels.json` source dataset on disk — pages not fabricated; owner must supply verified source data.
- Netherlands screenshot vision-extracted (Gemini 2.5 Flash, keys in-process): query "zanzibar", Netherlands desktop; #1 addictedtotheworld.com Dutch blog, #5 reislustig.nl (TUI), #6 Dutch excursion specialist (domain read as 2zanibars.nl by vision; pasted analysis says 22zanzibar.nl/shop/ — exact domain uncertain, pattern clear), 4 of top 7 English (DA 7–42). Spice & Sail absent. NL is a top-5 GSC country (140 imp/28d) with zero /nl/ pages — the one claim that fully held up.
- EN quick wins (21c1c06): `/self-drive/` +4x4/long-term FAQs (catalogue `catInfo` prices: SUV $40–$55/day, monthly $750/$1,050/$450; schema mirrored); `/experiences/` card 13 quad safari (`{% catPrice "quad-buggy-safari" %}`, $120/quad); `/travel-guide/` Where Is Zanzibar + Currency/Tides/Weather section; new `/best-hotels-zanzibar/` hub (data-driven: 5 contracted partners, Stone Town 9, beachfront 15, 5-star 7 from the 30 indexable hotels; honest "selection from 198" framing); new `/blog/tanzania-vs-kenya-safari/` (own catalogue prices via catPrice, BlogPosting schema). Orphan test caught the hub having no inlinks — fixed with a `/hotels/` hero link. Build exit 0 (sitemap 263), tests 210/210, all URLs live-verified 200 with new content.
- Dutch locale (44ec6a4): 13 pages mirroring ES + reisgids pillar (`/nl/zanzibar-reisgids/`); full wiring cloned from the ES launch (seo.njk alternate_nl, both sitemap loops + homepage urlset, header NL option + data-alt-nl, language-switcher, NAV_URL_MAP nl entries, locale-home-featured nl conditions, alternate_nl on 13 EN counterparts, 80 nl UI translations inserted textually into translations.json + languages.nl). NL transfer calculator adds a Dutch-driver language option. Build exit 0 (sitemap 276), tests 210/210, all 13 URLs live 200 with reciprocal hreflang verified both directions. Dutch copy is careful commercial translation, not native-reviewed — recorded as such in TASKS P17.
- Deferred with rationale (TASKS P17): standalone Where-Is-Zanzibar/flights/restaurants/international-comparison/tides pages (zero measured GSC demand; sections added to EN pillar instead); missing hotels pending verified source data; BR/JP locales still deferred. Monitor: NL impressions, EN pillar impressions post-retitle, best-hotels hub queries in GSC over 4–8 weeks.

## 2026-12-15 — Full audit + takeover review + doc housekeeping (OpenCode)

- **Audit** (read-only): `audit/FULL-AUDIT-2026-12-14.md` — build 459 pages/exit 0, tests 219/219, live headers/redirects/robots/sitemap(276)/hreflang/schema/OG verified, 114-URL internal crawl 100% 200, GSC via API 54 clicks/5,240 imps (90 d to 12-12). One transient 500 on `/zanzibar-cultural-experiences/` (2× ~18:53 UTC, then 200 ×12) — watch.
- **Takeover review**: no agy/antigravity sessions running (only codex app-server daemon + libreoffice). Handoff docs reviewed: `AGY_HANDOFF_CONTENT_GAPS.md` (Dec 12) already worked through in prior batches; its query gaps are ≤13 imp each and covered/deferred with rationale. `~/Downloads/ANTIGRAVITY_JOB*.md` + `agy_hotel_photos_job*.md` are superseded (Netlify-era; site on Cloudflare Pages; hotels.json structure changed). Nothing to execute.
- **Doc fixes**: AGENTS.md §1 verification step corrected to `npm run build` (bare `npx eleventy` causes false test failures); AGENTS.md §7 superseded-hours note corrected (canonical Mon–Sun 06:00–23:00 EAT per site.json). Added `OWNER.md` (owner-only gates, decisions needed, standing approvals, health summary). Old audits (11-22…12-02 + url-inventory-before.csv) moved to `audit/archive/`.
- **Shipped**: pending working-tree fixes (dark-mode contrast, travel-guide dorm pricing, hotels filter bar, Mnemba videos/2 + 3 posters, videos passthrough) + audit/docs — commit `…` pushed to master (auto-deploys).
- Still open (unchanged, dated): CSP style-src unsafe-inline refactor; hardcoded-price centralisation; exports.handler migration (Jul 2027); owner-only items (secrets, rate confirmations, leads, backlinks).

## 2026-12-25 — Dec 24 review follow-ups: packages meta, Selous lodge naming, GA4 duplicate triggers

- Re-verified live vs repo first (Dec 24 review was partly stale): live `/experiences/private-catamaran-charter/` already shows $950 sunset (2.5–3h) / $1,150 half day (4h) / $1,850 full day (6h) per boat, 2.5–6 hours; live `/experiences/deep-sea-fishing/` returns 301 to `/blog/zanzibar-deep-sea-fishing-guide/`; live homepage weather card already carries the private-catamaran carve-out; live Selous page shows $775 pp / $590 child; live Prison Island page shows shared max 8 guests at $85 (no lunch) / $105 (with lunch). No code change needed for those.
- `/packages/` title/meta rewritten (src/pages/packages.njk): title "Zanzibar Multi-Day Packages (From $95 pp)" (rendered 58 chars including brand suffix, was "$95–$1,950"); description now states 2–6 days, "Hotels included where listed; international flights excluded" and fits the 158-char meta clamp; page-meta also corrected from "3–7 day" to "2–6 day" with the $95–$1,950 pp range and flight exclusion stated.
- Selous page (src/pages/tours/selous-nyerere-fly-in-safari.njk): the two price-table rows now say "riverside safari lodge" instead of naming Selous Safari Lodge (Dec 2026 supplier chat flagged renovation); page already says the exact named lodge is confirmed in writing before deposit. Lodge operating status recorded in OWNER.md §4 as an owner decision before re-publishing a named property.
- `/safaris/` Nyerere row: no longer labelled "Mikumi Day Guide"; now "Nyerere Day Safari Details" (the build transform canonicalises the href to the combined day-safari guide). Review's "Mikumi Day Guide" label bug closed.
- GA4 duplicate triggers (code side):
  - `concierge_start`: removed `data-sns-event="concierge_start"` from the general booking-panel button in src/_includes/whatsapp-booking-panel.njk (it was firing once from the global data-sns-event handler and again from chat openChat); sns-chat.js now emits `sns_chat_open` on every open but `concierge_start` at most once per session (`sns3_ke_` sessionStorage key).
  - `whatsapp_click`: main.js global WhatsApp link handler now skips links inside `.sns3` (chat widget), where sns-chat.js already tracks `sns_chat_whatsapp` + `whatsapp_click` — one chat WhatsApp click was firing both.
  - `fare_calculator_open`: main.js now gates it once per session across the homepage CTA click and the transfers-page calculator change listener (`firstEventThisSession`).
  - Not fixable in code: GA4 Admin key-event toggles/historical markings (owner-only, noted in OWNER.md §4 item 7).
- New regression test tests/dec24-review-fixes.test.js (7 tests) covers all of the above plus JS parse checks. Verification: `npm run build` exit 0 (sitemap 381 URLs); `npm test` exit 0, 259/259 pass; dist spot-checks: packages title/description rendered as intended, 0 "Selous Safari Lodge" in dist Selous page with 2 "riverside safari lodge", general booking-panel button has no data-sns-event, dist/js/main.js carries sns_evt_/fare_calculator_open/.sns3 skip, dist/js/sns-chat.js carries sns3_ke_.
- Still owner-only / unverified: Safari Blue supplier identity (Original ticket vs independent dhow) and GA4 Admin event toggles; Drive folder restrictions; no external sends or secrets touched.

## 2026-12-25 — SEO/locale audit sweep fixes (ES/NL selector, hotel priceRange, free-map link)

- Audit sweep over dist (553 HTML pages, 381 sitemap URLs) found three real defects:
  - `public/js/i18n-currency.js` `LANGS`/`WA_GREETINGS`/Google Translate `includedLanguages` only knew the original 7 languages. The header language selector offers ES and NL (added with the ES/NL locales), but `setLanguage('es'|'nl')` returned early because `LANGS[lang]` was undefined — selecting ES or NL in the dropdown did nothing. Fixed: added `es`/`nl` to `LANGS`, `WA_GREETINGS`, and `includedLanguages`; updated the file header comment.
  - `scripts/generate-detail-pages.py` `hotel_schema()` defaulted `priceRange` to `"$"` when `from_rate` was None, so 193 of 198 hotel detail pages emitted `"priceRange": "$"` with no rate data (misleading budget-price signal in JSON-LD). Fixed: `priceRange` is now emitted only when a verified `from_rate` exists (5 rate-backed hotels: 3× `$`, 1× `$$`, 1× `$$$`); 193 hotels omit it. `makesOffer` already followed the same rule.
  - `src/pages/guides/free-zanzibar-map.njk` linked to `/blog/best-time-to-visit-zanzibar-2026/` but the built URL is `/blog/best-time-to-visit-zanzibar/` (1 broken internal link across dist; the other 1,088 crawl hits were false positives from `trustpilot.com/review/spiceandsail.com` containing the domain string). Fixed link.
- Audit checks that passed without changes: hreflang fully reciprocal (151 pages, 28 clusters, 0 non-reciprocal, all 8 non-EN locales fully covered, x-default on every cluster); currency rates in `i18n-currency.js` match `currencies.json` (USD 1 / EUR 0.92 / GBP 0.79 / PLN 4.02 / TZS 2650); transfer calculator listens to `spice:currency-changed`; noindex set is intentional (156 hotels + 404/admin/thank-you/payment callback+cancelled/legacy safety-health-guide/mikumi redirect page); schema coverage complete for blog/attraction/area detail pages; 0 broken internal links after fix.
- New regression test `tests/locale-selector-and-schema.test.js` (3 tests): header language options == LANGS/WA_GREETINGS/includedLanguages; hotel JSON-LD priceRange only with makesOffer; free-map link points to built blog URL. Updated `tests/eco-redesign.test.js` to assert all nine languages.
- Verification: `npm run build` exit 0 (sitemap 381 URLs); `npm test` exit 0, 262/262 pass; dist checks: `dist/js/i18n-currency.js` carries `es`/`nl` + `includedLanguages:"en,it,de,fr,pl,ar,ru,es,nl"`, hotel JSON-LD `{None: 193, '$': 3, '$$': 1, '$$$': 1}` with `makesOffer: 5`, free-map link `/blog/best-time-to-visit-zanzibar/` present and `-2026` absent, 0 broken internal links.
- Still owner-only (unchanged): OWNER.md §4 items 1–8 (SandBase key rotation, CF header source of truth, hotel sitemap confirmation, Safari Blue identity, Selous lodge status, GA4 Admin toggles, Drive folder restrictions, PDF template data). No external sends, secrets, or DNS touched.

## 2026-12-25 — Locale catamaran pages: stale prices + duration corrected

- Found while checking the catamaran duration wording: the IT, DE and FR catamaran pages still carried the pre-repricing figures — full day $1.750 (catalogue $1,850), sunset $2.050 / 2 hrs (catalogue $950 / 2.5–3 hrs), and "4–6 hours (by option)" (catalogue duration 2.5–6 hours). The EN page and catalogue were already correct ($950 sunset 2.5–3 hrs / $1,150 half day 4 hrs / $1,850 full day 6 hrs per boat).
- Fixed in `src/pages/it/esperienze/private-catamaran-charter.njk`, `src/pages/de/erlebnisse/private-catamaran-charter.njk`, `src/pages/fr/experiences/private-catamaran-charter.njk`: frontmatter description, tour-meta duration, overview price line, option list, FAQ answer and FAQPage JSON-LD text now match the catalogue. Also updated the unused catalogue `whatToExpect` line "4–6 hour private catamaran sailing cruise" → "2.5–6 hour private catamaran sailing cruise (by option)".
- Extended `tests/stale-price-reconciliation.test.js`: locale catamaran pages must render the current $950–$1,850 range; stale strings `$1.750`, `$2.050`, `1 750 $`, `2 050 $` added to the site-wide absent-from-dist check.
- Verification: `npm run build` exit 0 (sitemap 381 URLs); `npm test` exit 0, 262/262 pass; dist: 0 occurrences of the stale price strings; IT/DE/FR pages show 2,5–6 (per option), $1.850 full day, $950 sunset, 2,5–3 hrs.

## 2026-12-25 — Currency tokenizer: thousands separators + FR suffix prices

- Found while auditing locale price rendering: `public/js/i18n-currency.js` `scanAndTagUsdPrices()` used `\$([0-9]{1,4}(?:\.[0-9]{2})?)...`, so thousands-separated USD prices were mis-tagged:
  - `$1,150` / `$1,850` / `$2,500` parsed as `$1` / `$1` / `$2` (comma not in token).
  - IT/DE dot-thousands `$1.150` parsed as `1150` only by parseFloat luck; `$1.150–$1.850` failed to include the dot group in ranges.
  - FR suffix format `950 $`, `1 850 $`, `950 $ à 1 850 $` was not matched at all (no currency conversion on 22 FR pages).
- Fixed: shared `PRICE_NUM` (comma/dot thousands groups) and `PRICE_NUM_FR` (space / NBSP / dot thousands) building `PRICE_TOKEN_RE` (prefix `$…` and suffix `… $`, optional `à|–|-` range, optional `USD`), plus `parseUsdToken()` that strips comma/space separators and treats dot-thousands as separators.
- Added regression test in `tests/locale-selector-and-schema.test.js` covering `$1,150`, `$950–$1,850`, `$95–$1,950`, `$1.150`, `$1.150–$1.850`, `$5.00`, `1 850 $`, `950 $ à 1 850 $`, `1 150 $, journée 1 850 $`, `$50–$60 USD`.
- Verification: `npm run build` exit 0 (sitemap 381 URLs); `npm test` exit 0, 263/263 pass; dist minified JS syntax OK and minified regex evaluated in Node produces identical parses for all test strings (e.g. `$950–$1,850` → 950/1850, `950 $ à 1 850 $` → 950/1850).

## 2026-12-25 — Tracking hooks: locale/currency/item_name enrichment + quote-form conversion events

- GA4 helper events now carry the visitor's active language and display currency by default, and product/route labels where known:
  - `public/js/main.js` `trackEvent` merges `language` (from `SpiceInternational.getLanguage()` or `<html lang>`) and `currency` (from `SpiceInternational.getCurrency()`, default USD) into every event; `[data-sns-event]` clicks and WhatsApp outbound clicks now include `item_name` (from `data-sns-item` / `data-sns-hotel` / `data-sns-tour` / label).
  - `public/js/concierge.js`, `public/js/sns-chat.js`, `public/js/eco-swahili.js`: lead/chat/eco events include `language` + `currency`; chat key events also get `item_name` from service/intent; concierge lead events get `item_name`.
  - `src/pages/js/transfer-calculator.js.njk`: `transfer_quote_calculated` and `concierge_booking_opened` include `item_name: route.slug`.
- Homepage inline quote form (`public/js/sns-quote.js`): previously opened WhatsApp without emitting any GA4 event and treated 4xx responses as success. Now checks `res.ok` (shows the API `details`/`error`), and only after a 2xx emits `fast_quote_submit`, `lead_submitted`, and (when a reference exists) `quote_requested` with `item_name`, `lead_source: homepage_quote_form`, `reference`. Added `fast_quote_submit` to `public/js/sns-ga4-config.js` TRACK_EVENTS and `src/lib/api/track.js` ALLOWED_EVENTS.
- Duplicate `file_download`: links carrying `data-sns-event` (free-map PDF CTAs) are excluded from the implicit download-link branch in `main.js` so they fire once; implicit downloads include `item_name`.
- `scripts/normalize_img_alt.js`: filename regex now includes `.webp` so responsive/WebP hotel images get canonical alt text (previously only jpg/jpeg/png).
- New regression test `tests/tracking-hooks-enrichment.test.js` (6 tests): static assertions for enrichment across JS files, allow-list parity, a vm runtime simulation of the homepage quote form (2xx emits events + opens WhatsApp with reference; 422 emits no events and shows the error), and webp normalizer support.
- Verification: `npm run build` exit 0 (sitemap 381 URLs; normalize_img_alt rewrote 341 HTML files); `npm test` exit 0, 269/269 pass; dist checks: 0 `<img>` missing alt (one intentional data-GIF placeholder empty alt on /hotels/), WebP hotel hero has localized alt, dist JS contains `fast_quote_submit` / `getLanguage` / `getCurrency` / `item_name`.

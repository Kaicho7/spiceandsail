# owner_todo.md — what the owner must supply / approve

Everything below is a manual action I could NOT do safely (no authority, missing data, or external console).

Status note (2026-12-15): PR #3 is merged (`44a9447`), the 8 new pages are live with internal links and
author bylines, and follow-up commits `134ae21` / `ca2b2c4` are deployed. Items marked DONE were completed
on 15 Dec; the rest still need the owner.

## SEO roadmap 26-item audit (16 Dec 2026)

- [x] **All 26 roadmap steps audited against live evidence**: tally Done 18 · Partial 5 · Pending owner 2 · Blocked by data history 1. Full table: `/root/spiceandsail-seo-roadmap-audit-2026-12-16.md` (repo `seo-research/seo-roadmap-audit-2026-12-16.md`).
- [x] **Technical crawl clean**: 473 HTML pages, 310 indexable, 0 broken internal links (Kizimkazi page added), 0 duplicate titles/descriptions, one H1 per page, 0 images without alt, 1,091 JSON-LD blocks valid.
- [x] **Titles**: 310/310 indexable pages brand-carrying and ≤60 chars (brand-preserving clamp).
- [x] **CLS fixed**: removed `content-visibility:auto` on sections and hotel cards — homepage and `/hotels/` went from CLS 1.002 to 0.002 live. LCP remains network-bound (~3.3s live on TZ mobile).
- [x] **Kizimkazi route page live**: `/transfers/airport-to-kizimkazi/`, $50 per vehicle, 70–100 min, fixing 2 broken links; sitemap 310 submitted with 0 errors.
- [x] **Money tracking confirmed**: `whatsapp_conversion_click`, `lead_submitted`, `transfer_quote_calculated` already key events. 90d: WhatsApp 373 clicks/59 users; conversion clicks 14/8; quotes 13/6. Homepage drives 8 conversions + 7 quotes; `/transfers` 3 + 3.
- [ ] **Bing Webmaster Tools**: verify the domain and send the `msvalidate.01` code — the only roadmap item still half-done. `seo.njk` already renders the tag when `site.verification.bing` is set.
- [ ] **Revenue values**: send booking values or a monthly booking export if you want true revenue-per-page in GA4; current proxy is WhatsApp conversions/quotes.
- [ ] **Content decay waits for history**: GSC property starts 17 Nov 2026, so prior-90-day data is 0 rows. The 13 Jan automation starts the comparison series.

## Prices / commercial terms
- [ ] **Stay & Sail (Le Paradis) package price** — confirm seasonal rates (room type × season × pax) to publish on `/packages/stay-and-sail-le-paradis/`. Until then the page asks for a quote (visible `TODO_OWNER` placeholder removed).
- [ ] **Group/corporate B2B desk rates** — confirm net-rate or commission policy for hotels/tour desks to publish on `/groups-corporate/` (visible placeholder removed; page asks for details).
- [ ] **Hotel partner commission terms** — confirm commission %, payment schedule, sign-up process for `/hotel-partners/` and partner agreement one-pager.
- [ ] **Seasonal pricing note** — decide wording for peak vs low season on tour pages (currently no seasonal messaging).

## Content / copy approval
- [x] ~~Review the 5 new SEO pages + 3 monetize pages~~ **Live and QA-passed 15 Dec** (HTTP 200, canonical, no `TODO_OWNER`, noindex-free, 4 blog posts have visible byline + BlogPosting schema):
  - `/areas/mbuzini/`
  - `/blog/where-to-stay-in-zanzibar/`
  - `/blog/sunset-dhow-cruise-guide/`
  - `/blog/prison-island-vs-nakupenda/`
  - `/blog/zanzibar-2-day-safari-guide/`
  - `/packages/stay-and-sail-le-paradis/`
  - `/groups-corporate/`
  - `/hotel-partners/`
- [ ] Owner final read-through of the above pages (optional editorial sign-off; factual fixes are in).
- [x] ~~Confirm exact-vs-early phrasing of the visa-guide title/meta refresh~~ **Done earlier** (`c113344`), title `Zanzibar Visa Requirements 2026: $50 e-Visa, Arrival Visa`.
- [ ] Homepage/package review snippet: approve rendering of 8 approved guest reviews (from `reviews.json`) + AggregateRating on homepage/packages.

## Tracking / console actions
- [x] **GA4 key events DONE 15 Dec** via Admin API: `booking_click` and `enquiry_submit` created as `ONCE_PER_EVENT` key events (`lead_submitted`, `whatsapp_click`, `phone_click` etc. already existed — 15 key events total). Event calls verified live in `/js/sns-ga4-config.js` and `/js/main.js`.
- [x] **GA4 live test DONE 15 Dec** with a real headless browser: consent accepted, contact form submitted against a **stubbed** `/api/lead` (no real lead/email created), then a tour booking CTA clicked. GA4 collect hits captured for `lead_submitted`, `enquiry_submit` and `booking_click`; GA4 Realtime API confirmed each at count 1 (plus `form_start` / `contact_form_submit` 1). Test reference: `QA-GA4-*`.
- [x] **First-party telemetry fixed**: `/api/track` now accepts `enquiry_submit` and `booking_click` (previously returned 400); regression test added.
- [x] **Internal/QA traffic guard added**: append `?internal=1` (or set `localStorage.sns-internal=1`) to suppress GA4 and first-party tracking for staff/QA sessions. This is a client-side guard, not the property-level IP filter.
- [ ] **GA4 property-level internal traffic filter** (optional, UI-only): GA4 Admin API does not expose data filters. In GA4: Admin → Data collection and modification → Data streams → select the web stream → Configure tag settings → Define internal traffic → add the office/home IP → then Admin → Data filters → set the internal-traffic filter to **Testing** first, **Active** once confirmed. (The client-side guard above already keeps automated QA out; a fixed property-level IP filter is risky on mobile/carrier IPs.)
- [x] **Search Console sitemap resubmitted 15 Dec** after PR #3 merge + internal links: HTTP 204; sitemap now 293 URLs. IndexNow also submitted 293 URLs (HTTP 200).
- [x] **Search Console sitemap resubmitted 16 Dec** after P0 airport page expansion (`2fbf2ac`): HTTP 204 (sitemap 310 URLs); IndexNow submitted 310 URLs (HTTP 200). Live page verified: 2,843 main-content words, 13 FAQs, Service AggregateOffer 18–50, 0 missing internal links.
- [x] **Search Console sitemap resubmitted 17 Dec** after spice tour sprint (`f0c7979`, plus pickup-clarity follow-up `d886161`): HTTP 204 (sitemap 311 URLs, 0 errors, 0 warnings); IndexNow submitted 311 URLs (HTTP 200) after each deploy. Live verified: expanded `/tours/spice-farm/` and new `/blog/zanzibar-spice-tour-guide/` return 200 with titles 51/58 chars, one FAQPage each, BlogPosting on the guide, 0 missing internal links, and pickup-supplement wording aligned with the catalogue; Kidichi/Princess Salme attraction pages live with new titles.
- [x] **Homepage crawl path added 15 Dec**: "Zanzibar Planning Guides" block now links all 4 new guides plus Mbuzini, Stay & Sail, groups/corporate and hotel partners (commit `d259d58`, deployment `221717e4`, verified live). This gives Google a direct path from the site's strongest page to every new URL.
- [ ] **Search Console Request Indexing** for the 8 new pages (UI-only — Google has no API for this; service-account URL Inspection is read-only and the Indexing API is disabled/restricted to JobPosting/BroadcastEvent):
  open `search.google.com/search-console/inspect?resource_id=sc-domain:spiceandsail.com`, paste each URL, click Request Indexing:
  - `https://spiceandsail.com/areas/mbuzini/`
  - `https://spiceandsail.com/blog/where-to-stay-in-zanzibar/`
  - `https://spiceandsail.com/blog/sunset-dhow-cruise-guide/`
  - `https://spiceandsail.com/blog/prison-island-vs-nakupenda/`
  - `https://spiceandsail.com/blog/zanzibar-2-day-safari-guide/` (already indexed 15 Dec 15:13 UTC)
  - `https://spiceandsail.com/packages/stay-and-sail-le-paradis/`
  - `https://spiceandsail.com/groups-corporate/`
  - `https://spiceandsail.com/hotel-partners/`
  Current status (15 Dec, after homepage links + sitemap resubmit): 2-day safari = **Submitted and indexed** (crawled 15:13 UTC); Mbuzini + Prison Island vs Nakupenda = **Discovered – currently not indexed**; where-to-stay, sunset guide, Stay & Sail, groups-corporate and hotel-partners = **URL is unknown to Google**. Sitemap (293, 0 errors), homepage/hub links and IndexNow are all in place; Request Indexing is the remaining manual nudge.
- [x] **Spice P1 follow-up shipped 17 Dec 2026**: internal-link sweep from blog posts/areas, DE/FR spice price-table/FAQ parity, combo price-by-group/day-plan section with 20% deposit consistency, Kidichi/Kizimbani named-farm section + FAQ, canonical image polish. Build/tests passed and deployed.
- [ ] **Search Console Request Indexing** (UI-only) for the spice sprint URLs (`f0c7979`, `d886161`): `/tours/spice-farm/`, `/blog/zanzibar-spice-tour-guide/`, `/attractions/spice-farm-tour-kidichi/`, `/attractions/princess-salme-spice-garden/`.
- [x] **Cloudflare**: deployed on merge (`4deeaf52` for `44a9447`, `c5ae12c2` for `134ae21`, `b8e193ab` for `ca2b2c4`), analytics/homepage follow-ups `7219d731` (`099e507`), `221717e4` (`d259d58`), `3a59657a` (`06090ce`), mobile/dark fixes `b55024ec` (`4af6605`), all success.
- [ ] **GBP**: API access still needs approval on project `spice-sail-gbp` (number `98596286787`); complete the field checklist + publish posts from `/root/gbp-action-plan.md` in the GBP dashboard meanwhile.
- [x] **Mobile dark-mode/display defects fixed 15 Dec** (`4af6605`, deployment `b55024ec`): unreadable slate text in dark mode (inclusions/resort lists, currency guide, "Good to know" cards), clipped safari comparison table (now scrolls), wrong blog-hub card images (8 posts missing from `blogSlugMap`), truncating trust ticker (now wraps), footer occlusion by stacked sticky bars on tour pages. Verified live with dark-mode mobile emulation.
- [x] **WhatsApp chat review + bot playbook written 15 Dec**: `/root/spiceandsail-whatsapp-bot-playbook.md` — aggregated findings from 11 customer chats + ops group (first replies 5 min–11.3 h; two bookings lost while waiting; one complete prefilled booking never answered; tailor-made follow-up stalled 10 days). Old SEO videos confirmed already live (captions neutralised to honest guest footage); portrait guest photo flagged do-not-publish without consent.
- [ ] **WhatsApp Business manual setup** (from the playbook, owner/staff in the WhatsApp app): instant acknowledgement away-message, quick-reply templates (complete first quote, child seats, Mikumi lunch/vegetarian, drone extras, visa help), daily unanswered-chat sweep, single booking log with day-before updates, 24h-proposal/48h-update cadence for tailor-made enquiries. Quotes must stay inside published ranges (e.g. Prison+Nakupenda shared $190 / private $240).

## AI-search visibility (AEO) — baseline 15 Dec 2026

Full audit: `/root/spiceandsail-ai-citation-audit.md`; measurement setup: `/root/spiceandsail-ai-measurement.md`.
Baseline: Spice & Sail in Google top-10 for **0/50** buyer questions and **0/18** sampled Brave AI answers; GA4 already records `chatgpt.com / ai-assistant` 8 engaged sessions/90d. Run audits with VPN **off** (TZ IP) — the NL VPN exit caused Dutch Bing results and bot walls; Brave AI needs VPN on (geo-blocked in TZ), so Serper (gl=tz) is the monthly baseline.

- [x] **AI crawlers verified unblocked**: robots.txt allows GPTBot/OAI-SearchBot/ChatGPT-User/PerplexityBot/Claude*/Google-Extended/etc.; GPTBot + PerplexityBot UAs return 200; no Cloudflare AI-blocking setting active. Do not enable Cloudflare “Block AI bots” without checking Google-Extended impact.
- [x] **GSC 16-month export saved** 15 Dec (`/root/spiceandsail-gsc-export-2026-12-15/`); GSC API shows no AI Overview appearances yet for this property. Re-export monthly.
- [x] **/pricing/, /vs/hello-zanzibar-tours/, /vs/taxi-trip-zanzibar/, /alternatives/ published** 15 Dec with catalogue-sourced prices; canonical one-sentence definition aligned on /about/ + /llms.txt.
- [x] **Serper key replaced** with funded key (vault, mode 600); monthly re-run script saved (`seo-research/scripts/ai_citation_rerun.py`, baseline data in `seo-research/data/ai-citations-2026-12-15.csv`).
- [ ] **Claim ChatGPT Business Hub** (chatgpt.com/business-hub) for Spice & Sail Zanzibar — owner login required.
- [ ] **Bing Webmaster**: add spiceandsail.com (tell me your verification choice — DNS TXT or `msvalidate.01` meta — and I’ll add it), then check AI Performance + Opportunity Queries monthly.
- [ ] **Microsoft Clarity**: create free project, send me the Project ID and I’ll install it consent-gated like GA4.
- [ ] **GA4 “AI Assistants” channel group** (UI-only; Admin API has no channelGroups): Admin → Data collection and modification → Channel groups → rules for chatgpt.com / perplexity.ai / gemini / claude / copilot sources.
- [ ] **Monthly pitch/rerun**: submit profiles to TourRadar + SafariBookings A–Z + TourHQ (same canonical sentence + /pricing/ rates); answer recurring r/zanzibar + FB-group threads as yourself; re-run the 50 questions + 10 logged-out ChatGPT/Perplexity spot-checks in a normal browser. Paste-ready copy, review-request template and community drafts: `/root/spiceandsail-listing-pitch-pack.md` (repo copy `seo-research/listing-pitch-pack.md`).
- [x] **Entity fix shipped 16 Dec** (`7c043f4`): Serper still showed the site absent even for bare “Spice and Sail Zanzibar”. Fixed by answering “What is Spice and Sail Zanzibar?” as first homepage FAQ, retitling /about/ to that question with a 4-question brand FAQ + FAQPage schema, adding a sitewide footer “About Spice & Sail Zanzibar” link (the page was previously linked from almost nowhere), and a “best Zanzibar tour operators” passage + FAQ on /alternatives/. All /vs/ + /alternatives/ URLs indexed (GSC PASS 16 Dec) — no manual Request Indexing needed.

## Brand & identity everywhere (added 16 Dec 2026)

Full playbook: `/root/spiceandsail-brand-identity-optimization.md` (repo copy `seo-research/brand-identity-optimization.md`) — canonical identity sheet to paste identically on every platform. Evidence 16 Dec: GBP exists but sparse + zero reviews; **no TripAdvisor listing found**; **no Bing Places/Webmaster**; Trustpilot profile unverified (site links it; zero indexed results — check/claim in your browser); ChatGPT Business Hub unclaimed. No platform credentials exist in the vault, so claims are owner-login steps (~15 min each with the paste copy):

- [x] **On-site brand entity hardening shipped 16 Dec** (brand-entity commit): Organization schema `alternateName` now includes “Spice and Sail Zanzibar”, “Spiceandsail”, “Spiceandsail Zanzibar”; new sitewide `WebSite` schema node with publisher; homepage meta description + visible “Why Book Direct” copy now use “Spice and Sail Zanzibar”; footer copyright carries “Spice and Sail Zanzibar (spiceandsail.com)”. Fresh Serper audit (baseline `seo-research/data/brand-serp-2026-12-16.csv`, script `seo-research/scripts/brand_serp_check.py`): site owns `spiceandsail` gl=tz #1–4 and `spice and sail` gl=us #1, but is absent top-20 for `spice & sail zanzibar` and `spice and sail zanzibar`; Google shows a Knowledge Graph panel on gl=us for the business whose website is **http://spiceandsail.com/**.
- [x] **Owner desktop screenshot evidence recorded (16 Dec)**: 4 TZ-locale Google screenshots transcribed in `seo-research/data/brand-serp-owner-screenshots-2026-12-16.md` and §5 of the brand playbook. Confirms the Knowledge Panel appears on TZ desktop (Mbuzini pin, phone 0672 450 934, “Open · Closes 11 pm”, TSh Booking options), spiceandsail.com is #1 for `spiceandsail` with sitelinks, exact-name queries still omit the site organically, and Google shows **“Be the first to review”** (zero reviews). Also confirms an **AI Overview on `spiceandsail`** naming the brand as a Mbuzini tour operator with WhatsApp-first booking and quoting our exact catalogue prices ($75–$165 combo), while full-name queries show no AI Overview and no organic site. Ubersuggest spice-farm keyword ideas + PAA are logged as unweighted ideas, not volumes.
- [ ] **GBP website URL fix (2 min, new 16 Dec)**: in the Google Business Profile dashboard change website from `http://spiceandsail.com/` to `https://spiceandsail.com/` — Serper Places, the gl=us Knowledge Graph and the owner's TZ desktop screenshots show the `http` URL / GBP panel; likely sourced from GBP. Verify in next brand-SERP run.
- [x] **Competitor gap analysis (verified data only)**: `seo-research/competitor-analysis-2026-12-16.md` — Hello Zanzibar public crawl vs our built pages/GSC 28d: P0 expand `/zanzibar-airport-transfer/` (1,466 words vs competitor 4,041; blog currently gets airport-transfer head-term impressions at pos 77–86), P1 attraction depth on Kuza Cave (32 impressions, pos 60.4) after title fixes shipped for Prison Island/Jozani/Rock, P2 safari hub + verified “from $X” meta descriptions. No volume/difficulty numbers fabricated.
- [ ] **ChatGPT Business Hub**: create/claim “Spice & Sail Zanzibar” from your hub link — description, logo, Mbuzini address, WhatsApp/hours, links to /pricing/ + /about/.
- [ ] **GBP dashboard fields + first reviews (top priority)**: categories (Tour operator primary; Airport shuttle, Boat tour agency, Travel agency), phone/WhatsApp, hours, per-service listings with prices, real photos, attributes only if true (see `gbp-action-plan.md`). Google shows **“Be the first to review”** on TZ desktop — ask genuine past guests for Google reviews using the pitch-pack template; zero reviews is the clearest gap on the brand SERP.
- [ ] **Bing Places + Webmaster**: bingplaces.com claim/import from Google then correct to canonical sheet; add site in Bing Webmaster (send the `msvalidate.01` code and it will be shipped).
- [ ] **TripAdvisor**: create the listing (none exists) — send us the live URL to wire into footer/schema sameAs.
- [ ] **Trustpilot**: open trustpilot.com/review/spiceandsail.com in your browser; claim/create at trustpilot.com/business if unclaimed/empty; invite only genuine past guests.
- [ ] **Social consistency**: same name/bio/link/WhatsApp on FB/IG/YT/TikTok; resolve TikTok handle (@spiceandsailtours vs @spiceandsailzanzibar pattern — possible split account).
- [ ] **Apple Maps** via Apple Business Connect (no listing found).
- [ ] Skip blanket “198+ directory” blasts — evidenced ~12 surfaces only (see playbook §2). (16 Dec: also evaluated getviralseo.com “backlink bot” — 700-directory auto-submit + auto guest-post pitching rejected for the same reason; journalist-request monitoring is the only salvageable piece, human-approved only.)
- [ ] **Digital PR (safe version)**: forward any HARO/Featured/Journo Requests queries you receive (or sign up free and forward the daily emails) — drafts will be prepared same-day from the approved quote bank (`/root/spiceandsail-journalist-quote-bank.md`, repo `seo-research/journalist-quote-bank.md`) for your sign-off. Nothing is auto-sent in your name.
- [x] **Tier-2 hotels indexed 16 Dec** (`e21f2c6`): 12 next GSC-demand hotel pages promoted with transfer-price + nearby-tours enrichment; sitemap 309. Watch GSC from 17 Dec; next tier only on evidence.

## GSC 28-day cycle (repeat every 28 days)

- [x] **Cycle #1 done 16 Dec 2026** (window 18 Nov–15 Dec): pos10–30 = 226 rows/839i, dominated by Tier-1 hotel-name queries. CSV (35 rows/476i): `/root/spiceandsail-gsc28-opportunities.csv` (repo `seo-research/data/gsc-28d-opportunities-2026-12-16.csv`); report `/root/spiceandsail-gsc28-cycle-2026-12-16.md`; rerun script `seo-research/scripts/gsc28_opportunities.py`. Implemented: indexable-hotel airport FAQs upgraded to catalogue drive-time+price (37 pages), Prison Island + Kuza Cave attraction FAQs, 2 visa FAQs on the 2026 guide. Checked-not-changed: Palace Museum, FR/PL insurance pages.
- [x] **AI prompt map added 16 Dec** (from Semrush keyword-mapping post/template + the 50-question AEO baseline): `seo-research/ai-prompt-map.md` + `seo-research/data/ai-prompt-map.csv` map every buyer prompt to one canonical URL (all 50 verified in dist) with baseline top-1 domain; generator `seo-research/scripts/build_ai_prompt_map.py`. Baseline still 0/50 cited in Serper gl=tz top-10. Rerun monthly with `ai_citation_rerun.py`; no new directory/volume estimates fabricated.
- [x] **Tour price-FAQ depth + self-drive render fix shipped 17 Dec 2026**: added catalogue-sourced cost and inclusion FAQs to 15 more tour pages (visible FAQ + matching `FAQPage` schema via `tourContent.json`/`seo.njk`), fixed `catInfo` thousands formatting and stray `$` prefixes on `/self-drive/`, and committed the 43-service SERP sweep (`seo-research/data/all-services-serp-2026-12-17.{csv,json}`; 0 top-10 placements). Notes: `seo-research/tour-faq-price-depth-2026-12-17.md`. Build pass, 219/219 tests, 0 JSON-LD/FAQ parity issues.
- [ ] **Next cycle 13 Jan 2027** (window 17 Dec–13 Jan): rerun `build_keyword_map.py` + `brand_serp_check.py` (brand query baseline `seo-research/data/brand-serp-2026-12-16.csv`) + `ai_citation_rerun.py`, compare the 35 CSV keywords and the 50 prompts; promote Tier-3 hotels only if demand persists in the clean post-12-Dec window. Optional owner UI: Request Indexing for /blog/zanzibar-visa-guide-2026/ + /attractions/prison-island-changuu/ + /hotels/spice-island-hotel-resort/.

## SEO-skills evaluation (16 Dec: MyClaw / Connie 60 / il.ly 38)

- [x] **Evaluated, nothing bought or installed** — full verdicts in `/root/spiceandsail-seo-skills-evaluation.md`. MyClaw ($17/mo + credits + separate model billing) duplicates our Serper/GSC/scripts/git stack; Connie skills need paid data or funnel into their product; il.ly `npx skills add` is an unaudited third-party install (supply-chain surface) and mostly SaaS-specific. Methods adopted instead: impression-no-click scan (5 leak rows in cycle #1, no title rewrites on that signal alone), blitz discipline (one money page: /zanzibar-airport-transfer/), reddit-serp queue.
- [ ] **Reddit queue**: open the 5 drafted r/zanzibar threads in `seo-research/reddit-serp-queue-2026-12-16.md`, verify each is still open (not archived/locked) + read subreddit rules, tailor the draft to the actual thread text, post max 2/day from your established account — no URLs in replies, disclosure clause included. Pitch-pack Reddit draft updated accordingly.
- [x] **Blitz page expanded 16 Dec**: `/zanzibar-airport-transfer/` rebuilt from 1,466 to 2,843 main-content words with catalogue-driven sedan/van prices, six-zone table, terminal/arrival steps, delay/60-min wait rule, luggage/child-seat limits, payment/night rules, comparison table, checklist, 13 FAQs + FAQPage schema; Service `AggregateOffer` now 18–50 from vehicle prices. Blog cost guide pricing bugs fixed (Matemwe slug, Kizimkazi/Michamvi row) + 6 contextual links; 219/219 tests pass.
- [ ] **Blitz watch**: judge movement at the 13 Jan GSC cycle (airport head terms vs blog/money-page landing URL, Kuza/Prison impressions after title fixes) alongside listings/reviews going live. No new page this cycle.

## AEO & SEO checklist 2027 audit (16 Dec 2026)

- [x] **All 55 items audited against evidence**: tally Done 27 · Partial 16 · Pending owner 3 · Blocked 1 · Gap 3 · N/A 5. Full table: `/root/spiceandsail-aeo-seo-checklist-2027-audit.md` (repo `seo-research/aeo-seo-checklist-2027-audit.md`). New measurements: GA4 last28d chatgpt.com/ai-assistant **8 sessions / 8 engaged**; Brave 19 real answers — Spice&Sail mentions 0 (GetYourGuide 7), no-recommendation questions 3/19 (airport-taxi safety, Nakupenda-for-two cost, dolphin ethics — content exists, citation gap).
- [x] **Monthly automation scheduled** (`aut_27d85694b001EvoNt23bzJE6hW`, 13th monthly 09:00 EAT, next 2027-01-13): GSC28 cycle + AEO rerun + GA4 AI sessions + proven-gap fixes only.
- [ ] **Owner UI checks from audit gaps**: GSC Crawl Stats (which pages AI bots fetch — item 27, no log access via API), ChatGPT/Perplexity/Gemini/Claude logged-out spot-checks ×10 core questions (items 10–11, bot-walled headless), Cloudflare Search for Agents trial only if agent visits look blocked (item 32, optional).
- [ ] **Log family/couple buyer questions** from WhatsApp going forward (persona split is thin: family 1/couple 1 of 50) — pair with existing chat-logging habit in the bot playbook.

## Optional / future
- [ ] CrUX/field CWV review (no field data available to me).
- [ ] Email capture ESP + consent for the "Zanzibar planning guide" lead magnet (draft outline in MONETIZE.md §2).
- [ ] Decide on DPO/Pesapal online payment link automation (currently manual via WhatsApp).
- [ ] Re-run Serper SERP checks once credits are topped up (script ready: `seo-research/scripts/serp_check.py`).

## Unsourced claims in new pages — RESOLVED in `40c06c0` (content fixes applied)
1. ~~Mbuzini geographic character~~ — corrected to sourced facts: west side of Unguja in Mjini Magharibi, just north of Zanzibar City; removed unsourced "fishing, farming" claim. Verified live.
2. ~~Area characterizations~~ — softened/rewritten in `where-to-stay-in-zanzibar.njk` and `stay-and-sail-le-paradis.njk` to remove unsourced superlatives (widest/best/livelier, reef lagoon, etc.).
3. ~~"Mikumi most accessible big-game park"~~ — changed to "a popular fly-in big-game park".
4. Visible `TODO_OWNER` placeholders removed from `/packages/stay-and-sail-le-paradis/`, `/groups-corporate/`, `/hotel-partners/`; pages now ask for a quote/details.

## Live GA4 test — COMPLETED 15 Dec
- [x] Open the site with analytics consent **granted** (accepted the banner in a headless Chromium session).
- [x] Submit the contact form against a **stubbed** `/api/lead` response so no real lead or email was created.
- [x] Captured GA4 collect requests for `lead_submitted`, `enquiry_submit`, `booking_click`; GA4 Realtime API showed each at 1 (plus `form_start` / `contact_form_submit`).
- [x] Clicked a tour "Check price & book" CTA; `booking_click` fired with `event_label=safari-blue`.
- [x] No console errors; GA4 loaded (`G-V7XLPED9L3`), consent persisted as `granted`.
- [ ] Optional repeat after future analytics changes: use `?internal=1` to keep the test out of GA4 while still checking the browser console/network.

## 2026-12-17 follow-up (this session, pushed)
- Pushed `6c4956b`, `c17a17b`, `b7f2807`, and follow-up transfer cleanup commits on `seo-followup` -> `origin/master` (build+tests green each batch).
- Packages/safaris/self-drive/hotel transfers: catalogue-backed price/deposit/FAQ parity fixes applied (see commits).
- Transfers hub + airport route pages: hardcoded service prices/levy/FAQ parity cleaned; nungwi/jambiani/kizimkazi/stone-town plus other airport routes normalized to catalogue durations/capacity and visible↔FAQ schema parity.
- `zanzibar-airport-transfer.njk`: removed unverifiable 2013/DPO-Pesapal/Mbuzini-desk/HiAce hard claims; kept required booking form IDs/fields; FAQ schema parity fixed.
- `ferry-to-hotel.njk`: softened non-catalogue rate claims to published route-rate confirmation; removed 2013/Alphard/HiAce; FAQ converted to details with schema parity.
- DE/FR transfer pages (nungwi/paje/stone-town): duration/vehicle/2013 claim cleanup; DE FAQ cards converted to details+schema parity.
- Experiences hub: Mikumi card timing corrected (45–55 min flights, 8–10 h, 4 h game drive, 30% deposit note); added Cheetah's Rock and Private Catamaran catalogue cards.
- Still pending: full spice-farm-style expansion for remaining 16 tour pages, DE/FR remaining transfer parity depth, fourty-activities/cultural-experiences audit, blog/internal-link sweep, final live-curl/indexing checks. Blocked: cooking-class (no confirmed operator/rate), ferry product rate basis confirmation.

## 2026-12-17 follow-up (IT transfer + FAQ parity cleanup)
- Normalized IT transfer pages (`/it/trasferimenti/aeroporto-nungwi/`, `aeroporto-paje/`, `aeroporto-stone-town/`): catalogue durations (70–90 / 55–70 / 10–20 min), removed km/Alphard/HiAce/2013/DPO-Pesapal/flight-number-example claims, converted FAQs to `<details>` and rebuilt FAQPage JSON-LD to match visible text.
- Fixed dist-wide FAQ/visible parity on `alternatives`, `areas/stone-town`, `compare-tours`, `pricing`, `tours`, `vs/hello-zanzibar-tours`, `vs/taxi-trip-zanzibar` (visible `<details>` aligned with FAQPage schema; removed stale 2013/DPO-Pesapal/cash-series copy from pricing).
- Reindex candidates after deploy: the 10 pages above plus the 3 IT transfer pages.

## 2026-12-18 follow-up (activities/cultural guides)
- `/forty-activities/`: added catalogue-backed published-rate table (11 experiences), fixed Mkwaja→Nakupenda sandbank link, corrected Mikumi "Big Five" to "4 of the Big Five", softened response-time promises to WhatsApp office hours, added 4-Q visible FAQ + matching FAQPage schema, linked to the cultural guide.
- `/zanzibar-cultural-experiences/`: fixed malformed cooking-class heading, added catalogue-backed rates table (5 experiences), softened unverifiable "community-owned/max 6/local guides" claims, added 4-Q visible FAQ + matching FAQPage schema.
- Reindex candidates: `/forty-activities/`, `/zanzibar-cultural-experiences/`.

## 2026-12-18 follow-up (tour price tables)
- Added catalogue-backed "price by group size / option" tables (with deposit + cancellation notes) to 7 tour pages: `safari-blue`, `mnemba-snorkeling`, `prison-island-nakupenda`, `jozani-forest`, `kizimkazi-dolphin-tour`, `sunset-dhow-cruise`, `nakupenda-sandbank`. All tiered rates taken from `concierge-catalogue.json`.
- Reindex candidates: those 7 tour URLs.

## 2026-12-18 follow-up (full tour playbook depth)
- Tour price tables (`id="prices"`, catalogue child rates, deposits and cancellation notes) added to `chumbe-island`, `kuza-cave-seaweed`, `village-community-tour`, `stone-town-walking-tour`, `mikumi-nyerere-day-safari`, `saadani-national-park-safari`, `selous-nyerere-fly-in-safari`, `serengeti-3day-flyin` (spice-farm, combo and the 7 tours updated in 027c3a0 already had tables).
- Spice-farm-style playbook sections (`id="worth-it"`, `id="best-time"`, `id="compare"`, `id="getting-there"`) added to all 16 remaining tour pages, with named-tour comparisons, seasonal guidance and catalogue transfer routes/links.
- Shared include cleanup with FAQ schema parity preserved: `tour-faq.njk` + `seo.njk` generic FAQ wording aligned to catalogue (0/20/30% deposits, sea 24h / land 12h cancellation, removed DPO/Pesapal and vehicle/note claims), `whatsapp-booking-panel.njk` payment line and `safari-blue` hero table note cleaned.
- Reindex candidates: all 16 tour URLs touched here plus `/tours/`.

## 2026-12-18 follow-up (blog internal-link sweep + catalogue price/fact fixes)
- EN blog sweep (blog posts are EN-only; no DE/FR/IT mirror needed): 17 posts now link tour mentions to the matching bookable tour/package/transfer pages — Safari Blue, Mnemba, Jozani, spice farm, Prison Island & Nakupenda, Nakupenda sandbank, sunset dhow, Chumbe, Kuza/seaweed, Mikumi day safari, Saadani, Selous/Nyerere, Serengeti, Kizimkazi transfer/dolphin, plus package links for Essentials 3-Day, Hidden Gems 4-Day and Bush-to-Beach VIP.
- Catalogue price/fact corrections: `safari-from-zanzibar-guide` Mikumi $440→$495 and Serengeti $900→$2,100, 4-hour game drive, 45–55 min flights, softened 15-min quote promise; `zanzibar-itinerary-7-days` Mikumi corrected to "4 of the Big Five", 45–55 min flights, 4-hour game drive, stale schedule removed, VIP package $1,450–$1,950 and budget totals $1,205–$1,885; `zanzibar-itinerary-5-days` removed false "Included in 4-Day Pass" for Mnemba, budget totals $445–$935, hidden-gems pass scope clarified (Maalum/Kuza/Uzi/Salaam, not Mnemba), combo total replaced with catalogue package prices + quote CTA; `zanzibar-itinerary-3-days` hero spice-farm anchor fixed to `/tours/spice-farm/`, Safari Blue DIY $85–$150, total $275–$555, savings $90–$295; `stone-town-walking-tour-guide` Safari Blue extension corrected to full-day Fumba/Menai Bay/Kwale with Stone Town pickup; `dateModified` bumped to 2026-12-18 on all 17.
- Verified: `npm run build` exit 0 (sitemap 311 URLs), `check_dist.py` BAD 0, touched dist pages 0 broken internal links / 0 unrendered Nunjucks, `npm test` 219/219.
- Reindex candidates (17 blog URLs): `/blog/how-many-days-in-zanzibar/`, `/blog/nungwi-vs-kendwa/`, `/blog/safari-blue-vs-mnemba-snorkeling/`, `/blog/safari-from-zanzibar-guide/`, `/blog/stone-town-forodhani-swahili-food/`, `/blog/stone-town-vs-nungwi-and-turtles/`, `/blog/stone-town-walking-tour-guide/`, `/blog/tanzania-vs-kenya-safari/`, `/blog/where-to-stay-in-zanzibar/`, `/blog/zanzibar-2-day-safari-guide/`, `/blog/zanzibar-airport-transfer-cost-2026/`, `/blog/zanzibar-in-december/`, `/blog/zanzibar-itinerary-3-days/`, `/blog/zanzibar-itinerary-5-days/`, `/blog/zanzibar-itinerary-7-days/`, `/blog/zanzibar-marine-fees-explained/`, `/blog/zanzibar-vs-pemba-vs-mafia/`.

## 2026-12-18 — All-services expansion (new money pages, request indexing)
After deploy is live, request indexing in GSC for:
- https://spiceandsail.com/packages/stone-town-starter/
- https://spiceandsail.com/packages/spice-beach-escape/
- https://spiceandsail.com/packages/jambiani-rooftop-romance/
- https://spiceandsail.com/packages/south-coast-family/
- https://spiceandsail.com/packages/kokoni-city-sea/
- https://spiceandsail.com/experiences/horse-swimming/
- https://spiceandsail.com/experiences/quad-buggy-safari/
- https://spiceandsail.com/experiences/maalum-kuza-caves/
- https://spiceandsail.com/experiences/uzi-island-moses-road/
- https://spiceandsail.com/experiences/cheetahs-rock/
- https://spiceandsail.com/experiences/private-catamaran-charter/
- https://spiceandsail.com/transfers/airport-to-fumba/
- https://spiceandsail.com/transfers/stone-town-to-nungwi/
- https://spiceandsail.com/transfers/full-day-island-hire/
- https://spiceandsail.com/transfers/
- https://spiceandsail.com/zanzibar-airport-transfer/
- https://spiceandsail.com/experiences/
- https://spiceandsail.com/packages/

Notes:
- New pages use catalogue-backed rates only; no reviews/ratings schema invented.
- Localized money-page parity (DE/FR/IT) shipped 18 Dec 2026: 45 new DE/FR/IT pages (5 packages × 3, `/experiences/` hub + 6 experiences × 3, 3 transfers × 3) with symmetric `hreflang`, localized hub/homepage links, `NAV_URL_MAP.experiences` routing, and enriched FR airport transfer pages (`aeroport-nungwi`, `aeroport-paje`, `aeroport-stone-town`) with pricing tables + `<details>` FAQs + `FAQPage` schema.
- P1/P2 SEO pass + experience template fixes shipped 18 Dec 2026: fixed literal `{h1}` and `${svc.pricing.depositAmount}` in the 6 `/experiences/*` pages; added Saadani boat+flight itinerary table & canonical `/safaris/mikumi-day-trip/` links; tightened `/tours/stone-town-spice-prison-combo/` H1/intro & combo-vs-separate comparison; expanded `/self-drive/` Nungwi/Kendwa delivery block + area links on `/areas/nungwi/` and `/areas/paje/`; added Kuza Cave entry/tour price comparison on `/attractions/kuza-cave/`; added ethical dolphin viewing table on `/tours/kizimkazi-dolphin-tour/`; added Mikumi summary box on `/safaris/mikumi-day-trip/`; added Nakupenda vs Prison Island vs Safari Blue comparison table on `/tours/nakupenda-sandbank/`; deepened `/fr/tour/mnemba-snorkeling/` and `/it/tour/mnemba-snorkeling/` with localized FAQs + `FAQPage` schema + localized transfer links.
- GSC API vs UI-only Request Indexing: `webmasters` OAuth scope is active (`sitemap PUT` resubmission + `urlInspection.index:inspect` automated via service account in `AGENTS.md` §6.2); Google's `indexing.googleapis.com` API returns 403 (disabled on project and restricted by Google to JobPosting/BroadcastEvent), so manual Request Indexing in the GSC web UI remains the optional human nudge if pages stay `URL is unknown to Google` after sitemap re-crawl.

## 2026-12-26 — Semrush MCP disavow + keyword-gap actions

- [ ] **Submit disavow file to Google** (2 min, UI-only): search.google.com/search-console → spiceandsail.com → Settings → Disavow Links → upload `public/disavow.txt` (5 spam link-seller domains: authority-links.website, backlink-deals.shop, high-da-backlinks.shop, seo-packages.shop, editorlinks.xyz). Evidence: `seo-research/data/disavow-2026-12-26.csv`.
- [ ] After deploy: Request Indexing for the 5 touched URLs: `/areas/stone-town/`, `/tours/stone-town-walking-tour/`, `/blog/stone-town-walking-tour-guide/`, `/blog/where-to-stay-in-zanzibar/`, `/travel-guide/`.
- [ ] Consider a "Zanzibar map / where is Zanzibar" visual block on `/travel-guide/` (next content sprint): `zanzibar where is` 1,300/mo KD 5, `where is zanzibar located` 4,400/mo KD 22, `zanzibar tanzania map` 2,400/mo KD 33 — all currently held by zantours.com/zanzibar.com, none by us.

# Spice & Sail — brand & identity optimisation everywhere (16 Dec 2026)

Evidence base: site data (`src/data/site.json`), live schema/footer,
Serper audits 16 Dec (Google places + `site:` searches per platform),
GSC API (17 Sep–15 Dec 2026), and the earlier audits
(`spiceandsail-ai-citation-audit.md`, `gbp-action-plan.md`,
`spiceandsail-listing-pitch-pack.md`). Principle: **one canonical
identity, pasted identically everywhere** — inconsistent names,
addresses or descriptions across profiles are what keep Google/AI from
resolving “Spice and Sail” as one business (the bare-name invisibility
found 16 Dec).

## 1. Canonical Identity Sheet (paste exactly; source of truth)

| Field | Exact value |
|---|---|
| Business name | **Spice & Sail Zanzibar** |
| Legal name | Phima East Africa Limited (Reg. No. Z0000093570, incorporated 15 Jan 2021) |
| Canonical sentence | Spice &amp; Sail Zanzibar is a locally owned tour and transfer operator based in Mbuzini, Zanzibar, Tanzania, operated by Phima East Africa Limited (Reg. No. Z0000093570). |
| Address | Mbuzini, Mjini Magharibi, Zanzibar, Tanzania 71208 (operations/dispatch desk; registered office Malindi, Stone Town — do not list the registered office as the public pin unless you have premises there) |
| Geo (site schema) | -6.0682, 39.2495 — align the GBP/Bing pin to the same spot |
| Phone (office) | +255 672 450 934 |
| WhatsApp (primary public messaging) | +255 707 939 265 · https://wa.me/255707939265 |
| Email | philip.jumbe@spiceandsail.com |
| Hours | Monday–Sunday 06:00–23:00 EAT (UTC+3), every day |
| Website | https://spiceandsail.com · Pricing: /pricing/ · About: /about/ |
| Categories | Primary: Tour operator · Secondary: Airport shuttle service, Boat tour agency, Travel agency |
| Short description (≈160 chars) | Locally owned Zanzibar tour &amp; transfer operator in Mbuzini. Airport transfers, island tours &amp; safaris. Published USD rates, WhatsApp booking. |
| Long description | Use the pitch-pack standard description (canonical sentence + services + payment rules); GBP version opens with the GBP-plan text but keeps the canonical sentence first. |
| Languages | English, Swahili · Italian, German, French, Polish guides on request |
| Payment | USD/EUR/TZS cash, M-Pesa/Airtel Money/Tigo Pesa, card via DPO/Pesapal link. No card details online. Transfers 0% deposit; sea tours 20%. |
| Socials | Instagram @spiceandsailzanzibar · Facebook /spiceandsailzanzibar · YouTube @spiceandsailzanzibar · TikTok @spiceandsailtours ⚠️ (handle differs from the others — verify this is the right/current account, then standardise) |
| Google place | place_id ChIJDaCuLADVXBgRG7Nzas1rBqo · review link: https://search.google.com/local/writereview?placeid=ChIJDaCuLADVXBgRG7Nzas1rBqo |
| Logo/assets | Logo /images/logo.webp (schema) + favicon set; cover = sunset dhow photo |

## 2. Platform status (evidence, 16 Dec) + exact owner actions

Owner-login platforms cannot be claimed from here (no credentials, no
owner sessions) — each below is a ≤15-minute paste job with the sheet
above. Tell us when each is done and we verify publicly + wire the URL
into `site.json` (footer + schema `sameAs` update automatically).

### Google Business Profile — EXISTS, sparse (highest ROI)
Evidence: Serper Places returns “Spice &amp; Sail Zanzibar · Mbuzini,
Zanzibar · spiceandsail.com” with no phone/rating surfaced; profile has
**zero reviews** (Dec-15 check). Do in dashboard (full field list in
`gbp-action-plan.md`): primary category Tour operator + secondaries;
WhatsApp phone as primary contact; hours 06:00–23:00 daily; services
added individually (airport transfer routes with “from” prices linking
/pricing/, Safari Blue, Mnemba, spice farm, Stone Town, Jozani, Mikumi
safari…); attributes only if true/confirmed; 10+ real photos; then the
review flywheel from the pitch pack. GBP API approval still pending —
dashboard now, API later.

Seed these GBP Q&amp;A (ask as a customer-style question only if the
dashboard allows owner-added Q&amp;A; otherwise answer the first real
ones identically):
- “Is Spice and Sail legit?” → registration + published-pricing answer (same text as /about/ FAQ).
- “Do you include the $25 Mnemba marine fee?” → Yes, inside every Mnemba quote ($75–$95 pp).
- “How much is an airport transfer to Nungwi?” → $45 sedan / $50 van per vehicle; Stone Town $18/$35.
- “Do I pay a deposit?” → Transfers $0; sea tours 20%; balance on arrival or payment link.
- “What if my flight is delayed?” → Send flight number; 60 min free waiting, driver tracks the flight.

### ChatGPT Business Hub — NOT claimed (do first; you already have the link)
Open your link (…business-hub…create=1) signed in as the business:
create “Spice &amp; Sail Zanzibar” → address Mbuzini… → website
spiceandsail.com → category Tour operator/travel agency → description
= long description → logo upload → service area: Zanzibar (Unguja
islandwide) + mainland safari regions you serve → contact WhatsApp/
email/hours → links: /pricing/ (“Prices”), /about/ (“About”).
Being *linked* (not just named) in ChatGPT answers is the metric;
verify after by asking ChatGPT “What is Spice and Sail Zanzibar?”
logged-out.

### Bing Places — NO listing found; no Bing Webmaster property yet
Evidence: `site:`/brand searches surface only spiceandsail.com; site
`verification.bing` is empty. Do: bingplaces.com → sign in (Microsoft
account) → Add business → import from Google/Facebook if offered
(pulls GBP data, then **correct it to the sheet above**) or enter
manually → verify (postcard/receipt/phone per prompt). Categories =
same set as GBP. Separately add spiceandsail.com in Bing Webmaster
Tools (DNS or `msvalidate.01` meta — send us the code and we ship it);
then check AI Performance monthly.

### TripAdvisor — NO listing found (create it)
Evidence: Serper `site:tripadvisor.com/.co.uk “Spice and Sail”` = 0
results; site `social.tripadvisor` is empty. Do: tripadvisor.com/
Owners → list your business as a tour operator/travel agency in
Zanzibar → name/address/phone/website from the sheet → long
description → photos → claim/verify. Send us the live URL and we add
it to site.json (footer + schema sameAs) the same day. Reviews come
only from the post-tour ask (pitch pack template).

### Trustpilot — UNVERIFIED: treat as unclaimed until checked in a browser
Evidence: Serper `site:trustpilot.com spiceandsail` = 0 indexed
results; direct fetch is bot-walled (403 verification page), so
existence is unproven. The site already links
trustpilot.com/review/spiceandsail.com. Do: open that URL in your
browser — if it shows an unclaimed/empty profile, go to
trustpilot.com/business and claim/create it with the business email;
if it 404s/redirects nowhere useful, create it there (the claim flow
creates the domain profile). Only then invite genuine past guests.
Until claimed, don’t feature Trustpilot in ads; after claim we keep
the footer link and add the invite ask to the post-tour message.

### Facebook / Instagram / YouTube / TikTok — exist (site-linked); standardise
Instagram is indexed under the exact brand name. Checklist each:
name “Spice &amp; Sail Zanzibar”, bio = short description + link
spiceandsail.com, location Mbuzini, WhatsApp button/number
+255 707 939 265 (FB Page contact + action button), hours/category
matching. Resolve the TikTok handle question (@spiceandsailtours vs
@spiceandsailzanzibar pattern) — one of them may be an old/abandoned
account splitting your citations.

### Apple Maps (Apple Business Connect) — no evidence of listing; Tier-1 add
iPhone-walking-around tourists are a real transfer segment. Owner
Apple ID → business.apple.com → claim/create with sheet values
(category: Travel Agency/Tour Operator equivalents), pin at Mbuzini.

### Directories/OTAs — evidenced shortlist only (pitch pack has the copy)
Not currently listed (16 Dec `site:` checks): TourRadar,
SafariBookings, TourHQ, GetYourGuide, Viator. Submit per pitch pack
order (TripAdvisor → SafariBookings → TourHQ → TourRadar →
GYG/Viator supplier only if commission maths works).

**On “198+ listings” services:** recommend against blanket
198-directory blasts. Our citation audits show AI/Google actually cite
a short evidenced set (Google/Bing/Apple maps, TripAdvisor, OTA
listings, Reddit/FB groups, TourRadar/SafariBookings/TourHQ,
Rome2Rio). Junk directories with mangled NAP variants actively harm
entity resolution. ~12 correct profiles beat 198 inconsistent ones.

## 3. The 198 hotel listing pages — using them for organic traffic → transfers/tours

Evidence: 198 hotel detail pages. Owner tiering (12 Dec): 30 indexable
(5 contracted + 25 Tier-1 by GSC demand), 168 `noindex,follow`
discoverable via hub JS cards. GSC 17 Sep–15 Dec: `/hotels/` section =
930 impressions in top-30 alone; 159 hotel URLs carried impressions in
the window (mostly pre-tiering, when all were indexed); Nov data:
hotel pages = 40% of site impressions at positions 8–17. Every hotel
page already carries ~10 WhatsApp CTAs + transfer-calculator + tours
cross-links (verified 199/199 pages).

**Shipped 16 Dec (`e21f2c6`, deployment `1e6b94d5`): Tier-2 promotion**
— the next 12 hotels with ≥10 impressions (summer-dream-lodge,
mizingani-seafront-hotel, breezes-beach-club-spa,
sandies-baobab-beach-zanzibar, maru-maru-hotel, zanzibar-kite-paradise,
your-zanzibar-place, white-paradise-zanzibar-resort, paje-by-night,
ebb-flow, clove-island-villas-apartments, aya-beach-bungalows) are now
`index,follow` via the generator, with the Tier-1 enrichment: catalogue
transfer price block (“$18 sedan…” Stone Town, $45/$50 beach zones),
4 area-matched nearby tours, partner cross-sell, and price-bearing
meta descriptions. Sitemap 297 → **309** (43 hotel URLs); gate test
updated; remaining 156 stay `noindex,follow` as conversion landing
pages from the hub/area pages.

Next, evidence-gated (don’t index all 198 — thin duplicates risk
sitewide quality suppression):
1. Watch Tier-2 crawl/impressions for 2–4 weeks (GSC from 17 Dec).
2. Promote the next tier (52 hotels ≥5 impressions in Sep–Dec window)
   only if Tier-2 earns impressions/clicks; same generator mechanism.
3. Keep hotel→transfer→tour internal paths click-light: PDP price
   block → route page → WhatsApp (already the pattern on Tier-1/2).
4. The `/transfers/hotel-*` pages overlap (8 impressions/90d —
   negligible); leave, they serve partner deep links.

## 4. Sequence (owner clicks vs our work)

Week 1 (owner, ~1 hour total with paste copy): ChatGPT Business Hub →
GBP fields → Bing Places → Trustpilot verify/claim → TikTok handle
check. Week 2: TripAdvisor create → Apple Maps. Ongoing: post-tour
review ask after every completed tour (GBP + TripAdvisor once live);
directories per pitch pack. **We then:** verify each profile publicly,
add URLs to site.json/schema, resubmit sitemap, and track monthly via
the Serper brand audit + GA4 `chatgpt.com / ai-assistant` + Bing AI
Performance (once Webmaster is added).

## 5. Brand-SERP re-audit 16 Dec 2026 (evening) — KG exists; site absent on exact-name variants

Method: Serper Google (`gl=tz` primary, `gl=us` comparative, 20 results
per query) via the new reproducible monitor
`seo-research/scripts/brand_serp_check.py`; baseline summary
`seo-research/data/brand-serp-2026-12-16.csv`. Places endpoint checked the
public GBP website URL.

| Query | gl=tz | gl=us |
|---|---|---|
| `spiceandsail` | site owns #1–#4 (`/about/`, `/`, `/contact/`, `/packages/`) | site absent top 20 (top result unrelated) |
| `spice & sail zanzibar` | site absent top 20 | site absent top 20; Knowledge Graph panel present, website `http://spiceandsail.com/` |
| `spice and sail zanzibar` | site absent top 20 | site absent top 20; same KG panel, website `http://spiceandsail.com/` |
| `spice & sail` | #4 homepage | #2 `/packages/` |
| `spice and sail` | absent top 20 (generic Zanzibar spice-route page #1) | #1 homepage (+ #6 Instagram `@spiceandsailzanzibar`) |

Serper Places for “Spice & Sail Zanzibar” (gl=tz): single listing
“Spice & Sail Zanzibar · Mbuzini, Zanzibar”, website
**http://spiceandsail.com/**, rating/reviews `None` (zero reviews).

Interpretation: Google already has an entity node (visible as the KG on
gl=us), but (a) the listing/KG website is the non-canonical `http` URL,
(b) the spelled-out phrase “Spice and Sail Zanzibar” was absent from the
homepage visible copy (0 occurrences before this commit), and (c) the
graph had no `WebSite` node.

Shipped on-site in this cycle:
- **Organization schema**: `@type` now `["TravelAgency","LocalBusiness","Organization"]`;
  `alternateName` = `["Spice and Sail Zanzibar","Spiceandsail","Spiceandsail Zanzibar","Spice & Sail","Spice and Sail"]`.
- **New `WebSite` node** sitewide (`#website`, `url`, name, `alternateName`
  incl. “Spice and Sail Zanzibar”/“Spiceandsail”, `publisher` → `#organization`);
  tour `WebPage` nodes now carry `isPartOf: #website`.
- **Homepage copy/meta**: meta description (154 chars) includes both
  “Spice and Sail Zanzibar” and “Spice & Sail Zanzibar”; “Why Book Direct”
  subtitle visibly names “Spice and Sail Zanzibar (Spice & Sail)”.
- **Footer copyright** sitewide: “© 2026 Spice and Sail Zanzibar
  (spiceandsail.com) — Operated by Phima East Africa Limited …”.
- Brand SERP monitor + baseline CSV committed
  (`seo-research/scripts/brand_serp_check.py`,
  `seo-research/data/brand-serp-2026-12-16.csv`); run monthly alongside the
  28-day GSC cycle and compare against the baseline.

New owner action (first, 2 minutes):
- [ ] **GBP website field**: change `http://spiceandsail.com/` to
  `https://spiceandsail.com/` in the Google Business Profile dashboard. It
  is the likely source of the Places/KG `http` URL; re-run `brand_serp_check.py`
  after saving and verify the KG/Places URL updates over the following weeks.

### Owner desktop screenshots — 16 Dec 2026 (TZ locale, 4 screenshots)

Evidence transcribed in `seo-research/data/brand-serp-owner-screenshots-2026-12-16.md` (raw images not committed):
- `spiceandsail`: spiceandsail.com #1 “Spice and Sail Zanzibar” with sitelinks (“Zanzibar Multi-Day Packages”, “About Spice and Sail Zanzibar”, “More results from spiceandsail.com”); Google suggests “Did you mean: spice and sail”.
- **AI Overview on `spiceandsail`** names Spice & Sail Zanzibar as “a local tour operator based in Mbuzini, Zanzibar, offering island excursions, airport transfers, and multi-day packages with WhatsApp-first booking” and lists “Popular Experiences & Pricing” with our exact catalogue range: Stone Town + Spice Farm + Prison Island Combo **$75–$165 per person** (second bullet Safari Blue / Menai Bay Dhow Day, collapsed). Citation chips not visible in the collapsed panel.
- Right-side Knowledge Panel appears on **TZ desktop** too: Spice & Sail Zanzibar, Mbuzini pin, phone 0672 450 934, “Open · Closes 11 pm”, Booking options “Spice & Sail Zanzibar · official website” with TSh prices, and **“Be the first to review”** (zero reviews confirmed).
- `Spice & Sail Zanzibar` / `spice and Sail Zanzibar`: spiceandsail.com absent top 10; top results are GetYourGuide, Zanzibar Spice Co, TripAdvisor, Viator, Instagram `@spiceandsailzanzibar` (#4/#5) and other spice tours; same Knowledge Panel.
- Ubersuggest ideas (no volumes): spice and sail zanzibar reviews, spice and sail zanzibar prices, spice farm zanzibar, issa spice farm zanzibar, kv spice farm zanzibar, kizimbani spice farm zanzibar, zanzibar spice co, village green spice farm zanzibar. Treat as unweighted ideas, not demand. PAA: “Is the Zanzibar spice tour worth it?”, “Which spice farm in Zanzibar is considered the best?”.
- `spice & Sail`: broad query dominated by Instagram `@spiceandsailzanzibar` #1 and unrelated `sailsandspices.com`; Knowledge Panel still present.

Remaining platform claims (§2) and genuine post-tour reviews remain the
main off-site levers; exact-name visibility will not be fixed by on-site
schema alone. Priority owner actions from this evidence: (1) change the GBP
website to `https://spiceandsail.com/`, (2) ask genuine past guests for Google
reviews (zero reviews confirmed on desktop), (3) claim the external profiles
in §2 so exact-name searches have more than one owned surface.

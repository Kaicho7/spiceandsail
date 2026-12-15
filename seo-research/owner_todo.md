# owner_todo.md — what the owner must supply / approve

Everything below is a manual action I could NOT do safely (no authority, missing data, or external console).

## Prices / commercial terms
- [ ] **Stay & Sail (Le Paradis) package price** — confirm seasonal rates (room type × season × pax) to publish on `/packages/stay-and-sail-le-paradis/`. Currently `TODO_OWNER` in page.
- [ ] **Group/corporate B2B desk rates** — confirm net-rate or commission policy for hotels/tour desks to publish on `/groups-corporate/`.
- [ ] **Hotel partner commission terms** — confirm commission %, payment schedule, sign-up process for `/hotel-partners/` and partner agreement one-pager.
- [ ] **Seasonal pricing note** — decide wording for peak vs low season on tour pages (currently no seasonal messaging).

## Content / copy approval
- [ ] Review the 5 new SEO pages + 3 monetize pages (factual, links only — no invented claims):
  - `/areas/mbuzini/`
  - `/blog/where-to-stay-in-zanzibar/`
  - `/blog/sunset-dhow-cruise-guide/`
  - `/blog/prison-island-vs-nakupenda/`
  - `/blog/zanzibar-2-day-safari-guide/`
  - `/packages/stay-and-sail-le-paradis/`
  - `/groups-corporate/`
  - `/hotel-partners/`
- [ ] Confirm exact-vs-early phrasing of the visa-guide title/meta refresh (page exists; I recommend adding exact-query phrasing "Zanzibar visa requirements").
- [ ] Homepage/package review snippet: approve rendering of 8 approved guest reviews (from `reviews.json`) + AggregateRating on homepage/packages.

## Tracking / console actions
- [ ] **GA4**: mark `booking_click` and `enquiry_submit` as Key Events (Events → Modify → Mark as key event) and verify `lead_submitted` now registers (0 observed in 16 months).
- [ ] **Search Console**: after merge to master, resubmit `https://spiceandsail.com/sitemap.xml` (new pages: 8 URLs) and request indexing for the 8 new pages.
- [ ] **Cloudflare/Netlify**: no action needed other than normal deploy on merge.
- [ ] **GBP** (no API on this machine): complete the field check-list in MONETIZE.md §4 and approve the 5 suggested posts.

## Optional / future
- [ ] CrUX/field CWV review (no field data available to me).
- [ ] Email capture ESP + consent for the "Zanzibar planning guide" lead magnet (draft outline in MONETIZE.md §2).
- [ ] Decide on DPO/Pesapal online payment link automation (currently manual via WhatsApp).
- [ ] Re-run Serper SERP checks once credits are topped up (script ready: `seo-research/scripts/serp_check.py`).

## Unsourced claims in new pages (from VERIFY.md §5 — review & either approve or edit)
The pages were intentionally NOT edited (wrap/delete nothing); these claims are listed here for your approval.

1. **Mbuzini geographic character** — `src/pages/areas/mbuzini.njk` line 23 (and meta `description` line 3): "sits on the south-west coast … quieter, less touristy … fishing, farming". No repo source exists for the geography/character.
2. **Area characterizations** — `src/pages/blog/where-to-stay-in-zanzibar.njk`:
   - line 34: Jambiani "low tide pools"
   - line 48: Nungwi "livelier … fishing-village character"; Kendwa "quieter with a long, wide beach"
   - line 60: Kiwengwa "widest stretch of resort beach"; Matemwe "best base for snorkelling and diving days"; "both quieter at night than Nungwi"
   - line 66: south coast "more remote and quieter, with empty beaches"
   - plus `src/pages/packages/stay-and-sail-le-paradis.njk` line 24: Jambiani "long reef lagoon"
3. **"Mikumi most accessible big-game park"** — `src/pages/blog/zanzibar-2-day-safari-guide.njk` line 42. Repo says "most popular island add-on"; "most accessible" is editorial.

## Live GA4 test for `lead_submitted` (after merge/deploy)
- [ ] Open the site with analytics consent **granted** (accept the consent banner).
- [ ] Submit the contact form (or the airport-arrival form on `/zanzibar-airport-transfer/`) with a real email/phone.
- [ ] Open GA4 **DebugView** and confirm the `lead_submitted` event appears (with `lead_source`, `reference`) — plus `enquiry_submit`.
- [ ] If DebugView shows nothing, check that the page actually loaded `/js/sns-ga4-config.js` and consent was granted *before* the form load; retest.
- [ ] Also confirm `booking_click` fires in DebugView when clicking "Check price & book" on a tour page.
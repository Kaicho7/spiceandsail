# Monetization & Conversion Overhaul — spiceandsail.com

**Date:** 2026-12-15 · **Branch:** `seo-research` (this file covers the `monetize` workstream; all changes kept on `seo-research`)
**Rule followed:** no invented prices/tours/reviews/awards/availability — only repo/live-site facts; anything missing is `TODO_OWNER`.

---

## 1. Funnel audit (Phase 1)

### Paths landing → booking/enquiry (crawled from src + dist)
1. **Tour pages** (`/tours/*`) → `tour-booking-panel.njk` → `whatsapp-booking-panel.njk` form (preferred date + guests) → `snsConcierge.openBooking()` → concierge chat summary + WhatsApp handoff (+ `booking_click`, `concierge_booking_opened`, `enquiry_submit` events). Trust block + payment summary in-panel.
2. **Contact page** form → `POST /api/lead` → reference + WhatsApp open → `/thank-you/` (fires `lead_submitted` + now `enquiry_submit`).
3. **Airport transfer page** inline arrival form → `POST /api/lead` → `whatsapp_click(_transfer)` → WhatsApp handoff → thank-you.
4. **Hotel pages** → "View Hotel & Rates" (internal) + WhatsApp buttons with prefilled hotel name; partner hotels also have `data-sns-booking-open` concierge trigger; partner-transfer route pages (`/transfers/hotel-*`) have direct prefilled concierge triggers.
5. **Concierge widget** (bottom-right) → chat → `concierge_start` → quote/booking intents → WhatsApp handoff.
6. **Header/footer** WhatsApp + phone CTA everywhere (`whatsapp_click`, `phone_call_click`).

### CTA / missing-signals check
- Tour hero CTAs above the fold: YES (price box + "Check price & book" button).
- Forms: contact + airport + booking panels all present. No broken form endpoints (build + tests pass; `api/lead` verified by tests).
- Payment options: USD cash (2013+ notes), EUR, TZS, **DPO/Pesapal card link via WhatsApp after confirmation** — no on-site checkout (documented design). No card fields on site (test asserts).
- Trust signals: reviews (8 real, approved, in `reviews.json`) render on tour pages; "human confirmation from Mbuzini", "Free cancellation >24h", "Weather refund/reschedule" trust items in every booking panel; licence/registration (Z0000093570) in schema; about page links to address/Maps.
- **Weak spot:** no visible aggregate review count on homepage/package pages (only tour pages); no seasonal/price-availability messaging anywhere; no dedicated FAQ on packages.
- **Mobile:** pages are responsive; sticky mobile tour CTA exists (`tour-mobile-sticky.njk`) — verify it renders on all tour pages (present in tour templates).

### GA4 conversion events — current state (from `data/ga4_events.csv`, 16-mo window)
| Event | Count | Key event (declared) | Used |
|---|---|---|---|
| `whatsapp_click` | 325 | yes | yes (all WA CTAs) |
| `concierge_start` | 315 | yes | yes (chat) |
| `concierge_booking_opened` | 7 | yes | yes |
| `lead_submitted` | 0 observed (declared key event) | yes | contact/airport forms — track whether it ever fires in production |
| `whatsapp_conversion_click` | 13 | no | generic WA clicks |
| `transfer_quote_calculated` | 10 | no | calculator |
| `phone_click` / `phone_call_click` | 5 / 1 | yes/no | |
| **`booking_click`** | **did not exist** | — | **added now** |
| **`enquiry_submit`** | **did not exist** | — | **added now** |

**Missing/untracked before this branch:** `booking_click`, `enquiry_submit`. Also `lead_submitted` never observed → verify server-side / GA4 key-event mapping (owner action).

### High-traffic / zero-conversion pages (GA4 sessions, last 16 mo)
| Landing page | Sessions | Notes |
|---|---|---|
| `/` | 49 | 368 "conversions" = key-event inflated; no hard booking metric. Rich CTAs present |
| `/fr` | 8 | localized homepage; CTA present; no prepopulated tour text |
| `/hotels` | 6 | partner/link hub |
| `/tours` | 6 | hub |
| `/transfers` | 6 | hub + calculator |
| `/tours/prison-island-nakupenda` | 5 | tour page |
| `/ar` | 3 | localized homepage |
| `/tours/spice-farm` | 3 | tour page |
| `/de/tour/spice-farm` | 2 | localized tour |
| `/tours/selous-nyerere-fly-in-safari` | 2 | fly-in safari |

No page lacks a CTA. The real issue is *measurement* (no booking event) and *volume* (site still young) rather than missing CTAs.

---

## 2. Revenue levers — ranked by impact ÷ effort

| # | Lever | Impact | Effort | Status |
|---|---|---|---|---|
| 1 | **Prefilled per-tour WhatsApp messages** (tour name, date, pax) — already implemented in booking panels; extend to hotel/area cards and localized pages | High | Low | Mostly done; extend to `/hotels/`, `/areas/*`, localized homepages (list in owner todo) |
| 2 | **Packages & upsells**: new **Stay & Sail (Le Paradis)** package page + existing 4 packages linked from tours | High | Low | **Done** (page); price TODO_OWNER |
| 3 | **Group / corporate / concierge B2B page** with desk rates | High | Low | **Done** (page); rates TODO_OWNER |
| 4 | **Hotel partner referral page** (list of 5 confirmed partners + programme description) | Medium | Low | **Done** (page); commission terms TODO_OWNER |
| 5 | **GA4 conversion events** (`booking_click`, `enquiry_submit`) — added; owner must mark as Key Events in GA4 UI and verify `lead_submitted` | High | Low | **Done client-side**; owner verifies |
| 6 | Trust: show real reviews + `AggregateRating` only where real data exists — reviews.json exists (8 approved). Add review snippet to homepage/package pages | Medium | Medium | TODO: content approval + schema update |
| 7 | Seasonal/pricing messaging: add "peak vs low season" notes to tour pages + packages | Medium | Medium | TODO_OWNER (pricing authority) |
| 8 | Cross-sell sunset dhow + dinner, private charter add-ons — mention in tour "related" panels | Medium | Low | TODO (content) |
| 9 | Lead capture email for "Zanzibar planning guide" — draft outline only (below) | Medium | Medium | TODO_OWNER (email service/consent) |
| 10 | Google Business Profile fields/posts prep (no API call made) | Medium | Medium | See §4 (owner) |
| 11 | Booking widget/calendar (online booking) — currently WhatsApp/concierge only | High | High | Deferred; needs payment gateway decision |
| 12 | OTA presence (Viator/GetYourGuide) for brand reach | Medium | High | Deferred; OTA fees vs direct margin |

### "Zanzibar planning guide" email capture — outline (draft only)
1. Day 1–2 Stone Town & culture
2. Spice farm & Jozani day
3. Safari Blue / Menai Bay dhow day
4. North coast beaches & Mnemba
5. South/east village life & where to stay
6. Airport transfer & logistics checklist
7. Current season note (rains/winds) + packing list
CTA → WhatsApp booking. (Owner: choose ESP, consent handling, send cadence.)

---

## 3. Assumptions & errors
- **No price invented.** New pages reference tour pages for rates (`catPrice`/links), never hardcode numbers; package/partner pricing explicitly `TODO_OWNER`.
- **No reviews invented.** Trust blocks reuse `reviews.json` approved reviews only (already on site).
- GA4 "conversions" column inflated by key events (fare_calculator_open etc.) — do not interpret as bookings.
- Serper credits exhausted → SERP reality check done via web search instead (read-only).
- All API access read-only; no GSC/GA4/CF write endpoints called. No GBP API calls made (none exist on this machine).
- `seo-research/MONETIZE.md` assumes "packages, group/corporate, hotel partner" pages = 3 new pages (implemented).

---

## 4. Google Business Profile (GBP) — prep list (NO API calls)
Fields to verify/complete in GBP dashboard:
- Name: "Spice and Sail Zanzibar" (match website naming)
- Category: Tour Operator / Travel Agency (choose primary + secondary)
- Address: {{ site.address.short }} (Mbuzini) — confirmed vs Maps
- Phone: +255 707 939 265 (WhatsApp) and +255 672 450 934
- Website: https://spiceandsail.com ; booking link → WhatsApp
- Hours: Mon–Sun 06:00–23:00 EAT (site value)
- Description: mirror `/about/` (local operator, Mbuzini base, transparent pricing)
- Attributes: "Identifies as women-owned"? — **verify owner** before adding
- Posts to prepare (after approval): 1) new Mbuzini area page, 2) Stay & Sail package, 3) visa-guide season note, 4) sunset dhow season, 5) group/corporate offering.
- Reviews: monitor; do not solicit with incentives (policy).

## 5. Seasonal & pricing notes (flags)
- No page currently states peak (Jun–Oct, Dec–mid-Jan) vs low (Mar–May, Nov) pricing differences.
- Marine trip weather guarantee exists; tide/wind notes on tour pages vary.
- Flag: tours pages show year-round ranges; consider adding "seasonal note" line per tour (owner decides policy).
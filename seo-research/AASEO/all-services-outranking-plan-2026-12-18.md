# All-Services Outranking Plan (2026-12-18)

## Goal
Apply the spice-tour outranking playbook to every remaining Spice & Sail product/service: match what ranking competitors show, then exceed it with catalogue-backed facts, clearer pricing, internal links, and bookable pages.

## Inputs (verified)
- Catalogue source of truth: `src/data/concierge-catalogue.json` (plus `tours.json` / `packages.json` / `transfers.json` / `canonical-rates.json` for existing pages).
- GSC 28-day export (`/root/spiceandsail-gsc28-cycle-2026-12-16/`): 744 queries / 2,690 impressions / 3 clicks.
- Serper + Google autocomplete sweep (TZ + US): `seo-research/data/all-services-serp-extended-2026-12-18.json` / `.csv` (85 rows). `sns_rank` was 0 for checked terms (visibility gap, not a content-quality signal by itself).

## Priority tiers

### P0 — Ship now (low-competition / missing money pages)
| Service | Catalogue fact | Gap | Action shipped |
|---|---|---:|---|
| stone-town-starter | $95–$140 pp, 2 nights, 30% dep $29 | No dedicated page; package only in catalogue | New `/packages/stone-town-starter/` + tourContent + hub link |
| spice-beach-escape | $95–$120 pp, 2 nights, 30% dep $29 | No dedicated page | New `/packages/spice-beach-escape/` + tourContent + hub link |
| jambiani-rooftop-romance | $220–$290 pp, 3 nights, 30% dep $66 | No dedicated page | New `/packages/jambiani-rooftop-romance/` + tourContent + hub link |
| south-coast-family | $360–$460 pp, 3 nights, 30% dep $108 | No dedicated page | New `/packages/south-coast-family/` + tourContent + hub link |
| kokoni-city-sea | $165–$280 pp, 2 nights, 30% dep $50 | No dedicated page | New `/packages/kokoni-city-sea/` + tourContent + hub link |
| horse-swimming | $150/$200 pp, 20% dep $30 | Card only on /experiences/, no bookable detail page | New `/experiences/horse-swimming/` + tourContent + hub detail link |
| quad-buggy-safari | $120/quad, 20% dep $24 | Card only | New `/experiences/quad-buggy-safari/` + tourContent + hub detail link |
| maalum-kuza-caves | $80/$120 pp, 20% dep $16 | Card only | New `/experiences/maalum-kuza-caves/` + tourContent + hub detail link |
| uzi-island-moses-road | $100/$150 pp, 20% dep $20 | Card only | New `/experiences/uzi-island-moses-road/` + tourContent + hub detail link |
| cheetahs-rock | $150/$180/$300 pp, 20% dep $30 | Card only, attraction page existed but no money page | New `/experiences/cheetahs-rock/` + tourContent + hub detail link; fixed hub card facts/image |
| private-catamaran-charter | $850/$1,400/$1,950 per boat, 20% dep $170 | Card only; hub overstated capacity/duration | New `/experiences/private-catamaran-charter/` + tourContent + hub detail link; hub facts corrected to catalogue |
| airport-transfer-znz-to-fumba | $30 sedan / $45 van, 25–35 min | Card exists in transfers data but no route page / no route-guide link | New `/transfers/airport-to-fumba/` + transfer hub/airport hub links |
| stone-town-to-nungwi | $50 sedan / $50 van, 75–95 min | No dedicated page | New `/transfers/stone-town-to-nungwi/` + hub links |
| full-day-island-hire | $100 sedan / $150 van, 8h/150km | No dedicated page | New `/transfers/full-day-island-hire/` + hub links |

### P1 — Deepen / de-cannibalize (has impressions, weak position)
| Page / query | GSC signal | Competitor/intent pattern | Action |
|---|---|---|---|
| /tours/stone-town-walking-tour/ | “stone town walking tour” 18 imp pos 75.7 | GetYourGuide/Viator/Tripadvisor dominate with price + duration + inclusions | Already has price box/table/FAQ; added package cross-links and kept catalogue price $35–$90. Next: add stronger “from $35” in first paragraph/H2 if tests allow, add review/social proof only when real. |
| /self-drive/ | “rent a car kendwa” 12 imp pos 87.8 | Local rental shops (Zanzibar Car Hire, Kibabu Cars etc.) with fleet + price + delivery areas | Page already has Kendwa/Pwani Mchangani FAQ + price table. Added cross-links from transfers hub/full-day hire page; next: add Nungwi/Kendwa delivery copy block and location-specific internal links from area pages. |
| /tours/saadani-national-park-safari/ | “sea safaris” 8 imp pos 56.0; "saadani safari from zanzibar" has near-zero visibility | TourHQ/Kabira/Kiwoito show “from Zanzibar”, boat+game drive, price | Keep for next pass: add explicit “Saadani safari from Zanzibar price/itinerary/boat+game drive” section and internal links from safaris/packages. (Not changed in this commit to avoid risky unverified edits.) |
| /tours/stone-town-spice-prison-combo/ | "zanzibar spice island tour" pos 91.4; combo queries split | Competitors use “Prison Island + Spice Farm + Stone Town” exact combo naming and price | Keep for next pass: tighten H1/intro to exact combo query and add comparison table vs separate tours. |
| /fr/tour/mnemba-snorkeling/ and /it/tour/mnemba-snorkeling/ | EN mnemba queries showing localized URLs pos ~85 | Hreflang/canonical/intent mismatch | Hreflang alternates present; monitor. Next: confirm EN canonical/self-referencing and add stronger locale-specific copy/internal links. |

### P2 — Existing pages to strengthen next
- /attractions/kuza-cave/ (kuza cave 32 imp pos 60.4): add “Kuza Cave price/tickets” table tied to tour/experience pages and link to `/experiences/maalum-kuza-caves/` and `/tours/kuza-cave-seaweed/`.
- /tours/kizimkazi-dolphin-tour/ (2–3 imp pos ~42–58): add ethical dolphin policy block + price/seasonality comparison.
- /tours/mikumi-nyerere-day-safari/ (1 imp pos 80): reinforce “from Zanzibar” fly-in price and timetable.
- /tours/nakupenda-sandbank/ / prison-island pages: add clearer “which one to choose” comparison.
- Hotel package/landing opportunities only where catalogue rates exist.

## On-page playbook (applied)
- Exact-match title/H1 + price.
- At-a-glance box (duration, location, published rate, deposit, best for).
- Price/options table from catalogue.
- Inclusions/exclusions/important notes.
- Booking trigger (`data-sns-booking-open`) + WhatsApp CTA.
- `tour-local-content` / `tour-reviews` / `tour-faq` for experience/package money pages.
- Manual Service + FAQPage JSON-LD for transfer pages.
- Internal links from hubs (packages/experiences/transfers) to remove orphans and pass relevance.

## Internal link sweep shipped
- `/packages/` now links to all 5 new package detail pages.
- `/experiences/` now links to new experience detail pages and to existing tour money pages (Safari Blue, Mnemba, Jozani, Mikumi, Sunset, Stone Town walking, Spice Farm, Quad, Cheetah’s Rock, Catamaran).
- `/transfers/` route guide + card details now link to `/transfers/airport-to-fumba/`, `/transfers/stone-town-to-nungwi/`, `/transfers/full-day-island-hire/`.
- `/zanzibar-airport-transfer/` links to Fumba transfer page and to Stone Town→Nungwi/full-day hire.
- New pages include related links back to tours/hotels/transfers.

## KPI watch (next GSC cycle)
- Impressions/clicks/position for: stone town walking tour, kuza cave, rent a car kendwa, zanzibar airport transfer fumba, stone town to nungwi taxi, full day car hire zanzibar, quad bike zanzibar, uzi island moses road, maalum cave, cheetah's rock zanzibar price, private catamaran zanzibar.
- Indexation: new package/experience/transfer URLs below.
- Cannibalization: /fr/tour/mnemba-snorkeling/ and /it/tour/mnemba-snorkeling/ vs EN.

## Reindex candidates (new/changed money pages)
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
- https://spiceandsail.com/transfers/ (updated links)
- https://spiceandsail.com/zanzibar-airport-transfer/ (updated links)
- https://spiceandsail.com/experiences/ (updated detail links)
- https://spiceandsail.com/packages/ (updated package links)

# Spice & Sail — keyword map (18 Nov–15 Dec 2026)

Source: GSC query+page data, 28-day cycle #1, 744 queries / 2,690 impressions / 3 clicks. Machine-readable: `seo-research/keyword-map.csv`. Generator: `seo-research/scripts/build_keyword_map.py`.

Method (Semrush keyword-mapping guide, applied):

1. Build clusters from real queries, not guesswork.
2. One cluster -> one primary target URL; every mapped URL must exist.
3. Audit which URL Google actually ranks for each query (below).
4. Optimize in priority order; fix mismatches/cannibalization before creating new pages.
5. Re-run each 28-day cycle; full mapping review quarterly (next: 13 Mar 2027).

AI prompts: the 50-question AEO baseline is mapped one-prompt-to-one-page in `seo-research/ai-prompt-map.md` (Semrush keyword-mapping method applied to AI search).

Rules: hotel-name queries map to the property page Google already serves (Tier-3 noindex properties stay routed to `/hotels/` by policy). Money clusters override the ranking URL when Google serves a weaker or cannibalizing page. Old 2025/guide URLs are shown separately as `redirect`.

## Cluster overview

| Cluster | Queries | Impr. | Clicks | Avg pos | Share | Primary target(s) | Needs work |
|---|---:|---:|---:|---:|---:|---|---:|
| hotels & stays | 295 | 1,016 | 2 | 27.7 | 37.8% | `/hotels/`, `/hotels/spice-island-hotel-resort/` | 1 imp |
| other / informational | 351 | 766 | 1 | 41.1 | 28.5% | `/hotels/`, `/hotels/oxygen-paje/` | 17 imp |
| visa & entry | 14 | 451 | 0 | 16.1 | 16.8% | `/blog/zanzibar-visa-guide-2026/` | 451 imp |
| brand | 1 | 167 | 0 | 13.2 | 6.2% | `/` | 0 imp |
| health & malaria (en) | 17 | 45 | 0 | 70.5 | 1.7% | `/blog/zanzibar-malaria-health-guide-2026/` | 39 imp |
| health & malaria (de) | 5 | 43 | 0 | 76.1 | 1.6% | `/de/gesundheit-sicherheit/` | 43 imp |
| kuza cave | 4 | 38 | 0 | 61.2 | 1.4% | `/attractions/kuza-cave/` | 0 imp |
| zic & insurance | 11 | 27 | 0 | 70.9 | 1.0% | `/blog/zanzibar-mandatory-insurance/`, `/pl/obowiazkowe-ubezpieczenie-zanzibar/` | 0 imp |
| airport transfer | 6 | 22 | 0 | 71.6 | 0.8% | `/zanzibar-airport-transfer/` | 20 imp |
| self-drive & car rental | 4 | 21 | 0 | 89.7 | 0.8% | `/self-drive/` | 0 imp |
| zic & insurance (localized) | 6 | 17 | 0 | 36.1 | 0.6% | `/fr/assurance-obligatoire-zanzibar/`, `/fr/sante-securite/` | 0 imp |
| prison island | 4 | 15 | 0 | 30.6 | 0.6% | `/attractions/prison-island-changuu/` | 0 imp |
| spice tours | 5 | 15 | 0 | 52.4 | 0.6% | `/tours/spice-farm/` | 15 imp |
| safaris & mainland tours | 4 | 12 | 0 | 49.1 | 0.4% | `/tours/saadani-national-park-safari/`, `/tours/selous-nyerere-fly-in-safari/` | 0 imp |
| kuza cave tour | 1 | 10 | 0 | 14.9 | 0.4% | `/tours/kuza-cave-seaweed/` | 0 imp |
| stone town walking tour | 4 | 6 | 0 | 62.0 | 0.2% | `/tours/stone-town-walking-tour/` | 0 imp |
| health & malaria (de) (localized) | 3 | 5 | 0 | 86.0 | 0.2% | `/de/pflichtversicherung-zanzibar/`, `/de/gesundheit-sicherheit/` | 0 imp |
| taxi & transfers | 1 | 4 | 0 | 29.3 | 0.1% | `/zanzibar-airport-transfer/` | 0 imp |
| nakupenda sandbank | 3 | 4 | 0 | 69.8 | 0.1% | `/attractions/nakupenda-sandbank/` | 0 imp |
| spice tours (localized) | 1 | 2 | 0 | 56.5 | 0.1% | `/de/tour/spice-farm/` | 0 imp |
| sunset dhow cruise | 1 | 1 | 0 | 43.0 | 0.0% | `/tours/sunset-dhow-cruise/` | 0 imp |
| airport route transfers | 1 | 1 | 0 | 99.0 | 0.0% | `/transfers/airport-to-stone-town/` | 0 imp |
| health & safety (localized) | 1 | 1 | 0 | 90.0 | 0.0% | `/nl/gezondheid-veiligheid/` | 0 imp |
| health & safety | 1 | 1 | 0 | 71.0 | 0.0% | `/health-safety/` | 0 imp |

## Priority actions (P1)

| Query | Impr. | Pos | Google shows | Target | Status | Action |
|---|---:|---:|---|---|---|---|
| zanzibar visa requirements | 347 | 9.1 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` | redirect | redirect normalized -> /blog/zanzibar-visa-guide-2026/ (request indexing) |
| spice island hotel & resort | 77 | 11.4 | `/hotels/spice-island-hotel-resort/` | `/hotels/spice-island-hotel-resort/` | match | optimize for page 2 -> 1 (title/FAQ/internal links) |
| spice island hotel and resort | 51 | 9.8 | `/hotels/spice-island-hotel-resort/` | `/hotels/spice-island-hotel-resort/` | match | defend top-10 (refresh each quarter) |
| spice palace hotel | 44 | 9.2 | `/hotels/spice-palace-hotel/` | `/hotels/spice-palace-hotel/` | match | defend top-10 (refresh each quarter) |
| spice palace hotel zanzibar | 41 | 10.3 | `/hotels/spice-palace-hotel/` | `/hotels/spice-palace-hotel/` | match | optimize for page 2 -> 1 (title/FAQ/internal links) |
| oxygen paje | 32 | 10.8 | `/hotels/oxygen-paje/` | `/hotels/oxygen-paje/` | match | optimize for page 2 -> 1 (title/FAQ/internal links) |
| hakuna matata beach lodge bububu | 23 | 8.3 | `/hotels/hakuna-matata-beach-lodge/` | `/hotels/hakuna-matata-beach-lodge/` | match | defend top-10 (refresh each quarter) |
| zanzibar horse club | 22 | 9.4 | `/attractions/zanzibar-horse-riding-nungwi/` | `/attractions/zanzibar-horse-riding-nungwi/` | match | defend top-10 (refresh each quarter) |
| sansibar malaria | 21 | 74.1 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| malaria sansibar | 19 | 82.7 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| zanzibar and malaria | 15 | 78.7 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar airport transfers | 10 | 86.1 | `/blog/zanzibar-airport-transfer-guide/` | `/zanzibar-airport-transfer/` | mismatch | repoint: Google shows /blog/zanzibar-airport-transfer-guide/ -> target /zanzibar-airport-transfer/ |

## Mapping mismatches & cannibalization (26 queries, 117 impressions)

| Query | Impr. | Pos | Ranks | Should target | Status | Action |
|---|---:|---:|---|---|---|---|
| sansibar malaria | 21 | 74.1 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| malaria sansibar | 19 | 82.7 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| zanzibar and malaria | 15 | 78.7 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar airport transfers | 10 | 86.1 | `/blog/zanzibar-airport-transfer-guide/` | `/zanzibar-airport-transfer/` | mismatch | repoint: Google shows /blog/zanzibar-airport-transfer-guide/ -> target /zanzibar-airport-transfer/ |
| zanzibar malaria | 9 | 62.9 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar airport transfer | 7 | 77.2 | `/blog/zanzibar-airport-transfer-guide/` | `/zanzibar-airport-transfer/` | mismatch | repoint: Google shows /blog/zanzibar-airport-transfer-guide/ -> target /zanzibar-airport-transfer/ |
| zanzibar spice tour price | 5 | 75.7 | `/tours/` | `/tours/spice-farm/` | mismatch | repoint: Google shows /tours/ -> target /tours/spice-farm/ |
| spice farm | 4 | 25.3 | `/de/tour/spice-farm/` | `/tours/spice-farm/` | mismatch | repoint: Google shows /de/tour/spice-farm/ -> target /tours/spice-farm/ |
| spice farm zanzibar | 4 | 53.0 | `/de/tour/spice-farm/` | `/tours/spice-farm/` | mismatch | repoint: Google shows /de/tour/spice-farm/ -> target /tours/spice-farm/ |
| malaria tanzania zanzibar | 3 | 73.3 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| malaria zanzibar | 3 | 75.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| malaria in zanzibar | 2 | 89.5 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar airport taxi service | 2 | 36.0 | `/blog/zanzibar-airport-transfer-guide/` | `/zanzibar-airport-transfer/` | mismatch | repoint: Google shows /blog/zanzibar-airport-transfer-guide/ -> target /zanzibar-airport-transfer/ |
| book spice tour zanzibar | 1 | 87.0 | `/tours/` | `/tours/spice-farm/` | mismatch | repoint: Google shows /tours/ -> target /tours/spice-farm/ |
| do i need malaria tablets for zanzibar | 1 | 81.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| gesundheitsversorgung sansibar | 1 | 58.0 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| malaria a zanzibar | 1 | 88.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| malaria risk in zanzibar | 1 | 76.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| malaria tablets for zanzibar | 1 | 55.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| primäre gesundheitsversorgung sansibar | 1 | 57.0 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| sansibar malaria risiko | 1 | 30.0 | `/health-safety/` | `/de/gesundheit-sicherheit/` | mismatch | repoint: Google shows /health-safety/ -> target /de/gesundheit-sicherheit/ |
| stone town hotel zanzibar | 1 | 72.0 | `/areas/stone-town/` | `/hotels/` | mismatch | repoint: Google shows /areas/stone-town/ -> target /hotels/ |
| zanzibar e malaria | 1 | 81.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar en malaria | 1 | 60.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar malaria risk | 1 | 71.0 | `/health-safety/` | `/blog/zanzibar-malaria-health-guide-2026/` | consolidate | consolidate: hub /health-safety/ -> guide /blog/zanzibar-malaria-health-guide-2026/ (link + trim overlap) |
| zanzibar transfers from airport | 1 | 36.0 | `/blog/zanzibar-airport-transfer-guide/` | `/zanzibar-airport-transfer/` | mismatch | repoint: Google shows /blog/zanzibar-airport-transfer-guide/ -> target /zanzibar-airport-transfer/ |

## Redirects awaiting Google reprocessing (18 queries)

| Query | Impr. | Pos | Old URL in GSC | Current URL |
|---|---:|---:|---|---|
| zanzibar visa requirements | 347 | 9.1 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visa to zanzibar | 29 | 25.7 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visa zanzibar | 27 | 31.3 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| zanzibar visa | 20 | 41.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| pakllijst zanzibar | 13 | 65.4 | `/blog/zanzibar-packing-list-2025/` | `/packing-guide/` |
| visa tanzania zanzibar | 7 | 54.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visa for zanzibar | 6 | 55.7 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visa for tanzania and zanzibar | 4 | 35.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visas zanzibar | 4 | 86.8 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| do i need a visa for zanzibar | 2 | 30.5 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visum tanzania zanzibar | 2 | 58.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| zanzibar visum | 2 | 75.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| spice farms | 1 | 8.0 | `/spice-farm-cultural/` | `/tours/spice-farm/` |
| visa on arrival zanzibar | 1 | 69.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |
| visas for zanzibar | 1 | 100.0 | `/blog/zanzibar-visa-guide-2025/` | `/blog/zanzibar-visa-guide-2026/` |

## Property-name queries with no dedicated page (hub ranks)

| Query | Impr. | Pos | Hub | Policy |
|---|---:|---:|---|---|
| shaba boutique hotel | 18 | 56.5 | `/hotels/` | Tier-3 noindex — monitor; no thin page |
| opera hotel zanzibar | 16 | 46.2 | `/hotels/` | Tier-3 noindex — monitor; no thin page |
| shaba boutique hotel zanzibar | 16 | 53.5 | `/hotels/` | Tier-3 noindex — monitor; no thin page |
| unguja lodge | 8 | 56.2 | `/hotels/` | Tier-3 noindex — monitor; no thin page |

## Content gaps (pos > 30, impressions >= 8, mapping correct)

| Query | Impr. | Pos | Target | Gap |
|---|---:|---:|---|---|
| kuza cave | 32 | 60.4 | `/attractions/kuza-cave/` | low visibility — content depth + internal links; review next cycle |
| rent a car kendwa | 13 | 87.5 | `/self-drive/` | low visibility — content depth + internal links; review next cycle |
| kite center zanzibar | 11 | 58.1 | `/attractions/kite-centre-zanzibar/` | low visibility — content depth + internal links; review next cycle |
| סטון טאון זנזיבר | 11 | 79.0 | `/areas/stone-town/` | low visibility — content depth + internal links; review next cycle |
| kiting zanzibar | 9 | 51.3 | `/attractions/zanzibar-pro-kiting/` | low visibility — content depth + internal links; review next cycle |
| kitesurf kiwengwa | 8 | 98.0 | `/areas/kiwengwa/` | low visibility — content depth + internal links; review next cycle |
| zanzibar sea safaris | 8 | 56.0 | `/tours/saadani-national-park-safari/` | low visibility — content depth + internal links; review next cycle |
| zic zanzibar | 8 | 68.0 | `/blog/zanzibar-mandatory-insurance/` | low visibility — content depth + internal links; review next cycle |

## Applied in this cycle (16–17 Dec 2026)

- **Spice tour outranking sprint (17 Dec):** `/tours/spice-farm/` expanded with price/entrance-fee table, spice glossary, named-farm comparison and worth-it section; new `/blog/zanzibar-spice-tour-guide/` (farms, prices, seasons, FAQs); duplicate FAQPage removed and visible/schema parity enforced; Kidichi and Princess Salme attraction pages retitled and linked. Full plan and SERP/autocomplete evidence: `seo-research/spice-tour-outranking-plan-2026-12-17.md`.
- **Spice mapping rule:** informational spice queries now target `/blog/zanzibar-spice-tour-guide/`; price/booking/product queries stay on `/tours/spice-farm/`.
- **Malaria cannibalization resolved:** `/health-safety/` retitled to the broad health/ZIC hub and its malaria section reduced to a summary + link; `/blog/zanzibar-malaria-health-guide-2026/` is the single English malaria target.
- **German malaria cluster:** `/de/gesundheit-sicherheit/` given a visible FAQ block + `FAQPage` schema and linked from the English hub language line.
- **Self-drive delivery-area gap:** `/self-drive/` gained a delivery-areas section and FAQ covering Kendwa, Pwani Mchangani, Nungwi, Paje, Jambiani, Matemwe, Kiwengwa and Stone Town.
- **Kuza Cave cluster:** `/tours/kuza-cave-seaweed/` now links to the `/attractions/kuza-cave/` visitor guide with a descriptive anchor.
- **Internal anchors:** generic "pricing page/pricing" anchors on `/alternatives/` replaced with "Zanzibar tour prices" / "Zanzibar tour price list".
- **Review cadence:** rerun `build_keyword_map.py` on each 28-day cycle (next: 13 Jan 2027); full mapping review quarterly (next: 13 Mar 2027).


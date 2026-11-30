# SEO research inventory (2026-11-30)

Old keyword/SERP research found in `~/Downloads` and duplicate copies stashed elsewhere on this PC. Paths below were verified by `find` in this session.

## Where the duplicates live

| File | Downloads copy | Other copies on PC |
|---|---|---|
| `Keywords (2).xlsx` / `.csv` | `~/Downloads/Keywords (2).xlsx` (7,818 keyword rows) | `~/Desktop/CODERS/CODING AGENTS UNIQUE PRODUCT/SUPA APP LEADSCOUT KAZI/tourism/keywords/Keywords (2).csv`, `~/jobkijiji/zanzibar-easytrip/seo/uploads/Keywords (2).csv` |
| `ZANZIBAR KEYWORDS.xlsx` | `~/Downloads/ZANZIBAR KEYWORDS.xlsx` (25 rows: URL, est. visits, backlinks, social shares) | `.../tourism/AMAMA/ZANZIBAR KEYWORDS.xlsx`, `~/jobkijiji/zanzibar-easytrip/seo/uploads/ZANZIBAR KEYWORDS.csv` |
| `ZANZIBAR TOURS (Autosaved).xlsx` | `~/Downloads/ZANZIBAR TOURS (Autosaved).xlsx` (2,742 rows of clustered keywords) | `~/Desktop/CODERS/.../KAZI/ZANZIBAR TOURS (Autosaved).xlsx`, `~/jobkijiji/zanzibar-easytrip/seo/uploads/ZANZIBAR TOURS (Autosaved).csv` |
| `KEYWORDS TOURS.txt` | `~/Downloads/KEYWORDS TOURS.txt` (tour-operator/competitor names) | `.../tourism/KEYWORDS TOURS.txt` |
| Structured keyword data | — | `~/jobkijiji/zanzibar-pack/03_DATA/{keywords_top_by_volume,keywords_historical,keyword_clusters}.csv`; `~/zanzibar-website-research/extracted/zanzibar-pack/03_DATA/`; `~/jobkijiji/zanzibar-llm-pack/data/` |
| Already in this repo | — | `src/data/researched-keywords.json` (508–552 keywords per source), `../spiceandsail-content-pack/content/researched-keywords.json` |
| 2019 backlinks | `~/Downloads/moz-inbound-links-for-ztrans_co_tz-2019-12-30_*.csv`, `.../www_kearsleys_com-2019-12-30_*.csv` | — |
| 2020 SERPs | `~/Downloads/SERPs - 2020-11-*.csv` (19 files) + `SERPs (n).csv` | `~/jobkijiji/zanzibar-easytrip/seo/uploads/` |
| Taxi SERP research | `~/LeadScout_Project_Vault/07_DATA_EXPORTS/zanzibar_taxi_SERPs.csv` (11 ranked results for the taxi query family) | — |
| Backlink archive | `~/Downloads/moz-inbound-links-for-*.csv` | `.../tourism/ZANZIABR/b6/backlinks (n).csv` — 44 backlink CSVs in the research vault |
| GA4/GSC exports | `~/Downloads/Google_organic_search_traffic_Landing_page_+_query_string.csv`, `Traffic_acquisition_*.csv` | — |

## Transfer keyword goldmine (mined from the 2019/2024 files)

- 22 exact transfer long-tails in `Keywords (2).csv`, including `transfer zanzibar airport {paje, jambiani, nungwi, matemwe, kiwengwa, bwejuu, stone town}`, `zanzibar private airport transfers`, `hotel transfer zanzibar`, `airport transfers from zanzibar`, `airport transfers in zanzibar`, `tanzania airport transfers`, `zanzibar airport transfers reviews`, `zanzibar airport transfers tripadvisor`, `dar es salaam airport transfer to zanzibar`.
- 891 unique airport/taxi/transfer terms in `keywords_historical.csv`; the commercially relevant subset is the `how to get from zanzibar airport to {hotel, stone town, nungwi, paje, jambiani, matemwe}` and `zanzibar airport to X taxi price` families. The rest is mostly unrelated airport-authority/jobs and ZNZ abbreviations in other languages.
- `keyword_clusters.csv` already marks **Airport transfers** as P0, intent transactional, target `/transfers/`.
- `zanzibar_taxi_SERPs.csv` shows the domains competing for the taxi query family: zanzitaxi.com, taxiinzanzibar.com, thezanzibus.com/transport-options, tripadvisor.com (Taxis & Shuttles category), friendlytaxiandtours.com, getyourguide.com, reddit.com, instagram.com. These are competitor/citation targets, not sources to copy claims from.
- Live DataForSEO (2026-11-30) gives the head term `zanzibar airport transfer` 260 searches/month at low competition; old research supplies the long-tail coverage that the head-term page was missing.

## Applied 2026-11-30

- Added a link from all 14 English destination transfer pages plus the transfer-cost blog post to the exact-match `/zanzibar-airport-transfer/` page (script defaults to dry-run, writes only with `--apply`; second run is a no-op).
- Replaced the thin "Planning tools" line on the landing page with a full destination list matching the 2019 long-tails.
- Added FAQ answers for the `how to get from zanzibar airport to …` and `zanzibar airport taxi price` query families, with visible answers and matching `FAQPage` JSON-LD.
- No invented prices: every rate on these pages comes from `src/data/concierge-catalogue.json`.

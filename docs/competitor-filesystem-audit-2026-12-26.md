# Competitor filesystem audit — 2026-12-26

Scope: local competitor-related files and research data for spiceandsail.com across the repo, Desktop, Downloads, and hidden session folders. Audit only; no outreach, no external sends, no secret values printed. Counts come from scripts run in this session; document claims are cited as document claims.

## 1. Where the competitor material lives

| Location | Size / files | What it is |
|---|---|---|
| `/home/efatha/spiceandsail/seo-research/` | 326 MB total; `.venv` 312 MB (gitignored), `data/` 13 MB | 26 top-level docs/CSVs, 11 scripts, 44 data files (8 named `competitor-*` plus SEO/GSC/GA4/AI-citation data), and an `AASEO/` mirror |
| `/home/efatha/spiceandsail/seo-research/AASEO/` | 26 files, 532 KB | Mirror of root `seo-research/`: 25 files identical, 1 different |
| `/home/efatha/spiceandsail/docs/` | inventory + teardown | `competitor-research-inventory.md` (85 lines), `competitor-conversion-teardown.md` (27 lines) |
| `~/Desktop/CODERS/CODING AGENTS UNIQUE PRODUCT/SUPA APP LEADSCOUT KAZI/tourism/` | 2,234 files, 808 MB (AMAMA 631 MB) | 2019–2020 premium exports: 211 competitor CSVs plus `competitors hotels/` (15 files) |
| `~/Desktop/GOOGLE GMB APPEAL/seo/old seo data/` | 95 MB | Exact duplicate of 6 tourism-vault subfolders (hash-identical: ZANZIABR 129, content 150, Mayai 412, hotels 15, keywords 6, backlinks 4) |
| `~/Desktop/temp_seo_analysis/SPICE&SAIL COMPETITOR SEO/` | 11 files, 818,292 B | Dec 24 competitor review, matrix, PDF, DOCX, action plan, 4 table CSVs |
| `~/.gemini/antigravity-cli/brain/6a3748cb-.../scratch/spice_sail_seo/SPICE&SAIL COMPETITOR SEO/` | 11 files | Byte-identical copy of the Desktop Dec 24 folder |
| `~/Downloads/SPICE&SAIL COMPETITOR SEO/` | 10 files, 809,543 B | Same pack minus `Spice & Sail action plan and competitor review.md` |
| `~/Downloads/search/` | 3 docs + zips | Dec 4 live-site audit/top-10 competitor research (52,740 B md; 70,460 B strategy md; 7,303 B txt) |
| `~/Desktop/kuzo/Spice-Sail-Live-Site-Audit-and-Top-10-Competitor-Research.txt` | 46 lines | Truncated text extract of the Dec 4 top-10 research, not the full report |
| `~/Downloads/AI/GOOGLE GMB APPEAL/seo/` + `~/Desktop/GOOGLE GMB APPEAL/seo/` | small CSVs | 2026-12-09 `competitors-finder` and `competitor-analysis-tool` CSVs |
| `~/Downloads/competitors hotels-*.zip`, `~/Downloads/search/seo.zip` | archives | Archived copies of hotel backlink data and Dec 9 SEO/competitor CSVs |
| `~/spiceandsail-content-pack` / `.tar.gz` | — | Only `researched-keywords.json`; no core competitor dataset |

## 2. 2026 research in the repo (`seo-research/`)

- **70-operator study (2026-12-18)** — `competitor-research-70-operators-2026-12-18.md`:
  - `data/competitor-70-operators-roster-2026-12-18.csv`: 70 rows, 70 unique domains, 4 cohorts of 20/10/20/20; 61 returned HTTP 200, 6 connection errors, 1 timeout, 1 403.
  - `data/competitor-70-roster-crawl-2026-12-18.json`: all 70 domains crawled.
  - `data/competitor-traffic-estimation-2026-12-18.json`: 95 targets; top observed ETV: shadowsofafrica.com 4,056, tanzania-specialist.com 2,071, lionkingadventures.com 587, safarisolestours.com 414, easytravel.co.tz 392.
  - `data/competitor-ranking-keywords-2026-12-18.csv`: 1,343 rows, 23 domains, 2,849,100 summed volume, 620 branded rows.
  - `data/competitor-ranked-kws-zanzibar-2026-12-18.json` / `-tanzania-`: 723 + 620 items = 1,343 (matches CSV). `total_count` fields are larger (840 + 9,834); JSON items are truncated to the CSV set.
  - `data/competitor-maps-discovery-2026-12-18.json`: 578 items across 19 Google Maps queries (tours, agencies, transfers, car rental, bikes/tuktuk, Tanzania cities); `count` equals `items` length everywhere.
  - `data/competitor-content-opportunities-2026-12-18.csv`: 16 prioritised content plays (7 P0, 7 P1, 2 P2) with target word counts and competitor benchmarks.
- **2026-12-16 gap analysis** — `competitor-analysis-2026-12-16.md` (139 lines; identical in `AASEO/`). Notes competitor transfer page `/zanzibar-airport-transfers/` at 4,041 words with "From $15" in title vs Spice & Sail `/zanzibar-airport-transfer/` 1,466 words; 62 catalogue prices on `/pricing/`.
- **AI citation snapshot** — `data/ai-citations-2026-12-15.csv`: 497 citation rows, 180 domains. `spiceandsail.com` appears **0 times**. Cited local/competitor domains include zanzibarworld.com (8), zanzibaribrahimtour.com (7), hellozanzibartours.co.tz (6), myguidetanzania.com (6), zanzibarstartours.net (6), rafiki-tours.com (5), safariblue.net (3), savingtour.co.tz (2). Platforms dominate: facebook 77, tripadvisor 43, getyourguide 38, google 37, reddit 18.
- **Duplicate divergence** — `seo-research/COMPETITOR_RESEARCH_2026-12-18_GitHubCopilot.md` is 249,887 B / 4,246 lines; `AASEO/COMPETITOR_RESEARCH_2026-12-18_GitHubCopilot.md` is 30,617 B / 261 lines. Same filename, different content; keep only the newer root file or archive the AASEO copy.

## 3. 2019–2020 premium exports (tourism vault)

Measured in `.../SUPA APP LEADSCOUT KAZI/tourism/`:

| Dataset | Files | Distinct content / names |
|---|---|---|
| Ubersuggest CSVs (`ubersuggest_*`) | 42 | 28 normalized names: 24 domains + 4 topic searches (`tanzania`, `tourism`, `travel`, `zanzibar`); 40 unique md5 |
| Ahrefs-style top pages (`top_pages_for_*`) | 83 | 32 distinct domains; 42 unique md5 |
| Ahrefs-style backlinks (`backlinks*.csv`) | 56 | 36 unique exports (by md5), 35 target domains |
| Content explorer (`content_ideas_*`) | 30 | 17 unique md5 |
| Stone Town hotel matrices | 15 files in `competitors hotels/` | Semrush-style `*-backlinks_matrix.xlsx`, Expedia price grid, Moz/other exports |

- Backlink raw total: 90,384 rows including duplicate copies. Exports for big publishers (nytimes, britannica, lonelyplanet, gadventures, travelandleisure, worldnomads, travelzoo, en.wikipedia, wikitravel) are capped at 5,000 rows each, so they are partial.
- Existing `docs/competitor-research-inventory.md` says 42 Ubersuggest (39 unique names), 83 top pages (49 unique names, ~32 domains), 56 backlinks (47 unique names), 30 content explorer (16 unique names), and "609 unique non-social source URLs" for Zanzibar competitors. My re-measure gives 28 normalized Ubersuggest names, 32 top-page domains, 36 unique backlink exports, 17 unique content-explorer exports; a simple non-social filter over the 12 Zanzibar-target backlink exports yields 1,115 unique source URLs (1,147 before filtering), so 609 is a curated/re-filtered subset rather than a raw count. Treat the old doc's file/name totals as approximate.
- Historic competitor sets:
  - Zanzibar operators: colorsofzanzibar.com, zantours.com, zenithtours.com, zanzibartoursandtravel.com, easytravel.co.tz, experiencezanzibartours.com, coralsitestours.co.tz, babusafaris.com, zanzibartourism.go.tz, gallerytours.net, faceafricaadventures.com, enchantingtravels.com, ztrans.co.tz, takimsholidays.com, shadowsofafrica.com.
  - International/publishers: acacia-africa.com, africanbudgetsafaris.com, africanmeccasafaris.com, africasafari.co.uk, audleytravel.com, britannica.com, costcotravel.com, dragoman.com, en.wikipedia.org, gadventures.com, lonelyplanet.com, roadsandkingdoms.com, tauck.com, travelandleisure.com, travelzoo.com, tucantravel.com, wikitravel.org, wildfrontierstravel.com, worldnomads.com, yellowzebrasafaris.com.
  - Stone Town hotels: from the `competitors hotels/` matrices/export names: stonetownviewinn.com, lost57.com, zenjihotel.com, theislandtown.com, rumaisahotel.info, jamboguesthouse.co.tz, pyramidhotel.co.tz, kiponda.com, antoniogardenhotel.com, stonetowncafe.com, utengule.com.
- Transfer-specific competitor pages in historic top-pages exports (from inventory doc): babusafaris.com Zanzibar Airport Transfers Shuttle Car, colorsofzanzibar.com `/transfers-in-zanzibar/`, colorsofzanzibar.com `/how-to-survive-zanzibar-airport/`, zantours.com VIP airport services. No title in the 30 content-explorer exports contains transfer/taxi/airport — that query family was whitespace.
- Supplier price-list PDF in the vault (`ZANZIABR/ZANZIBAR EXCURSIONS AND SAFARI TANZANIA PROGRAMMES PRICE LIST (2).pdf`, 140,689 B) is internal/supplier cost data, not competitor pricing.

## 4. 2026 competitor domain landscape (from repo data)

- **Top-20 Zanzibar Maps-rated tours** (low organic footprint; 15 of 20 have `blog_sample_count` 0): gallerytours.net, zanzibartours.net, diddytourszanzibar.com, modyzanzibartours.com, top-guide-adventures.com, zanziphoria.com, explorezanzi.com, safezantours.com, thesullezanzibartours.co.uk, kwetumbalitour.com, gigidizanzibartours.com, sahzanzibartours.com, nurzanzibartours.com, miragezanzibartours.co.tz, zanmulatotours.co.tz, zanzibardetours.com, beachholidaytours.com, zansafaritours.co.tz, zanzibarchoumtour.com, zanzibarbesttour.com.
- **Top-10 Zanzibar mid-tier agencies (organic leaders):** colorsofzanzibar.com (ETV 75.4, 141 kw), gosmartzanzibartours.com (25.1, 267), zanzibartoursandtravel.com (24.7, 75), zantours.com (14.6, 73), zanzibarnaturetrails.com (11.9, 32), zanzibaribrahimtour.com (10.5, 39), naruzanzibar.com (9.6, 42), savingtour.co.tz (3.5, 38), hellozanzibartours.co.tz (1.5, 7), zotetours.com (0.1, 1).
- **20 transfer/taxi/car-rental operators:** friendlytaxiandtours.com, zanzibarexpresscarhire.com, zanzibarcarhire.com, zanzibarbestcarrental.com, zancars.com, olazanzibar.com, zanzibarcars.co.tz, ztrans.co.tz, zanscooterandcarhire.com, zanzibarairporttransfer.com, scootercarrental.com, bestridezanzibar.com, sufianbikescarrentalzanzibar.com, kibabucars.com, kapengaro-scooter-rent.co.tz, tuktukzanzibar.com, happybikeszanzibar.com, uniquezanzibartaxi.com, afrotaxitransferandcarrental.com, taxitripzanzibar.com.
- **20 Tanzania mainland agencies:** eddytours-safaris.com, serengetismile.com, safarisolestours.com, tanzaniasafarisourcetours.com, easytravel.co.tz, shadowsofafrica.com, africanaturaltours.com, kilingeadventures.com, burigichatosafaris.com, africantrekstravel.com, safari56.com, optimumtravel.co.tz, skylinktanzania.co.tz, kearsleys.tz, tanzania-specialist.com, lionkingadventures.com, goshenisafaris.com, masuminsafaris.com, safaristride.com, kitongatours.com.

## 5. Pricing and conversion intelligence

- **`docs/competitor-conversion-teardown.md` (2026-12-24)** — Easy Travel home shows Google 4.9 (250+), TripAdvisor 5.0 (6500+), award logos, inline hero quote form (name/email/WhatsApp/date/message), per-person fixed prices + itinerary on tour cards; AfricanMecca hides prices and sells custom quotes/awards/press. Spice & Sail strengths: published rate ranges, deposit policy, marine fees included, budget calculator, compare hub, WhatsApp-first, schema/AEO. Gaps: no header trust strip with review counts/awards, no inline hero quote form, mobile sticky contact bar unconfirmed, no dedicated Payment Methods page.
- **Dec 24 review price benchmarks** (from the saved review folder, not re-fetched today): private catamaran full day market $1,230–$2,045 vs Spice & Sail $1,400 (Menai Bay); shared Mnemba market $60–$65 pp vs $95 first offer; airport→Riu Jambo market $60 vs $40; Safari Blue $50–$65 pp; 2-day shared Nyerere $650–$754 pp vs from $750; collected Nyerere quote cluster $1,850–$2,750 for 2 adults + child vs Spice & Sail booking at $2,090. Review's own conclusion: do not compete on lowest price; compete on verified proof, written inclusions, response speed.
- **Positioning/content gaps from `competitor-research-70-operators-2026-12-18.md`** (P0/P1 examples): Pemba & Mafia guide (362w → 2,500–3,000w), Tanzania airports & flights (new, 2,500–3,000w), getting around Zanzibar (435w → 2,600–3,200w), driving permit/self-drive (new), safari cost breakdown (1,054w → 3,000–3,500w), Nungwi/Kendwa (1,473/766w → 2,400–2,800w), Paje/Jambiani/Matemwe (950/968/1,103w → 2,200–2,600w). Competitors win with long-form destination hubs, price breakdowns, logistics guides and Swahili/culture pillars.

## 6. Duplicates, archive hygiene, drift

- **Duplicate volume is high:** 95 MB `old seo data` copy; 3 copies of the Dec 24 pack; `AASEO/` mirror; backlinks 56 files→36 unique exports; top pages 83→42 unique hashes; Ubersuggest 42→40 unique hashes; content explorer 30→17 unique hashes. Keep one canonical copy and archive the rest.
- **Cloudflare `_headers` drift (re-tested today):** committed `_headers` (HEAD `2e6c69e8`, 2026-12-15) sets HSTS with `preload` and CSP with `media-src 'self'`. Live responses on root, tour page, sitemap, image, both videos and a 404 include `media-src 'self'` (earlier CSP drift is no longer present) but **never include HSTS `preload`**. Cause not verified; if preload is intended, check Cloudflare zone HSTS settings. Both Mp4s are live HTTP 200 (`video/mp4`, 1,906,847 B and 3,110,768 B, cache immutable, `accept-ranges: bytes`); `/videos/` and the mistyped `mnemba-reef-snakeling` path are 404.
- **`seo-research/.venv`** is a local 312 MB Python environment, gitignored; not part of research.

## 7. Credentials status (no values printed)

- `/home/efatha/.config/ai-keys/sandbase.env` exists (156 B, mode 600, mtime 2026-12-14 21:08), matching the date the SandBase key was pasted into chat. No evidence of rotation found. Owner must rotate the key in SandBase and update that file.
- Repo env handling is clean: `.env` and `.env.local` are mode 600; `.gitignore` excludes `.env` and `.env.*` except `.env.example`; `git ls-files` has only `.env.example`. No SandBase reference found in scanned repo/config hidden dirs (file-name scan only, no secret content printed).

## 8. Gaps and opportunities (ranked)

1. **AI citations are the clearest competitor gap:** 0 of 497 sampled AI citations name spiceandsail.com while local competitors (zanzibarworld, zanzibaribrahimtour, hellozanzibartours, zanzibarstartours, rafiki-tours, safariblue.net) are cited.
2. **Conversion parity:** add visible review/award trust strip, inline hero quote form, sticky mobile WhatsApp/Call bar, and a Payment Methods page (teardown items).
3. **Depth/refresh of 16 content opportunities**, starting with the P0 pillars (Pemba/Mafia, Tanzania airports, getting around, driving permit/self-drive, safari costs, Nungwi/Kendwa, Paje/Jambiani/Matemwe).
4. **Airport-transfer page depth** vs colorsofzanzibar.com's 4,041-word page (Spice & Sail money page 1,466 words per Dec 16 analysis).
5. **Historic link prospects** (CNN, NYT, Independent, etc.) still exist in the vault; prior check found 9 live, 2 dead, 5 bot-blocked among 16 curated URLs. Refresh each page before any use; any outreach requires the owner's explicit approval for the exact send.
6. **Data hygiene:** consolidate `AASEO/` (keep newer 4,246-line research doc), delete/archive the 95 MB duplicate `old seo data`, remove duplicate copies of the Dec 24 pack, and update the inventory counts; use 2026 DataForSEO/70-operator data for current volumes, historic 2019–2020 exports only for long-tail/link discovery.
7. **Owner confirmations:** 168 hotel pages excluded from sitemap (prior audit, not re-verified today); HSTS preload intent; SandBase key rotation.

# AGENTS.md — Project Rules (all coders must obey)

## Git Write Operations — VERIFIED FIXES AUTO-PUSH

**Verified working fixes (build passes `npm run build`, tests pass `npm test`) shall be committed and pushed to `origin/master` immediately — no explicit permission needed per fix.**

### What is permitted without approval:
- `git commit` — for verified fixes only (build + tests pass)
- `git push origin master` — for verified fixes only
- Reading files, running builds, running tests
- Editing files in the working tree (unstaged changes)
- Creating scripts, documentation, or analysis in the working tree
- `git status`, `git diff`, `git log` (read-only inspection)

### What still requires explicit approval:
- `git push --force` / `git push --force-with-lease`
- `git amend` / `git commit --amend`
- `git rebase` that rewrites history
- `git reset --hard` that discards committed work
- Any operation on remotes other than `origin` or branches other than `master`

### Verification protocol before auto-push:
1. Run `npm run build` — the **full** pipeline (generate-detail-pages → eleventy → extract-inline-assets → generate-local-responsive → add-responsive-images → normalize_img_alt → add-img-dimensions → minify-dist → check-images → validate-sitemap). Must exit 0. **Do not** substitute bare `npx eleventy` — two test gates (`img-dimensions`, CSS minification) only pass after these post-processing scripts run, so a bare eleventy build will produce false test failures.
2. Run `npm test` — must show 0 new failures (pre-existing failures documented in test output are acceptable)
3. Verify the fix in rendered HTML output (`dist/`)
4. **Remember: `git push origin master` deploys to production automatically**

### Why the change:
- Previous strict prohibition was due to a 447 MB blocked push incident
- **Cloudflare Pages is connected to GitHub: push to `master` = automatic production deploy**
- Verified fixes should not stall waiting for permission; the deploy is automatic on merge

---

## 2. Primary Core Pillar & Single Source of Truth Invariant (NON-NEGOTIABLE)

The **tourism empirical research archive and photo vault** located at:
`/home/efatha/Desktop/CODERS/CODING AGENTS UNIQUE PRODUCT/SUPA APP LEADSCOUT KAZI/tourism/`
is the **Alpha and Omega / Primary Core Pillar** for the entire `spiceandsail.com` (formerly Dhow Coast Travels) website.

### What is in the Vault (The Empirical Foundation 2019–2021):
1. **Content & SEO Intelligence:**
   - `ZANZIABR/content_ideas_for_tanzania (6)/` (Subfolders b1–b5 and b6–b10) containing 1,300+ backlink records, Moz keyword explorer datasets, UberSuggest search volumes (28,000–31,000 keywords across Acacia, African Budget Safaris, AfricanMecca, Colors of Zanzibar), and competitor top pages.
   - High-intent verified travel content models: NYT "36 Hours in Zanzibar", African Budget Safaris "African Tribes & Culture", "Top 12 Reasons to Visit Zanzibar", Helen in Wonderlust "40 Amazing Things".
   - `Factsheet stonetown.docx`, `All Articles - ARTICLES ZANZIBAR KWEYWORS.html`, `KEYWORDS TOURS.txt`.
2. **Authentic Operational Excursion & Safari Pricing:**
   - Real operator wholesale B2B price lists: `ZANZIABR/ZANZIBAR EXCURSIONS AND SAFARI TANZANIA PROGRAMMES PRICE LIST (2).pdf`.
   - On-the-ground operational cost/margin sheets: `ZANZIABR/Excursions The One.xlsx`.
   - All tour packages, excursion pricing, and duration schedules must reflect these authentic operational baselines, never hallucinated generic rates.
3. **Authentic Primary Photography & Personal Vault:**
   - `labeled-personal-photos/`: 85+ authentic on-the-ground photos from Zanzibar.
   - `AMAMA/real_farm_photos/`: Authentic agricultural, farm, and spice photos.
   - `ZANZIABR/excursions.png`: Master excursions asset.
   - Authentic personal and on-the-ground photos must ALWAYS take precedence over generic stock imagery.

---

## 3. Strict Image & Photography Invariant (ZERO HALLUCINATIONS)

Under NO circumstances may any coder substitute stock photos or make code mappings that contradict physical, geographic, or cultural reality in Zanzibar.

### Explicit Prohibitions:
- **No Geographic Mismatches:**
  - Never pair Kiwengwa Beach with an aerial private island pier (`island-pier-boat-turquoise-water.jpg`). Kiwengwa is a wide 10km eastern coast beach with sprawling resorts, not an isolated islet.
  - Never pair Pemba Island / Chake Chake with a macro photo of pineapples (`pineapples-growing-in-tropical-plantation.jpg`).
  - Never pair Nakupenda Sandbank with concrete beach stairs (`beach-stairs-people-boats-cloudy-sky.jpg`). Nakupenda is a pure sandbank in the open ocean with no stairs or cliffs.
  - Never pair subterranean Kuza Cave with mud flats / children on tidal flats (`children-walking-tidal-flats-zanzibar.jpg`).
  - Never pair Mangapwani Slave Chambers with an Anglican cathedral (`stone-town-church-palm-tree-statues.jpg`).
  - Never pair marine turtle sanctuaries (Baraka Natural Aquarium, Mnarani Marine Turtle Pond) with monkeys (`josephine-monkey-jozani-forest-zanzibar-1.jpg`).
  - Never pair Mrembo Traditional Spa with a generic restaurant patio (`zanzibar-restaurant-patio-with-palm-trees.jpg`).
- **No Destructive Semantic Renaming:**
  - AI vision models identify literal pixels (e.g. seeing "pineapples" in a field photo taken in Pemba). Never blindly rename a location-specific asset (e.g. `chake-chake-town.jpg`) to a generic object description (`pineapples-growing-in-tropical-plantation.jpg`) if that file is linked to a destination card.
- **One-Image-One-Alt Invariant:**
  - Every image rendered across the site must have an accurate, descriptive, and consistent alt text. Never allow the same image to have contradictory alt tags across different pages.
- **Valid Fallbacks Only:**
  - Never reference non-existent fallback images (e.g. `/images/excursions.png` when the file has not been copied to `public/images/`).

---

## 4. Canonical Executive Contact Details (NON-NEGOTIABLE)

- **Primary WhatsApp:** `+255 707 939 265` (business WhatsApp)
- **Primary Telephone:** `+255 672 450 934`
- **Public contact email:** use `src/data/site.json` (`site.contact.email`); do not hardcode private or personal inboxes in templates.
- **Alternative Contact Mobile:** `+255 655 830 226`
- **Location:** Zanzibar, Tanzania
- **Strict Prohibition on Fake Numbers:** Under NO circumstances should fake sequential dummy numbers (`+255770000000990`, `+255770000000910`, etc.) ever appear in data files, templates, or WhatsApp links. Hotel inquiry buttons must link to the operator's verified WhatsApp (`+255 707 939 265`) with a prefilled message.

---

## 5. Verification & Zero Speculation Invariant

- **Zero Unverified "Fix" Claims:** Never claim a bug or issue is fixed until it is verified locally via `npm run build` AND in the rendered HTML output.
- **Production Truth Invariant:** Never claim changes are live on `https://spiceandsail.com` unless verified by inspecting live HTTP headers and deploy state via Cloudflare Pages dashboard. **Push to `master` = automatic production deploy via Cloudflare Pages.** Treat every push as a potential production deploy.


---

## 6. External Service Access — Cloudflare, GSC, GA4 (ALL CODERS)

This section documents where credentials, tokens, and access methods live for the three core external services. **Do not hardcode secrets in code**; read from the documented locations.

### 6.1 Cloudflare (DNS, Pages, Workers, KV, Analytics)

| Item | Value / Location |
|------|------------------|
| **Zone ID** | `0d5fc7ee0d4ef04cd5ba675e032a22bd` (spiceandsail.com) |
| **Account** | Cloudflare dashboard → spiceandsail.com |
| **Pages Project** | `spiceandsail` (connected to GitHub `Kaicho7/spiceandsail`, branch `master`) |
| **Deploy Trigger** | Push to `origin/master` = automatic production deploy |
| **KV Namespace** | `SNS_KV` (bind in Pages → Settings → Functions → KV bindings) |
| **Wrangler Config** | `wrangler.toml` / `wrangler.jsonc` in project root (if present) |
| **API Token (for CLI/CI)** | Create in Cloudflare → My Profile → API Tokens → "Edit zone DNS", "Zone:Page", "Zone:Workers", "Account:KV" — store in CI secret `CLOUDFLARE_API_TOKEN` |
| **Zone Analytics / Web Analytics** | Script `https://analytics.ahrefs.com/analytics.js` (key in `seo.njk`); native Cloudflare Web Analytics available in dashboard |
| **Custom Cache Rules** | Dashboard → Caching → Cache Rules (overrides `_headers` for HTML/JS); current live JS shows `max-age=14400` via dashboard rule |
| **Local Dev** | `npx wrangler pages dev dist` (requires `CLOUDFLARE_API_TOKEN` or `wrangler login`) |

**Key files:**
- `_headers` → copied to `dist/_headers` by Eleventy (static asset caching, CSP, security headers)
- `wrangler.toml` (if present) for Pages Functions local dev
- `.env.example` documents required env vars for Pages Functions (KV, webhooks, email, GA, GTM)

### 6.2 Google Search Console (GSC)

| Item | Value / Location |
|------|------------------|
| **Property** | `sc-domain:spiceandsail.com` (domain property) |
| **Service Account** | `config-google-spiceandsail-gsc@steady-life-515917-r7.iam.gserviceaccount.com` |
| **Service Account Key (JSON)** | `/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json` (gitignored, local only) |
| **OAuth Scope** | `https://www.googleapis.com/auth/webmasters.readonly` |
| **Token Minting** | Use the service account key to sign a JWT (RS256) with `openssl`, exchange for access token at `https://oauth2.googleapis.com/token` |
| **Python Helper** | See `scripts/gsc_token.py` (if created) or mint inline: |
| | ```python |
| | import json, time, jwt, requests |
| | key = json.load(open('/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json')) |
| | now = int(time.time()) |
| | payload = { 'iss': key['client_email'], 'scope': 'https://www.googleapis.com/auth/webmasters.readonly', 'aud': 'https://oauth2.googleapis.com/token', 'iat': now, 'exp': now + 3600 } |
| | signed = jwt.encode(payload, key['private_key'], algorithm='RS256') |
| | tok = requests.post('https://oauth2.googleapis.com/token', data={'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion': signed}).json()['access_token'] |
| | ``` |
| **Sitemap** | `https://spiceandsail.com/sitemap.xml` (declared in `robots.txt`, resubmitted via API after each deploy) |
| **URL Inspection** | Use `urlInspection.index.inspect` with the access token; current baseline (2026-11-30): `/zanzibar-airport-transfer/` PASS, `/self-drive/` PASS |
| **Automation** | `aut_22adb1ca4001vTz5S5L1bABnMC` scheduled for 2026-12-10 recheck (positions, impressions, clicks) |

### 6.3 Google Analytics 4 (GA4)

| Item | Value / Location |
|------|------------------|
| **Measurement ID** | `G-V7XLPED9L3` (in `src/data/site.json` → `ga_measurement_id`) |
| **Property ID** | `565365055` |
| **Data Stream** | Web stream for `https://spiceandsail.com` |
| **Key Events (8)** | `whatsapp_click`, `concierge_start`, `concierge_booking_opened`, `lead_submitted`, `review_submitted`, `scroll_depth_90`, `video_play`, `file_download` |
| **Consent Gating** | GA4 script (`/js/sns-ga4-config.js`) **only loads** when `localStorage['sns-analytics-consent'] === 'granted'` (see `sns-consent.js`) |
| **GTM** | Not currently configured (`GTM_ID` placeholder in `.env.example`) |
| **BigQuery Link** | Not configured |
| **Access** | GA4 UI → Admin → Property → Data Streams → Measurement ID; or service account with `https://www.googleapis.com/auth/analytics.readonly` |

**Implementation files:**
- `src/data/site.json` — `ga_measurement_id` (single source of truth)
- `src/_includes/seo.njk` — conditionally injects `<script src="/js/sns-ga4-config.js" data-measurement-id="...">` when `analytics.measurementId` exists
- `public/js/sns-ga4-config.js` — uses `requestIdleCallback` to load `gtag`; respects consent
- `public/js/sns-consent.js` — manages `sns-analytics-consent` localStorage key, banner UI

### 6.4 Quick Access Commands (for any coder)

```bash
# Cloudflare: verify deploy status
curl -sS -I https://spiceandsail.com/ | grep -i cf-cache-status

# Cloudflare: list Pages deployments (needs CLOUDFLARE_API_TOKEN)
npx wrangler pages deployment list --project-name=spiceandsail

# GSC: mint token & inspect URL (needs service account key)
python3 -c "
import json, time, jwt, requests
key=json.load(open('/home/efatha/Downloads/steady-life-515917-r7-74d7bf342049.json'))
now=int(time.time())
p={'iss':key['client_email'],'scope':'https://www.googleapis.com/auth/webmasters.readonly','aud':'https://oauth2.googleapis.com/token','iat':now,'exp':now+3600}
t=requests.post('https://oauth2.googleapis.com/token',data={'grant_type':'urn:ietf:params:oauth:grant-type:jwt-bearer','assertion':jwt.encode(p,key['private_key'],'RS256')}).json()['access_token']
print('Access token minted successfully' if t else 'Token minting failed')
"

# GA4: verify measurement ID in built HTML
grep -o 'G-V7XLPED9L3' dist/index.html

# Full stack verify (build + test + live headers)
cd /home/efatha/spiceandsail && npm run build && npm test && curl -sS -I https://spiceandsail.com/ | head -5
```

## 7. Audit Findings — 2026-12-03 (Read-Only)

These are verified open findings from a local build/code review and read-only
checks of the live site, Search Console, GA4, and Cloudflare. Do not treat this
record as evidence that any issue has been fixed. No live forms, bookings,
payments, or service settings were changed.

**Local implementation follow-up — 2026-12-03:** the contact address and
business-hours mismatches are fixed in the working tree; the payment-link
fallback, review bounds/retention, and lead analytics event names are updated;
and the GitHub workflow now builds and tests `master`. The local build and all
167 tests pass. These changes have not been pushed or deployed. Legacy KV
records still need a separate retention migration, and remote GA4 event
settings, GSC discrepancies, Cloudflare deployment gating, and live behavior
remain unmodified/unverified.

### Application and release checks
- **Resolved locally — Contact location placeholder:** `/contact/` and localized Contact pages
  render the literal `{{ site.address.short }}` in the map/location paragraph.
  The value is stored in `src/data/translations.json`; the translation filter
  does not evaluate nested Nunjucks expressions. All seven Contact templates now
  use explicit address interpolation.
- **Resolved locally — Conflicting business hours:** `src/data/site.json` and public Contact
  pages say Mon–Sat 09:00–17:00 EAT, while
  `src/data/concierge-catalogue.json` configures 08:00–20:00. Chat replies and
  online/offline logic use the latter. The catalogue now uses the published
  Mon–Sat 09:00–17:00 EAT schedule.
- **Updated locally — Release workflow mismatch:** the prior tracked GitHub Actions workflow,
  `.github/workflows/deploy.yml`, runs on pushes to `main`, publishes to GitHub
  Pages, and does not run `npm test`. It now runs build and tests on `master`
  pushes and pull requests. Cloudflare's independent Git integration is not
  gated by this workflow; latest observed production source was `84e9d16`.
- **Resolved locally — Payment-link error path:** `src/lib/api/payment-link.js` references
  block-scoped `bookingRef` from its `catch` block. A forced local store-read
  failure reproduced `ReferenceError: bookingRef is not defined`; a regression
  test now verifies the fallback response.
- **Updated locally — Review input bounds:** `src/lib/api/reviews.js` now limits
  payload/field sizes, validates ratings, contacts, and service slugs, avoids
  storing phone numbers, and stores reviews individually. New lead, payment,
  and review records expire after three years; review/payment deduplication
  records expire after 90 days. Records written before these TTLs existed still
  need a one-time migration.
- The previous build/test baseline was 159/162. The Lighthouse expectations
  now match the current configuration; the local ignored `BUILD_TOKEN` artifact
  was removed and must never be committed. Current build and test results are
  recorded in the implementation follow-up above.

### SEO and Search Console
- A rendered-page inventory found 385 HTML pages with titles, descriptions,
  canonicals, language attributes, one H1, and image alt attributes; no title
  duplicates or title/description length violations were found.
- Sitemap is fetched by GSC with zero errors/warnings and 184 submitted URLs.
  GSC reports 0 indexed in the sitemap summary, while all six sampled priority
  URL inspections passed and were “Submitted and indexed.” Recheck this
  discrepancy in GSC after processing updates; do not infer deindexing from the
  summary alone.
- GSC URL inspection passed for `/`, `/tours/`, `/transfers/`,
  `/zanzibar-airport-transfer/`, `/hotels/`, and `/health-safety/`. The legacy
  `/tours/mikumi-nyerere-day-safari/` path redirects to the indexed
  `/safaris/mikumi-day-trip/` canonical.
- GSC performance, 2026-09-01 through 2026-11-30: 16 clicks, 1,609
  impressions, 0.99% CTR, average position 32.4. The preceding 90-day query
  returned no rows. The local `_gsc_last3months.json` snapshot (2026-12-02)
  reports 1 click/800 impressions and is not the current source of truth.

### GA4, Cloudflare, and credential handling
- GA4 read-only report, 2026-11-05 through 2026-12-02: 50 sessions, 29 users,
  47 engaged sessions, and 299 key events; the preceding 28-day report returned
  no rows. `fare_calculator_open` recorded 73 key events despite not appearing
  in the documented key-event list. Both contact and concierge forms now emit
  the documented `lead_submitted` event with a `lead_source` parameter. Remote
  GA4 key-event settings have not been changed.
- Cloudflare read-only access confirmed 25 production deployments; the latest
  observed deployment was from `master` at `84e9d16`. Live responses returned
  HTTP 200 through Cloudflare and included HSTS, CSP, `nosniff`, frame
  protection, and Permissions Policy headers.
- The documented GSC service-account key and local `.env.local` were both
  observed with mode `664`; `.env.local` contains a `STAFF_PASSCODE` variable.
  Both files are now restricted to owner-only mode `600`. Do not print or paste
  credential values.
- The GSC token example above must only report success/failure; never print any
  portion of an access token.

### Status update — 2026-12-15 (read-only audit)
- `audit/FULL-AUDIT-2026-12-14.md` is the latest full audit: build 459 pages /
  exit 0, tests 219/219, live headers/redirects/robots/sitemap/hreflang/schema/
  OG verified, GSC 54 clicks / 5,240 impressions (90 d). Older audit reports
  (11-22 → 12-02) are archived in `audit/archive/`.
- **Canonical hours** (source of truth `src/data/site.json`): Monday–Sunday
  06:00–23:00 EAT. The "Mon–Sat 09:00–17:00" note in the 2026-12-03 record
  above is superseded.
- The Netlify-era job files in `~/Downloads` (`ANTIGRAVITY_JOB*.md`,
  `agy_hotel_photos_job*.md`) are **superseded** — the site deploys on
  Cloudflare Pages; do not execute them.
- Verified working-tree changes from 2026-12-14 (dark-mode contrast, travel-guide
  dorm pricing, hotels filter bar, Mnemba videos + posters) ship in the
  2026-12-15 commit together with the audit and doc updates.


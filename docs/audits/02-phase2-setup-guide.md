# Phase 2 Setup Guide — GSC Metadata Refresh (2A) + CRM/WhatsApp Pipeline (2B)

**Date:** 2026-12-26
**Scope:** `spiceandsail.com` (Cloudflare Pages, Eleventy static build, Pages Functions)
**Related docs:**
- `docs/audits/02-crm-whatsapp-pipeline.md` — pipeline design and canonical fields
- `docs/audits/03-gsc-ga4-bing-cloudflare-checklist.md` — GSC, Bing, GA4 and Cloudflare checklist
- `docs/whatsapp-cloud-setup.md` — WhatsApp Business Cloud webhook setup
- `.env.example` — all environment variables and defaults

---

## Prerequisites

- Repo checked out on `master`; Node 20+ available; dependencies installed (`npm ci`).
- Cloudflare Pages project access (`spiceandsail.com`) and `wrangler` authenticated (`npx wrangler whoami`).
- Google Search Console access for `sc-domain:spiceandsail.com` (service account or owner account).
- Owner approval before enabling live CRM/WhatsApp keys or sending any real test lead through the pipeline.

---

## Phase 2A — GSC Metadata Refresh + Measurement Setup

### 1. What shipped in code

Based on `_gsc_last3months.json` (queries/pages with ≥ 40 impressions and CTR < 2%), titles, meta descriptions, H1s and supporting H2s were rewritten to put the searched phrase and price range first.

**English tour pages (11):**
`/tours/stone-town-walking-tour/`, `/tours/spice-farm/`, `/tours/jozani-forest/`, `/tours/safari-blue/`, `/tours/serengeti-3day-flyin/`, `/tours/chumbe-island/`, `/tours/kuza-cave-seaweed/`, `/tours/mikumi-nyerere-day-safari/`, `/tours/mnemba-snorkeling/`, `/tours/nakupenda-sandbank/`, `/tours/village-community-tour/`.

**Localized tour pages (15 = 5 locales × 3 tours):**
`de/`, `fr/`, `it/`, `es/`, `nl/` × `/tour/mnemba-snorkeling/`, `/tour/safari-blue/`, `/tour/spice-farm/`.

**Localized homepages (7):**
`/de/`, `/fr/`, `/it/`, `/es/`, `/nl/`, `/pl/`, `/ar/` (DE and AR H1s also updated).

Also in this commit: the `/tours/` comparison table remains in its own full-width `#quick-answer` section above `.tour-grid` (`src/pages/tours.njk`).

Rules for future edits:
- Rendered `<title>` must stay ≤ 60 characters on indexable pages (the `seoTitle` filter clamps at 60 while preserving the brand suffix), and meta descriptions are clamped to 158 escaped characters by `seoDesc`.
- Do not add a duplicate `| Spice and Sail` suffix in frontmatter — `src/_includes/seo.njk` appends it automatically unless the title already contains the brand.
- Keep price ranges and inclusions aligned with `src/data/concierge-catalogue.json`.

### 2. Build and test checks

```bash
cd /home/efatha/spiceandsail
npm run build
npm test
```

Both must exit 0. The build regenerates `dist/` and the sitemap; `tests/audit-fix-regressions.test.js` fails if any indexable rendered title exceeds 60 characters.

Spot-check rendered tags after a build:

```bash
grep -o '<title>[^<]*</title>' dist/tours/spice-farm/index.html
grep -o '<meta name="description" content="[^"]*"' dist/tours/spice-farm/index.html
grep -o '<h1[^>]*>[^<]*' dist/de/tour/spice-farm/index.html
grep -o '<title>[^<]*</title>' dist/de/index.html
```

### 3. Google Search Console (GSC)

1. Confirm the domain property `sc-domain:spiceandsail.com` is verified and the service account has access.
2. Submit the sitemap: **Indexing → Sitemaps** → `https://spiceandsail.com/sitemap.xml` → **Submit**.
3. After deploy, run **URL Inspection** on every changed URL from §1 and click **Request indexing** (batch by priority: EN tours first, then locale tours/homepages).
4. Verify the live sitemap is valid XML and returns HTTP 200:
   ```bash
   curl -sS -o /tmp/opencode/sitemap-check.xml -w '%{http_code}\n' https://spiceandsail.com/sitemap.xml
   python3 -c "import xml.dom.minidom; xml.dom.minidom.parse('/tmp/opencode/sitemap-check.xml'); print('sitemap XML valid')"
   ```
5. Re-export GSC data after 2–4 weeks and compare CTR/position for the targeted URLs against `_gsc_last3months.json`. Keep only changes that improve or hold position; revert any title that loses impressions.

Ongoing tracking checklist (GA4 event names, Bing Webmaster Tools, Cloudflare edge-cache rules for HTML/API and client-side language/currency switching) is in `docs/audits/03-gsc-ga4-bing-cloudflare-checklist.md`.

### 4. GA4 / first-party telemetry check

1. Confirm the GA4 ID in the built page: `grep -o 'G-V7XLPED9L3' dist/index.html`.
2. Confirm event names remain allowlisted and enriched with `language`, `currency`, and `item_name`: `whatsapp_click`, `fast_quote_submit`, `concierge_start`, `fare_calculator_open`, `file_download`.
3. Regression tests to keep green:
   `node --test tests/tracking-hooks-enrichment.test.js tests/tracking-geo-telemetry.test.js tests/dec24-review-fixes.test.js`.

---

## Phase 2B — Free CRM + WhatsApp Lead Pipeline Setup

Every `POST /api/lead` is still saved to Cloudflare KV (`SNS_KV`) first. After the save, `src/lib/api/crm-pipeline.js` runs best-effort:

1. **CRM push** — HubSpot Free CRM when `HUBSPOT_API_KEY` is set; falls back to Brevo Free (`POST https://api.brevo.com/v3/contacts`) when HubSpot is absent or fails and `BREVO_API_KEY` is set.
2. **WhatsApp Cloud API** — only when both `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set:
   - desk alert template (`WHATSAPP_TEMPLATE_LEAD`, default `spice-sail-lead-alert`) to `BUSINESS_WHATSAPP` (default `255707939265`);
   - guest welcome template (`WHATSAPP_TEMPLATE_WELCOME`, default `spice-sail-welcome`) to the lead's WhatsApp number.
3. **Fallback** — when no CRM/WhatsApp keys are configured, no external API call is made; the API response still returns `reply_link` as a pre-filled `https://wa.me/255707939265?text=...` URL and `crm_status: "unconfigured"`.

### 1. Required Cloudflare bindings and environment variables

Set these in **Cloudflare Pages → Settings → Functions / Environment Variables** (production and preview as appropriate):

| Variable | Required | Purpose / default |
|---|---|---|
| `SNS_KV` | yes (binding) | KV namespace binding used to store leads; without it `/api/lead` returns 503 |
| `HUBSPOT_API_KEY` | one CRM key | HubSpot private-app/service-key token, sent as `Authorization: Bearer ...` |
| `CRM_PROVIDER` / `CRM_API_KEY` | optional legacy fallback | When `CRM_PROVIDER=hubspot`, `CRM_API_KEY` is used as the HubSpot token if `HUBSPOT_API_KEY` is empty |
| `BREVO_API_KEY` | fallback CRM | Brevo API key, used only if HubSpot is not configured or fails |
| `WHATSAPP_ACCESS_TOKEN` | for live WhatsApp | Meta Cloud API token; leave unset for wa.me-only mode |
| `WHATSAPP_PHONE_NUMBER_ID` | for live WhatsApp | Meta phone number ID used in `/{id}/messages` |
| `WHATSAPP_TEMPLATE_LEAD` | optional | Desk alert template name (default `spice-sail-lead-alert`) |
| `WHATSAPP_TEMPLATE_WELCOME` | optional | Guest welcome template name (default `spice-sail-welcome`) |
| `WHATSAPP_GRAPH_VERSION` | optional | Graph API version (default `v21.0`, read per request) |
| `BUSINESS_WHATSAPP` | optional | Desk number in digits-only E.164 (default `255707939265`) |

Existing webhook vars (`WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `STAFF_APPROVER_WHATSAPP`) remain as documented in `docs/whatsapp-cloud-setup.md`; they belong to the inbound webhook, not this outbound lead pipeline.

Exact provisioning commands (run by the owner, never commit real values):

```bash
npx wrangler pages secret put HUBSPOT_API_KEY
npx wrangler pages secret put BREVO_API_KEY
npx wrangler pages secret put WHATSAPP_ACCESS_TOKEN
npx wrangler pages secret put WHATSAPP_PHONE_NUMBER_ID
```

Plain-text vars (`WHATSAPP_TEMPLATE_LEAD`, `WHATSAPP_TEMPLATE_WELCOME`, `WHATSAPP_GRAPH_VERSION`, `BUSINESS_WHATSAPP`) can be set in the Cloudflare Pages dashboard or via `wrangler pages secret put` if preferred. Confirm the variables are present in the dashboard Environment Variables (never print secret values in logs).

### 2. HubSpot Free CRM (primary)

1. Create a HubSpot account. Create a private app under **Settings → Integrations → Private Apps** with scopes to read/write contacts and contact properties (`crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.schemas.contacts.read`, `crm.schemas.contacts.write`).
2. Copy the token into `HUBSPOT_API_KEY` (Cloudflare secret).
3. Create the 8 canonical single-line-text contact properties. The pipeline attempts auto-creation via the HubSpot CRM v3 properties API (`POST /crm/v3/properties/contacts`, which needs the `crm.schemas.contacts.write` scope), but manual creation is the reliable path. Internal names must be exactly:
   - `arrival_date`
   - `flight_number`
   - `pickup_zone`
   - `dropoff_zone`
   - `pax_count`
   - `language`
   - `currency`
   - `service_interest`
4. Lead values are mapped from legacy form names (`date` → `arrival_date`, `travellers` → `pax_count`, `services` → `service_interest`) by `collectCrmFields()` and `normalizeLeadBody()`.

### 3. Brevo Free (fallback)

1. Create a Brevo account and API key → `BREVO_API_KEY`.
2. Create the equivalent contact attributes in Brevo if you intend to use it as the active CRM.
3. Brevo is attempted only when HubSpot is not configured or the HubSpot push throws; check the returned `crm_status` to see which provider accepted the lead (`sent` for either provider, `failed` if both fail).

### 4. WhatsApp Business Cloud templates

1. In Meta **WhatsApp Manager → Message Templates**, create two **Utility** templates with the names from your env vars (defaults below):
   - `spice-sail-lead-alert` (desk alert)
   - `spice-sail-welcome` (guest welcome)
2. Body of each template must contain a single variable, exactly `{{1}}`. The code sends the full built message as one body parameter:
   ```json
   {
     "messaging_product": "whatsapp",
     "to": "255707939265",
     "type": "template",
     "template": {
       "name": "spice-sail-lead-alert",
       "language": { "code": "en_US" },
       "components": [
         { "type": "body", "parameters": [{ "type": "text", "text": "<full message>" }] }
       ]
     }
   }
   ```
3. Create/approve language variants for the locales the site serves: `en_US` (English), `fr`, `it`, `de`, `pl`, `ar`, `ru`, `es`, `nl`. The pipeline selects the template language from the lead's `language` field and falls back to `en_US` for unknown values.
4. Configure your production number/token in `docs/whatsapp-cloud-setup.md`; ensure the phone number ID matches `WHATSAPP_PHONE_NUMBER_ID` and the token has `whatsapp_business_messaging`.

### 5. Verification

Local automated checks (no live keys needed):

```bash
node --test tests/phase2-crm-pipeline.test.js tests/cf-bridge.test.js
```

`tests/cf-bridge.test.js` covers:
- unset CRM/WhatsApp vars → zero outbound fetch calls, `crm_status: "unconfigured"`, `reply_link` starts with `https://wa.me/255707939265?text=`;
- keys supplied through Cloudflare `context.env` → HubSpot contact created with the bearer token and canonical fields; two WhatsApp template messages sent using the configured Graph version (`WHATSAPP_GRAPH_VERSION`), phone number ID and template names, with Meta Cloud API payload shape and `en_US` language code.

Post-deploy smoke test (owner action; sends real messages/creates a CRM contact):
1. Submit a test enquiry from the site using an owner-controlled WhatsApp number/email.
2. Confirm `/api/lead` returns HTTP 201 with `reference`, `crm_status: "sent"`, and `reply_link`.
3. Confirm HubSpot contact exists with all 8 custom fields populated.
4. Confirm the desk number receives the alert template and the guest number receives the welcome template.
5. Temporarily unset `HUBSPOT_API_KEY`, `BREVO_API_KEY`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (preview deployment or after owner approval) and confirm the response stays 201 with `crm_status: "unconfigured"` and a `wa.me` reply link. Removing keys is the rollback path; no code change is required.

### 6. Operational notes

- CRM/WhatsApp failures are best-effort and never block the lead save; inspect `crm_status` in the response and Cloudflare Function logs (`console.error('function error', ...)`).
- `WHATSAPP_GRAPH_VERSION` must be read per request because Cloudflare only injects `context.env` after the module is loaded. The adapter copies string env values into `process.env` at request time (`src/lib/cf/adapter.js`), and `crm-pipeline.js` reads every variable at call time.
- Do not put secrets in `src/`, tests, docs, or commit messages. `.env.example` holds placeholders only.
- No bulk or external outreach emails are sent by this pipeline; it only sends the transactional desk/guest messages above for submitted leads, subject to the owner's approval rule in `AGENTS.md`.

# Phase 2: Free CRM + Lead Capture Pipeline

**Audit Date:** 2026-12-25
**Scope:** `/api/lead` submissions (Cloudflare Pages Function chain: `functions/api/lead.js` → `src/lib/api/lead.js`)
**Objective:** route every saved lead into a free CRM (HubSpot Free CRM, Brevo Free fallback) with the custom fields `arrival_date`, `flight_number`, `pickup_zone`, `dropoff_zone`, `pax_count`, `language`, `currency`, `service_interest`, trigger a WhatsApp Business Cloud API message to the Mbuzini desk (+255 707 939 265), send the guest an instant language-matched welcome reply with the published rates, and fall back to a pre-filled `wa.me` redirect when the CRM/WhatsApp API keys are not configured.

---

## 1. How leads are submitted today

| Entry point | File(s) | Submission |
|---|---|---|
| "Get a fast quote" form (homepage hero) | `src/pages/index.njk`, `public/js/sns-quote.js` | JS submit → `POST /api/lead` (JSON) with `name`, `whatsapp`, `date`, `travellers`, `services`, `consent_contact`, `notes`; then a `wa.me` hand-off with the returned reference |
| Concierge widget | `public/js/concierge.js` | JS submit → `POST /api/lead` with the widget allowlisted fields |
| Free Zanzibar Google Map form | `src/pages/guides/free-zanzibar-map.njk` | Native form POST to `/api/lead` (`application/x-www-form-urlencoded`) with `name`, `email`, `phone`, `interests=Free Zanzibar Google Map download`, `message`, `consent_contact` |
| Airport transfer form | `public/js/main.js` (znz airport transfer form) | JS submit → `POST /api/lead` with `name`, `whatsapp`/`email`, `date`, `travellers`, `services`, `notes` |
| Transfer calculator | `src/pages/js/transfer-calculator.js.njk` | No `/api/lead` submission: fare lookups go to `POST /api/quote`; the WhatsApp button builds a pre-filled `wa.me` link client-side |

All of the above POST to `/api/lead`, which is served by the Pages Function `functions/api/lead.js` and handled by the platform-neutral module `src/lib/api/lead.js` (KV-backed save, validation, idempotency, then best-effort alerts). The Phase 2 pipeline is added on top of that flow: the lead is still saved first, then the CRM + WhatsApp steps run best-effort.

## 2. Canonical CRM fields

The CRM custom fields (exact property names) are:

`arrival_date`, `flight_number`, `pickup_zone`, `dropoff_zone`, `pax_count`, `language`, `currency`, `service_interest`

Mapping (client may send the canonical names; the server also derives them from the legacy names):

| Canonical field | Source |
|---|---|
| `arrival_date` | `arrival_date` (or legacy `date`) |
| `flight_number` | `flight_number` (transfer calculator flight, when a lead carries it) |
| `pickup_zone` | `pickup_zone` (or parsed from notes `Pickup / hotel: …`) |
| `dropoff_zone` | `dropoff_zone` |
| `pax_count` | `pax_count` (or legacy `travellers`) |
| `language` | `language` (default `en`) |
| `currency` | `currency` (default `USD`) |
| `service_interest` | `service_interest` (or legacy `services`) |

Client changes in this phase:

- `public/js/sns-quote.js` — the quote form payload now also sends `arrival_date`, `pax_count`, `service_interest`, `language`, `currency`.
- `public/js/concierge.js` — `buildLeadPayload()` now also sends `arrival_date`, `pax_count`, `service_interest`, `language`, `currency`.
- `public/js/main.js` (airport transfer form) — the lead payload now also sends `arrival_date`, `pax_count`, `service_interest`, `language`, `currency`.
- `public/js/sns-quote.js` conversion events (`fast_quote_submit`, `lead_submitted`, `quote_requested`) now carry `language` and `currency` alongside `item_name`.

## 3. Pipeline implementation

New module: `src/lib/api/crm-pipeline.js` (invoked from `src/lib/api/lead.js` after the lead save).

1. **Collect CRM fields** — `collectCrmFields(lead)` maps the saved lead onto the canonical custom fields (see table above).
2. **CRM push** — HubSpot Free CRM first:
   - Auth: `Authorization: Bearer $HUBSPOT_API_KEY`
   - Base: `https://api.hubapi.com`
   - Create contact: `POST /crm/v3/objects/contacts` with `properties` (email/firstname/phone from the lead contact info plus the custom fields).
   - Best-effort: the custom properties are created via the HubSpot properties API if missing.
   - If HubSpot keys are absent but `BREVO_API_KEY` is set, Brevo Free (`POST https://api.brevo.com/v3/contacts`) is used instead.
3. **WhatsApp Business Cloud API** (only when `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set):
   - Desk alert to the Mbuzini desk (+255 707 939 265): template message built from `buildDeskAlert(lead)` (name, contact, summary lines), language from the lead `language`.
   - Guest welcome: template message built from `buildGuestWelcome(lead)` — greeting in the guest's language, the enquiry summary, and the note that the published rate is confirmed within 2 hours.
   - Template names are configurable via `WHATSAPP_TEMPLATE_LEAD` (default `spice-sail-lead-alert`) and `WHATSAPP_TEMPLATE_WELCOME` (default `spice-sail-welcome`).
4. **Fallback** — when no CRM/WhatsApp API keys are configured, everything external is skipped; the response still returns the `reply_link`, a pre-filled `wa.me` redirect (see `buildReplyLink` and `buildWaMeUrl`).

The lead record gains `crm_status` (`sent`, `failed`, `unconfigured`, `error`); the API response includes `crm_status`.

## 4. Environment variables

See `.env.example` (Cloudflare Pages → Settings → Environment Variables):

| Variable | Purpose |
|---|---|
| `HUBSPOT_API_KEY` | HubSpot Free CRM API token (Bearer) |
| `BREVO_API_KEY` | Brevo Free API key (CRM fallback) |
| `WHATSAPP_ACCESS_TOKEN` | WhatsApp Business Cloud API token |
| `WHATSAPP_PHONE_NUMBER_ID` | WhatsApp Business phone number ID |
| `WHATSAPP_TEMPLATE_LEAD` | Desk alert template name (default `spice-sail-lead-alert`) |
| `WHATSAPP_TEMPLATE_WELCOME` | Guest welcome template name (default `spice-sail-welcome`) |
| `WHATSAPP_GRAPH_VERSION` | Graph API version (default `v21.0`) |
| `BUSINESS_WHATSAPP` | Desk number, digits only (default `255707939265`) |

## 5. Setup (one-time)

1. HubSpot: create a Free CRM account, then Settings → Integrations → API key (or OAuth token) → set `HUBSPOT_API_KEY`. Create the custom properties listed above (the function also tries to create them automatically via the properties API).
2. WhatsApp Cloud API: follow `docs/whatsapp-cloud-setup.md` to set `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`; create the two templates (`spice-sail-lead-alert`, `spice-sail-welcome`) in Meta (or set `WHATSAPP_TEMPLATE_LEAD` / `WHATSAPP_TEMPLATE_WELCOME`).
3. Deploy; leads are stored as before and additionally pushed to the CRM and WhatsApp.

## 6. Notes

- Event naming in the GA4 telemetry uses the existing site-wide names: `whatsapp_click`, `fast_quote_submit`, `concierge_start`, `fare_calculator_open`, `file_download`. (`fare_calculator_use` / `free_map_download` from the original phase brief do not exist in this codebase; see `docs/audits/03-gsc-ga4-bing-cloudflare-checklist.md`.)

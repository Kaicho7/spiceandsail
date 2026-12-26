# WhatsApp Gateway + Cloud Hosting Guide

**Date:** 2026-12-26
**Scope:** `spiceandsail.com` (Eleventy static site + Cloudflare Pages Functions, KV `SNS_KV`, HubSpot Free CRM)
**Related docs:** `docs/audits/02-crm-whatsapp-pipeline.md`, `docs/audits/02-phase2-setup-guide.md`, `docs/whatsapp-cloud-setup.md`

---

## 0. Current stack (verified in this repo and production)

- **Website + API host:** Cloudflare Pages project `spiceandsail`, built from `master`; Pages Functions under `functions/api/*` run `src/lib/api/*`. No Next.js, no VPS today. Live sitemap has 381 URLs.
- **Lead capture:** `POST /api/lead` saves to `SNS_KV`, pushes to HubSpot Free CRM, sends Resend email alerts, then returns a `wa.me` reply link.
- **CRM:** HubSpot Free (portal `150063161`) with the 8 canonical contact properties created and verified (`arrival_date`, `flight_number`, `pickup_zone`, `dropoff_zone`, `pax_count`, `language`, `currency`, `service_interest`).
- **Outbound WhatsApp code already exists:** `src/lib/api/crm-pipeline.js` sends Meta Cloud API **template** messages for the desk alert and guest welcome when `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` are set. Otherwise it skips WhatsApp and returns a pre-filled `https://wa.me/...` link.
- **Inbound WhatsApp code already exists:** `src/lib/api/whatsapp-webhook.js` handles Meta's GET verify challenge, POST HMAC check, concierge replies, and staff `Approve / Check / Decline` buttons. See `docs/whatsapp-cloud-setup.md`.
- **Production secrets today (names only):** `ALERT_EMAIL`, `CRM_API_KEY`, `CRM_PROVIDER`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `HUBSPOT_API_KEY`, `RESEND_API_KEY`, `STAFF_PASSCODE`, `TURNSTILE_SECRET_KEY`. WhatsApp Cloud credentials are **not** set yet.
- **Live test 2026-12-26 (reference `SP-2026-155751`):** production `POST /api/lead` returned HTTP 201 with `crm_status: "sent"`; KV record shows `crm_status: "sent"` and `alert_status: "sent"`; HubSpot contact `963720126694` was created with all canonical fields and then deleted; `reply_link` was a `wa.me` URL because WhatsApp is unconfigured.

**Phone numbers currently used in the code:**
- Public `wa.me` / business number: `+255 707 939 265`.
- Staff approval recipients (`STAFF_APPROVER_WHATSAPP` example): `255672450934,255655830226`.

---

## 1. Recommendation in one paragraph

For Spice & Sail, **Direct Meta WhatsApp Cloud API is the best default**: the code is already written, Cloudflare Pages hosting stays free, HubSpot is already wired, there is no monthly gateway fee, and the only cost is Meta's per-delivered-template-message fee (roughly $0.004 for a Tanzanian desk alert, plus the guest's country rate — see §2). Keep staff on the WhatsApp Business app on `+255 672 450 934` and make `+255 707 939 265` the dedicated API number. **Only if Mbuzini staff must keep replying from the WhatsApp Business app on the same guest-facing number (`+255 707 939 265`), use WAHA self-hosted** on a free Oracle Cloud Always Free VM or existing always-on hardware; it is free software with $0 per-message fees, keeps the phone app working as a linked device, and needs a small WAHA adapter in this repo plus uptime monitoring. Avoid Evolution API unless you need its n8n/Chatwoot/Typebot integrations (it needs PostgreSQL/MySQL + Redis and license activation), and avoid Twilio/SaaS gateways unless you want to pay a per-message markup or monthly subscription on top of Meta.

---

## 2. Option comparison (official vs self-hosted vs BSP)

| Option | Monthly platform cost | Per-message cost | Extra host needed? | Keep phone app on same number? | Official Meta? | Code work in this repo |
|---|---|---|---|---|---|---|
| **Direct Meta Cloud API** (already implemented) | **$0** | Meta list rates only; desk alert to TZ ≈ $0.004 | No — Cloudflare Pages Functions | No on the API number by default (keep app on the second number; Meta Coexistence eligibility must be checked in your WABA) | Yes | None for outbound; templates + secrets + webhook config |
| **WAHA self-hosted** (free software since 2026.6.1) | Software **$0** (+ optional $5/mo community support); host $0 on Oracle Always Free, or ~$4–$6/mo VPS | **$0** (WhatsApp Web linked-device traffic) | Yes — always-on Docker VM | **Yes** — companion device linked by QR; phone app stays active | No (unofficial WhatsApp Web) | Small WAHA provider adapter + webhook payload mapping; ops/monitoring |
| **Evolution API self-hosted** | Software free under Apache 2.0 + brand terms; v2.4.0+ requires license activation; host + DB/Redis | $0 (Baileys mode) | Yes — VM + PostgreSQL/MySQL + Redis | Yes | No (Baileys mode; it also supports official Cloud API) | Larger: new API integration, DB/Redis, webhook mapping |
| **Twilio WhatsApp (official BSP)** | $0 platform fee (message-based) | Meta pass-through fee **+ $0.005 per message** (inbound and outbound) | No | No on the API number | Yes | New Twilio send/receive adapter |
| **Paid no-code/SaaS gateways** (WaSenderAPI, 2Chat, AiSensy, 360dialog, etc.) | Subscription per month (prices from your pasted research; not independently verified here) | Varies; unofficial QR or Meta fees | No | Depends on product | Some yes, some no | New provider integration and lock-in |

**Meta per-delivered-message utility rates** (USD, from Twilio's published pass-through CSV, current as of Sept 2026; direct Meta billing uses the same Meta portion without Twilio's $0.005 fee):

| Recipient country | Utility template |
|---|---|
| Tanzania / Kenya (Rest of Africa) | $0.0040 |
| Germany | $0.0550 |
| United Kingdom | $0.0220 |
| France / Italy | $0.0300 |
| Netherlands | $0.0500 |
| Poland | $0.0122 |
| Spain | $0.0200 |
| United States | $0.0034 |

Each lead sends **two** utility templates: one desk alert to Tanzania ($0.004) and one guest welcome to the guest's country. Examples of Meta cost per lead:
- Guest in Tanzania/Kenya: **$0.008** total
- Guest in Germany: **$0.059** total
- Guest in the UK: **$0.026** total
- Guest in France/Italy: **$0.034** total

So 100 leads/month is roughly **$0.80 to $5.90** in Meta fees depending on guest countries. Twilio would add **$1.00** (200 outbound messages × $0.005) plus $0.005 per inbound reply on top. Meta rates change quarterly, and from 1 Oct 2026 Meta charges for service (non-template) messages after the first 1,000 free service messages per business phone number per month.

---

## 3. Free hosting options first

| Host | Free allowance | Good for | Watch-outs |
|---|---|---|---|
| **Cloudflare Pages + Functions + KV** (current) | Free plan covers the static site, `/api/*` Functions, and the `SNS_KV` namespace as used today | Website + Direct Meta Cloud API (no new host) | Cannot run WAHA/Evolution Docker containers; Pages Functions are short-lived and not always-on daemons |
| **Oracle Cloud Always Free** | Up to **2 × `VM.Standard.E2.1.Micro`** (AMD) **or** Ampere A1 allowance of **1,500 OCPU-hours + 9,000 GB-hours per month** (= 2 OCPU / 12 GB running 24/7) per tenancy; **200 GB** block volume total; home region only | Best free VM for WAHA or Evolution API | Card verification required; "out of host capacity" can block A1 creation in some regions; you own updates/backups/monitoring |
| **Google Cloud Free Tier** | 1 × `e2-micro` (1 vCPU / 1 GB) per month in `us-west1`, `us-central1`, or `us-east1`; 30 GB standard disk; **1 GB outbound data transfer** per month from North America | Low-volume text-only WAHA (`NOWEB` engine) if Oracle capacity is unavailable | 1 GB/month egress is tight (dashboards, media, QR, API calls all count); US-only regions add latency; 1 GB RAM is minimal |
| **Existing office PC / Raspberry Pi** | $0 incremental | WAHA if you already have always-on hardware with UPS/fibre | Zanzibar power/internet interruptions; no static IP needed if you use Cloudflare Tunnel, but you must maintain backups and updates |
| **Free PaaS tiers that sleep or have ephemeral disks** (Render/Railway/Koyeb-style) | Limited | Not recommended for WhatsApp sessions | WhatsApp linked-device session and QR auth need persistent disk and an always-running process; sleep/restart loses the session |

**Cheapest stable paid VPS** (only if free options fail):
- **DigitalOcean:** $4/mo (512 MiB / 1 vCPU / 10 GiB) or **$6/mo** (1 GiB / 1 vCPU / 25 GiB) — 1 GiB recommended for WAHA/Evolution.
- **Hetzner Cloud:** `CX23` 2 vCPU / 4 GB / 40 GB from **€5.99/month excl. VAT** (official page, Dec 2026; check IPv4/VAT add-ons).

Keep the website on Cloudflare Pages; do not move it for this. The only reason to rent a VPS is to run WAHA or Evolution.

---

## 4. Path A — Direct Meta WhatsApp Cloud API (recommended, free platform, official)

This is the cheapest stable path and requires no new server. Full webhook details are in `docs/whatsapp-cloud-setup.md`.

1. **Create the Meta app:** developers.facebook.com → Create App → Business → add the **WhatsApp** product. Use Meta's free test number first to confirm messages arrive.
2. **Create a System User token:** Meta Business Settings → Users → System Users → non-expiring token with `whatsapp_business_messaging` and `whatsapp_business_management`; assign the WhatsApp Business Account and the app.
3. **Attach a dedicated production number** (recommended: `+255 707 939 265`) and complete SMS/voice verification. Copy the **Phone Number ID** and **WhatsApp Business Account ID**.
   - The regular WhatsApp Business app on that number is disconnected by default; keep staff on `+255 672 450 934`. If staff must use the app on the API number, confirm **Meta Coexistence** eligibility for your WABA before committing.
4. **Create two UTILITY templates** in WhatsApp Manager with a single body variable `{{1}}`:
   - `spice-sail-lead-alert` (desk alert)
   - `spice-sail-welcome` (guest welcome)
   - Start with `en_US`. The code selects the template language from the lead's `language` field (`en_US`, `fr`, `it`, `de`, `pl`, `ar`, `ru`, `es`, `nl`); create approved variants for every locale you send, or ask for a code tweak to fall back to `en_US` until variants are approved.
5. **Set Cloudflare Pages production secrets** (values never in git; use `printf '%s' ... | npx wrangler@4 pages secret put NAME --project-name spiceandsail`):
   - Outbound lead pipeline: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`
   - Optional: `WHATSAPP_TEMPLATE_LEAD`, `WHATSAPP_TEMPLATE_WELCOME`, `WHATSAPP_GRAPH_VERSION` (use a current Graph API version from Meta docs; it is read per request), `BUSINESS_WHATSAPP` (default `255707939265`)
   - Inbound webhook: `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `STAFF_APPROVER_WHATSAPP` (e.g. `255672450934,255655830226`)
6. **Configure the webhook:** Meta App Dashboard → WhatsApp → Configuration → Callback URL `https://spiceandsail.com/api/whatsapp-webhook`, verify token = `WHATSAPP_VERIFY_TOKEN`, subscribe to the **`messages`** field.
7. **Add a payment method** in Meta Billing Hub. Without one, messages stop after the service free tier and utility templates cannot be billed.
8. **Verify end to end:** submit a test lead (owner-controlled email/WhatsApp number), check `/api/lead` returns `crm_status: "sent"`, HubSpot contact exists, the desk receives the alert template, and the guest receives the welcome template. Then send an inbound WhatsApp reply and confirm `/api/whatsapp-webhook` answers and staff buttons arrive.

**Rollback:** remove `WHATSAPP_ACCESS_TOKEN` / `WHATSAPP_PHONE_NUMBER_ID`; the site returns to the pre-filled `wa.me` reply link with no code change.

**Effort/cost for this path:** zero new hosting, zero monthly platform fee, only Meta per-message fees (cents per lead).

---

## 5. Path B — WAHA self-hosted (free software, keeps phone app on the same number)

Use this only if staff must continue chatting from the WhatsApp Business app on the guest-facing number (`+255 707 939 265`). WAHA links to that phone as a **companion device**; automated sends appear in the same chat thread and staff can take over from the phone.

### 5.1 Host it

**Free option 1 — Oracle Cloud Always Free (best free VM):**
1. Create an Oracle Cloud account in your home region; provision an Ubuntu 24.04 VM. On Ampere A1 use 1 OCPU / 6 GB (fits the 2 OCPU/12 GB always-free allowance); or use one `VM.Standard.E2.1.Micro` (x86). Prefer Ampere for headroom if capacity is available.
2. Install Docker and Docker Compose on the VM.
3. Do **not** open port 3000 to the public internet. Expose it over HTTPS via **Cloudflare Tunnel** (`cloudflared`) at a hostname such as `waha.spiceandsail.com`, or via a reverse proxy with TLS. Keep the WAHA API key in `.env`.

**Free option 2 — Google Cloud e2-micro:** 1 GB RAM, 30 GB disk, 1 GB/month egress, US regions. Works for text-only low volume with WAHA `NOWEB`/`noweb` image; not suitable for media-heavy use.

**Free option 3 — existing always-on PC/Raspberry Pi:** same Docker setup plus Cloudflare Tunnel; add UPS/backup internet if this becomes production-critical.

**Paid fallback:** DigitalOcean 1 GiB ($6/mo) or Hetzner CX23 (€5.99/mo excl. VAT).

### 5.2 Run WAHA

```bash
mkdir -p ~/waha && cd ~/waha
docker pull devlikeapro/waha        # ARM64 (Oracle A1 / Raspberry Pi): devlikeapro/waha:arm

# Generate dashboard + API credentials into .env (documented by WAHA quick-start)
docker run --rm -v "$(pwd)":/app/env devlikeapro/waha init-waha /app/env
```

`docker-compose.yml`:

```yaml
services:
  waha:
    image: devlikeapro/waha        # ARM: devlikeapro/waha:arm; low-RAM alternative: devlikeapro/waha:noweb
    restart: always
    env_file: .env
    environment:
      WHATSAPP_DEFAULT_ENGINE: NOWEB   # Node/WebSocket engine, no Chromium; use WEBJS if you need browser engine features
    ports:
      - "127.0.0.1:3000:3000"
    volumes:
      - ./sessions:/app/.sessions   # persist linked-device auth across restarts/updates
```

```bash
docker compose up -d
```

Open the dashboard through your HTTPS tunnel (`https://waha.spiceandsail.com/dashboard`), sign in with the `.env` credentials, start the `default` session, and scan the QR from WhatsApp Business app → **Linked devices** on `+255 707 939 265`. Send a test:

```bash
curl -X POST https://waha.spiceandsail.com/api/sendText \
  -H 'Content-Type: application/json' \
  -H "X-Api-Key: $WAHA_API_KEY" \
  -d '{"session":"default","chatId":"255707939265@c.us","text":"Spice & Sail WAHA test"}'
```

### 5.3 Code changes this repo would need

The current pipeline is Meta-Cloud-API-specific (`graph.facebook.com/.../messages`). For WAHA:
- Add a provider switch (`WHATSAPP_PROVIDER=waha`) with `WAHA_BASE_URL`, `WAHA_API_KEY`, `WAHA_SESSION=default`; in `crm-pipeline.js`, send `buildDeskAlert()` and `buildGuestWelcome()` via `POST /api/sendText` with `chatId: "<digits>@c.us"` instead of Graph templates.
- Adapt inbound webhook payloads: WAHA posts different event shapes; either map WAHA's webhook into the current `whatsapp-webhook.js` handler or add a small route for WAHA events. Keep the existing signature/API-key checks.
- Optionally keep Graph API as primary and WAHA as fallback, or vice versa; do not enable both for the same send.

### 5.4 Operational rules (important to avoid a ban)

- Use WAHA only for transactional replies to guests who opted in via the quote form (`consent_contact: true`), never for cold bulk marketing.
- Keep volume human-paced; do not mass-blast.
- Monitor uptime (Uptime Kuma / health endpoint) and back up `.sessions`; if staff log out the linked device or the phone is offline too long, expect occasional QR re-pairing.
- Pin the WAHA image version and update deliberately; keep the API key and dashboard password long and private.
- Unofficial WhatsApp Web automation carries a real account-restriction risk; keep a fallback (`wa.me` links) if the session is down.

---

## 6. Evolution API, Twilio and the others in brief

- **Evolution API:** Apache 2.0 with brand-protection conditions; since v2.4.0 every instance must activate against the Evolution Foundation licensing server (or preseed a valid `AUTHENTICATION_API_KEY`); it requires PostgreSQL/MySQL and Redis, plus Docker. Heavier than WAHA. Pick it only if you actually want its integrations (n8n, Chatwoot, Typebot, Kafka, S3/MinIO). On Oracle Always Free's 12 GB ARM VM it fits comfortably; on a 1 GB free VM it is cramped.
- **Twilio:** official Meta BSP, true per-message pricing with no platform subscription, but adds **$0.005/message** inbound and outbound on top of Meta fees, and the API number cannot stay in the phone app. Pick it only if you want Twilio's dashboard/tooling and accept the markup; you would still need a new Twilio adapter in this repo (the existing code targets Graph API directly).
- **WaSenderAPI ($6/mo per your research, unverified here):** paid unofficial QR wrapper; dominated by self-hosted WAHA (same unofficial category, free software) unless you do not want to run a VM.
- **2Chat / AiSensy / 360dialog:** paid BSP/platform subscriptions (2Chat quoted at $45/mo in your research, unverified here) targeting no-code flows/shared inboxes; not needed because HubSpot is already wired and the site has custom code. They only make sense if you want a visual flow builder/shared desktop inbox and are willing to pay monthly instead of using the existing automation.

---

## 7. Suggested decision

1. **Start with Direct Meta Cloud API + dedicated `+255 707 939 265`.** It is free on the platform side, official, already coded, and costs cents per lead. Keep staff on the app on `+255 672 450 934`; staff approvals arrive as WhatsApp buttons/commands through the existing webhook.
2. If staff insist that the guest-facing number itself stays in the WhatsApp Business app for manual chat, then **WAHA on Oracle Always Free** (fallback: existing PC with Cloudflare Tunnel, then a $4–$6 VPS).
3. Do not pay for Twilio, WaSenderAPI or 2Chat until the free/official direct setup is proven insufficient.

---

## 8. Sources checked (2026-12-26)

- Meta, *Pricing on the WhatsApp Business Platform* — per-message pricing, service free tier of 1,000 messages/month per business number from 1 Oct 2026, Tanzania in Rest of Africa: https://developers.facebook.com/docs/whatsapp/pricing/
- Twilio, *WhatsApp pricing* and pass-through pricing CSV (Sept 2026) — $0.005/message handling fee; Tanzania utility $0.0040, Germany $0.0550, UK $0.0220, France/Italy $0.0300, Netherlands $0.0500, Poland $0.0122, Spain $0.0200, US $0.0034: https://www.twilio.com/en-us/whatsapp/pricing
- WAHA docs — *WAHA Plus is now part of WAHA Core* from v2026.6.1 (everything free, optional Community tier $5/mo): https://waha.devlike.pro/docs/how-to/waha-plus/ ; Docker quick start and `.env` init: https://waha.devlike.pro/docs/overview/quick-start/ ; install/volumes: https://waha.devlike.pro/docs/how-to/install/ ; engines: https://waha.devlike.pro/docs/how-to/engines/
- Evolution API GitHub README — Apache 2.0, license activation since v2.4.0, PostgreSQL/MySQL + Redis, Baileys and Cloud API modes: https://github.com/evolution-foundation/evolution-api
- Oracle Cloud Always Free resources doc — 2 AMD micro VMs, Ampere A1 1,500 OCPU-hours + 9,000 GB-hours/month (= 2 OCPU/12 GB), 200 GB block storage, home-region and capacity notes: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm
- Google Cloud Free Tier — 1 `e2-micro`/month in us-west1/us-central1/us-east1, 30 GB disk, 1 GB North America outbound/month: https://cloud.google.com/free/docs/free-cloud-features
- Hetzner Cloud pricing — CX23 2 vCPU/4 GB/40 GB from €5.99/month excl. VAT: https://www.hetzner.com/cloud/cost-optimized/
- DigitalOcean Droplets pricing — 512 MiB/10 GiB $4/month, 1 GiB/25 GiB $6/month: https://www.digitalocean.com/pricing/droplets
- Local repo: `src/lib/api/crm-pipeline.js`, `src/lib/api/lead.js`, `src/lib/api/whatsapp-webhook.js`, `wrangler.toml`, `docs/whatsapp-cloud-setup.md`; live production test reference `SP-2026-155751`.

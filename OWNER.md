# OWNER.md — Spice & Sail Zanzibar

This file is the owner-facing reference for **who holds what**, **what is
owner-only**, and **what currently needs a decision**. It is not a substitute
for AGENTS.md (coder rules) — it is the reverse: the operator's map.

---

## 1. The project in one line

Static marketing site + WhatsApp-first concierge for **Spice & Sail Zanzibar**
(Eleventy 2, Cloudflare Pages). Repo: `github.com/Kaicho7/spiceandsail`,
branch `master`. **Push to `master` = automatic production deploy.**

## 2. Where things live (paths, not values)

| Thing | Location |
|---|---|
| Live site | `https://spiceandsail.com` (Cloudflare Pages) |
| Repo | `/home/efatha/spiceandsail` (git, branch `master`) |
| Project runbook | `AGENTS.md` (coder rules + access map) |
| Task tracker | `TASKS.md` (P0–P17; 93 done / 11 open) |
| Session log | `PROGRESS.md` (dated evidence per batch) |
| Audits | `audit/FULL-AUDIT-2026-12-14.md` (latest), `audit/archive/` (older) |
| Brand / authority / revenue plans | `AUTHORITY-ROADMAP.md`, `BOOKING-FUNNEL.md`, `REVENUE_EXECUTION_PLAN.md`, `LOCAL_SEO_STRATEGY.md` |
| Cloudflare | Zone ID `0d5fc7ee0d4ef04cd5ba675e032a22bd`, Pages project `spiceandsail` (API token: CF dashboard → My Profile → API Tokens; store in CI secret) |
| Google Search Console | `sc-domain:spiceandsail.com`; service-account key at `~/Downloads/steady-life-515917-r7-74d7bf342049.json` (local only, mode 600) |
| GA4 | Property `565365055`, Measurement ID `G-V7XLPED9L3` (source of truth: `src/data/site.json`) |
| Local secrets | `~/.config/ai-keys/` (provider keys, chmod 600), `~/spiceandsail/.env*` (gitignored) |

## 3. Owner-only — a coder will NOT do these without your explicit go

- **Any external email / outreach / job application** (hard rule; includes all
  lead replies — drafts exist in `Desktop/GOOGLE GMB APPEAL/Untitled Folder 2/reply_drafts_open_leads.md`).
- **General Manager / GM-family applications** (hard rule: never).
- **Rotating or creating API keys** (SandBase, Gemini, Cloudflare, …) — rotate
  the chat-exposed SandBase key when convenient: console → Developer → API Keys.
- **Payment gateway configuration** (AzamPay/ClickPesa/Selcom/Pesapal/DPO) and
  **Cloudflare/LLM/WhatsApp secrets**.
- **Confirming unverified rates** (Prison Island + Nakupenda shared/private,
  unconfirmed fees in `bot_price_sheet.md`).
- **Providing source data for missing hotel pages** (Zanzibar Bay Resort,
  Serena, Opera, Ocean View, Bahari Villas — pages will not be fabricated).
- **Backlink outreach** (609 inventoried prospects in `docs/competitor-research-inventory.md`).

## 4. Decisions currently needed

1. **Rotate the SandBase API key** pasted in chat on 2026-12-14 (exposed).
   Tell me the new value and I'll update `~/.config/ai-keys/sandbase.env` +
   the CLI credential store.
2. **Cloudflare header rules**: live HSTS lacks `preload` and CSP lacks
   `media-src 'self'` versus the committed `_headers` file. Pick one source of
   truth (file vs dashboard rules) so they stop drifting. Matters now that
   `/videos/` ships (2 Mnemba mp4s, ~4.8 MB).
3. **Hotel sitemap**: 168 hotel detail pages are intentionally excluded from
   `sitemap.xml` (30 indexable hotels only — see PROGRESS.md 2026-12-12
   tiering). Confirm that stays.
4. **Open TASKS items** (all owner-only or deferred with dated rationale):
   CSP `style-src 'unsafe-inline'` removal, full hardcoded-price centralisation,
   `exports.handler` migration (deadline Jul 2027), PL/NL/BR/JP locale
   expansion, video/GBP SERP layer, backlinks.
5. **Safari Blue supplier identity** (decided 2026-12-25, still open): the page
   says "We book you onto the licensed original Safari Blue excursion" while
   the catalogue/heading reads "Safari Blue / Menai Bay dhow day" and the
   price basis ($85 pp for 3–6 guests) is not tied to a named supplier. Pick
   one: (a) sell Original Safari Blue tickets (name the operator, state ticket
   vs transfer inclusion) or (b) rename to "Menai Bay Dhow Safari" and drop the
   "licensed original" claim. No coder copy change made without that choice.
6. **Selous lodge operating status** (decided 2026-12-25, still open): a Dec
   2026 supplier chat said Selous Safari Lodge was under renovation. The page
   now sells a generic "riverside safari lodge" and confirms the exact named
   lodge in writing before deposit. To re-publish a named property, verify its
   operating status in writing first.
7. **GA4 Admin key-event toggles** (owner-only): code-side duplicate triggers
   for `whatsapp_click`, `concierge_start` and `fare_calculator_open` are fixed
   (2026-12-25), but GA4 Admin (property 565365055) still has historical
   key-event markings and channel definitions that code cannot change. Review
   Admin → Events/Key events before reporting key events as leads.
8. **Google Drive folder restrictions** (owner-only): two shared Drive folders
   (guest PII + supplier net rates/contracts) still need Anyone-with-link
   changed to Restricted; `hotel-contracts.json`/net-rate exports should move
   out of shared folders.

## 5. Standing approvals

- **Auto-push of verified fixes** (build + tests green) per AGENTS.md §1 —
  every push deploys to production.
- **Local edits / installs / multi-file changes** inside this repo are
  pre-approved. Anything outside the repo, or rewriting git history, requires
  your OK.

## 6. Current health (verified 2026-12-25)

- Build: `npm run build` → 381 sitemap URLs, exit 0. Tests: 259/259 pass
  (2026-12-25).
- Live checks 2026-12-25: catamaran tiers ($950 sunset / $1,150 half day /
  $1,850 full day per boat, 2.5–6 h by option) match repo; `/experiences/
  deep-sea-fishing/` 301 → fishing guide; homepage weather card already carries
  the private-charter carve-out; Selous page shows $775 pp / $590 child;
  Prison Island shared is max 8 guests ($85 no lunch / $105 with lunch).
- GSC (90 d to 2026-12-12): 54 clicks / 5,240 impressions (~3.3× growth).
- One transient 500 (`/zanzibar-cultural-experiences/`) observed 2026-12-14
  ~18:53 UTC, then 200 ×12 — watch; check CF Pages logs if repeated.

# Owner Decision Sheet — spiceandsail.com (2026-12-26)

## 1. SandBase API Key Rotation
- **Status**: Exposed in chat on 2026-12-14 (visible to anyone in this session).
- **Owner Action Needed**: Provide the new API key value (console → Developer → API Keys → Edit) so I can update `~/.config/ai-keys/sandbase.env` and CLI credential store.
- **Current Key**: [redacted] (exposed in chat).

## 2. Cloudflare Header Rules
- **Status**: Conflicting: live HSTS lacks `preload`; committed `_headers` file has `preload` + `media-src 'self'` but CSP lacks `media-src 'self'`.
- **Owner Action Needed**: Choose one source of truth:
  - **Option A**: Keep `_headers` file (current commit) → remove HSTS `preload` from live HSTS header.
  - **Option B**: Update Cloudflare dashboard rules to match `_headers` (add `preload` to HSTS and `media-src 'self'` to CSP).
- **Current State**: HSTS `preload` missing; CSP `media-src 'self'` missing; live site shows neither.

## 3. Hotel Sitemap
- **Status**: 168 hotel detail pages intentionally excluded from `sitemap.xml` (30 indexable hotels only, per PROGRESS.md 2026-12-12 tiering).
- **Owner Action Needed**: Confirm that 168 hotel pages stay excluded from the sitemap (no change).

## 4. Open TASKS Items (Owner-Only / Deferred)
- **CSP `style-src 'unsafe-inline'` removal** (requires full inline-style refactor).
- **Full hardcoded-price centralisation** (move all prices to `concierge-catalogue.json`).
- **`exports.handler` migration** (deadline July 2027, 18 api files).
- **PL/NL/BR/JP locale expansion** (NL already launched; others deferred).
- **Video/GBP SERP layer** (owner-led marketing, no code component).
- **Backlinks outreach** (609 prospects in `docs/competitor-research-inventory.md`).

## 5. Safari Blue Supplier Identity (Dec 25 decision)
- **Status**: Still open despite "decided 2026-12-25" note.
- **Options**:
  - (a) Sell Original Safari Blue tickets: name operator, state ticket vs transfer inclusion.
  - (b) Rename to "Menai Bay Dhow Safari" and drop "licensed original" claim.
- **Owner Action Needed**: Choose one option (a) or (b).

## 6. Selous Lodge Operating Status
- **Status**: Open (Dec 25 supplier chat said "under renovation"; page sells generic lodge).
- **Owner Action Needed**: Verify operating status in writing before deposit.

## 7. GA4 Admin Key-Event Toggles
- **Status**: Code-side duplicate triggers for `whatsapp_click`, `concierge_start`, `fare_calculator_open` are fixed (2026-12-25), but GA4 Admin (property 565365055) still has historical key-event markings.
- **Owner Action Needed**: Review GA4 Admin → Events/Key events and toggle off `whatsapp_click`, `concierge_start`, `fare_calculator_open` if they are marked as key events.

## 8. Google Drive Folder Restrictions
- **Status**: Two shared Drive folders (guest PII + supplier net rates/contracts) still set to "Anyone with link".
- **Owner Action Needed**: Change both folders to "Restricted" and move `hotel-contracts.json`/net-rate exports out of shared folders.
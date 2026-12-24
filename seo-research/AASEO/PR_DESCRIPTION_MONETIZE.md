# PR: Monetization & conversion overhaul — spiceandsail.com (part of `seo-research`)

Same branch as the SEO PR; this file documents the monetize workstream. See also `PR_DESCRIPTION.md` for the combined PR.

## What's included
- **Funnel audit** (`MONETIZE.md`): every path landing → booking/enquiry mapped; CTA/trust/payment/seasonal flags; GA4 conversion-event gap analysis.
- **Conversion events**: `booking_click` + `enquiry_submit` added (client-side) — owner must mark as Key Events in GA4 UI.
- **New pages**:
  - `/packages/stay-and-sail-le-paradis/` — Le Paradis + spice farm + Safari Blue package (price TODO_OWNER)
  - `/groups-corporate/` — B2B / hotel-desk programme (rates TODO_OWNER)
  - `/hotel-partners/` — referral programme listing 5 confirmed partners (commission TODO_OWNER)
- **Owner todo** (`owner_todo.md`): every price/policy/approval needed, plus GBP prep list (no GBP API called) and seasonal messaging.

## Verification
- `npm run build` exit 0; `npm test` 219/219.
- No prices/reviews/awards invented — placeholders marked TODO_OWNER.
- No external write API calls made.

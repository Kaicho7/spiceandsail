# PR: SEO research & on-site fixes — spiceandsail.com

**Branch:** `seo-research` → `master`
**Scope:** Read-only data pull (GSC/GA4/Cloudflare), keyword & funnel analysis, site audit, on-site fixes, 5 new content pages, 3 monetization pages. No deploy until merged to master (Cloudflare Pages deploys on master push).

## What's included
### Data & analysis (seo-research/)
- GSC search analytics 16 mo (queries/pages/countries/devices), GA4 landing/source-medium/events, Cloudflare 30-day traffic/paths/countries/bot-share → CSVs.
- `keywords_ranked.csv` (733 keywords w/ cluster, impressions, position, CTR, target page, action).
- `REPORT.md` — findings, assumptions, errors, ranked impact-vs-effort actions.
- `MONETIZE.md`, `owner_todo.md`, `changes.md`, `changes_monetize.md`.

### Code changes
- GA4 events: `enquiry_submit`, `booking_click` added (main.js, eco-swahili.js, sns-ga4-config.js).
- Removed dead `meta_description` key on `/tours/safari-blue/`.
- New pages:
  - `/areas/mbuzini/` (local/Swahili angle)
  - `/blog/where-to-stay-in-zanzibar/`
  - `/blog/sunset-dhow-cruise-guide/`
  - `/blog/prison-island-vs-nakupenda/`
  - `/blog/zanzibar-2-day-safari-guide/`
  - `/packages/stay-and-sail-le-paradis/` (Stay & Sail, Le Paradis)
  - `/groups-corporate/`
  - `/hotel-partners/`

## Verification
- `npm run build` → exit 0 (459 pages, sitemap 284 URLs all self-canonical).
- `npm test` → **219/219 pass**.
- All data CSVs non-empty and committed.

## Owner follow-ups (details in `owner_todo.md`)
- Mark `booking_click`/`enquiry_submit` as GA4 Key Events; verify `lead_submitted`.
- Resubmit sitemap in Search Console after merge; request indexing for the 8 new pages.
- Confirm package/B2B/commission pricing placeholders (TODO_OWNER).
- Approve review snippet aggregation on homepage/packages.

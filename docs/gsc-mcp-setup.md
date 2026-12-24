# Google Search Console MCP + Site Verification — Setup Runbook

Applies to the Spice & Sail repository (`spiceandsail`). Connects the live
Search Console property to Claude/ChatGPT via Google's own MCP server so you
can query live GSC data (including AI Overview / AI Mode performance) without
CSV exports.

## 1. Why this exists

Google quietly shipped an official Search Console MCP endpoint
(`https://searchconsole.googleapis.com/mcp`). It exposes read-only tools for
performance (clicks, impressions, CTR, position, by URL/query/date), site
lists, and the generative-AI (AI Overviews / AI Mode) report. The site's GA4
property is `G-V7XLPED9L3` (property ID `565365055`), and GSC is the
`sc-domain:spiceandsail.com` domain property. This runbook is the standard,
reproducible wiring for anyone using Claude (or another MCP-capable agent)
against that property.

## 2. One-time Google Cloud setup (owner level)

1. Open Google Cloud Console → create/select the project that owns the GSC
   service account (`config-google-spiceandsail-gsc@steady-life-515917-r7.iam.gserviceaccount.com`).
2. **OAuth consent screen**: create a **Web application** client (not Desktop).
   - Authorized redirect URI: `https://claude.ai/api/mcp/auth_callback`
   - If you use a Google Workspace account: set Audience to **Internal** and
     skip publishing the app.
3. Note the **Client ID** and **Client secret** (store in the local env file
   documented in `AGENTS.md`, never commit).
4. Scope required: `https://www.googleapis.com/auth/webmasters.readonly`.

## 3. Connect in Claude Desktop

1. Settings → Developer → MCP servers → Add custom connector.
2. Paste the client ID/secret from step 2.
3. Server URL: `https://searchconsole.googleapis.com/mcp`
4. Authorize in the browser when prompted; the redirect returns to
   `https://claude.ai/api/mcp/auth_callback`.
5. Test with: *"Which pages lost the most non-branded clicks this month, and
   which queries drove it?"* and *"Which of my pages get the most visibility
   in AI features?"*

## 4. What you can query (read-only)

- Performance: clicks, impressions, CTR, average position; filterable by
  query, page, date, country, device.
- Generative AI features (AI Overviews, AI Mode) performance, separately.
- Branded vs non-branded split without regex.
- Up to ~25,000 rows per request (vs 1,000 in the GSC UI).
- Discover / News / Image / Video dimensions.

## 5. Site verification meta tags (this repo)

The site already renders:
- `<meta name="msvalidate.01">` from `site.verification.bing`
- `<meta name="google-site-verification">` from `site.verification.google` (added Dec 2026)

Fill the real tokens in `src/data/site.json` (e.g. from the GSC
"Add a meta tag" verification flow). Google's Site Verification API is also
usable for automation once the console property is verified.

## 6. Recurring workflow (monthly)

1. Run `node scripts/gsc-pricing-gap.js` → `docs/gsc-pricing-gaps.md`
   (pricing-intent queries ranking 4–30).
2. Run `node scripts/internal-link-audit.js` → `docs/internal-link-plan.md`
   (link targets ranking 11–30).
3. Use the GSC MCP (above) to re-pull the same queries after edits and check
   movement into the top-10 click zone.

## 7. Links

- Endpoint: `https://searchconsole.googleapis.com/mcp`
- GSC API service account details: `AGENTS.md` §6.2
- GA4 property: `AGENTS.md` §6.3

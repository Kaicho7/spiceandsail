# Spice & Sail — AEO & SEO checklist 2027 audit (16 Dec 2026)

Method: each of the 55 pasted items checked against live evidence (GSC/GA4
APIs 16 Dec, Serper/Brave datasets Dec 15, repo code/tests, platform audits
Dec 15–16). SaaS-only items marked N/A with the tour-operator analogue noted.
Tally: **Done 27 · Partial 16 · Pending owner 3 · Blocked 1 · Gap 3 · N/A 5.**

New evidence pulled for this audit:
- GA4 last 28d (API): `chatgpt.com / ai-assistant` **8 sessions / 8 engaged**
  (vs google/organic 34, direct 48, bing/organic 2). AI already converts
  attention-wise; volume is tiny.
- Brave real answers (19 with >200 chars of 54 captures): mentions
  GetYourGuide 7, Rome2Rio 4, TripAdvisor 4, Taxi Trip 3, Zanziworld 3,
  **Spice &amp; Sail 0**; cited-link domains youtube 14, tripadvisor 12,
  reddit 11 (Brave page-chrome links excluded). Questions with **no tracked
  recommendation: 3/19** — “Are Zanzibar airport taxis safe and reliable?”,
  “…private boat to Nakupenda cost for two…”, “Is swimming with dolphins at
  Kizimkazi ethical?” (content exists on our pages; citation gap, not content gap).
- 50-question set rough tags (overlap): budget/price 14, discovery/compare 11,
  transfer 10, safari 9, hotel/stay 3, couple 1, family 1 → persona split is thin.
- No-JS check: /pricing/ serves 62 “$” prices in static HTML; robots.txt
  allows GPTBot/OAI-SearchBot/ChatGPT-User/PerplexityBot/Claude*/Google-Extended/
  Applebot-Extended/DuckAssistBot/Amazonbot (re-verified 16 Dec).
- **Automation created**: `aut_27d85694b001EvoNt23bzJE6hW` — monthly 13th
  09:00 EAT, next run 2027-01-13: GSC28 cycle + AEO rerun + GA4 AI sessions,
  fixes only on proven content gaps, report back. (Items 12/44/55.)

| # | Item (short) | Status | Evidence / next |
|---|---|---|---|
| 1 | Find buyer questions in AI search | Done | 50-question set from GSC + chats (`ai-questions-50.csv`) |
| 2 | Pull from calls/tickets/Reddit | Partial | WhatsApp chats (ticket analogue) + Reddit mining done; no call recordings exist |
| 3 | ≥20 transcripts | Partial | 11 chats mined (raw deleted for privacy); going-forward logging in bot playbook — cannot fabricate 20 |
| 4 | Jargon vs customer words | Partial | Chat phrasing seeded questions/FAQs (“marine fee”, “shared vs private”); no formal terminology audit |
| 5 | Split by persona/budget/country/use-case | Partial | Tags above; tz+us tested; family/couple underrepresented — mine more next cycle |
| 6 | Test best/vs/alternatives/pricing | Done | Baseline included all; pages shipped from results |
| 7 | Branded prompts out of discovery score | Done | Discovery = 0/50 non-branded; brand tracked separately (#2 legit, pricing #1–3) |
| 8 | Answer model's sub-searches | Partial | /pricing/, /vs/*, /alternatives/, guides answer them; citations still 0 — distribution pending (pitches) |
| 9 | Ticket wording vs AI quotes | Partial | Brave answers reviewed vs chat wording Dec 15–16; no systematic quote-diff — next rerun |
| 10 | Test ChatGPT/Claude/Gemini/Perplexity/Google AI | Blocked | All bot-walled headless (both IPs); workaround Serper+Brave; owner logged-out spot-checks pending |
| 11 | API vs consumer apps | Gap | No consumer-app/API access to compare; owner spot-check is the path |
| 12 | Other countries + rerun schedule | Done | tz+us brand audit; monthly automation scheduled 16 Dec |
| 13 | Mentions/citations/recommendations apart | Partial | Counts separated today (mentions above; recommendation-context crude 1 each for top names); rerun script upgrade queued |
| 14 | Record where, not only if | Done | Positions + URLs saved (`citations-serper.csv`, Brave JSONL) |
| 15 | Every cited URL + share of voice | Done | Baseline domain table; Brave mention share: GYG 7/19 (37%), Spice&Sail 0% |
| 16 | Questions where nobody recommended | Done | 3/19 identified above — citation/distribution gaps, content exists |
| 17 | Fix customer-costing gaps first | Done | Pricing page, vs pages, Tier-2 hotels, GSC28 fixes, blitz money page |
| 18 | Measure clicks/demos, not impressions | Partial | GA4 `enquiry_submit`/`booking_click` live; GSC clicks in cycle CSVs; monthly ritual documented |
| 19 | AI clicks/CTR in Search Console | Partial | GA4 AI sessions measured (8/8 engaged); GSC API shows no AI-Overview rows yet; Bing AI Performance pending owner Webmaster |
| 20 | Branded answers: wrong prices/features | Done (sample) | 0 mentions/citations of us in captured answers → no wrong claims found; brand SERP prices correct |
| 21 | Trace wrong claim to source | N/A | None found in sample |
| 22 | Ask third parties to correct old info | Pending owner | Pitch/correction drafts ready (pitch pack); owner sends |
| 23 | One company description everywhere | Partial | Canonical sentence aligned sitewide; third-party profiles pending claims |
| 24 | Update G2/Capterra/GitHub | N/A | SaaS directories irrelevant to a tour operator; GitHub repo is code host, not a listing |
| 25 | Unblock AI bots (robots+Cloudflare) | Done | robots.txt allows all major AI bots (re-verified today); no CF AI-block active |
| 26 | Prices/pages without JavaScript | Done | Static HTML: 62 prices on /pricing/ server-rendered |
| 27 | Logs: pages AI bots never visit | Gap | No log access (Pages/GA4 only); owner UI check: GSC Crawl Stats + CF analytics |
| 28 | Indexing/canonicals/dead URLs | Done | Sitemap test in build; all new pages GSC PASS; redirects managed (404 validation = owner UI) |
| 29 | Prices/limits in plain text | Done | /pricing/ ranges, inclusions, deposit terms in plain text |
| 30 | Don't block Google-Extended | Done | Explicitly Allowed in robots.txt |
| 31 | Indexed first | Done | /pricing/ + /vs/* indexed same-day/next-day |
| 32 | Cloudflare Search for Agents trial | Gap | Not trialled; no evidence agents blocked (GPTBot 200 on Dec 15 test); optional experiment |
| 33 | llms.txt/schema as experiments | Done | Live + monitored via citation cycles; not treated as ranking guarantees |
| 34 | Page per repeated buyer question | Partial | Cluster→page mapping (pricing/vs/guides); deliberate no 1:1 thin pages (see #41) |
| 35 | Quotable word-for-word answers | Done | Canonical sentence; FAQ short answers on home/about/pricing/visa |
| 36 | Honest competitor comparisons | Done | /vs/* concede competitor wins; facts from their own sites |
| 37 | Publish own benchmarks/research | Partial | Internal datasets exist (RATE_INTELLIGENCE); public asset = /pricing/; a public price-index research page is a future candidate |
| 38 | Update old prices/features/docs | Done | Catalogue single-source via catPrice + pricing-integrity test |
| 39 | Cited-but-not-recommended fixes | N/A | 0 citations yet — monitor at reruns |
| 40 | Short answer first, then detail | Done | Pattern on visa guide, alternatives, vs pages, FAQs |
| 41 | No scaled thin/templated AI pages | Done | Build quality gate (min words), 156 hotel pages held noindex by tiering decision |
| 42 | Longer detailed questions | Partial | Long-tail guides exist; 31+ position band = 1,126 impressions/28d shows deep-tail demand to keep feeding |
| 43 | Don't copy viral tactics page-for-page | Done | Evaluated GetViralSEO/MyClaw/skills packs 16 Dec — rejected copycat buys |
| 44 | Ship fixes, rerun same questions | Done | GSC28 cycle + monthly AEO script + automation |
| 45 | Email best-X list authors | Pending owner | Pitch email drafted (pitch pack); owner sends |
| 46 | Reddit/YouTube AI cites | Partial | Reddit queue drafted (5 threads); YouTube = 14 cited links in Brave sample — owner filming is the gap |
| 47 | Directories/review sites AI reads | Pending owner | Pitch pack ready; claims are owner logins (ChatGPT Hub/GBP/Bing/TA/Trustpilot) |
| 48 | Founder Google Search Profile | Partial | Founder Person schema + /about/ profile live; external founder listing = TourHQ/LinkedIn (owner) |
| 49 | Agent can "install" from docs alone | Done (analogue) | llms.txt walkthrough: canonical definition → services → WhatsApp/contact → pricing → booking steps, all text |
| 50 | Fix old code samples/package versions | N/A | No public code samples/API product |
| 51 | Setup steps as text, not screenshots | Done (analogue) | Booking steps are text everywhere; no screenshot-only instructions |
| 52 | Test tasks in Claude Code/Cursor | N/A | Literal item is SaaS-dev tooling; analogue = #49 agent walkthrough |
| 53 | Tooling: run prompts, crawl, store answers | Done | Scripts + saved raw JSON/CSV per cycle in repo + /root audits |
| 54 | Plan fix time; tools only track | Done | owner_todo sequencing (owner clicks vs agent reruns) |
| 55 | One owner for reruns/fixes | Partial | Agent owns scheduled reruns (automation); Philip owns logins/sends/posts — named in owner_todo |

## Remaining gaps that matter (in order)
1. **Owner logins** (#22/#45/#47 + ChatGPT Hub/GBP/Bing/TA/Trustpilot claims) — blocks citations/reviews.
2. **Consumer AI spot-checks** (#10/#11) — owner logged-out ChatGPT/Perplexity/Gemini/Claude, 10 core questions; headless is bot-walled.
3. **Logs** (#27) — owner UI: GSC Crawl Stats (which pages bots fetch), CF traffic insights.
4. **Persona depth** (#5/#3) — log family/couple questions from chats going forward; add to question set next cycle.
5. **Experiments** (#32/#37) — Cloudflare Search for Agents trial; public price-index research page. Both optional, evidence-gated.

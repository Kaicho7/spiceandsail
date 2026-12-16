# Evaluation: MyClaw SEO & AEO Team + Connie 60 Claude SEO skills + il.ly 38 SEO skills
Date: 16 Dec 2026 · Scope: spiceandsail.com (Zanzibar tours/transfers)

## Verdicts

### MyClaw (myclaw.ai/seo-aeo) — don't subscribe now
- What it is: 4 agents (Nova research, Avery pitches, Theo prioritisation,
  Finn page updates) over proxied data tools (SerpApi, Moz, SE Ranking,
  DataForSEO, Serpstat, Diffbot, Firecrawl, Hunter). **$17/mo for 4,000
  credits + model usage billed separately**; "usage varies by task" — burn
  rate per review is not published, so cost per useful answer is unknowable
  upfront. Publishing on a live site "requires access to that site."
- Overlap with what already runs here: Nova ≈ our Serper AEO baseline +
  monthly rerun script + GSC 28-day cycle (just executed); Avery ≈ pitch
  pack + journalist quote bank; Theo ≈ owner_todo prioritisation; Finn ≈
  our direct git commit/push pipeline with 219 tests gating every deploy
  (stronger than chat-based page edits).
- The one capability we lack: AI Overview citation comparison at scale
  (ChatGPT/Perplexity/Google direct are bot-walled headless; we work around
  with Serper gl=tz + Brave sample + GA4 ai-assistant signals). Not worth
  $17/mo + credits + site-access risk at current volume (~2.7k impressions/
  28d). Revisit only if AI-citation tracking becomes the binding constraint.
  Their own FAQ is honest (review before publish; one comparison can't
  prove an edit caused a move) — credit for that.

### Connie "60 Claude skills for SEO" — read it, install nothing
- A genuine map: 21 skills from 4 open libraries + 39 written skills (free
  with email = lead generation + follow-ups). The guide itself warns:
  skills are process, data comes from exports/connectors/APIs; overlapping
  installed skills compete; install one library at a time.
- SE Ranking skills need a paid SE Ranking API — skip. The free-with-email
  download and Connie connector are a funnel into their paid publishing/
  outreach product — skip.
- Methods adopted (all already or now implemented):
  - quick-win-finder → our GSC 28-day cycle (executed 16 Dec).
  - impression-no-click → added 16 Dec: `--ctr-out` in gsc28_opportunities.py;
    5 leak rows (visa requirements 347i pos9.1 clicks0 — SERP dominated by
    official sources on Serper tz check; spice island/spice palace hotel
    name queries pos9-10; hakuna matata pos8.3; zanzibar horse club pos9.4).
    No title rewrites made on this signal alone.
  - zero-click-check → Serper check 16 Dec: no answerBox/AIO data returned
    for the visa query; official .go.tz/.gov.uk results dominate — effort
    better spent on transactional transfer/tour intent.
  - verbatim-gap → WhatsApp chat mining already fed the 50 AEO questions.
  - Honest limits adopted: AI answers have no rank position; vary run to
    run → next AEO rerun should use 3 Serper runs per brand query.

### il.ly/skills (Illyism, 38 skills, MIT) — don't `npx` anything blind; methods selectively adopted
- Install path (`npx skills add`) executes a third-party installer and
  writes instruction files that load into the agent — supply-chain and
  prompt-injection surface. This repo's skills were not audited file by
  file (raw paths differ from guesses; site pages carry the text). Nothing
  was installed.
- Most skills are SaaS-shaped and irrelevant/harmful here: 50+ SaaS/AI
  directory submissions (contradicts our evidenced-~12-surfaces policy),
  LinkDR is the author's own paid backlink product, Ahrefs/DataForSEO
  skills need paid APIs we don't hold.
- Reviewed and adapted:
  - /reddit-serp (full text read): high-quality method — gates, scoring,
    no-URL replies, disclosure, never post for the user. **Adapted 16 Dec**
    → `/root/spiceandsail-reddit-serp-queue.md` (39 threads discovered,
    5 drafted, rest dropped/deprioritised with reasons; JSON qualification
    bot-walled here so Gate 2 is owner-verified in browser).
  - /vs-and-alternatives: pattern shipped independently 15 Dec
    (/vs/hello-zanzibar-tours/, /vs/taxi-trip-zanzibar/, /alternatives/)
    with verified competitor facts — already compliant.
  - /blitz-seo: adopted as discipline — one money page designated:
    **/zanzibar-airport-transfer/** for "zanzibar airport transfer price"
    (GSC pos66–86 on head terms at API-sampled volume; Serper tz top-10
    absent). Sprint = the listings/reviews/internal-link pipeline already
    in motion; judge at the 13 Jan cycle, not weekly.
  - /proof-kb: partially present (catalogue-as-source-of-truth generator,
    RATE_INTELLIGENCE_DATASET). Formalising a first-hand proof KB is
    optional future work, not a blocker.

## Bottom line
No purchases, no installs, no site access granted to third parties. The
existing stack (funded Serper, GSC/GA4 APIs via service account, rerun
scripts, gated git deploys) already covers ~90% of what these products
sell; the remaining 10% (reviews, directory claims, community presence)
is owner-time work no subscription removes — now drafted and queued.

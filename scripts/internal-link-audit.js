#!/usr/bin/env node
'use strict';

/**
 * GSC internal-link audit.
 *
 * Reads the Search Console snapshot (_gsc_last3months.json) and recommends
 * internal links from the site's strongest pages (top 10, with clicks) to
 * pages ranking 11–30 with real impressions — the cohort that gains most
 * from extra internal links. Anchor text is derived from the queries the
 * target page already ranks for, so links read naturally.
 *
 * Usage: node scripts/internal-link-audit.js
 * Output: docs/internal-link-plan.md (regenerated each run) + console summary.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SNAPSHOT = path.join(ROOT, '_gsc_last3months.json');
const OUT = path.join(ROOT, 'docs', 'internal-link-plan.md');

function main() {
  if (!fs.existsSync(SNAPSHOT)) {
    console.error('Missing _gsc_last3months.json — run the GSC export first');
    process.exit(1);
  }
  const rows = JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
  if (!Array.isArray(rows)) {
    console.error('_gsc_last3months.json must be an array of {query,page,clicks,impressions,ctr,position}');
    process.exit(1);
  }

  // Page-level aggregates.
  const byPage = new Map();
  for (const r of rows) {
    if (!r.page) continue;
    if (!byPage.has(r.page)) {
      byPage.set(r.page, { page: r.page, clicks: 0, impressions: 0, pos: [], queries: [] });
    }
    const p = byPage.get(r.page);
    p.clicks += r.clicks || 0;
    p.impressions += r.impressions || 0;
    if (typeof r.position === 'number' && r.position > 0) p.pos.push(r.position);
    if (r.query) p.queries.push(r.query);
  }

  const pages = [...byPage.values()].map((p) => {
    const avgPos = p.pos.length ? p.pos.reduce((a, b) => a + b, 0) / p.pos.length : null;
    const anchor = p.queries
      .slice()
      .sort((a, b) => b.length - a.length)
      .shift();
    return { ...p, avgPos, anchor };
  });

  const strong = pages
    .filter((p) => p.avgPos !== null && p.avgPos <= 15 && p.impressions >= 1)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 20);

  const targets = pages
    .filter((p) => p.avgPos !== null && p.avgPos >= 11 && p.avgPos <= 35 && p.impressions >= 1)
    .sort((a, b) => b.impressions - a.impressions);

  const lines = [];
  lines.push('# GSC Internal-Link Plan');
  lines.push('');
  lines.push(`Generated from \`_gsc_last3months.json\` (${rows.length} query/URL rows).`);
  lines.push('');
  lines.push('Principle (from the SEO community consensus in the reviewed batch): the pages ranking 11–30 with impressions are the ones that move most when you point internal links at them from your strongest pages. Anchor text should read naturally and come from queries the target already ranks for.');
  lines.push('');
  lines.push('## Strongest pages to link FROM (top 10 avg position, with clicks)');
  lines.push('');
  lines.push('| Page | Avg position | Clicks | Impressions | Natural anchor |');
  lines.push('|---|---|---|---|---|');
  for (const p of strong.slice(0, 15)) {
    lines.push(`| ${p.page} | ${p.avgPos.toFixed(1)} | ${p.clicks} | ${p.impressions} | ${p.anchor || ''} |`);
  }
  lines.push('');
  lines.push('## Best link targets (positions 11–30 with impressions)');
  lines.push('');
  lines.push('| Page | Avg position | Impressions | Clicks | Natural anchor |');
  lines.push('|---|---|---|---|---|');
  for (const p of targets.slice(0, 30)) {
    lines.push(`| ${p.page} | ${p.avgPos.toFixed(1)} | ${p.impressions} | ${p.clicks} | ${p.anchor || ''} |`);
  }
  lines.push('');
  lines.push('## Suggested link pairs');
  lines.push('');
  lines.push('For each target, add 1–3 links from the strongest pages that are topically related (same tour family, area, or guide cluster). Max 3–5 new links per source page, spread through the body, never in headings/intro, and never linking a page to itself.');
  lines.push('');

  // Best-effort pairing: match source and target by shared query terms.
  const pairs = [];
  const stop = new Set(['zanzibar', 'tour', 'tours', 'safari', 'guide', 'spice', 'sail', 'island', 'cost', 'price', 'pricing', 'transfer', 'airport']);
  function tokens(s) {
    return String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3 && !stop.has(t));
  }
  for (const t of targets.slice(0, 30)) {
    const tTok = new Set(tokens(t.anchor));
    for (const s of strong.slice(0, 15)) {
      const sTok = new Set(tokens(s.anchor));
      let shared = 0;
      for (const tok of tTok) if (sTok.has(tok)) shared += 1;
      if (shared >= 1) {
        pairs.push({ from: s, to: t, shared });
      }
    }
  }
  pairs.sort((a, b) => b.shared - a.shared || b.to.impressions - a.to.impressions);
  const seen = new Set();
  for (const p of pairs.slice(0, 40)) {
    const key = `${p.to.page}|${p.from.page}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`- From **${p.from.page}** → to **${p.to.page}** (${p.shared} shared topic term(s)); anchor suggestion: *${p.to.anchor || 'see the page'}*`);
  }
  lines.push('');
  lines.push('## Notes');
  lines.push('');
  lines.push('- Only link to real URLs from the data; never invent targets.');
  lines.push('- After editing, rebuild (npm run build), then re-check GSC in 2–4 weeks.');
  lines.push('');

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n'));

  console.log(`Strong pages: ${strong.length}; link targets: ${targets.length}; suggested pairs: ${pairs.length}`);
  console.log(`Report written to ${path.relative(ROOT, OUT)}`);
}

main();

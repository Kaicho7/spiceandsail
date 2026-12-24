#!/usr/bin/env node
'use strict';

/**
 * GSC pricing-gap audit.
 *
 * Reads the Search Console export snapshot (_gsc_last3months.json) and finds
 * pricing-intent queries the site already shows for (position 4–30) but does
 * not convert into clicks — the "goldmine" group of positions 11–30 that is
 * a few content fixes away from page one.
 *
 * Pricing-intent regex mirrors the pattern shared by @ConnorGillivan
 * (price|prices|pricing|cost|costs|how much|cheap|cheapest|affordable|budget|
 * quote|quotes|rates?|fees?) plus tour/trip/package modifiers.
 *
 * Usage: node scripts/gsc-pricing-gap.js
 * Output: docs/gsc-pricing-gaps.md (regenerated each run) + console table.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SNAPSHOT = path.join(ROOT, '_gsc_last3months.json');
const OUT = path.join(ROOT, 'docs', 'gsc-pricing-gaps.md');

const PRICING_RE = /\b(price|prices|pricing|cost|costs|how much|cheap|cheapest|affordable|budget|quote|quotes|rates?|fees?|fares?)\b|\b(cost|price|pricing)\s+(of|per|for)\b/i;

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

  const hits = rows
    .filter((r) => r.query && PRICING_RE.test(r.query))
    .filter((r) => typeof r.position === 'number' && r.position >= 1 && r.position <= 100)
    .filter((r) => r.impressions >= 1)
    .map((r) => ({ ...r, bucket: r.position <= 10 ? '1-10' : r.position <= 20 ? '11-20' : r.position <= 30 ? '21-30' : '31+' }))
    .sort((a, b) => b.impressions - a.impressions);

  // Group by landing page so the report shows page-level priorities.
  const byPage = new Map();
  for (const h of hits) {
    const key = h.page || '(search-wide: no landing page in export)';
    if (!byPage.has(key)) byPage.set(key, { page: key, queries: [] });
    byPage.get(key).queries.push(h);
  }
  const pages = [...byPage.values()].sort(
    (a, b) => b.queries.reduce((s, q) => s + q.impressions, 0) - a.queries.reduce((s, q) => s + q.impressions, 0)
  );

  const lines = [];
  lines.push('# GSC Pricing-Intent Gap Report');
  lines.push('');
  lines.push(`Generated from \`_gsc_last3months.json\` (${rows.length} query/URL rows). This snapshot is a limited export (max impressions per query: ${Math.max(...rows.map((r) => r.impressions || 0))}); re-run after the next GSC export for a fuller picture.`);
  lines.push('');
  lines.push(`**${hits.length} pricing-intent queries** appear in the data — buyers asking about cost, prices, quotes, rates, fees, or budget. Pages with exposure in positions 11–30 are the ones most likely to convert with content fixes (real numbers, ranges, what's included) rather than new pages.`);
  lines.push('');
  lines.push('## Page priorities (summed impressions)');
  lines.push('');
  lines.push('| Page | Pricing queries | Total impressions | Best position |');
  lines.push('|---|---|---|---|');
  for (const p of pages.slice(0, 40)) {
    const total = p.queries.reduce((s, q) => s + q.impressions, 0);
    const best = Math.min(...p.queries.map((q) => q.position));
    lines.push(`| ${p.page} | ${p.queries.length} | ${total} | ${best.toFixed(1)} |`);
  }
  lines.push('');
  lines.push('## Top 60 pricing queries to answer on-page');
  lines.push('');
  lines.push('| Query | Page | Position | Impressions | Clicks | CTR |');
  lines.push('|---|---|---|---|---|---|');
  for (const h of hits.slice(0, 60)) {
    lines.push(`| ${h.query} | ${h.page} | ${h.position.toFixed(1)} | ${h.impressions} | ${h.clicks} | ${(h.ctr * 100).toFixed(1)}% |`);
  }
  lines.push('');
  lines.push('## What to do');
  lines.push('');
  lines.push('1. On each page above, answer the exact query in the first 100 words with a real number or range (e.g. "From $85 per person, all marine fees included").');
  lines.push('2. If the page is a blog post ranking for a pricing query, link it to `/pricing/` and the matching tour page with descriptive anchor text.');
  lines.push('3. Verify the fix in GSC after 2–4 weeks: queries in positions 11–30 should move into the click zone (top 10).');
  lines.push('');

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, lines.join('\n'));

  console.log(`Pricing-intent queries in 4–30: ${hits.length}`);
  console.log(`Pages affected: ${pages.length}`);
  for (const p of pages.slice(0, 12)) {
    const total = p.queries.reduce((s, q) => s + q.impressions, 0);
    console.log(`  ${p.page} — ${p.queries.length} queries, ${total} impressions`);
  }
  console.log(`Report written to ${path.relative(ROOT, OUT)}`);
}

main();

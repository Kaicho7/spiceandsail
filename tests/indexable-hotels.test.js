'use strict';

/**
 * Gate (tiered since 2026-12-12): the 5 contracted hotels plus 25 Tier-1
 * hotels with proven GSC hotel-name demand are indexable, enriched with
 * transfer/tour modules, and listed in the sitemap. The remaining directory
 * pages stay noindex,follow and are reached from the hub via JS buttons
 * (data-hotel-card-link / index-list buttons), not crawlable anchors, so the
 * hub does not pass equity to 168 thin templated pages. Primary conversion
 * intent for Tier 1 is transfers/excursions; room referral stays secondary
 * (contracted cross-sell box).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PARTNER = [
  'the-one-resort-zanzibar',
  'le-paradis-boutique-hotel-zanzibar',
  'mkeka-spice-lodge',
  'the-island-stonetown',
  'stone-town-view-hotel'
];
const TIER1 = [
  'spice-island-hotel-resort',
  'spice-palace-hotel',
  'azanzi-beach-hotel',
  'oxygen-paje',
  'hakuna-matata-beach-lodge',
  'africa-house-hotel',
  'fruit-spice-wellness-resort',
  'emerald-zanzibar-resort-spa',
  'chapwani-private-island',
  'fundu-lagoon',
  'doubletree-by-hilton-stone-town',
  'sunshine-marine-lodge',
  'house-of-spices',
  'jambo-guest-house',
  'konokono-beach-resort',
  'tulia-zanzibar-unique-beach-resort',
  'amaan-beach-bungalows',
  'kae-funk-zanzibar',
  'the-island-pongwe-lodge',
  'fun-beach-resort',
  'hodi-hodi-zanzibar',
  'emerson-spice',
  'arabian-nights-hotel',
  'zanzibar-queen-hotel',
  'emerson-on-hurumzi'
];
// Tier-2 (added 2026-12-16): next GSC demand tier, >=10 impressions
// 2026-09-17..12-15 for non-indexable hotels (see TASKS.md). Same rules.
const TIER2 = [
  'summer-dream-lodge',
  'mizingani-seafront-hotel',
  'breezes-beach-club-spa',
  'sandies-baobab-beach-zanzibar',
  'maru-maru-hotel',
  'zanzibar-kite-paradise',
  'your-zanzibar-place',
  'white-paradise-zanzibar-resort',
  'paje-by-night',
  'ebb-flow',
  'clove-island-villas-apartments',
  'aya-beach-bungalows'
];
const INDEXABLE = [...PARTNER, ...TIER1, ...TIER2];

test('only contracted + Tier-1 hotels are indexable and in the sitemap', () => {
  const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
  const hotelUrls = [...sitemap.matchAll(/<loc>https:\/\/spiceandsail\.com\/hotels\/([^/]+)\/<\/loc>/g)]
    .map(match => match[1]);
  assert.deepEqual(hotelUrls.sort(), [...INDEXABLE].sort());

  for (const slug of INDEXABLE) {
    const html = fs.readFileSync(path.join(DIST, 'hotels', slug, 'index.html'), 'utf8');
    assert.ok(!/<meta name="robots" content="noindex/i.test(html), slug + ' must be indexable');
  }

  for (const slug of ['kholle-house', 'baraka-beach-bungalows', 'tembo-house-hotel']) {
    const html = fs.readFileSync(path.join(DIST, 'hotels', slug, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex,follow"/i, slug + ' must be noindex');
    assert.ok(!html.includes('Tours and excursions from'), slug + ' must not carry Tier-1 enrichment');
  }

  // Tier-1 enrichment: zone airport-transfer pricing + nearby tours/cross-sell.
  const spiceIsland = fs.readFileSync(path.join(DIST, 'hotels', 'spice-island-hotel-resort', 'index.html'), 'utf8');
  assert.match(spiceIsland, /Private airport transfer from ZNZ Airport/, 'Tier-1 page must carry transfer module');
  assert.match(spiceIsland, /\$48 sedan/, 'Tier-1 page must show catalogue transfer price');
  assert.match(spiceIsland, /Tours and excursions from Spice Island/, 'Tier-1 page must list nearby tours');
  assert.match(spiceIsland, /Compare Official Contracted Partner Hotels/, 'room referral stays secondary cross-sell');

  const directory = fs.readFileSync(path.join(DIST, 'hotels', 'index.html'), 'utf8');
  assert.ok(directory.includes('Our 5 Contracted Hotels'), 'directory must feature the contracted hotels');
  const totalIndexRefs = (directory.match(/data-hotel-index-link/g) || []).length;
  assert.ok(totalIndexRefs >= 198, 'directory must still reference all 198 properties (anchors + buttons)');
  const crawlableIndexLinks = (directory.match(/<a [^>]*data-hotel-index-link/g) || []).length;
  assert.equal(crawlableIndexLinks, INDEXABLE.length,
    'only indexable hotels may be crawlable anchors in the directory index list');
  assert.ok((directory.match(/data-hotel-card-link/g) || []).length > 0,
    'long-tail hotel cards must navigate via JS buttons, not crawlable links');
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const readDist = (rel) => fs.readFileSync(path.join(DIST, rel), 'utf8');

test('2026-12 audit: airport-to-jambiani route built and linked from hub and area', () => {
  const jambiani = readDist('transfers/airport-to-jambiani/index.html');
  assert.match(jambiani, /Private Transfer From Zanzibar Airport to Jambiani/);
  assert.match(jambiani, /Reserve transfer, pay driver on arrival/);
  assert.match(jambiani, /"@type":\s*"Service"/);
  assert.match(jambiani, /"@type":\s*"FAQPage"/);

  assert.match(readDist('transfers/index.html'), /href="\/transfers\/airport-to-jambiani\/"/);
  assert.match(readDist('areas/jambiani/index.html'), /href="\/transfers\/airport-to-jambiani\/"/);
});

test('2026-12 audit: new comparison & ethical guides built with BlogPosting schema', () => {
  for (const slug of [
    'safari-blue-vs-nakupenda',
    'chumbe-vs-mnemba',
    'nungwi-vs-paje',
    'ethical-dolphin-tours-zanzibar',
    'private-vs-shared-tours-zanzibar',
    'zanzibar-in-rainy-season',
  ]) {
    const html = readDist(`blog/${slug}/index.html`);
    assert.match(html, /"@type":\s*"BlogPosting"/, `${slug} must emit BlogPosting schema`);
    assert.match(html, /"contributor"/, `${slug} must include named contributor`);
  }

  for (const frRoute of ['aeroport-nungwi', 'aeroport-paje', 'aeroport-stone-town']) {
    const html = readDist(`fr/transferts/${frRoute}/index.html`);
    assert.match(html, /"@type":\s*"Service"/, `${frRoute} must emit Service schema`);
    assert.match(html, /hreflang="fr"/, `${frRoute} must emit French hreflang`);
  }
});

test('2026-12 audit: booking clarity, 3-line payment box, trust bar & compare link', () => {
  const safariBlue = readDist('tours/safari-blue/index.html');
  assert.match(safariBlue, /Request final tour confirmation/);
  assert.match(safariBlue, /Due now:/);
  assert.match(safariBlue, /Accepted payment methods:/);
  assert.match(safariBlue, /Human confirmation from Mbuzini/);
  assert.match(safariBlue, /href="\/compare-tours\/"/);

  const mnemba = readDist('tours/mnemba-snorkeling/index.html');
  assert.match(mnemba, /do not land on the island/i);
});

test('2026-12 audit: health-safety medical review, about safety proof & independent review CTA', () => {
  const hs = readDist('health-safety/index.html');
  assert.match(hs, /Last reviewed:/);
  assert.match(hs, /wwwnc\.cdc\.gov/);
  assert.match(hs, /who\.int/);

  const about = readDist('about/index.html');
  assert.match(about, /Vehicle &amp; Passenger Insurance:/);
  assert.match(about, /Boat Licensing &amp; Safety Standards:/);

  const tours = readDist('tours/index.html');
  assert.match(tours, /Independent Google Review/i);
  assert.doesNotMatch(tours, />Book Now</);
});

test('2026-12 audit: granular conversion tracking events enabled in track API & client config', async () => {
  const { setGlobalStore, createStore } = require('../src/lib/concierge/store');
  const { handler } = require('../src/lib/api/track');
  const mem = createStore('memory');
  setGlobalStore(mem);
  const res = await handler({
    httpMethod: 'POST',
    headers: {
      origin: 'https://spiceandsail.com',
      'user-agent': 'Mozilla/5.0',
      'x-forwarded-for': '198.51.100.77',
    },
    body: JSON.stringify({ event: 'whatsapp_click_transfer', funnel: 'transfers', page: '/transfers/' }),
  });
  assert.strictEqual(res.statusCode, 204);
  const dayKey = 'stats:' + new Date().toISOString().slice(0, 10);
  const stored = await mem.getJSON(dayKey);
  assert.strictEqual(stored.events.whatsapp_click_transfer, 1);
});

test('2026-12 trends audit: core tour pages target tour/Zanzibar queries cleanly without markdown artifacts', () => {
  const jozani = readDist('tours/jozani-forest/index.html');
  assert.match(jozani, /<title>Jozani Forest Tour Zanzibar \(\$50–\$95\) \| Spice and Sail<\/title>/);
  assert.doesNotMatch(jozani, /\*Piliocolobus kirkii\*/);
  assert.doesNotMatch(jozani, /Marine conservation fees included/);

  const prison = readDist('tours/prison-island-nakupenda/index.html');
  assert.match(prison, /<title>Prison Island Tour &amp; Nakupenda \| Spice and Sail<\/title>/);
  assert.match(prison, /href="\/blog\/safari-blue-vs-nakupenda\/"/);

  const dolphin = readDist('tours/kizimkazi-dolphin-tour/index.html');
  assert.match(dolphin, /<title>Dolphin Tour Zanzibar \(Kizimkazi\) \| Spice and Sail<\/title>/);
  assert.match(dolphin, /href="\/blog\/ethical-dolphin-tours-zanzibar\/"/);

  const dhow = readDist('tours/sunset-dhow-cruise/index.html');
  assert.match(dhow, /<title>Zanzibar Sunset Dhow Cruise \(\$30–\$95\) \| Spice &amp; Sail<\/title>/);

  const safariBlue = readDist('tours/safari-blue/index.html');
  assert.match(safariBlue, /<title>Safari Blue Tour Zanzibar \(\$85–\$150\) \| Spice &amp; Sail<\/title>/);

  const stoneTown = readDist('tours/stone-town-walking-tour/index.html');
  assert.doesNotMatch(stoneTown, /Marine conservation fees included/);

  const spiceFarm = readDist('tours/spice-farm/index.html');
  assert.doesNotMatch(spiceFarm, /\*madafu\*/);

  const toursHub = readDist('tours/index.html');
  for (const href of [
    '/tours/prison-island-nakupenda/',
    '/tours/safari-blue/',
    '/tours/sunset-dhow-cruise/',
    '/tours/spice-farm/',
    '/tours/kizimkazi-dolphin-tour/',
    '/tours/jozani-forest/',
  ]) {
    assert.ok(toursHub.includes(`href="${href}"`), `tours hub quick-answer must link to ${href}`);
  }
});

test('2026-12 trends expansion: all 8 topical cluster guides built with BlogPosting schema & contributor', () => {
  const clusterSlugs = [
    'zanzibar-diving-snorkeling-guide',
    'zanzibar-vs-pemba-vs-mafia',
    'zanzibar-water-sports-kitesurfing',
    'zanzibar-deep-sea-fishing-guide',
    'zanzibar-vs-mainland-safari-guide',
    'getting-around-zanzibar-transport',
    'stone-town-forodhani-swahili-food',
    'stone-town-vs-nungwi-and-turtles',
  ];
  for (const slug of clusterSlugs) {
    const html = readDist(`blog/${slug}/index.html`);
    assert.match(html, /"@type":\s*"BlogPosting"/, `${slug} must emit BlogPosting schema`);
    assert.match(html, /"contributor"/, `${slug} must include named contributor`);
  }

  const visa = readDist('blog/zanzibar-visa-guide-2026/index.html');
  assert.match(visa, /Strict Plastic Bag Ban/);
  assert.match(visa, /TCAA/);

  const llms = readDist('llms.txt');
  for (const slug of clusterSlugs) {
    assert.ok(llms.includes(`/blog/${slug}/`), `llms.txt must index ${slug}`);
  }
});

test('2026-12 Ahrefs audit: zero Schema.org type/prop regressions, zero dead links, >=100ch descriptions, and strong internal linking', () => {
  const privacy = readDist('privacy/index.html');
  const descMatch = privacy.match(/<meta\s+name="description"\s+content="([^"]*)"/);
  assert.ok(descMatch && descMatch[1].length >= 100 && descMatch[1].length <= 160, 'privacy meta description must be 100-160 chars');

  const kitesurf = readDist('blog/zanzibar-water-sports-kitesurfing/index.html');
  assert.ok(!kitesurf.includes('/blog/best-time-to-visit-zanzibar-2026/'), 'broken blog link must be fixed');

  const packing = readDist('blog/zanzibar-packing-guide/index.html');
  assert.ok(!packing.includes('/blog/zanzibar-visa-guide-2025/'), 'redirected 2025 visa link must be gone');

  const transfers = readDist('transfers/index.html');
  assert.ok(!transfers.includes('serviceMobileApp'), 'ServiceChannel must not emit invalid serviceMobileApp');

  const hotelsIndex = readDist('hotels/index.html');
  assert.ok(!hotelsIndex.includes('"@type":"LodgingBusiness"') || !hotelsIndex.includes('"lowPrice"'), 'LodgingBusiness Offer must use price, not lowPrice');

  const stoneTownArea = readDist('areas/stone-town/index.html');
  assert.ok(stoneTownArea.includes('/attractions/house-of-wonders/'), 'Stone Town area must link Stone Town attractions');

  for (const rel of ['index.html', 'tours/safari-blue/index.html', 'hotels/index.html', 'transfers/index.html']) {
    const html = readDist(rel);
    assert.ok(!html.includes('"TourOperator"'), `${rel} must not emit invalid TourOperator type`);
  }

  const about = readDist('about/index.html');
  assert.match(about, /<noscript data-nosnippet>/, 'noscript banner must carry data-nosnippet to keep search snippets clean');
});

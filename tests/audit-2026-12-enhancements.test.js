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

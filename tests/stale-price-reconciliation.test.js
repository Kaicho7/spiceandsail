'use strict';
/**
 * Guards the post-da9482d price reconciliation: rendered pages must use current
 * concierge-catalogue.json rates and must not retain superseded published prices.
 * Precondition: npm run build has produced dist/.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readDist = (rel) => fs.readFileSync(path.join(DIST, rel), 'utf8');

test('reconciled: current transfer rates render across hubs and route pages', () => {
  const hub = readDist('transfers/index.html');
  for (const current of [
    '$25 sedan / $40 van',
    '$38 sedan / $55 van',
    '$49 sedan / $62 van',
    '$48 sedan / $62 van',
    '$45 sedan / $60 van',
    '$55 sedan / $68 van',
    '$60 sedan / $72 van',
  ]) {
    assert.ok(hub.includes(current), `transfers hub must include ${current}`);
  }
  const routePages = {
    'transfers/airport-to-stone-town/index.html': ['$25', '$40'],
    'transfers/airport-to-fumba/index.html': ['$38', '$55'],
    'transfers/airport-to-nungwi/index.html': ['$49', '$62'],
    'transfers/airport-to-paje/index.html': ['$48', '$62'],
    'transfers/airport-to-matemwe/index.html': ['$45', '$60'],
    'transfers/airport-to-kizimkazi/index.html': ['$55', '$68'],
    'transfers/stone-town-to-nungwi/index.html': ['$60', '$72'],
  };
  for (const [rel, prices] of Object.entries(routePages)) {
    const html = readDist(rel);
    for (const price of prices) assert.ok(html.includes(price), `${rel} must include ${price}`);
  }
});

test('reconciled: localized transfer pages render current catalogue prices', () => {
  const checks = {
    'de/transfers/index.html': ['$25 sedan / $40 van', '$49 sedan / $62 van'],
    'de/transfers/airport-to-fumba/index.html': ['$38', '$55'],
    'fr/transferts/aeroport-paje/index.html': ['$48', '$62'],
    'fr/transferts/stone-town-nungwi/index.html': ['$60', '$72'],
    'es/traslados/aeropuerto-nungwi/index.html': ['$49', '$62'],
    'it/trasferimenti/stone-town-nungwi/index.html': ['$60', '$72'],
    'nl/transfers/luchthaven-paje/index.html': ['$48', '$62'],
  };
  for (const [rel, prices] of Object.entries(checks)) {
    const html = readDist(rel);
    for (const price of prices) assert.ok(html.includes(price), `${rel} must include ${price}`);
  }
});

test('reconciled: area transport cards use current published sedan rates', () => {
  const expected = {
    nungwi: [49, 60], kendwa: [49, 60], matemwe: [45, 52], kiwengwa: [45, 52],
    paje: [48, 55], jambiani: [48, 55], bwejuu: [48, 55], michamvi: [55, 62],
    pongwe: [45, 52], kizimkazi: [55, 62], fumba: [38, 38], 'stone-town': [25, 0],
  };
  for (const [slug, [airport, stoneTown]] of Object.entries(expected)) {
    const html = readDist(`areas/${slug}/index.html`);
    const rates = [...html.matchAll(/Private taxi:<\/strong>\s*\$(\d+)/g)].map((m) => Number(m[1]));
    assert.ok(rates.includes(airport), `${slug} airport private taxi must be $${airport}`);
    if (stoneTown > 0) assert.ok(rates.includes(stoneTown), `${slug} Stone Town private taxi must be $${stoneTown}`);
  }
});

test('reconciled: tour and safari pages render current catalogue displays', () => {
  const checks = {
    'tours/prison-island-nakupenda/index.html': ['$85–$165'],
    'tours/nakupenda-sandbank/index.html': ['$85–$115'],
    'tours/mnemba-snorkeling/index.html': ['$75–$135'],
    'tours/sunset-dhow-cruise/index.html': ['$30–$95'],
    'tours/selous-nyerere-fly-in-safari/index.html': ['$775–$1,150'],
    'experiences/private-catamaran-charter/index.html': ['$950–$1,850'],
    'it/esperienze/private-catamaran-charter/index.html': ['$950–$1,850', '$1.850', '$950'],
    'de/erlebnisse/private-catamaran-charter/index.html': ['$950–$1,850', '$1.850', '$950'],
    'fr/experiences/private-catamaran-charter/index.html': ['950 $ à 1 850 $', '1 850 $', '950 $'],
    'blog/how-many-days-in-zanzibar/index.html': ['$775–$1,150'],
    'vs/taxi-trip-zanzibar/index.html': ['$49 sedan', '$40 vs our $49'],
  };
  for (const [rel, needles] of Object.entries(checks)) {
    const html = readDist(rel);
    for (const needle of needles) assert.ok(html.includes(needle), `${rel} must include ${needle}`);
  }
});

test('reconciled: superseded published price strings are absent from rendered pages', () => {
  const stale = [
    '$18–$50', '$18–$35', '$45–$50', '$30–$45',
    '$75–$85', '$85–$95', '$670–$1,100', '$850–$1,950',
    'up to 4 guests)',
    '$1.750', '$2.050', '1 750 $', '2 050 $',
  ];
  const hits = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) {
        const html = fs.readFileSync(full, 'utf8');
        for (const value of stale) {
          if (html.includes(value)) hits.push(`${path.relative(DIST, full)} contains ${value}`);
        }
      }
    }
  };
  walk(DIST);
  assert.deepEqual(hits, []);
});

test('reconciled: concierge transfer quick replies and vehicle labels are current', () => {
  const js = read('public/js/concierge-v2.js');
  for (const current of ['Stone Town $25', 'Nungwi/Kendwa $49', 'Paje/Jambiani $48', 'Matemwe $45', 'Kizimkazi $55', '$25–$40 per vehicle']) {
    assert.ok(js.includes(current), `concierge-v2.js must include ${current}`);
  }
  for (const old of ['Stone Town $18', 'Nungwi/Kendwa $45', 'Paje/Jambiani $45', 'Matemwe $40', 'Kizimkazi $50', '$18–$50 per vehicle']) {
    assert.ok(!js.includes(old), `concierge-v2.js must not retain ${old}`);
  }
  const i18n = read('public/js/i18n-currency.js');
  assert.ok(i18n.includes('per vehicle (1–6 guests)'));
  assert.ok(i18n.includes('pro Fahrzeug (1–6 Personen)'));
});

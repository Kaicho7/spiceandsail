'use strict';

/**
 * Regression guards for the 2026-12-25 audit sweep:
 * 1. The header language selector offers all 9 locales; i18n-currency.js must
 *    know every one of them (ES/NL were missing from LANGS, so selecting them
 *    silently did nothing).
 * 2. Hotel JSON-LD must not claim a "$" priceRange when no rate data exists.
 * 3. The free-map guide must link to the built best-time-to-visit blog URL.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('i18n-currency.js knows every language offered by the header selector', () => {
  const header = read('src/_includes/header.njk');
  const selectMatch = header.match(/<select id="langSelect"[\s\S]*?<\/select>/);
  assert.ok(selectMatch, 'header must contain #langSelect');
  const options = [...selectMatch[0].matchAll(/<option value="([a-z]{2})"/g)].map((m) => m[1]);
  assert.deepEqual(options, ['en', 'it', 'de', 'fr', 'pl', 'ar', 'ru', 'es', 'nl']);

  const code = read('public/js/i18n-currency.js');
  const langsStart = code.indexOf('var LANGS = {');
  const langsEnd = code.indexOf('var DICT =', langsStart);
  const langsBlock = code.slice(langsStart, langsEnd);
  for (const lang of options) {
    assert.ok(langsBlock.includes(`${lang}: {`), `LANGS must configure ${lang}`);
  }

  const waStart = code.indexOf('var WA_GREETINGS = {');
  const waEnd = code.indexOf('};', waStart);
  const waBlock = code.slice(waStart, waEnd);
  for (const lang of options) {
    assert.ok(waBlock.includes(`${lang}:`), `WA_GREETINGS must configure ${lang}`);
  }

  assert.ok(code.includes("includedLanguages: 'en,it,de,fr,pl,ar,ru,es,nl'"), 'Google Translate fallback must include es and nl');
  assert.doesNotThrow(() => new Function(code), 'i18n-currency.js must be syntactically valid');
});

test('hotel JSON-LD only emits priceRange when a verified from-rate exists', () => {
  const hotelsDir = path.join(DIST, 'hotels');
  const slugs = fs.readdirSync(hotelsDir).filter((d) => fs.existsSync(path.join(hotelsDir, d, 'index.html')));
  assert.ok(slugs.length >= 190, 'expected the full hotel directory in dist');

  let withRange = 0;
  let withOffer = 0;
  for (const slug of slugs) {
    const html = fs.readFileSync(path.join(hotelsDir, slug, 'index.html'), 'utf8');
    const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    let hotel = null;
    for (const block of blocks) {
      const data = JSON.parse(block[1]);
      const items = Array.isArray(data['@graph']) ? data['@graph'] : [data];
      for (const item of items) {
        if (item['@type'] === 'Hotel') hotel = item;
      }
    }
    assert.ok(hotel, `${slug}: Hotel JSON-LD missing`);
    if (hotel.priceRange) {
      withRange++;
      assert.ok(hotel.makesOffer, `${slug}: priceRange "${hotel.priceRange}" emitted without a makesOffer rate`);
    }
    if (hotel.makesOffer) withOffer++;
  }
  assert.equal(withRange, withOffer, 'priceRange and makesOffer must appear together');
  assert.ok(withRange >= 1 && withRange < 10, `expected only rate-backed hotels to carry priceRange, got ${withRange}`);
});

test('i18n-currency price tokenizer handles thousands separators and FR suffix prices', () => {
  const src = read('public/js/i18n-currency.js');
  const start = src.indexOf('var PRICE_NUM =');
  const end = src.indexOf('function scanAndTagUsdPrices()');
  assert.ok(start >= 0 && end > start, 'price tokenizer block must exist');
  const { PRICE_TOKEN_RE, parseUsdToken } = new Function(
    src.slice(start, end) + '; return { PRICE_TOKEN_RE, parseUsdToken };'
  )();

  const parse = (text) => {
    PRICE_TOKEN_RE.lastIndex = 0;
    const out = [];
    let m;
    while ((m = PRICE_TOKEN_RE.exec(text)) !== null) {
      const minTok = m[1] !== undefined ? m[1] : m[3];
      const maxTok = m[1] !== undefined ? m[2] : m[4];
      out.push({ min: parseUsdToken(minTok), max: maxTok ? parseUsdToken(maxTok) : null });
    }
    return out;
  };

  assert.deepEqual(parse('$1,150'), [{ min: 1150, max: null }]);
  assert.deepEqual(parse('$950–$1,850'), [{ min: 950, max: 1850 }]);
  assert.deepEqual(parse('$95–$1,950'), [{ min: 95, max: 1950 }]);
  assert.deepEqual(parse('$1.150'), [{ min: 1150, max: null }]);
  assert.deepEqual(parse('$1.150–$1.850'), [{ min: 1150, max: 1850 }]);
  assert.deepEqual(parse('$5.00'), [{ min: 5, max: null }]);
  assert.deepEqual(parse('1 850 $'), [{ min: 1850, max: null }]);
  assert.deepEqual(parse('950 $ à 1 850 $'), [{ min: 950, max: 1850 }]);
  assert.deepEqual(parse('1 150 $, journée 1 850 $'), [{ min: 1150, max: null }, { min: 1850, max: null }]);
  assert.deepEqual(parse('$50–$60 USD'), [{ min: 50, max: 60 }]);
});

test('free-zanzibar-map links to the built best-time-to-visit blog URL', () => {
  const src = read('src/pages/guides/free-zanzibar-map.njk');
  assert.ok(src.includes('href="/blog/best-time-to-visit-zanzibar/"'), 'guide must link to the built blog URL');
  assert.ok(!src.includes('/blog/best-time-to-visit-zanzibar-2026/'), 'guide must not link to the unbuilt -2026 URL');

  const distHtml = read('dist/guides/free-zanzibar-map/index.html');
  assert.ok(distHtml.includes('href="/blog/best-time-to-visit-zanzibar/"'));
  assert.ok(!distHtml.includes('/blog/best-time-to-visit-zanzibar-2026/'));
  assert.ok(fs.existsSync(path.join(DIST, 'blog', 'best-time-to-visit-zanzibar', 'index.html')), 'target blog page must exist in dist');
});

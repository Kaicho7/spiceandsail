'use strict';
/**
 * Regression guards for the 2026-11-29 audit fixes.
 * Precondition: npm run build has produced dist/.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const read = (p) => fs.readFileSync(p, 'utf8');
const built = (p) => path.join(DIST, p);

function walk(dir, cb) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, cb);
    else cb(full);
  }
}

test('audit: no inline catalogue payload survives into rendered pages', () => {
  const widget = read(path.join(ROOT, 'src/_includes/concierge-widget.njk'));
  assert.ok(!widget.includes('id="sns-catalogue-data"'), 'widget must fetch public data on demand');
  for (const rel of ['public/js/concierge-v2.js', 'dist/js/concierge-v2.js']) {
    assert.ok(!read(path.join(ROOT, rel)).includes('sns-catalogue-data'), rel + ' must not retain the inline-catalogue fallback');
  }
  for (const rel of ['index.html', 'hotels/index.html', 'transfers/index.html', 'tours/safari-blue/index.html']) {
    assert.ok(!read(built(rel)).includes('id="sns-catalogue-data"'), rel + ' must not inline the catalogue');
  }
  for (const rel of ['js/hotels-page.js', 'js/transfer-calculator.js']) {
    const js = read(built(rel));
    assert.ok(js.length > 1000, rel + ' must contain the extracted controller');
    assert.ok(!js.includes('{{'), rel + ' must be fully rendered');
  }
});

test('audit: internal pricing intelligence is absent from source output and public APIs', async () => {
  const { handler: catalogueHandler } = require('../src/lib/api/catalogue');
  const { handler: quoteHandler } = require('../src/lib/api/quote');
  const cat = await catalogueHandler({ httpMethod: 'GET', headers: {}, rawUrl: 'https://spiceandsail.com/api/catalogue' });
  const quote = await quoteHandler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ serviceSlugs: ['safari-blue'], adults: 2, children: 0 }) });
  for (const body of [cat.body, quote.body]) {
    assert.doesNotMatch(body, /basisNote|savingsVsViator|savingsPercent|market scan|TripCanvas/);
  }
  for (const rel of ['index.html', 'tours/safari-blue/index.html']) {
    assert.doesNotMatch(read(built(rel)), /basisNote|savingsVsViator|savingsPercent|market scan|TripCanvas/);
  }
});

test('audit: no unverified ZCT licence claim is published', () => {
  for (const root of [path.join(ROOT, 'src'), DIST]) {
    walk(root, (file) => {
      if (!/\.(njk|html|json|txt|js)$/i.test(file)) return;
      assert.ok(!read(file).includes('2026-ZCT-001'), 'unverified licence number found in ' + file);
    });
  }
});

test('audit: security contact file is published', () => {
  const p = built('.well-known/security.txt');
  assert.ok(fs.existsSync(p), 'dist/.well-known/security.txt must be copied by the build');
  const body = read(p);
  assert.match(body, /^Contact: mailto:philip\.jumbe@spiceandsail\.com/m);
  assert.match(body, /^Expires: 2027-11-29T23:59:59Z/m);
});

test('audit: every built tour page has related-tour cross-sell links', () => {
  const dir = built('tours');
  const pages = fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(dir, e.name, 'index.html'))
    .filter((p) => fs.existsSync(p));
  assert.ok(pages.length >= 15, 'expected the tour catalogue to be built');
  for (const p of pages) {
    const html = read(p);
    assert.match(html, /class="tour-section related-tours"/, p + ' must expose related tours');
    assert.match(html, /href="\/tours\//, p + ' must link back to the tour catalogue');
  }
});

test('audit: retired blog slugs redirect to built canonical pages', () => {
  const rules = read(path.join(ROOT, '_redirects')).split('\n').map((line) => line.trim().split(/\s+/));
  const pairs = {
    '/blog/best-time-to-visit-zanzibar-2025/': '/blog/best-time-to-visit-zanzibar/',
    '/blog/zanzibar-airport-transfer-guide/': '/blog/zanzibar-airport-transfer-cost-2026/',
    '/blog/zanzibar-malaria-health-guide-2025/': '/blog/zanzibar-malaria-health-guide-2026/',
    '/blog/zanzibar-marine-park-fees-2025/': '/blog/zanzibar-marine-fees-explained/',
    '/blog/zanzibar-packing-list-2025/': '/blog/zanzibar-packing-guide/',
    '/blog/zanzibar-visa-guide-2025/': '/blog/zanzibar-visa-guide-2026/',
  };
  const sitemap = read(built('sitemap.xml'));
  for (const [retired, canonical] of Object.entries(pairs)) {
    assert.ok(rules.some((parts) => parts[0] === retired && parts[1] === canonical && parts[2] === '301'),
      'missing redirect ' + retired + ' -> ' + canonical);
    assert.ok(fs.existsSync(built(canonical.replace(/^\//, '') + 'index.html')), canonical + ' must resolve');
    assert.ok(!sitemap.includes(retired), 'retired slug must not be in sitemap: ' + retired);
  }
});

test('audit: localized homepages have imagery and the trusted reviews component', () => {
  for (const lang of ['it', 'de', 'fr', 'pl', 'ar', 'ru']) {
    const html = read(built(lang + '/index.html'));
    assert.match(html, /<img\b/, lang + ' homepage must include a real image');
    assert.match(html, /id="reviews-section"/, lang + ' homepage must include reviews');
    assert.match(html, /src="\/js\/live-reviews\.js"/, lang + ' homepage must load the review sync');
  }
});

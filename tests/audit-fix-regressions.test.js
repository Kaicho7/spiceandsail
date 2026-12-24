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
    '/blog/zanzibar-packing-list-2025/': '/packing-guide/',
    '/blog/zanzibar-packing-guide/': '/packing-guide/',
    '/blog/zanzibar-vs-mainland-safari-guide/': '/blog/safari-from-zanzibar-guide/',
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

test('audit: no-trailing-slash redirects cover legacy visa and fishing URLs', () => {
  const rules = read(path.join(ROOT, '_redirects')).split('\n').map((line) => line.trim().split(/\s+/));
  const pairs = {
    '/blog/zanzibar-visa-guide-2025': '/blog/zanzibar-visa-guide-2026/',
    '/experiences/deep-sea-fishing/': '/blog/zanzibar-deep-sea-fishing-guide/',
    '/experiences/deep-sea-fishing': '/blog/zanzibar-deep-sea-fishing-guide/',
  };
  for (const [source, canonical] of Object.entries(pairs)) {
    assert.ok(rules.some((parts) => parts[0] === source && parts[1] === canonical && parts[2] === '301'),
      'missing redirect ' + source + ' -> ' + canonical);
    assert.ok(fs.existsSync(built(canonical.replace(/^\//, '') + 'index.html')), canonical + ' must resolve');
  }
});

test('audit: pricing table labels non-person bases from the catalogue', () => {
  const html = read(built('pricing/index.html'));
  assert.match(html, /\$1,150–\$2,050<\/strong> per boat/);
  assert.match(html, /\$120–\$120<\/strong> per quad/);
  assert.match(html, /\$180–\$260<\/strong> per night/);
  assert.ok(!html.includes('$1,150–$2,050</strong> per person'));
  const llms = read(built('llms.txt'));
  assert.match(llms, /Private Luxury Catamaran Charter \(experience\): \$1,150–\$2,050 per boat/);
});

test('audit: localized homepages have imagery and the trusted reviews component', () => {
  for (const lang of ['it', 'de', 'fr', 'pl', 'ar', 'ru']) {
    const html = read(built(lang + '/index.html'));
    assert.match(html, /<img\b/, lang + ' homepage must include a real image');
    assert.match(html, /id="reviews-section"/, lang + ' homepage must include reviews');
    assert.match(html, /src="\/js\/live-reviews\.js(?:\?v=[^"]+)?"/, lang + ' homepage must load the review sync');
  }
});

test('audit: hotels and areas pages render interpolated translations cleanly', () => {
  const hotelsHtml = read(built('hotels/index.html'));
  const areasHtml = read(built('areas/index.html'));
  assert.doesNotMatch(hotelsHtml, /\{\{[^}]+\}\}/, 'hotels/index.html must not contain raw Nunjucks braces');
  assert.doesNotMatch(hotelsHtml, /\\\$/, 'hotels/index.html must not contain escaped dollar signs');
  assert.doesNotMatch(areasHtml, /\{\{[^}]+\}\}/, 'areas/index.html must not contain raw Nunjucks braces');
  assert.doesNotMatch(areasHtml, /→\s*→/, 'areas/index.html must not render duplicate arrows');
  assert.match(areasHtml, /Explore Stone Town →/);
  assert.match(hotelsHtml, /Browse all 198 Zanzibar properties/);
  assert.doesNotMatch(hotelsHtml, /&lt;strong&gt;/, 'hotels/index.html must not double-escape <strong>');
  assert.doesNotMatch(read(built('ru/index.html')), /&lt;bdi/, 'ru/index.html must not double-escape <bdi>');
  assert.doesNotMatch(read(built('ar/index.html')), /&lt;bdi/, 'ar/index.html must not double-escape <bdi>');
});

test('audit: retired marketplace pages are absent from dist and redirected cleanly', () => {
  assert.strictEqual(fs.existsSync(built('marketplace/index.html')), false, 'dist/marketplace/index.html must not exist');
  assert.strictEqual(fs.existsSync(built('marketplace/submit/index.html')), false, 'dist/marketplace/submit/index.html must not exist');
  const redirects = read(path.join(ROOT, '_redirects'));
  assert.doesNotMatch(redirects, /\b301!/, '_redirects must not use unsupported 301! force syntax');
  assert.match(redirects, /^\/marketplace\s+\/experiences\/\s+301$/m);
  assert.match(redirects, /^\/marketplace\/\s+\/experiences\/\s+301$/m);
  assert.match(redirects, /^\/marketplace\/\*\s+\/experiences\/\s+301$/m);
});

test('audit: active sns-chat widget emits documented GA4 key events', () => {
  const snsChat = read(path.join(ROOT, 'public/js/sns-chat.js'));
  assert.ok(snsChat.includes("'concierge_start'"));
  assert.ok(snsChat.includes("'lead_submitted'"));
  assert.ok(snsChat.includes("'whatsapp_click'"));
});

test('audit: review-capture and payment-link enforce payload bounds and safe responses', async () => {
  const { handler: rcHandler } = require('../src/lib/api/review-capture');
  const { handler: plHandler } = require('../src/lib/api/payment-link');

  const optRes = await rcHandler({ httpMethod: 'OPTIONS', headers: { origin: 'https://spiceandsail.com' } });
  assert.strictEqual(optRes.statusCode, 204);
  assert.strictEqual(optRes.headers['Access-Control-Allow-Origin'], 'https://spiceandsail.com');

  const badPhone = await rcHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com', 'x-forwarded-for': '203.0.113.41' },
    body: JSON.stringify({ phone: 'not-a-phone', serviceType: 'tour' }),
  });
  assert.strictEqual(badPhone.statusCode, 400);

  const bigRc = await rcHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com' },
    body: 'x'.repeat(20000),
  });
  assert.strictEqual(bigRc.statusCode, 413);

  const bigPl = await plHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com' },
    body: 'x'.repeat(20000),
  });
  assert.strictEqual(bigPl.statusCode, 413);

  const plSrc = read(path.join(ROOT, 'src/lib/api/payment-link.js'));
  assert.doesNotMatch(plSrc, /merchant_id=\$\{process\.env\.DPO_COMPANY_TOKEN\}/);
});

test('audit: zero orphan sitemap URLs, valid social links, header WhatsApp prefill, and /tour redirect', () => {
  const sm = read(built('sitemap.xml'));
  const locs = [...sm.matchAll(/<loc>(https:\/\/spiceandsail\.com([^<]*))<\/loc>/g)].map((m) => m[2] || '/');
  const inlinks = new Map(locs.filter((u) => u !== '/').map((u) => [u, 0]));
  walk(DIST, (file) => {
    if (!file.endsWith('.html')) return;
    const rel = '/' + path.relative(DIST, file).replace(/index\.html$/, '');
    const html = read(file);
    for (const m of html.matchAll(/href=["'](\/[^"'#?]+)/g)) {
      let target = m[1];
      if (!target.endsWith('/') && !target.includes('.')) target += '/';
      if (target !== rel && inlinks.has(target)) {
        inlinks.set(target, inlinks.get(target) + 1);
      }
    }
  });
  const orphans = [...inlinks.entries()].filter(([, c]) => c === 0).map(([u]) => u);
  assert.deepEqual(orphans, [], 'sitemap URLs with 0 incoming links: ' + orphans.join(', '));

  const site = JSON.parse(read(path.join(ROOT, 'src/data/site.json')));
  assert.strictEqual(site.social.tripadvisor, '', 'dead 404 TripAdvisor URL must stay cleared until verified');

  const redirects = read(path.join(ROOT, '_redirects'));
  assert.match(redirects, /^\/tour\/\*\s+\/tours\/:splat\s+301$/m);

  const header = read(path.join(ROOT, 'src/_includes/header.njk'));
  assert.match(header, /wa\.me\/\{\{\s*site\.contact\.whatsapp\s*\}\}\?text=/);

  const over60 = [];
  walk(DIST, (file) => {
    if (!file.endsWith('.html')) return;
    const html = read(file);
    if (/noindex/i.test(html)) return;
    const m = html.match(/<title>(.*?)<\/title>/is);
    if (m) {
      const t = m[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").trim();
      if (t.length > 60) over60.push(`${t.length}: ${path.relative(DIST, file)} (${t})`);
    }
  });
  assert.deepEqual(over60, [], 'indexable titles exceeding 60 chars:\n' + over60.join('\n'));
});

test('audit: deposit consistency, Mnemba/Safari Blue accuracy, SLA & address separation', () => {
  const cat = JSON.parse(read(path.join(ROOT, 'src/data/concierge-catalogue.json')));
  const zeroDepositErrors = cat.services
    .filter((s) => s.pricing && s.pricing.depositPercent > 0 && !(s.pricing.depositAmount > 0))
    .map((s) => s.slug);
  assert.deepEqual(zeroDepositErrors, [], 'services with depositPercent > 0 must have depositAmount > 0');

  const toursHtml = read(built('tours/index.html'));
  assert.doesNotMatch(toursHtml, /20% deposit \(\$0\)/i);

  const safariBlue = read(built('tours/safari-blue/index.html'));
  assert.doesNotMatch(safariBlue, /Zero deposit - pay on arrival/i);
  assert.doesNotMatch(safariBlue, /no broker markup/i);
  assert.doesNotMatch(safariBlue, /Replies &lt;15 min/i);

  const mnemba = read(built('tours/mnemba-snorkeling/index.html'));
  assert.doesNotMatch(mnemba, /\$45–\$115/);
  assert.doesNotMatch(mnemba, /listed separately for shared option/i);
  assert.doesNotMatch(mnemba, /Replies &lt;15 min/i);

  const contact = read(built('contact/index.html'));
  assert.match(contact, /Operations Desk:/);
  assert.match(contact, /Registered Office:/);
  assert.match(contact, /Z0000093570/);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('ui-ux: travel-guide uses realistic >=$22 dorm rate and clean 3-column cost table without $11', () => {
  const src = read('src/pages/travel-guide.njk');
  const built = read('dist/travel-guide/index.html');
  for (const html of [src, built]) {
    assert.ok(!html.includes('$11'), 'travel-guide must not list an unrealistic $11 dorm price');
    assert.ok(html.includes('$22–$35 / night'), 'travel-guide must list >=$22 shared dorm bed rate');
    assert.ok(html.includes('budget-table--costs'), 'cost table must use the 3-column responsive class');
    assert.ok(!html.includes('colspan="2"') && !html.includes('colspan="3"'), 'cost table must not misalign columns with colspan');
  }
});

test('ui-ux: hotels filter bar is non-sticky so scrolling cards retain full viewport height', () => {
  const hotelsSrc = read('src/pages/hotels.njk');
  const css = read('public/css/eco-swahili.css');
  assert.ok(!hotelsSrc.includes('position: sticky'), 'hotels filter section must not stick over half the screen');
  assert.match(css, /\.hotels-filter-bar\s*\{[^}]*position:\s*static;/);
});

test('ui-ux: dark-mode, contrast tokens, RTL skip-link, and compact mobile consent banner rules exist', () => {
  const seo = read('src/_includes/seo.njk');
  const css = read('public/css/eco-swahili.css');
  const builtHome = read('dist/index.html');
  assert.ok(seo.includes('<meta name="color-scheme" content="light dark">'));
  assert.ok(builtHome.includes('<meta name="color-scheme" content="light dark">'));
  assert.ok(css.includes('color-scheme:light dark'), 'eco-swahili.css must declare light dark color-scheme');
  assert.ok(css.includes('@media (prefers-color-scheme: dark)'), 'eco-swahili.css must include explicit dark palette');
  assert.ok(!css.includes('#efe5d4'), 'booking panel must not mix hardcoded #efe5d4 into gradients');
  assert.ok(css.includes('--palm-text:') && css.includes('--clay-fill:'), 'dedicated foreground and fill tokens must exist');
  assert.ok(css.includes('[dir="rtl"] .skip-link{left:auto;right:-9999px}'), 'RTL pages must not overflow horizontally');
  assert.ok(css.includes('background:currentColor'), 'mobile nav-toggle bars must inherit high-contrast currentColor');
  assert.match(css, /\.sns-consent-banner__text\s*\{[^}]*flex:\s*none;/, 'mobile consent banner text must reset flex-basis to avoid 368px height');
});

test('growth-seo: ?ref= referral attribution wired across JS, validator, and lead storage', () => {
  const mainJs = read('public/js/main.js');
  const chatJs = read('public/js/sns-chat.js');
  const conciergeJs = read('public/js/concierge-v2.js');
  const ecoJs = read('public/js/eco-swahili.js');
  const validate = require('../src/lib/concierge/validate');
  const leadApi = read('src/lib/api/lead.js');

  assert.ok(mainJs.includes('snsGetAttribution'), 'main.js must persist and expose ?ref= attribution');
  assert.ok(mainJs.includes('SP-\\d{4}-'), 'attribution must ignore SP booking confirmation refs on /thank-you/');
  assert.ok(chatJs.includes('snsGetAttribution'), 'sns-chat.js must forward partner referral attribution');
  assert.ok(conciergeJs.includes('snsGetAttribution'), 'concierge-v2.js must forward partner referral attribution');
  assert.ok(ecoJs.includes('snsGetAttribution'), 'eco-swahili.js WhatsApp links must append partner referral code');
  assert.ok(validate.ALLOWED_FIELDS.has('referral_code'), 'validate.js allowlist must permit referral_code');
  assert.ok(validate.ALLOWED_FIELDS.has('utm_campaign'), 'validate.js allowlist must permit utm_campaign');
  assert.ok(leadApi.includes('referral_code:'), 'lead.js must store referral_code on lead records');

  const validCheck = validate.validateLead({
    name: 'Partner Guest',
    whatsapp: '+447700900123',
    consent_contact: true,
    referral_code: 'THEONE-01',
    utm_source: 'hotel_qr',
  });
  assert.strictEqual(validCheck.valid, true, 'validates lead payload with referral_code and utm_source');
});

test('growth-seo: /zanzibar-airport-transfer/ inline flight form and /safaris/ comparison/FAQ schema', () => {
  const airportBuilt = read('dist/zanzibar-airport-transfer/index.html');
  const safarisBuilt = read('dist/safaris/index.html');
  assert.ok(airportBuilt.includes('id="znz-airport-form"'), '/zanzibar-airport-transfer/ must render inline arrival enquiry form');
  assert.ok(airportBuilt.includes('name="flight_number"') && airportBuilt.includes('name="luggage"'), 'airport form must collect flight number and luggage');
  assert.ok(safarisBuilt.includes('id="safari-comparison"'), '/safaris/ must include day-vs-overnight comparison table');
  assert.ok(!safarisBuilt.includes('$440') && !safarisBuilt.includes('$900') && !safarisBuilt.includes('$460'), '/safaris/ must not publish stale $440/$900/$460 rates');
  assert.ok(safarisBuilt.includes('"@type":"FAQPage"') || safarisBuilt.includes('"@type": "FAQPage"'), '/safaris/ must emit FAQPage JSON-LD');
});

test('growth-seo: /tours/mnemba-snorkeling/ publishes faststart videos, cleaned photo, and VideoObject schema', () => {
  const mnembaBuilt = read('dist/tours/mnemba-snorkeling/index.html');
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/videos/mnemba-dolphins-boat-zanzibar.mp4')), 'dolphin mp4 must copy to dist/videos/');
  assert.ok(fs.existsSync(path.join(ROOT, 'dist/videos/mnemba-reef-snorkeling-zanzibar.mp4')), 'reef snorkeling mp4 must copy to dist/videos/');
  assert.ok(mnembaBuilt.includes('/videos/mnemba-dolphins-boat-zanzibar.mp4'), 'mnemba page must embed dolphin video');
  assert.ok(mnembaBuilt.includes('/videos/mnemba-reef-snorkeling-zanzibar.mp4'), 'mnemba page must embed underwater reef video');
  assert.ok(mnembaBuilt.includes('mnemba-sandbank-shallow-water-boat-zanzibar'), 'mnemba page must use cleaned sandbank boat photo');
  assert.ok(mnembaBuilt.includes('"@type":"VideoObject"') || mnembaBuilt.includes('"@type": "VideoObject"'), 'mnemba page must emit VideoObject schema');
});

test('growth-seo: spice-farm and travel-guide answer People Also Ask questions cleanly', () => {
  const spiceBuilt = read('dist/tours/spice-farm/index.html');
  const tgBuilt = read('dist/travel-guide/index.html');
  assert.ok(spiceBuilt.includes('Is the Zanzibar spice tour worth it?'), 'spice-farm must address worth-it PAA query');
  assert.ok(tgBuilt.includes('swim with sea turtles in Zanzibar'), 'travel-guide must cover turtle sanctuary pricing');
  assert.ok(tgBuilt.includes('Asante'), 'travel-guide must cover Swahili thank-you & dress/camouflage FAQ');
});

test('ui-ux: tour and safari pricing tables sit in scrollable wrappers on mobile', () => {
  const files = [
    ...fs.readdirSync(path.join(ROOT, 'src/pages/tours')).filter((f) => f.endsWith('.njk')).map((f) => `src/pages/tours/${f}`),
    ...fs.readdirSync(path.join(ROOT, 'src/pages/blog')).filter((f) => /^(safari|zanzibar-2-day).*\.njk$/.test(f)).map((f) => `src/pages/blog/${f}`),
    'src/pages/safaris.njk',
    'src/pages/budget-calculator.njk',
    'src/pages/blog/swahili-phrasebook-zanzibar.njk',
    'src/pages/blog/zanzibar-malaria-health-guide-2026.njk',
    'src/pages/blog/zanzibar-visa-guide-2026.njk',
  ];
  const unwrapped = [];
  for (const file of files) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of src.matchAll(/<table\b/g)) {
      const before = src.slice(Math.max(0, match.index - 300), match.index);
      if (!/table-responsive|table-wrapper|budget-table-wrap/.test(before)) unwrapped.push(file);
    }
  }
  assert.deepEqual(unwrapped, [], 'tables outside a horizontal-scroll wrapper are clipped on mobile');
  const misplacedHints = [];
  for (const file of [...files, 'src/pages/compare-tours.njk']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const match of src.matchAll(/<div[^>]*class="[^"]*(?:table-responsive|table-wrapper|budget-table-wrap|safari-table-wrap)[^"]*"[^>]*>[\s\S]*?<\/div>/g)) {
      if (match[0].includes('table-scroll-hint')) misplacedHints.push(file);
    }
  }
  assert.deepEqual(misplacedHints, [], 'table-scroll-hint must sit above the scroll container so it does not scroll off-screen');
});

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

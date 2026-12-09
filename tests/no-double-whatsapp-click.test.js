'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = relative => fs.readFileSync(path.join(ROOT, relative), 'utf8');

test('analytics: whatsapp_click fires from main.js only, not eco-swahili.js', () => {
  const main = read('public/js/main.js');
  const eco = read('public/js/eco-swahili.js');
  assert.ok(main.includes("trackEvent('whatsapp_click'"), 'main.js must keep the central whatsapp_click handler');
  assert.ok(!eco.includes("track('whatsapp_click'"), 'eco-swahili.js must not double-fire whatsapp_click');
  assert.ok(eco.includes("track('phone_click'"), 'eco-swahili.js phone_click tracking stays');
});

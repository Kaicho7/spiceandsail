'use strict';

// Regression guards for the 2026-12-24 competitor review items fixed on 2026-12-25:
// - /packages/ title+meta rewritten away from the $95–$1,950 catch-all
// - Selous page no longer advertises a named lodge pending operating-status check
// - /safaris/ Nyerere row no longer points at the "Mikumi Day Guide" label
// - GA4 duplicate triggers removed for concierge_start / fare_calculator_open / chat WhatsApp

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('/packages/ title and meta state duration and flight exclusion instead of the 20x price catch-all', () => {
  const src = read('src/pages/packages.njk');
  const front = src.split('---')[1] || '';
  const title = (front.match(/^title:\s*"([^"]+)"/m) || [])[1] || '';
  const description = (front.match(/^description:\s*"([^"]+)"/m) || [])[1] || '';
  assert.ok(title.length > 0 && description.length > 0, 'frontmatter title and description must exist');
  assert.ok(!title.includes('$95–$1,950'), 'title must not use the 20x price span');
  assert.ok(title.includes('From $95 pp'), 'title should show an honest starting basis');
  assert.ok(description.length <= 158, 'description must fit the 158-char meta clamp');
  assert.match(description, /international flights excluded/i);
  assert.match(description, /hotels? included where listed/i);
});

test('Selous page does not advertise a named lodge pending verified operating status', () => {
  const page = read('src/pages/tours/selous-nyerere-fly-in-safari.njk');
  assert.ok(!page.includes('Selous Safari Lodge'), 'named lodge must not be sold on the page');
  assert.match(page, /riverside safari lodge/i);
  assert.match(page, /exact named lodge in writing before deposit/i);
});

test('/safaris/ Nyerere row does not reuse the Mikumi Day Guide link label', () => {
  const page = read('src/pages/safaris.njk');
  const rows = page.split('<tr>');
  const nyerere = rows.find((r) => r.includes('Nyerere (Selous) Day Safari'));
  assert.ok(nyerere, 'Nyerere row must exist');
  assert.ok(!nyerere.includes('Mikumi Day Guide'), 'Nyerere row must not be labelled Mikumi Day Guide');
  assert.ok(nyerere.includes('/tours/mikumi-nyerere-day-safari/'), 'Nyerere row should link to the combined day safari page');
});

test('concierge_start is not double-fired by the booking-panel button', () => {
  const panel = read('src/_includes/whatsapp-booking-panel.njk');
  assert.ok(!panel.includes('data-sns-event="concierge_start"'), 'button must not also carry the global data-sns-event');
  assert.match(panel, /data-sns-open[^>]*>Build my trip with the Island Concierge/);
});

test('global WhatsApp click handler skips links inside the concierge widget', () => {
  const main = read('public/js/main.js');
  assert.match(main, /link\.closest\('\.sns3'\)/, 'main.js must detect links inside the chat widget');
  assert.match(main, /!insideConcierge/, 'wa.me branch must be skipped for chat widget links');
});

test('fare_calculator_open fires at most once per session across CTA click and calculator use', () => {
  const main = read('public/js/main.js');
  assert.match(main, /function firstEventThisSession/, 'session dedupe helper must exist');
  assert.match(main, /evName !== 'fare_calculator_open' \|\| firstEventThisSession\(evName\)/);
  assert.match(main, /if \(calcTracked \|\| !firstEventThisSession\('fare_calculator_open'\)\) return;/);
});

test('chat concierge_start key event is gated once per session while sns_chat_open still fires each open', () => {
  const chat = read('public/js/sns-chat.js');
  assert.match(chat, /function firstKeyEvent/);
  assert.match(chat, /name !== 'open' \|\| firstKeyEvent\(keyEvent\)/);
  assert.match(chat, /window\.gtag\('event', 'sns_chat_' \+ name, payload\)/);
  assert.match(chat, /window\.gtag\('event', keyEvent, keyPayload\)/);
  new vm.Script(chat, { filename: 'public/js/sns-chat.js' });
  new vm.Script(read('public/js/main.js'), { filename: 'public/js/main.js' });
});

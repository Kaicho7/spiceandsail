'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { getQuote, minimumProfitableAmount, checkCustomQuote } = require('../src/lib/concierge/pricing');

test('mnemba 1 adult shared request needs team confirmation', () => {
  const q = getQuote({ serviceSlug: 'mnemba-snorkeling', pickupZone: 'matemwe', adults: 1, children: 0 });
  assert.equal(q.status, 'needs_team_confirmation');
  assert.match((q.reasons || []).join(' '), /2-guest minimum/);
});

test('mnemba private with lunch labels selected option and prices total', () => {
  const q = getQuote({ serviceSlug: 'mnemba-snorkeling', pickupZone: 'matemwe', adults: 2, children: 0, option: 'Private boat (2 guests, with transfers & lunch)' });
  assert.equal(q.status, 'quoted');
  assert.equal(q.totalLow, 270);
  assert.match(q.totalDisplay, /with transfers & lunch/i);
});

test('prison island supports shared and private options with deposit from total', () => {
  const shared = getQuote({ serviceSlug: 'prison-island-nakupenda', pickupZone: 'stone-town', adults: 2, children: 0, option: 'Shared boat (with lunch)' });
  assert.equal(shared.status, 'quoted');
  assert.equal(shared.totalLow, 210);
  const priv = getQuote({ serviceSlug: 'prison-island-nakupenda', pickupZone: 'stone-town', adults: 2, children: 0, option: 'Private boat (2 guests, incl. all fees)' });
  assert.equal(priv.totalLow, 330);
});

test('nakupenda is private only and applies child rate', () => {
  const q = getQuote({ serviceSlug: 'nakupenda-sandbank', pickupZone: 'stone-town', adults: 2, children: 1 });
  assert.equal(q.status, 'quoted');
  assert.equal(q.totalLow, 295); // 2*115 + 1*65
  assert.match((q.lines || []).map(l => l.label).join(' '), /Child/i);
});

test('catamaran has max 6 guests and 50% non-refundable weather-reschedule policy', () => {
  const half = getQuote({ serviceSlug: 'private-catamaran-charter', pickupZone: 'nungwi-kendwa', adults: 4, duration: 'Half day (4 hrs)' });
  assert.equal(half.totalLow, 1150);
  assert.equal(half.maxGuests, 6);
  assert.match((half.notes || []).join(' '), /50% non-refundable deposit/);
  assert.match((half.notes || []).join(' '), /weather moves the charter to another safe date/i);
  const full = getQuote({ serviceSlug: 'private-catamaran-charter', pickupZone: 'nungwi-kendwa', adults: 6, duration: 'Full day (6 hrs)' });
  assert.equal(full.totalLow, 1850);
  const over = getQuote({ serviceSlug: 'private-catamaran-charter', pickupZone: 'nungwi-kendwa', adults: 7 });
  assert.equal(over.status, 'needs_team_confirmation');
});

test('transfer counts children as passengers and charges child seats', () => {
  const q = getQuote({ serviceSlug: 'airport-transfer-znz-to-stone-town', pickupZone: 'stone-town', adults: 2, children: 2, childSeats: 2 });
  assert.equal(q.status, 'quoted');
  assert.equal(q.vehicle, 'Van (4–6 guests)');
  assert.equal(q.totalLow, 60); // van 40 + 2*10
  assert.match((q.notes || []).join(' '), /2 child seats\/boosters/);
});

test('transfer uses van boundary above 3 passengers', () => {
  const q = getQuote({ serviceSlug: 'airport-transfer-znz-to-pajejambiani', pickupZone: 'paje', adults: 4, children: 0 });
  assert.equal(q.vehicle, 'Van (4–6 guests)');
  assert.equal(q.totalLow, 62);
});

test('nyerere fly-in applies under-11 child rate and card surcharge note', () => {
  const q = getQuote({ serviceSlug: 'selous-nyerere-fly-in-safari', pickupZone: 'stone-town', adults: 2, children: 1, childAges: [10] });
  assert.equal(q.status, 'quoted');
  assert.equal(q.totalLow, 2140); // 775*2 + 590
  assert.match((q.notes || []).join(' '), /5% surcharge/);
});

test('custom quote guardrail rejects below margin floor', () => {
  const q = getQuote({ serviceSlug: 'private-catamaran-charter', pickupZone: 'nungwi-kendwa', adults: 6, duration: 'Full day (6 hrs)' });
  const floor = minimumProfitableAmount(q.totalLow, q.serviceSlug);
  assert.equal(floor.amount, 1609);
  const bad = checkCustomQuote(q.serviceSlug, 1500, q);
  assert.equal(bad.ok, false);
  assert.equal(bad.belowFloor, true);
  const ok = checkCustomQuote(q.serviceSlug, 1700, q);
  assert.equal(ok.ok, true);
});

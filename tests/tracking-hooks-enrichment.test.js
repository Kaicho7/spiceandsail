'use strict';

// Regression guards for the 2026-12-25 tracking-hooks maintenance batch:
// - Every GA4 helper event carries language + currency (and item_name where a
//   product/route/hotel/tour is known).
// - The homepage quote form emits fast_quote_submit / lead_submitted only
//   after the server returns 2xx, and quote_requested only when a reference
//   exists.
// - fast_quote_submit is accepted by both GA4 config and the first-party
//   telemetry endpoint.
// - data-sns-event file links do not also fire the implicit file_download path.
// - normalize_img_alt.js understands .webp assets.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const tick = () => new Promise((resolve) => setImmediate(resolve));
async function settle() {
  for (let i = 0; i < 6; i++) await tick();
}

function loadQuoteForm(fetchImpl) {
  const events = [];
  const opened = [];
  const status = {
    textContent: '',
    toggled: [],
    classList: { toggle(name, flag) { status.toggled.push([name, !!flag]); } },
  };
  const button = { disabled: false, textContent: 'Send my quote request' };
  let submitHandler = null;
  const form = {
    name: { value: 'Test Guest' },
    phone: { value: '+255 712 345 678' },
    travel_dates: { value: '2027-01-10' },
    group_size: { value: '3-4' },
    interests: { value: 'Safari Blue dhow day' },
    consent_contact: { checked: true },
    resetCalled: false,
    reset() { this.resetCalled = true; },
    addEventListener(type, fn) { if (type === 'submit') submitHandler = fn; },
    querySelector(sel) {
      if (sel === '.quote-status') return status;
      if (sel === 'button[type="submit"]') return button;
      return null;
    },
  };
  const win = {
    snsTrack(name, params) { events.push({ name, params }); },
    open(url) { opened.push(url); },
    location: { pathname: '/' },
  };
  const sandbox = {
    document: { getElementById: (id) => (id === 'sns-quote-form' ? form : null) },
    window: win,
    fetch: fetchImpl,
    Promise,
    Error,
    console,
  };
  vm.runInNewContext(read('public/js/sns-quote.js'), sandbox, { filename: 'public/js/sns-quote.js' });
  assert.strictEqual(typeof submitHandler, 'function', 'form submit handler must register');
  return {
    form,
    status,
    events,
    opened,
    submit: () => submitHandler({ preventDefault() {} }),
  };
}

test('main.js enriches GA4 events with language, currency and item_name', () => {
  const main = read('public/js/main.js');
  assert.match(main, /function currentLanguage\(\)/, 'currentLanguage helper must exist');
  assert.match(main, /function currentCurrency\(\)/, 'currentCurrency helper must exist');
  assert.match(main, /SpiceInternational\.getLanguage/, 'language must come from the locale switcher');
  assert.match(main, /SpiceInternational\.getCurrency/, 'currency must come from the currency switcher');
  assert.match(main, /language: currentLanguage\(\),[\s\S]{0,80}currency: currentCurrency\(\)/, 'trackEvent defaults must supply language and currency');
  assert.match(main, /item_name: tracked\.getAttribute\('data-sns-item'\)/, 'explicit UI events must carry item_name');
  assert.match(main, /item_name: link\.getAttribute\('data-sns-item'\)/, 'WhatsApp click events must carry item_name');
  assert.match(main, /!link\.hasAttribute\('data-sns-event'\) && \(link\.hasAttribute\('download'\)/, 'implicit file_download must skip links already handled via data-sns-event');
  assert.match(main, /item_name: \(link\.getAttribute\('data-sns-label'\)/, 'implicit file downloads must carry item_name');
});

test('concierge, chat and eco helpers attach language + currency (and item_name in chat)', () => {
  const concierge = read('public/js/concierge.js');
  assert.match(concierge, /window\.SpiceInternational\.getLanguage/);
  assert.match(concierge, /window\.SpiceInternational\.getCurrency/);
  assert.match(concierge, /window\.gtag\('event', 'lead_submitted', \{[\s\S]{0,260}language: conciergeLang[\s\S]{0,80}currency: String\(conciergeCur\)\.toUpperCase\(\)/);
  assert.match(concierge, /item_name: serviceName\(\)/);

  const chat = read('public/js/sns-chat.js');
  assert.match(chat, /Object\.assign\(\{ language: lang, currency: String\(cur\)\.toUpperCase\(\) \}, params \|\| \{\}\)/);
  assert.match(chat, /if \(!keyPayload\.item_name\) keyPayload\.item_name = payload\.service \|\| payload\.intent/);

  const eco = read('public/js/eco-swahili.js');
  assert.match(eco, /Object\.assign\(\{ language: lang, currency: String\(cur\)\.toUpperCase\(\) \}, params \|\| \{\}\)/);

  for (const rel of ['public/js/concierge.js', 'public/js/sns-chat.js', 'public/js/eco-swahili.js']) {
    new vm.Script(read(rel), { filename: rel });
  }
});

test('fast_quote_submit is allow-listed in GA4 config and first-party telemetry', async () => {
  const ga4 = read('public/js/sns-ga4-config.js');
  assert.match(ga4, /fast_quote_submit:\s*true/, 'GA4 TRACK_EVENTS must include fast_quote_submit');

  const track = await import('../src/lib/api/track.js');
  assert.ok(track.ALLOWED_EVENTS.has('fast_quote_submit'), 'track API must accept fast_quote_submit');
  assert.ok(track.ALLOWED_EVENTS.has('lead_submitted'));
  assert.ok(track.ALLOWED_EVENTS.has('quote_requested'));
});

test('homepage quote form emits conversion events only on a 2xx with reference', async () => {
  const env = loadQuoteForm(() => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ reference: 'SP-2026-123' }),
  }));
  env.submit();
  await settle();

  assert.deepStrictEqual(env.events.map((e) => e.name), ['fast_quote_submit', 'lead_submitted', 'quote_requested']);
  for (const ev of env.events) {
    assert.strictEqual(ev.params.item_name, 'Safari Blue dhow day');
    assert.strictEqual(ev.params.lead_source, 'homepage_quote_form');
    assert.strictEqual(ev.params.reference, 'SP-2026-123');
  }
  assert.strictEqual(env.opened.length, 1, 'successful submission must open WhatsApp');
  assert.ok(env.opened[0].includes('SP-2026-123'), 'WhatsApp hand-off must include the lead reference');
  assert.strictEqual(env.form.resetCalled, true);
});

test('homepage quote form emits no conversion events when the server rejects the lead', async () => {
  const env = loadQuoteForm(() => Promise.resolve({
    ok: false,
    json: () => Promise.resolve({ error: 'Validation failed', details: ['phone is required'] }),
  }));
  env.submit();
  await settle();

  assert.strictEqual(env.events.length, 0, 'rejected leads must not be counted as conversions');
  assert.strictEqual(env.opened.length, 0, 'rejected leads must not open WhatsApp');
  assert.match(env.status.textContent, /phone is required/);
  assert.ok(env.status.toggled.some(([name, flag]) => name === 'is-error' && flag === true));
});

test('image alt normalizer accepts .webp assets', () => {
  const script = read('scripts/normalize_img_alt.js');
  assert.match(script, /jpg\|jpeg\|png\|webp/, 'normalizer regex must include webp');
});

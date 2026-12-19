'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

class FakeKV {
  constructor() { this.m = new Map(); this.options = new Map(); }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  async put(k, v, options) { this.m.set(k, v); this.options.set(k, options); }
  async delete(k) { this.m.delete(k); }
  async list(o) {
    const keys = [...this.m.keys()]
      .filter((k) => k.startsWith((o && o.prefix) || ''))
      .map((name) => ({ name }));
    return { keys, list_complete: true };
  }
}

async function callEndpoint(name, method, body, kv, headers, extraEnv, query) {
  const mod = await import('../functions/api/' + name + '.js');
  const qs = query ? '?' + query : '';
  const req = new Request('https://spiceandsail.com/api/' + name + qs, {
    method,
    headers: Object.assign(
      { 'content-type': 'application/json', origin: 'https://spiceandsail.com', 'cf-connecting-ip': '203.0.113.10' },
      headers || {}
    ),
    body: method === 'GET' || method === 'HEAD' ? undefined : JSON.stringify(body),
  });
  const env = kv === null ? Object.assign({}, extraEnv || {}) : Object.assign({ SNS_KV: kv }, extraEnv || {});
  return mod.onRequest({ request: req, env });
}

test('GET /api/geo classifies EEA/UK/CH as strict consent and ROW as non-EEA', async () => {
  for (const code of ['DE', 'FR', 'IT', 'PL', 'GB', 'CH', 'NO']) {
    const res = await callEndpoint('geo', 'GET', null, new FakeKV(), { 'cf-ipcountry': code });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.deepStrictEqual(json, { country: code, eea: true });
  }

  for (const code of ['TZ', 'US', 'AE', 'KE', 'AU']) {
    const res = await callEndpoint('geo', 'GET', null, new FakeKV(), { 'cf-ipcountry': code });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.deepStrictEqual(json, { country: code, eea: false });
  }

  for (const unknown of [undefined, 'XX', 'T1', 'invalid']) {
    const headers = unknown === undefined ? {} : { 'cf-ipcountry': unknown };
    const res = await callEndpoint('geo', 'GET', null, new FakeKV(), headers);
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.deepStrictEqual(json, { country: null, eea: true });
  }
});

test('POST /api/track records aggregate cookieless counters and filters bots/invalid input', async () => {
  const kv = new FakeKV();

  const okRes = await callEndpoint(
    'track',
    'POST',
    { event: 'whatsapp_click', funnel: 'transfers', page: '/zanzibar-airport-transfer/?ref=x#top' },
    kv,
    { 'cf-ipcountry': 'DE', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }
  );
  assert.strictEqual(okRes.status, 204);

  const dayKey = [...kv.m.keys()].find((k) => k.startsWith('stats:'));
  assert.ok(dayKey, 'daily stats key must be created');
  assert.strictEqual(kv.options.get(dayKey).expirationTtl, 365 * 24 * 60 * 60);

  const stored = JSON.parse(kv.m.get(dayKey));
  assert.strictEqual(stored.total, 1);
  assert.strictEqual(stored.events.whatsapp_click, 1);
  assert.strictEqual(stored.funnels.transfers, 1);
  assert.strictEqual(stored.countries.DE, 1);
  assert.strictEqual(stored.pages['/zanzibar-airport-transfer/'], 1);
  assert.strictEqual(stored.ip, undefined);

  const botRes = await callEndpoint(
    'track',
    'POST',
    { event: 'whatsapp_click', funnel: 'tours', page: '/tours/' },
    kv,
    { 'user-agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' }
  );
  assert.strictEqual(botRes.status, 202);
  assert.strictEqual(JSON.parse(kv.m.get(dayKey)).total, 1, 'bots must not increment counters');

  const badEvent = await callEndpoint('track', 'POST', { event: 'arbitrary_xss_event' }, kv);
  assert.strictEqual(badEvent.status, 400);

  // New GA4 conversion events must also be accepted by first-party telemetry.
  const enquiryRes = await callEndpoint('track', 'POST', { event: 'enquiry_submit', funnel: 'tours', page: '/contact/' }, kv);
  assert.strictEqual(enquiryRes.status, 204);
  const bookingRes = await callEndpoint('track', 'POST', { event: 'booking_click', funnel: 'tours', page: '/tours/safari-blue/' }, kv);
  assert.strictEqual(bookingRes.status, 204);
  const quoteRes = await callEndpoint('track', 'POST', { event: 'quote_requested', funnel: 'tours', page: '/tours/safari-blue/' }, kv);
  assert.strictEqual(quoteRes.status, 204);
  const withConversions = JSON.parse(kv.m.get(dayKey));
  assert.strictEqual(withConversions.events.enquiry_submit, 1);
  assert.strictEqual(withConversions.events.booking_click, 1);
  assert.strictEqual(withConversions.events.quote_requested, 1);

  const badOrigin = await callEndpoint('track', 'POST', { event: 'whatsapp_click' }, kv, { origin: 'https://evil.example' });
  assert.strictEqual(badOrigin.status, 403);
});

test('quote_requested fires only with a lead reference; WhatsApp clicks carry a first-per-session flag', () => {
  const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
  const main = read('public/js/main.js');
  const concierge = read('public/js/concierge.js');
  const chat = read('public/js/sns-chat.js');

  assert.match(main, /if \(ref\) \{[\s\S]{0,300}trackEvent\('quote_requested'/, 'airport form must emit quote_requested only when a reference exists');
  assert.match(main, /trackEvent\('quote_requested', \{\s*event_category: 'Lead'/, 'contact form must emit quote_requested');
  assert.match(concierge, /gtag\('event', 'quote_requested'/, 'concierge must emit quote_requested with its reference');
  assert.match(chat, /'quote_requested'/, 'chat must emit quote_requested when a lead reference is returned');
  assert.match(main, /is_first_click: firstWhatsAppClick\(waFunnel\)/, 'WhatsApp clicks must carry the first-per-session flag');
  assert.match(main, /function firstWhatsAppClick/, 'first-click helper must exist');
});

test('GET /api/stats enforces STAFF_PASSCODE and aggregates telemetry + leads', async () => {
  const kv = new FakeKV();
  const prevPass = process.env.STAFF_PASSCODE;
  try {
    await callEndpoint(
      'track',
      'POST',
      { event: 'phone_call_click', funnel: 'hotels', page: '/hotels/' },
      kv,
      { 'cf-ipcountry': 'TZ', 'user-agent': 'Mozilla/5.0' }
    );
    await callEndpoint(
      'lead',
      'POST',
      { name: 'Safari Guest', whatsapp: '+255672450934', consent_contact: true, services: 'safari-blue' },
      kv
    );

    delete process.env.STAFF_PASSCODE;
    const unconf = await callEndpoint('stats', 'GET', null, kv);
    assert.strictEqual(unconf.status, 503);

    const noAuth = await callEndpoint('stats', 'GET', null, kv, null, { STAFF_PASSCODE: 'top-secret' });
    assert.strictEqual(noAuth.status, 401);

    const ok = await callEndpoint(
      'stats',
      'GET',
      null,
      kv,
      { authorization: 'Bearer top-secret' },
      { STAFF_PASSCODE: 'top-secret' },
      'days=7'
    );
    assert.strictEqual(ok.status, 200);
    const data = await ok.json();
    assert.strictEqual(data.days, 7);
    assert.strictEqual(data.total_events, 1);
    assert.strictEqual(data.events.phone_call_click, 1);
    assert.strictEqual(data.countries.TZ, 1);
    assert.strictEqual(data.leads.total_persisted, 1);
    assert.strictEqual(data.leads.in_window, 1);
  } finally {
    if (prevPass === undefined) delete process.env.STAFF_PASSCODE;
    else process.env.STAFF_PASSCODE = prevPass;
  }
});

test('client tracking JS parses cleanly and privacy page exposes consent controls', () => {
  for (const rel of ['public/js/sns-ga4-config.js', 'public/js/sns-consent.js', 'public/js/main.js']) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    new vm.Script(code, { filename: rel });
  }

  const gaCfg = fs.readFileSync(path.join(ROOT, 'public', 'js', 'sns-ga4-config.js'), 'utf8');
  assert.ok(gaCfg.includes('/api/geo'), 'sns-ga4-config.js must query /api/geo');
  assert.ok(gaCfg.includes('/api/track'), 'sns-ga4-config.js must send first-party telemetry to /api/track');
  assert.ok(gaCfg.includes('pendingEvents'), 'sns-ga4-config.js must buffer pre-consent events');
  assert.ok(gaCfg.includes('isInternalTraffic'), 'sns-ga4-config.js must exclude internal/QA traffic');
  assert.ok(gaCfg.includes('sns-internal'), 'sns-ga4-config.js must support the internal traffic opt-out');
  assert.ok(!/dataLayer\.push\(\[/.test(gaCfg), 'sns-ga4-config.js must push Arguments via gtag/helper, not plain Arrays');

  const mainJs = fs.readFileSync(path.join(ROOT, 'public', 'js', 'main.js'), 'utf8');
  assert.ok(mainJs.includes('scroll_depth_90'), 'main.js must track scroll_depth_90');
  assert.ok(mainJs.includes('file_download'), 'main.js must track file_download');
  assert.ok(mainJs.includes('fare_calculator_open'), 'main.js must track fare_calculator_open');

  const privacyDist = path.join(ROOT, 'dist', 'privacy', 'index.html');
  assert.ok(fs.existsSync(privacyDist), 'dist/privacy/index.html must exist');
  const html = fs.readFileSync(privacyDist, 'utf8');
  assert.ok(html.includes('data-sns-consent-manage'), 'privacy page must expose preference button');
  assert.ok(html.includes('data-sns-consent-status'), 'privacy page must expose consent status');
});

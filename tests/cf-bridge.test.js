'use strict';
// Runs the REAL Pages Function entry points with a fake KV, the way Cloudflare calls them.
const test = require('node:test');
const assert = require('node:assert');

class FakeKV {
  constructor() { this.m = new Map(); this.options = new Map(); }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  async put(k, v, options) { this.m.set(k, v); this.options.set(k, options); }
  async delete(k) { this.m.delete(k); }
  async list(o) { const keys = [...this.m.keys()].filter(k => k.startsWith((o && o.prefix) || '')).map(name => ({ name })); return { keys, list_complete: true }; }
}

async function call(name, method, body, kv, headers, extraEnv) {
  const mod = await import('../functions/api/' + name + '.js');
  const req = new Request('https://spiceandsail.com/api/' + name, {
    method,
    headers: Object.assign({ 'content-type': 'application/json', origin: 'https://spiceandsail.com', 'cf-connecting-ip': '203.0.113.7' }, headers || {}),
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
  const env = kv === null ? Object.assign({}, extraEnv || {}) : Object.assign({ SNS_KV: kv }, extraEnv || {});
  return mod.onRequest({ request: req, env });
}

const lead = (o) => Object.assign({
  name: 'Test Guest', whatsapp: '+255672450934', consent_contact: true, consent_marketing: false,
  travellers: 3, services: 'safari-blue', date: '2026-12-20', session_id: 's1',
}, o || {});

test('GET /api/quote returns the catalogue', async () => {
  const res = await call('quote', 'GET', null, new FakeKV());
  assert.strictEqual(res.status, 200);
  const j = await res.json();
  assert.ok(JSON.stringify(j).length > 500);
});

test('POST /api/lead saves to KV and returns an SP reference', async () => {
  const kv = new FakeKV();
  const res = await call('lead', 'POST', lead(), kv);
  assert.strictEqual(res.status, 201, await res.clone().text());
  const out = await res.json();
  assert.match(out.reference, /^SP-\d{4}-\d+$/);
  assert.ok(kv.m.has('lead:' + out.reference), 'lead must be persisted in KV');
});

test('KV data uses retention TTLs and supports per-record expiry overrides', async () => {
  const { KVStore } = require('../src/lib/cf/kv-store');
  const kv = new FakeKV();
  const store = new KVStore(kv);

  await store.setJSON('lead:SP-2026-000001', { name: 'Guest' });
  await store.setJSON('review_submit:hash', { reviewId: 'rev_0123456789abcdef' });
  await store.setJSON('review:service:rev_0123456789abcdef', { id: 'rev_0123456789abcdef' }, { expirationTtl: 120 });
  await store.setJSON('rl:ip:route', { count: 1 });
  await store.setJSON('other:data', { value: true });

  assert.strictEqual(kv.options.get('lead:SP-2026-000001').expirationTtl, 94608000);
  assert.strictEqual(kv.options.get('review_submit:hash').expirationTtl, 7776000);
  assert.strictEqual(kv.options.get('review:service:rev_0123456789abcdef').expirationTtl, 120);
  assert.strictEqual(kv.options.get('rl:ip:route').expirationTtl, 7200);
  assert.strictEqual(kv.options.get('other:data'), undefined);
});

test('lead: old camelCase widget payload also works (normaliser)', async () => {
  const res = await call('lead', 'POST', { name: 'Old Widget', whatsapp: '+255 672 450 934', consentContact: true, adults: 2, children: 1, serviceSlugs: ['safari-blue'] }, new FakeKV());
  assert.strictEqual(res.status, 201, await res.clone().text());
});

test('lead: no KV binding fails honestly with 503 (never fake success)', async () => {
  const res = await call('lead', 'POST', lead({ name: 'No Kv' }), null);
  assert.strictEqual(res.status, 503);
});

test('lead: missing consent is rejected', async () => {
  const res = await call('lead', 'POST', lead({ consent_contact: false }), new FakeKV());
  assert.strictEqual(res.status, 400);
});

test('lead: foreign origin is rejected', async () => {
  const res = await call('lead', 'POST', lead(), new FakeKV(), { origin: 'https://evil.example' });
  assert.strictEqual(res.status, 403);
});

test('POST /api/chat answers a greeting from the catalogue', async () => {
  const res = await call('chat', 'POST', { message: 'How much is Safari Blue?', profile: {}, history: [], session_id: 's2' }, new FakeKV());
  assert.strictEqual(res.status, 200, await res.clone().text());
  const j = await res.json();
  assert.ok(j.message && j.message.length > 10);
});

test('CORS preflight returns 204', async () => {
  const res = await call('chat', 'OPTIONS', null, new FakeKV());
  assert.strictEqual(res.status, 204);
});

test('reviews: moderate requires STAFF_PASSCODE (503/401/200) and GET aggregates without serviceSlug', async () => {
  const kv = new FakeKV();
  const prevPass = process.env.STAFF_PASSCODE;
  try {
    const subRes = await call('reviews', 'POST', {
      action: 'submit',
      bookingRef: 'SP-2026-000123',
      phone: '+255707939265',
      serviceSlug: 'safari-blue',
      rating: 5,
      text: 'Wonderful day on the sandbank',
      authorName: 'Test Reviewer'
    }, kv);
    assert.strictEqual(subRes.status, 201);
    const { reviewId } = await subRes.json();
    assert.ok(reviewId);
    const storedReview = JSON.parse(kv.m.get('review:safari-blue:' + reviewId));
    assert.strictEqual(storedReview.phone, undefined, 'review records must not retain customer phone numbers');

    delete process.env.STAFF_PASSCODE;
    const unconf = await call('reviews', 'POST', {
      action: 'moderate',
      reviewId,
      serviceSlug: 'safari-blue',
      status: 'approved'
    }, kv);
    assert.strictEqual(unconf.status, 503);

    const noAuth = await call('reviews', 'POST', {
      action: 'moderate',
      reviewId,
      serviceSlug: 'safari-blue',
      status: 'approved'
    }, kv, null, { STAFF_PASSCODE: 'secret-staff-key' });
    assert.strictEqual(noAuth.status, 401);

    const badAuth = await call('reviews', 'POST', {
      action: 'moderate',
      reviewId,
      serviceSlug: 'safari-blue',
      status: 'approved'
    }, kv, { authorization: 'Bearer wrong-key' }, { STAFF_PASSCODE: 'secret-staff-key' });
    assert.strictEqual(badAuth.status, 401);

    const okAuth = await call('reviews', 'POST', {
      action: 'moderate',
      reviewId,
      serviceSlug: 'safari-blue',
      status: 'approved'
    }, kv, { authorization: 'Bearer secret-staff-key' }, { STAFF_PASSCODE: 'secret-staff-key' });
    assert.strictEqual(okAuth.status, 200);

    const getAll = await call('reviews', 'GET', null, kv);
    assert.strictEqual(getAll.status, 200);
    const listData = await getAll.json();
    assert.strictEqual(listData.approved, 1);
    assert.strictEqual(listData.avgRating, '5.0');
    assert.strictEqual(listData.reviews[0].id, reviewId);
  } finally {
    if (prevPass === undefined) delete process.env.STAFF_PASSCODE;
    else process.env.STAFF_PASSCODE = prevPass;
  }
});

test('lead: Phase 2 CRM/WhatsApp env vars flow from context.env; unset env falls back to wa.me', async () => {
  const envKeys = [
    'HUBSPOT_API_KEY', 'BREVO_API_KEY', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID',
    'WHATSAPP_GRAPH_VERSION', 'WHATSAPP_TEMPLATE_LEAD', 'WHATSAPP_TEMPLATE_WELCOME', 'BUSINESS_WHATSAPP',
    'WHATSAPP_OPS_WEBHOOK_URL', 'OPS_WEBHOOK_URL', 'DISCORD_WEBHOOK_URL', 'SLACK_WEBHOOK_URL',
    'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'RESEND_API_KEY', 'ALERT_EMAIL',
  ];
  const savedEnv = {};
  envKeys.forEach(function (k) { savedEnv[k] = process.env[k]; delete process.env[k]; });
  const savedFetch = global.fetch;
  try {
    let calls = [];
    global.fetch = async function (url, init) {
      const u = String(url);
      calls.push({ url: u, init: init || {} });
      if (u.includes('/properties/v2/contacts/properties')) {
        return new Response(init && init.method === 'POST' ? '{}' : '[]', { status: init && init.method === 'POST' ? 201 : 200 });
      }
      if (u.includes('/crm/v3/objects/contacts')) return new Response('{"id":"contact-1"}', { status: 201 });
      if (u.includes('/messages')) return new Response('{"messages":[{"id":"wamid.1"}]}', { status: 200 });
      return new Response('{}', { status: 200 });
    };

    // 1) No CRM/WhatsApp keys: no outbound API calls, response returns wa.me reply link.
    const fallbackRes = await call('lead', 'POST', lead({ name: 'Fallback Guest' }), new FakeKV());
    assert.strictEqual(fallbackRes.status, 201, await fallbackRes.clone().text());
    const fallback = await fallbackRes.json();
    assert.strictEqual(fallback.crm_status, 'unconfigured');
    assert.match(fallback.reply_link, /^https:\/\/wa\.me\/255707939265\?text=/);
    assert.strictEqual(calls.length, 0, 'unset CRM/WhatsApp keys must not trigger outbound API calls');

    // 2) Keys supplied via Cloudflare context.env (not process.env at import time).
    calls = [];
    const extraEnv = {
      HUBSPOT_API_KEY: 'hs-env-token',
      WHATSAPP_ACCESS_TOKEN: 'wa-env-token',
      WHATSAPP_PHONE_NUMBER_ID: '777001',
      WHATSAPP_GRAPH_VERSION: 'v88.1',
      WHATSAPP_TEMPLATE_LEAD: 'env-lead-tpl',
      WHATSAPP_TEMPLATE_WELCOME: 'env-welcome-tpl',
    };
    const liveRes = await call('lead', 'POST', lead({ name: 'Configured Guest', whatsapp: '+255700000002' }), new FakeKV(), null, extraEnv);
    assert.strictEqual(liveRes.status, 201, await liveRes.clone().text());
    const live = await liveRes.json();
    assert.strictEqual(live.crm_status, 'sent');

    const contacts = calls.filter(function (c) { return c.url === 'https://api.hubapi.com/crm/v3/objects/contacts'; });
    assert.strictEqual(contacts.length, 1, 'HubSpot contact must be created');
    assert.strictEqual(contacts[0].init.headers.Authorization, 'Bearer hs-env-token');
    const hsProps = JSON.parse(contacts[0].init.body).properties;
    assert.strictEqual(hsProps.arrival_date, '2026-12-20');
    assert.strictEqual(hsProps.pax_count, '3');
    assert.strictEqual(hsProps.service_interest, 'safari-blue');
    assert.strictEqual(hsProps.language, 'en');
    assert.strictEqual(hsProps.currency, 'USD');

    const waCalls = calls.filter(function (c) { return c.url === 'https://graph.facebook.com/v88.1/777001/messages'; });
    assert.strictEqual(waCalls.length, 2, 'desk alert + guest welcome must use the env Graph version and phone number ID');
    const waBodies = waCalls.map(function (c) { return JSON.parse(c.init.body); });
    const desk = waBodies.find(function (b) { return b.to === '255707939265'; });
    const guest = waBodies.find(function (b) { return b.to === '255700000002'; });
    assert.ok(desk && guest, 'one desk and one guest WhatsApp template message');
    [desk, guest].forEach(function (b) {
      assert.strictEqual(b.messaging_product, 'whatsapp');
      assert.strictEqual(b.type, 'template');
      assert.strictEqual(b.template.language.code, 'en_US');
      assert.strictEqual(b.template.components[0].type, 'body');
      assert.strictEqual(b.template.components[0].parameters[0].type, 'text');
    });
    assert.strictEqual(desk.template.name, 'env-lead-tpl');
    assert.strictEqual(guest.template.name, 'env-welcome-tpl');
    assert.strictEqual(waCalls[0].init.headers.Authorization, 'Bearer wa-env-token');
  } finally {
    global.fetch = savedFetch;
    envKeys.forEach(function (k) {
      if (savedEnv[k] === undefined) delete process.env[k];
      else process.env[k] = savedEnv[k];
    });
  }
});

test('reviews: reject oversized payloads, invalid ratings, and unrecognized services', async () => {
  const kv = new FakeKV();
  const base = {
    action: 'submit',
    bookingRef: 'SP-2026-000123',
    phone: '+255707939265',
    serviceSlug: 'safari-blue',
    rating: 5,
  };

  const oversized = await call('reviews', 'POST', Object.assign({}, base, { text: 'x'.repeat(17000) }), kv);
  assert.strictEqual(oversized.status, 413);

  const invalidRating = await call('reviews', 'POST', Object.assign({}, base, { rating: 5.5 }), kv);
  assert.strictEqual(invalidRating.status, 400);

  const unknownService = await call('reviews', 'POST', Object.assign({}, base, { serviceSlug: 'not-a-service' }), kv);
  assert.strictEqual(unknownService.status, 400);
});

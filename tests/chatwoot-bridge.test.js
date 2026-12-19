'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { InMemoryStore, setGlobalStore } = require('../src/lib/concierge/store');
const { forwardInboundToChatwoot } = require('../src/lib/api/chatwoot-bridge');
const { hmacSha256Hex } = require('../src/lib/concierge/webcrypto');

const ENV_KEYS = [
  'CHATWOOT_BASE_URL',
  'CHATWOOT_ACCOUNT_ID',
  'CHATWOOT_API_TOKEN',
  'CHATWOOT_INBOX_ID',
  'CHATWOOT_WEBHOOK_SECRET',
  'CHATWOOT_FORWARD',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_GRAPH_VERSION',
  'WHATSAPP_APP_SECRET',
  'STAFF_APPROVER_WHATSAPP',
];

function saveEnv() {
  const snap = {};
  for (const k of ENV_KEYS) snap[k] = process.env[k];
  return snap;
}

function restoreEnv(snap) {
  for (const k of ENV_KEYS) {
    if (snap[k] === undefined) delete process.env[k];
    else process.env[k] = snap[k];
  }
}

function setChatwootEnv(extra) {
  process.env.CHATWOOT_BASE_URL = 'https://inbox.test';
  process.env.CHATWOOT_ACCOUNT_ID = '1';
  process.env.CHATWOOT_API_TOKEN = 'cw-token';
  process.env.CHATWOOT_INBOX_ID = '7';
  Object.assign(process.env, extra || {});
}

function jsonResponse(data, status) {
  return new Response(JSON.stringify(data || {}), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockChatwootFetch(calls, opts) {
  const o = opts || {};
  return async (url, init) => {
    calls.push({ url: String(url), method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null });
    const u = String(url);
    if (u.includes('/contacts/search')) return jsonResponse({ payload: o.searchContacts || [] });
    if (u.endsWith('/contacts')) return jsonResponse({ payload: { contact: { id: 11 } } });
    if (u.endsWith('/conversations')) return jsonResponse({ payload: { id: 22 } });
    if (/\/conversations\/\d+$/.test(u)) return jsonResponse({ status: o.conversationStatus || 'open' });
    if (/\/conversations\/\d+\/messages$/.test(u)) return jsonResponse({ id: 33 });
    return jsonResponse({}, 404);
  };
}

test('forwardInboundToChatwoot stays off and makes no network call when not configured', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return jsonResponse({}); };
  try {
    restoreEnv({});
    const out = await forwardInboundToChatwoot({ store: new InMemoryStore(), digits: '255707939265', text: 'Hello' });
    assert.strictEqual(out.forwarded, false);
    assert.strictEqual(out.reason, 'not_configured');
    assert.strictEqual(calls, 0);
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(snap);
  }
});

test('forwardInboundToChatwoot creates contact, conversation, incoming message and private notes', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = mockChatwootFetch(calls);
  try {
    restoreEnv({});
    setChatwootEnv();
    const store = new InMemoryStore();
    const out = await forwardInboundToChatwoot({
      store: store,
      digits: '255707939265',
      name: 'Philip',
      text: 'How much is Safari Blue?',
      waMessageId: 'wamid.abc',
      conciergeReply: 'Safari Blue starts at $45',
      needsHuman: true,
      approvalId: 'WA-ABC123',
    });

    assert.strictEqual(out.forwarded, true);
    assert.strictEqual(out.conversationId, 22);

    const contactPost = calls.find(c => c.url.endsWith('/contacts') && c.method === 'POST');
    assert.ok(contactPost);
    assert.strictEqual(contactPost.body.phone_number, '+255707939265');
    assert.strictEqual(contactPost.body.inbox_id, 7);

    const convPost = calls.find(c => c.url.endsWith('/conversations') && c.method === 'POST');
    assert.ok(convPost);
    assert.strictEqual(convPost.body.contact_id, 11);
    assert.strictEqual(convPost.body.inbox_id, 7);
    assert.strictEqual(convPost.body.status, 'open');

    const msgs = calls.filter(c => /\/conversations\/22\/messages$/.test(c.url));
    assert.strictEqual(msgs.length, 3);
    assert.strictEqual(msgs[0].body.message_type, 'incoming');
    assert.strictEqual(msgs[0].body.content, 'How much is Safari Blue?');
    assert.strictEqual(msgs[1].body.message_type, 'outgoing');
    assert.strictEqual(msgs[1].body.private, true);
    assert.match(msgs[1].body.content, /Concierge reply/);
    assert.match(msgs[2].body.content, /WA-ABC123/);

    assert.ok(store._data.has('cw_contact:255707939265'));
    assert.ok(store._data.has('cw_conv:255707939265'));
    assert.ok(store._data.has('cw_guest:22'));
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(snap);
  }
});

test('forwardInboundToChatwoot reuses cached contact and open conversation', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = mockChatwootFetch(calls, { conversationStatus: 'open' });
  try {
    restoreEnv({});
    setChatwootEnv();
    const store = new InMemoryStore();
    await store.setJSON('cw_contact:255707939265', { id: 11 });
    await store.setJSON('cw_conv:255707939265', { id: 22 });

    const out = await forwardInboundToChatwoot({ store, digits: '255707939265', text: 'Follow up' });
    assert.strictEqual(out.forwarded, true);
    assert.ok(!calls.some(c => c.url.endsWith('/contacts') && c.method === 'POST'));
    assert.ok(!calls.some(c => c.url.endsWith('/conversations') && c.method === 'POST'));
    assert.ok(calls.some(c => /\/conversations\/22\/messages$/.test(c.url)));
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(snap);
  }
});

test('chatwoot outbound webhook relays agent replies to WhatsApp, ignores notes/bots/duplicates, enforces secret', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init && init.body ? JSON.parse(init.body) : null });
    return jsonResponse({ messages: [{ id: 'wamid.out.1' }] });
  };
  try {
    restoreEnv({});
    setChatwootEnv({
      CHATWOOT_WEBHOOK_SECRET: 'hook-secret',
      WHATSAPP_ACCESS_TOKEN: 'live-token',
      WHATSAPP_PHONE_NUMBER_ID: '1234567890',
      WHATSAPP_GRAPH_VERSION: 'v21.0',
    });
    const store = new InMemoryStore();
    await store.setJSON('cw_guest:22', { digits: '255707939265' });
    setGlobalStore(store);

    const mod = await import('../src/lib/api/chatwoot-webhook.js');
    const call = (payload, token) => mod.handler({
      httpMethod: 'POST',
      headers: {},
      queryStringParameters: token === undefined ? { token: 'hook-secret' } : { token },
      body: JSON.stringify(payload),
    });

    const agentReply = {
      event: 'message_created',
      message_type: 'outgoing',
      private: false,
      sender: { type: 'user' },
      conversation: { id: 22 },
      id: 9001,
      content: 'Karibu! Your driver will be at the airport at 10:00.',
    };

    const bad = await call(agentReply, 'wrong');
    assert.strictEqual(bad.statusCode, 401);

    const ok = await call(agentReply);
    assert.strictEqual(ok.statusCode, 200);
    assert.strictEqual(JSON.parse(ok.body).sent, true);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].url, 'https://graph.facebook.com/v21.0/1234567890/messages');
    assert.strictEqual(calls[0].body.to, '255707939265');

    const dup = await call(agentReply);
    assert.strictEqual(JSON.parse(dup.body).ignored, 'duplicate');
    assert.strictEqual(calls.length, 1);

    const note = await call(Object.assign({}, agentReply, { id: 9002, private: true }));
    assert.strictEqual(JSON.parse(note.body).ignored, 'not_agent_reply');

    const bot = await call(Object.assign({}, agentReply, { id: 9003, sender: { type: 'agent_bot' } }));
    assert.strictEqual(JSON.parse(bot.body).ignored, 'not_human');

    const inboundEcho = await call(Object.assign({}, agentReply, { id: 9004, message_type: 'incoming' }));
    assert.strictEqual(JSON.parse(inboundEcho.body).ignored, 'not_agent_reply');

    assert.strictEqual(calls.length, 1);
  } finally {
    globalThis.fetch = origFetch;
    setGlobalStore(new InMemoryStore());
    restoreEnv(snap);
  }
});

test('whatsapp webhook forwards guest messages into Chatwoot when configured', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    calls.push({ url: u, method: (init && init.method) || 'GET', body: init && init.body ? JSON.parse(init.body) : null });
    if (u.startsWith('https://graph.facebook.com')) return jsonResponse({ messages: [{ id: 'wamid.out.1' }] });
    return mockChatwootFetch([])(url, init);
  };

  class FakeKV {
    constructor() { this.m = new Map(); }
    async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
    async put(k, v) { this.m.set(k, v); }
    async delete(k) { this.m.delete(k); }
    async list() { return { keys: [], list_complete: true }; }
  }

  try {
    restoreEnv({});
    setChatwootEnv({ WHATSAPP_APP_SECRET: 'sec' });
    const mod = await import('../functions/api/whatsapp-webhook.js');

    const payload = {
      object: 'whatsapp_business_account',
      entry: [{
        changes: [{
          field: 'messages',
          value: {
            contacts: [{ wa_id: '255707939265', profile: { name: 'Philip' } }],
            messages: [{ from: '255707939265', id: 'wamid.e2e.1', timestamp: '1', type: 'text', text: { body: 'Hello, do you do airport transfers?' } }],
          },
        }],
      }],
    };
    const raw = JSON.stringify(payload);
    const sig = 'sha256=' + await hmacSha256Hex('sec', raw);
    const req = new Request('https://spiceandsail.com/api/whatsapp-webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig },
      body: raw,
    });
    const res = await mod.onRequest({ request: req, env: { SNS_KV: new FakeKV() } });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.processed[0].chatwoot, true);
    assert.ok(calls.some(c => /\/conversations\/22\/messages$/.test(c.url) && c.body && c.body.message_type === 'incoming'));
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(snap);
  }
});

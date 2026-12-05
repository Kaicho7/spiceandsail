'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { hmacSha256Hex } = require('../src/lib/concierge/webcrypto');
const { KVStore } = require('../src/lib/cf/kv-store');

class FakeKV {
  constructor() { this.m = new Map(); this.options = new Map(); }
  async get(k) { return this.m.has(k) ? this.m.get(k) : null; }
  async put(k, v, options) { this.m.set(k, v); this.options.set(k, options); }
  async delete(k) { this.m.delete(k); }
  async list(o) {
    const prefix = (o && o.prefix) || '';
    const keys = [...this.m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name }));
    return { keys, list_complete: true };
  }
}

const ENV_KEYS = [
  'WHATSAPP_VERIFY_TOKEN',
  'WHATSAPP_APP_SECRET',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_GRAPH_VERSION',
  'WHATSAPP_ALLOW_UNSIGNED',
  'STAFF_APPROVER_WHATSAPP',
  'GEMINI_API_KEY',
  'OPENAI_COMPAT_API_KEY',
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

async function callWebhook(method, opts) {
  const mod = await import('../functions/api/whatsapp-webhook.js');
  const query = (opts && opts.query) ? '?' + new URLSearchParams(opts.query).toString() : '';
  const url = 'https://spiceandsail.com/api/whatsapp-webhook' + query;
  const rawBody = opts && opts.rawBody !== undefined
    ? opts.rawBody
    : (opts && opts.body !== undefined ? JSON.stringify(opts.body) : undefined);

  const req = new Request(url, {
    method,
    headers: Object.assign({ 'content-type': 'application/json' }, (opts && opts.headers) || {}),
    body: method === 'GET' ? undefined : rawBody,
  });
  const env = opts && opts.kv === null
    ? Object.assign({}, (opts && opts.env) || {})
    : Object.assign({ SNS_KV: (opts && opts.kv) || new FakeKV() }, (opts && opts.env) || {});

  return mod.onRequest({ request: req, env });
}

function buildMetaTextPayload({ from = '447700900123', name = 'Alice', id = 'wamid.1', text }) {
  return {
    object: 'whatsapp_business_account',
    entry: [{
      id: 'WABA_1',
      changes: [{
        field: 'messages',
        value: {
          messaging_product: 'whatsapp',
          contacts: [{ wa_id: from, profile: { name } }],
          messages: [{ from, id, timestamp: '1733330000', type: 'text', text: { body: text } }],
        },
      }],
    }],
  };
}

function buildMetaButtonPayload({ from, id, buttonId, buttonTitle }) {
  return {
    object: 'whatsapp_business_account',
    entry: [{
      id: 'WABA_1',
      changes: [{
        field: 'messages',
        value: {
          messaging_product: 'whatsapp',
          contacts: [{ wa_id: from, profile: { name: 'Staff' } }],
          messages: [{
            from,
            id,
            timestamp: '1733330001',
            type: 'interactive',
            interactive: {
              type: 'button_reply',
              button_reply: { id: buttonId, title: buttonTitle || 'Button' },
            },
          }],
        },
      }],
    }],
  };
}

test('GET /api/whatsapp-webhook handles unconfigured, invalid, and valid verify challenges', async () => {
  const snap = saveEnv();
  try {
    delete process.env.WHATSAPP_VERIFY_TOKEN;
    const unconf = await callWebhook('GET', {
      query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'abc', 'hub.challenge': '12345' },
      env: {},
    });
    assert.strictEqual(unconf.status, 503);

    const bad = await callWebhook('GET', {
      query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '12345' },
      env: { WHATSAPP_VERIFY_TOKEN: 'verify-secret' },
    });
    assert.strictEqual(bad.status, 403);

    const ok = await callWebhook('GET', {
      query: { 'hub.mode': 'subscribe', 'hub.verify_token': 'verify-secret', 'hub.challenge': '987654' },
      env: { WHATSAPP_VERIFY_TOKEN: 'verify-secret' },
    });
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(await ok.text(), '987654');
  } finally {
    restoreEnv(snap);
  }
});

test('POST /api/whatsapp-webhook enforces X-Hub-Signature-256 HMAC verification', async () => {
  const snap = saveEnv();
  try {
    delete process.env.WHATSAPP_APP_SECRET;
    delete process.env.WHATSAPP_ALLOW_UNSIGNED;
    const payload = buildMetaTextPayload({ text: 'Hello' });

    const noSecret = await callWebhook('POST', { body: payload, env: {} });
    assert.strictEqual(noSecret.status, 503);

    const raw = JSON.stringify(payload);
    const badSig = await callWebhook('POST', {
      rawBody: raw,
      headers: { 'x-hub-signature-256': 'sha256=' + '0'.repeat(64) },
      env: { WHATSAPP_APP_SECRET: 'meta-app-secret' },
    });
    assert.strictEqual(badSig.status, 401);

    const sig = 'sha256=' + await hmacSha256Hex('meta-app-secret', raw);
    const okSig = await callWebhook('POST', {
      rawBody: raw,
      headers: { 'x-hub-signature-256': sig },
      env: { WHATSAPP_APP_SECRET: 'meta-app-secret' },
    });
    assert.strictEqual(okSig.status, 200);
    const data = await okSig.json();
    assert.strictEqual(data.ok, true);
    assert.strictEqual(data.mode, 'sandbox');
    assert.strictEqual(data.outbound.length, 1);
  } finally {
    restoreEnv(snap);
  }
});

test('Guest Safari Blue quote + French transfer quote reply cleanly without web CTA footer and dedup wamid', async () => {
  const snap = saveEnv();
  try {
    const kv = new FakeKV();
    const env = { WHATSAPP_APP_SECRET: 'sec', STAFF_APPROVER_WHATSAPP: '255672450934' };

    const msg1 = JSON.stringify(buildMetaTextPayload({
      from: '447700900111',
      id: 'wamid.quote.1',
      text: 'How much is Safari Blue for 2 adults?',
    }));
    const sig1 = 'sha256=' + await hmacSha256Hex('sec', msg1);
    const r1 = await callWebhook('POST', { rawBody: msg1, headers: { 'x-hub-signature-256': sig1 }, kv, env });
    assert.strictEqual(r1.status, 200);
    const b1 = await r1.json();
    assert.strictEqual(b1.processed[0].action, 'replied');
    assert.strictEqual(b1.processed[0].needsApproval, false);
    const replyText = b1.outbound[0].payload.text.body;
    assert.match(replyText, /\$\d+/);
    assert.ok(!replyText.includes('Click the WhatsApp button below'));
    assert.ok(kv.m.has('wa_conv:447700900111'));

    // Duplicate delivery of same wamid must be skipped
    const rDup = await callWebhook('POST', { rawBody: msg1, headers: { 'x-hub-signature-256': sig1 }, kv, env });
    const bDup = await rDup.json();
    assert.strictEqual(bDup.processed[0].action, 'duplicate_skipped');
    assert.strictEqual(bDup.outbound.length, 0);

    // French airport transfer query
    const msgFr = JSON.stringify(buildMetaTextPayload({
      from: '33612345678',
      name: 'Camille',
      id: 'wamid.fr.1',
      text: 'Bonjour, combien coûte le transfert aéroport vers Nungwi ?',
    }));
    const sigFr = 'sha256=' + await hmacSha256Hex('sec', msgFr);
    const rFr = await callWebhook('POST', { rawBody: msgFr, headers: { 'x-hub-signature-256': sigFr }, kv, env });
    const bFr = await rFr.json();
    assert.strictEqual(bFr.processed[0].lang, 'fr');
    assert.strictEqual(bFr.processed[0].action, 'replied');
    assert.match(bFr.outbound[0].payload.text.body, /\$\d+/);
  } finally {
    restoreEnv(snap);
  }
});

test('Booking triggers human approval gate -> unlisted number cannot approve -> staff button approves and saves SP lead', async () => {
  const snap = saveEnv();
  try {
    const kv = new FakeKV();
    const env = { WHATSAPP_APP_SECRET: 'sec', STAFF_APPROVER_WHATSAPP: '+255 672 450 934' };

    // 1. Guest requests to book Safari Blue
    const reqBody = JSON.stringify(buildMetaTextPayload({
      from: '447700900222',
      name: 'Elena',
      id: 'wamid.book.1',
      text: 'I would like to book Safari Blue for 2026-12-20 for 2 adults',
    }));
    const reqSig = 'sha256=' + await hmacSha256Hex('sec', reqBody);
    const rReq = await callWebhook('POST', { rawBody: reqBody, headers: { 'x-hub-signature-256': reqSig }, kv, env });
    assert.strictEqual(rReq.status, 200);
    const bReq = await rReq.json();
    assert.strictEqual(bReq.processed[0].action, 'approval_requested');
    const approvalId = bReq.processed[0].approvalId;
    assert.match(approvalId, /^WA-[A-F0-9]{6}$/);

    // Guest gets pending notice, Staff gets 3-button interactive prompt
    assert.strictEqual(bReq.outbound.length, 2);
    assert.strictEqual(bReq.outbound[0].to, '447700900222');
    assert.ok(bReq.outbound[0].payload.text.body.includes('Pending Team Confirmation (' + approvalId + ')'));
    assert.strictEqual(bReq.outbound[1].to, '255672450934');
    assert.strictEqual(bReq.outbound[1].payload.type, 'interactive');
    assert.strictEqual(bReq.outbound[1].payload.interactive.action.buttons.length, 3);
    assert.strictEqual(bReq.outbound[1].payload.interactive.action.buttons[0].reply.id, 'wa_approve:' + approvalId);

    // 2. Non-staff number trying APPROVE command cannot approve the booking
    const spoofBody = JSON.stringify(buildMetaTextPayload({
      from: '447700900999',
      id: 'wamid.spoof.1',
      text: 'APPROVE ' + approvalId,
    }));
    const spoofSig = 'sha256=' + await hmacSha256Hex('sec', spoofBody);
    await callWebhook('POST', { rawBody: spoofBody, headers: { 'x-hub-signature-256': spoofSig }, kv, env });
    const stillPending = JSON.parse(kv.m.get('wa_approval:' + approvalId));
    assert.strictEqual(stillPending.status, 'pending');

    // 3. Authorized staff taps Approve button
    const approveBody = JSON.stringify(buildMetaButtonPayload({
      from: '255672450934',
      id: 'wamid.staff.1',
      buttonId: 'wa_approve:' + approvalId,
      buttonTitle: '✅ Approve',
    }));
    const approveSig = 'sha256=' + await hmacSha256Hex('sec', approveBody);
    const rApp = await callWebhook('POST', { rawBody: approveBody, headers: { 'x-hub-signature-256': approveSig }, kv, env });
    const bApp = await rApp.json();
    assert.strictEqual(bApp.processed[0].status, 'approved');
    const ref = bApp.processed[0].reference;
    assert.match(ref, /^SP-\d{4}-\d+$/);

    // Verify canonical lead persisted in KV and guest received confirmation + 20% deposit info
    assert.ok(kv.m.has('lead:' + ref));
    const savedLead = JSON.parse(kv.m.get('lead:' + ref));
    assert.strictEqual(savedLead.source, 'whatsapp_cloud');
    assert.strictEqual(savedLead.whatsapp, '+447700900222');
    assert.strictEqual(bApp.outbound[0].to, '447700900222');
    assert.ok(bApp.outbound[0].payload.text.body.includes(ref));
    assert.ok(bApp.outbound[0].payload.text.body.includes('20%'));
  } finally {
    restoreEnv(snap);
  }
});

test('Staff HOLD, DECLINE, and QUOTE override work cleanly; audio messages escalate safely', async () => {
  const snap = saveEnv();
  try {
    const kv = new FakeKV();
    const env = { WHATSAPP_APP_SECRET: 'sec', STAFF_APPROVER_WHATSAPP: '255672450934' };

    // Audio voice note from guest escalates to staff
    const audioPayload = JSON.stringify({
      object: 'whatsapp_business_account',
      entry: [{
        changes: [{
          field: 'messages',
          value: {
            contacts: [{ wa_id: '491701234567', profile: { name: 'Lukas' } }],
            messages: [{ from: '491701234567', id: 'wamid.audio.1', type: 'audio', audio: { id: 'media_1' } }],
          },
        }],
      }],
    });
    const audioSig = 'sha256=' + await hmacSha256Hex('sec', audioPayload);
    const rAudio = await callWebhook('POST', { rawBody: audioPayload, headers: { 'x-hub-signature-256': audioSig }, kv, env });
    const bAudio = await rAudio.json();
    assert.strictEqual(bAudio.processed[0].action, 'media_escalated');
    assert.strictEqual(bAudio.outbound[1].to, '255672450934');

    // Guest asks hotel availability -> approval needed -> staff puts HOLD then QUOTE override
    const availBody = JSON.stringify(buildMetaTextPayload({
      from: '491701234567',
      name: 'Lukas',
      id: 'wamid.avail.1',
      text: 'Do you have availability at The One Resort for 2026-12-22?',
    }));
    const availSig = 'sha256=' + await hmacSha256Hex('sec', availBody);
    const rAvail = await callWebhook('POST', { rawBody: availBody, headers: { 'x-hub-signature-256': availSig }, kv, env });
    const bAvail = await rAvail.json();
    const approvalId = bAvail.processed[0].approvalId;
    assert.ok(approvalId);

    const holdBody = JSON.stringify(buildMetaButtonPayload({
      from: '255672450934',
      id: 'wamid.hold.1',
      buttonId: 'wa_hold:' + approvalId,
    }));
    const holdSig = 'sha256=' + await hmacSha256Hex('sec', holdBody);
    const rHold = await callWebhook('POST', { rawBody: holdBody, headers: { 'x-hub-signature-256': holdSig }, kv, env });
    assert.strictEqual((await rHold.json()).processed[0].status, 'on_hold');

    const quoteBody = JSON.stringify(buildMetaTextPayload({
      from: '255672450934',
      id: 'wamid.quote.override.1',
      text: 'QUOTE ' + approvalId + ' 420 Sea-view room confirmed for 3 nights',
    }));
    const quoteSig = 'sha256=' + await hmacSha256Hex('sec', quoteBody);
    const rQuote = await callWebhook('POST', { rawBody: quoteBody, headers: { 'x-hub-signature-256': quoteSig }, kv, env });
    const bQuote = await rQuote.json();
    assert.strictEqual(bQuote.processed[0].status, 'approved');
    assert.ok(bQuote.outbound[0].payload.text.body.includes('$420 USD'));
    assert.ok(bQuote.outbound[0].payload.text.body.includes('Sea-view room confirmed'));

    // Second inquiry -> staff taps DECLINE button
    const req2 = JSON.stringify(buildMetaTextPayload({
      from: '491701234888',
      name: 'Greta',
      id: 'wamid.book.2',
      text: 'Book Mnemba snorkeling for 2026-12-25',
    }));
    const sig2 = 'sha256=' + await hmacSha256Hex('sec', req2);
    const rReq2 = await callWebhook('POST', { rawBody: req2, headers: { 'x-hub-signature-256': sig2 }, kv, env });
    const app2 = (await rReq2.json()).processed[0].approvalId;
    const decBody = JSON.stringify(buildMetaButtonPayload({
      from: '255672450934',
      id: 'wamid.dec.1',
      buttonId: 'wa_decline:' + app2,
    }));
    const decSig = 'sha256=' + await hmacSha256Hex('sec', decBody);
    const rDec = await callWebhook('POST', { rawBody: decBody, headers: { 'x-hub-signature-256': decSig }, kv, env });
    const bDec = await rDec.json();
    assert.strictEqual(bDec.processed[0].status, 'declined');
    assert.ok(bDec.outbound[0].payload.text.body.includes('alternative dates'));
  } finally {
    restoreEnv(snap);
  }
});

test('Live Graph API mode sends read receipt and reply with Bearer token', async () => {
  const snap = saveEnv();
  const origFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ messaging_product: 'whatsapp', messages: [{ id: 'wamid.out.1' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  try {
    const kv = new FakeKV();
    const env = {
      WHATSAPP_APP_SECRET: 'sec',
      WHATSAPP_ACCESS_TOKEN: 'live-token-xyz',
      WHATSAPP_PHONE_NUMBER_ID: '1234567890',
      WHATSAPP_GRAPH_VERSION: 'v21.0',
    };
    const raw = JSON.stringify(buildMetaTextPayload({
      from: '447700900555',
      id: 'wamid.live.1',
      text: 'What are your business hours?',
    }));
    const sig = 'sha256=' + await hmacSha256Hex('sec', raw);
    const res = await callWebhook('POST', { rawBody: raw, headers: { 'x-hub-signature-256': sig }, kv, env });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.mode, 'live');
    assert.strictEqual(calls.length, 2); // mark read + reply message
    assert.strictEqual(calls[0].url, 'https://graph.facebook.com/v21.0/1234567890/messages');
    assert.strictEqual(calls[0].headers.Authorization, 'Bearer live-token-xyz');
    assert.strictEqual(calls[0].body.status, 'read');
    assert.strictEqual(calls[1].body.to, '447700900555');
    assert.strictEqual(calls[1].body.type, 'text');
  } finally {
    globalThis.fetch = origFetch;
    restoreEnv(snap);
  }
});

test('KVStore applies retention TTLs to WhatsApp message dedup, conversation, and approval keys', async () => {
  const kv = new FakeKV();
  const store = new KVStore(kv);
  await store.setJSON('wa_msg:wamid.1', { at: 1 });
  await store.setJSON('wa_conv:447700900111', { lang: 'en' });
  await store.setJSON('wa_approval:WA-ABC123', { status: 'pending' });
  assert.strictEqual(kv.options.get('wa_msg:wamid.1').expirationTtl, 86400);
  assert.strictEqual(kv.options.get('wa_conv:447700900111').expirationTtl, 7776000);
  assert.strictEqual(kv.options.get('wa_approval:WA-ABC123').expirationTtl, 7776000);
});

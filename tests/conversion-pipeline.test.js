'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { InMemoryStore, setGlobalStore, createStore } = require('../src/lib/concierge/store');
const { hmacSha256Hex } = require('../src/lib/concierge/webcrypto');

test('LLM fallback chain sends model in OpenAI-compat payload and falls back from Gemini 429 to Groq', async () => {
  const { tryLLM } = require('../src/lib/concierge/llm');
  const origFetch = globalThis.fetch;
  const origGemini = process.env.GEMINI_API_KEY;
  const origGroq = process.env.GROQ_API_KEY;
  const calls = [];

  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url: String(url), body });
    if (String(url).includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ error: { code: 429 } }), { status: 429 });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ message: 'Karibu from Groq!', quickReplies: ['Safari Blue'], requestContact: false }) } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    process.env.GEMINI_API_KEY = 'fake-gemini';
    process.env.GROQ_API_KEY = 'fake-groq';
    const out = await tryLLM('System prompt', 'Hello', [], []);
    assert.ok(out && out.message === 'Karibu from Groq!');
    assert.strictEqual(calls.length, 2);
    assert.ok(calls[1].url.includes('api.groq.com/openai/v1/chat/completions'));
    assert.strictEqual(calls[1].body.model, 'llama-3.3-70b-versatile');
  } finally {
    globalThis.fetch = origFetch;
    if (origGemini === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = origGemini;
    if (origGroq === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = origGroq;
  }
});

test('Concierge handles Mikumi dietary/picnic questions, trust/registration FAQ, and pageSlug context', async () => {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.CEREBRAS_API_KEY;
  delete process.env.OPENROUTER_API_KEY;
  delete process.env.OPENAI_COMPAT_BASE_URL;
  delete process.env.OPENAI_COMPAT_API_KEY;

  setGlobalStore(new InMemoryStore());
  const { handler: chatHandler } = require('../src/lib/api/chat');

  // 1. Radhika-style Mikumi dietary & picnic safety question
  const resDiet = await chatHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com' },
    body: JSON.stringify({ message: 'Is Mikumi safari picnic lunch safe from animals and do you have vegetarian options?', profile: {}, history: [] }),
  });
  const bDiet = JSON.parse(resDiet.body);
  assert.strictEqual(bDiet.intent, 'dietary_lunch');
  assert.match(bDiet.message, /hot lunch packs in a safe place in the bush/i);
  assert.match(bDiet.message, /Vegetarian/i);

  // 2. Mo-style company registration & fleet trust question
  const resTrust = await chatHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com' },
    body: JSON.stringify({ message: 'Are you a real company? What is your registration license and vehicle type?', profile: {}, history: [] }),
  });
  const bTrust = JSON.parse(resTrust.body);
  assert.strictEqual(bTrust.intent, 'trust_docs');
  assert.match(bTrust.message, /Phima East Africa Limited/);
  assert.match(bTrust.message, /Z0000093570/);
  assert.match(bTrust.message, /Toyota Alphard/);

  // 3. Automatic pageSlug injection answers "How much is this?" on a service page
  const resCtx = await chatHandler({
    httpMethod: 'POST',
    headers: { origin: 'https://spiceandsail.com' },
    body: JSON.stringify({
      message: 'How much is this for 2 adults with vegetarian lunch?',
      profile: { pageSlug: 'prison-island-nakupenda' },
      history: [],
    }),
  });
  const bCtx = JSON.parse(resCtx.body);
  assert.strictEqual(bCtx.intent, 'quote');
  assert.strictEqual(bCtx.profile.activeSlug, 'prison-island-nakupenda');
  assert.strictEqual(bCtx.profile.dietary, 'vegetarian');
  assert.strictEqual(bCtx.quote.serviceSlug, 'prison-island-nakupenda');
  assert.strictEqual(bCtx.depositConfig.percent, 20);
});

test('Payment link supports hosted Pesapal/DPO URLs and returns zeroDeposit for transfers', async () => {
  setGlobalStore(createStore('memory'));
  const { handler: payHandler } = require('../src/lib/api/payment-link');
  const origPesapal = process.env.PESAPAL_PAYMENT_URL;

  try {
    process.env.PESAPAL_PAYMENT_URL = 'https://pay.pesapal.com/spiceandsail';
    const seaRes = await payHandler({
      httpMethod: 'POST',
      headers: { origin: 'https://spiceandsail.com', 'x-forwarded-for': '203.0.113.21' },
      body: JSON.stringify({ serviceSlug: 'prison-island-nakupenda', adults: 2, children: 0 }),
    });
    assert.strictEqual(seaRes.statusCode, 200);
    const seaBody = JSON.parse(seaRes.body);
    assert.strictEqual(seaBody.depositPercent, 20);
    assert.strictEqual(seaBody.depositAmount, 42); // 20% of 2 x $105 no-lunch shared rate ($210)
    assert.ok(seaBody.paymentLinks.some(l => l.provider === 'pesapal' && l.url.includes('amount=42')));

    const trRes = await payHandler({
      httpMethod: 'POST',
      headers: { origin: 'https://spiceandsail.com', 'x-forwarded-for': '203.0.113.22' },
      body: JSON.stringify({ serviceSlug: 'airport-transfer-znz-to-nungwikendwa', adults: 2, children: 0 }),
    });
    assert.strictEqual(trRes.statusCode, 200);
    const trBody = JSON.parse(trRes.body);
    assert.strictEqual(trBody.zeroDeposit, true);
    assert.strictEqual(trBody.depositAmount, 0);
    assert.deepStrictEqual(trBody.paymentLinks, []);
  } finally {
    if (origPesapal === undefined) delete process.env.PESAPAL_PAYMENT_URL;
    else process.env.PESAPAL_PAYMENT_URL = origPesapal;
  }
});

test('Lead endpoint notifies Telegram ops group when configured', async () => {
  setGlobalStore(new InMemoryStore());
  const { handler: leadHandler } = require('../src/lib/api/lead');
  const origFetch = globalThis.fetch;
  const origToken = process.env.TELEGRAM_BOT_TOKEN;
  const origChat = process.env.TELEGRAM_CHAT_ID;
  const calls = [];

  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  try {
    process.env.TELEGRAM_BOT_TOKEN = 'tg-token-123';
    process.env.TELEGRAM_CHAT_ID = '-100999888';
    const res = await leadHandler({
      httpMethod: 'POST',
      headers: { origin: 'https://spiceandsail.com', 'client-ip': '198.51.100.77' },
      body: JSON.stringify({
        name: 'Test Guest',
        whatsapp: '+447700900111',
        services: 'safari-blue',
        consent_contact: true,
        session_id: 's-tg-test',
      }),
    });
    assert.strictEqual(res.statusCode, 201);
    assert.ok(calls.some(c => c.url.includes('api.telegram.org/bottg-token-123/sendMessage') && c.body.chat_id === '-100999888'));
  } finally {
    globalThis.fetch = origFetch;
    if (origToken === undefined) delete process.env.TELEGRAM_BOT_TOKEN; else process.env.TELEGRAM_BOT_TOKEN = origToken;
    if (origChat === undefined) delete process.env.TELEGRAM_CHAT_ID; else process.env.TELEGRAM_CHAT_ID = origChat;
  }
});

test('WhatsApp webhook sends interactive quick-reply buttons on generic greeting', async () => {
  const mod = await import('../functions/api/whatsapp-webhook.js');
  const kvStore = new Map();
  const fakeKV = {
    async get(k) { return kvStore.has(k) ? kvStore.get(k) : null; },
    async put(k, v) { kvStore.set(k, v); },
    async delete(k) { kvStore.delete(k); },
    async list(o) {
      const p = (o && o.prefix) || '';
      return { keys: [...kvStore.keys()].filter(k => k.startsWith(p)).map(name => ({ name })), list_complete: true };
    },
  };
  const raw = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{
      changes: [{
        field: 'messages',
        value: {
          contacts: [{ wa_id: '447700900888', profile: { name: 'Jerry' } }],
          messages: [{ from: '447700900888', id: 'wamid.hi.1', type: 'text', text: { body: 'Hi, are you there?' } }],
        },
      }],
    }],
  });
  const sig = 'sha256=' + await hmacSha256Hex('sec', raw);
  const res = await mod.onRequest({
    request: new Request('https://spiceandsail.com/api/whatsapp-webhook', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig },
      body: raw,
    }),
    env: { WHATSAPP_APP_SECRET: 'sec', SNS_KV: fakeKV },
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.outbound.length, 1);
  assert.strictEqual(data.outbound[0].payload.type, 'interactive');
  assert.strictEqual(data.outbound[0].payload.interactive.action.buttons.length, 3);
});

test('Frontend sns-chat.js has valid syntax, page context detector, payment link support, and zero banned phrases', () => {
  const src = fs.readFileSync(path.join(ROOT, 'public/js/sns-chat.js'), 'utf8');
  assert.doesNotThrow(() => new Function(src));
  assert.ok(src.includes('detectPageSlug'));
  assert.ok(src.includes('showPaymentOptions'));
  assert.ok(src.includes('/api/payment-link'));
  assert.ok(src.includes('notes_lbl'));
  assert.ok(!/24\/7|instant checkout|lock(ed)? (it |your \w+ )?instantly|instant card|instant deposit|voucher instantly/i.test(src));
});

test('eco-swahili.js enriches generic wa.me links and admin-leads.js parses cleanly without innerHTML', () => {
  const eco = fs.readFileSync(path.join(ROOT, 'public/js/eco-swahili.js'), 'utf8');
  assert.doesNotThrow(() => new Function(eco));
  assert.ok(eco.includes('initContextAwareWhatsAppLinks'));

  const adminJs = fs.readFileSync(path.join(ROOT, 'public/js/admin-leads.js'), 'utf8');
  assert.doesNotThrow(() => new Function(adminJs));
  assert.ok(!/innerHTML\s*=/.test(adminJs));
  assert.ok(adminJs.includes('FOLLOW_UP_HOURS'), 'admin console must compute follow-up age');
  assert.ok(adminJs.includes('followUpBadge'), 'admin console must surface due/overdue follow-ups');
  assert.ok(adminJs.includes('OVERDUE'), 'admin console must distinguish overdue leads');

  const adminNjk = fs.readFileSync(path.join(ROOT, 'src/pages/admin.njk'), 'utf8');
  assert.ok(adminNjk.includes('noindex, nofollow'));

  const mikumiNjk = fs.readFileSync(path.join(ROOT, 'src/pages/safaris/mikumi-day-trip.njk'), 'utf8');
  assert.ok(mikumiNjk.includes('safe place in the bush, away from wild animals'));
  assert.ok(mikumiNjk.includes('hot lunch packs'));
  assert.ok(!mikumiNjk.includes('ranger-patrolled'));

  const distSitemap = fs.readFileSync(path.join(ROOT, 'dist/sitemap.xml'), 'utf8');
  assert.ok(!distSitemap.includes('/admin/'), '/admin/ must not appear in sitemap.xml');
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const { createStore, setGlobalStore } = require('../src/lib/concierge/store');
const leadApi = require('../src/lib/api/lead');

test('AEO/GEO: robots.txt allows Bingbot and modern AI crawlers', () => {
  const robots = fs.readFileSync(path.join(DIST, 'robots.txt'), 'utf8');
  for (const ua of ['Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Google-Extended', 'Applebot-Extended', 'DuckAssistBot']) {
    assert.ok(robots.includes(`User-agent: ${ua}`), `robots.txt missing ${ua}`);
  }
});

test('AEO/GEO: llms.txt & llms-full.txt expose /api/catalogue and all services without internal leakage', () => {
  const llms = fs.readFileSync(path.join(DIST, 'llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(DIST, 'llms-full.txt'), 'utf8');
  assert.ok(llms.includes('/api/catalogue'), 'llms.txt must link /api/catalogue');
  assert.ok(llmsFull.includes('/api/catalogue'), 'llms-full.txt must link /api/catalogue');
  assert.ok(llmsFull.includes('zanzibar-essentials-3day'), 'llms-full.txt must include packages');
  assert.ok(llmsFull.includes('the-one-resort-zanzibar'), 'llms-full.txt must include partner hotels');
  for (const forbidden of ['viatorAnchor', 'sourceQuality', 'sourceFiles', 'savingsVsViator']) {
    assert.ok(!llms.includes(forbidden), `llms.txt leaked ${forbidden}`);
    assert.ok(!llmsFull.includes(forbidden), `llms-full.txt leaked ${forbidden}`);
  }
});

test('AEO/GEO: IndexNow verification key file exists in dist/', () => {
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'site.json'), 'utf8'));
  const keyFile = path.join(DIST, `${site.indexnow_key}.txt`);
  assert.ok(fs.existsSync(keyFile), 'IndexNow key file missing in dist/');
  assert.equal(fs.readFileSync(keyFile, 'utf8').trim(), site.indexnow_key);
});

test('AEO/GEO: flagship tours emit Product, AggregateRating, Review, TouristTrip, and WebPage inLanguage schema', () => {
  for (const slug of ['safari-blue', 'stone-town-walking-tour', 'mnemba-snorkeling', 'jozani-forest']) {
    const html = fs.readFileSync(path.join(DIST, 'tours', slug, 'index.html'), 'utf8');
    const blocks = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => JSON.parse(m[1]));
    const graph = blocks.flatMap((b) => (Array.isArray(b['@graph']) ? b['@graph'] : [b]));
    const product = graph.find((n) => n['@type'] === 'Product');
    const trip = graph.find((n) => n['@type'] === 'TouristTrip');
    const webPage = graph.find((n) => n['@type'] === 'WebPage');
    assert.ok(product, `${slug} must emit Product schema`);
    assert.ok(product.aggregateRating && product.aggregateRating.reviewCount >= 1, `${slug} must emit AggregateRating`);
    assert.ok(Array.isArray(product.review) && product.review.length >= 1, `${slug} must emit Review array`);
    assert.ok(trip, `${slug} must emit TouristTrip schema`);
    assert.ok(webPage && webPage.inLanguage === 'en', `${slug} WebPage must emit inLanguage`);
  }
});

test('Performance: dist CSS/JS assets are minified smaller than public sources', () => {
  const srcCss = fs.statSync(path.join(ROOT, 'public', 'css', 'eco-swahili.css')).size;
  const distCss = fs.statSync(path.join(DIST, 'css', 'eco-swahili.css')).size;
  const srcJs = fs.statSync(path.join(ROOT, 'public', 'js', 'sns-chat.js')).size;
  const distJs = fs.statSync(path.join(DIST, 'js', 'sns-chat.js')).size;
  assert.ok(distCss < srcCss, `dist CSS (${distCss}) should be smaller than source (${srcCss})`);
  assert.ok(distJs < srcJs, `dist JS (${distJs}) should be smaller than source (${srcJs})`);
});

test('Multilingual: ZIC guides, French expansion, PL/AR/RU health pages & chat UI exist', () => {
  const expectedPages = [
    ['it', 'assicurazione-obbligatoria-zanzibar', 'index.html'],
    ['fr', 'assurance-obligatoire-zanzibar', 'index.html'],
    ['de', 'pflichtversicherung-zanzibar', 'index.html'],
    ['pl', 'obowiazkowe-ubezpieczenie-zanzibar', 'index.html'],
    ['ar', 'zanzibar-insurance', 'index.html'],
    ['ru', 'strakhovka-zanzibar', 'index.html'],
    ['fr', 'tour', 'safari-blue', 'index.html'],
    ['fr', 'tour', 'spice-farm', 'index.html'],
    ['fr', 'transferts', 'index.html'],
    ['fr', 'forfaits', 'index.html'],
    ['pl', 'zdrowie-bezpieczenstwo', 'index.html'],
    ['ar', 'health-safety', 'index.html'],
    ['ru', 'zdorovye-bezopasnost', 'index.html'],
  ];
  for (const segs of expectedPages) {
    assert.ok(fs.existsSync(path.join(DIST, ...segs)), `Missing built page: ${segs.join('/')}`);
  }
  const chatJs = fs.readFileSync(path.join(ROOT, 'public', 'js', 'sns-chat.js'), 'utf8');
  for (const lang of ['pl:', 'ar:', 'ru:']) {
    assert.ok(chatJs.includes(lang), `sns-chat.js missing ${lang} dictionary`);
  }
});

test('Lead capture: sends guest confirmation email via Resend & enforces invalid Turnstile rejection', async () => {
  setGlobalStore(createStore('memory'));
  const origFetch = global.fetch;
  const origResend = process.env.RESEND_API_KEY;
  const origAlert = process.env.ALERT_EMAIL;
  const origSecret = process.env.TURNSTILE_SECRET_KEY;
  const sentEmails = [];

  try {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.ALERT_EMAIL = 'ops@spiceandsail.com';
    process.env.TURNSTILE_SECRET_KEY = 'ts_secret_test';

    global.fetch = async (url, opts) => {
      if (String(url).includes('turnstile/v0/siteverify')) {
        const params = new URLSearchParams(opts.body);
        const ok = params.get('response') === 'valid-tok';
        return new Response(JSON.stringify({ success: ok, 'error-codes': ok ? [] : ['invalid-input-response'] }), { status: 200 });
      }
      if (String(url).includes('api.resend.com/emails')) {
        sentEmails.push(JSON.parse(opts.body));
        return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
      }
      throw new Error('Unexpected fetch: ' + url);
    };

    // 1. Bad Turnstile token is rejected with 403
    const badRes = await leadApi.handler({
      httpMethod: 'POST',
      headers: { origin: 'https://spiceandsail.com', 'x-forwarded-for': '203.0.113.10' },
      body: JSON.stringify({
        name: 'Asha',
        email: 'asha@example.com',
        consent_contact: true,
        turnstile_token: 'bad-tok',
      }),
    });
    assert.equal(badRes.statusCode, 403);

    // 2. Valid Turnstile token succeeds & triggers both internal alert + guest confirmation email
    const okRes = await leadApi.handler({
      httpMethod: 'POST',
      headers: { origin: 'https://spiceandsail.com', 'x-forwarded-for': '203.0.113.11' },
      body: JSON.stringify({
        name: 'Asha Ali',
        email: 'asha@example.com',
        services: 'safari-blue',
        travellers: 2,
        consent_contact: true,
        turnstile_token: 'valid-tok',
      }),
    });
    assert.equal(okRes.statusCode, 201);
    const body = JSON.parse(okRes.body);
    assert.match(body.reference, /^SP-\d{4}-\d+$/);
    assert.equal(sentEmails.length, 2, 'Expected internal alert + guest confirmation email');
    const guestMail = sentEmails.find((m) => m.to === 'asha@example.com');
    assert.ok(guestMail, 'Guest confirmation email must be sent to lead.email');
    assert.ok(guestMail.subject.includes(body.reference), 'Subject must include SP reference');
    assert.ok(guestMail.html.includes(body.reference), 'HTML body must include SP reference');
  } finally {
    global.fetch = origFetch;
    if (origResend === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = origResend;
    if (origAlert === undefined) delete process.env.ALERT_EMAIL; else process.env.ALERT_EMAIL = origAlert;
    if (origSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY; else process.env.TURNSTILE_SECRET_KEY = origSecret;
  }
});

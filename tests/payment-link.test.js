'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { handler } = require('../src/lib/api/payment-link');
const { InMemoryStore, createStore, setGlobalStore } = require('../src/lib/concierge/store');

class FailingPaymentLookupStore extends InMemoryStore {
  async getJSON(key) {
    if (key.startsWith('payment_link:')) throw new Error('Payment lookup unavailable');
    return super.getJSON(key);
  }
}

test('payment-link store failures return the WhatsApp fallback without a catch-scope error', async () => {
  setGlobalStore(new FailingPaymentLookupStore());
  try {
    const response = await handler({
      httpMethod: 'POST',
      headers: {
        origin: 'https://spiceandsail.com',
        'x-forwarded-for': '203.0.113.8',
      },
      body: JSON.stringify({ serviceSlug: 'safari-blue', adults: 2, children: 0 }),
    });

    assert.strictEqual(response.statusCode, 500);
    const body = JSON.parse(response.body);
    assert.match(body.whatsapp_url, /^https:\/\/wa\.me\//);
    assert.strictEqual(body.bookingRef, undefined);
  } finally {
    setGlobalStore(createStore('memory'));
  }
});

test('hosted store.pesapal.com link returns clean URL without ignored query params plus guest instructions', async () => {
  const prevUrl = process.env.PESAPAL_PAYMENT_URL;
  const prevPct = process.env.PESAPAL_SURCHARGE_PERCENT;
  const prevPartner = process.env.PESAPAL_PARTNER_NAME;
  process.env.PESAPAL_PAYMENT_URL = 'https://store.pesapal.com/kingstoursonlinepaymentlink';
  delete process.env.PESAPAL_SURCHARGE_PERCENT;
  delete process.env.PESAPAL_PARTNER_NAME;
  setGlobalStore(createStore('memory'));
  try {
    const response = await handler({
      httpMethod: 'POST',
      headers: {
        origin: 'https://spiceandsail.com',
        'x-forwarded-for': '203.0.113.9',
      },
      body: JSON.stringify({ serviceSlug: 'safari-blue', adults: 2, children: 0 }),
    });

    assert.strictEqual(response.statusCode, 200);
    const body = JSON.parse(response.body);
    const pesapal = body.paymentLinks.find((l) => l.provider === 'pesapal');
    assert.ok(pesapal, 'expected pesapal link');
    assert.strictEqual(pesapal.url, 'https://store.pesapal.com/kingstoursonlinepaymentlink');
    assert.strictEqual(pesapal.hostedPage, true);
    assert.strictEqual(pesapal.currency, 'USD');
    assert.strictEqual(pesapal.amount, body.depositAmount);
    assert.strictEqual(pesapal.reference, body.bookingRef);
    assert.strictEqual(pesapal.surchargePercent, 3.5);
    assert.ok(Array.isArray(pesapal.instructions) && pesapal.instructions.length >= 5);
    const joined = pesapal.instructions.join('\n');
    assert.match(joined, /Select currency: USD/);
    assert.ok(joined.includes(`$${body.depositAmount} USD`));
    assert.ok(joined.includes(body.bookingRef));
    assert.match(joined, /3\.5%/);
    assert.match(joined, /The King Tours And Safaris/);
    assert.match(joined, /WhatsApp.*screenshot/i);
  } finally {
    if (prevUrl === undefined) delete process.env.PESAPAL_PAYMENT_URL;
    else process.env.PESAPAL_PAYMENT_URL = prevUrl;
    if (prevPct === undefined) delete process.env.PESAPAL_SURCHARGE_PERCENT;
    else process.env.PESAPAL_SURCHARGE_PERCENT = prevPct;
    if (prevPartner === undefined) delete process.env.PESAPAL_PARTNER_NAME;
    else process.env.PESAPAL_PARTNER_NAME = prevPartner;
    setGlobalStore(createStore('memory'));
  }
});

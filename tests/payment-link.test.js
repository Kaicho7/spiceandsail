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

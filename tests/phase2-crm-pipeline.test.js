'use strict';

// Regression guards for the Phase 2 Free CRM + WhatsApp lead pipeline:
// - src/lib/api/crm-pipeline.js exposes the canonical CRM custom fields and
//   maps legacy lead fields onto them.
// - normalizeLeadBody derives the canonical CRM fields from legacy names.
// - The Phase 2 CRM fields are part of the lead allowlist.
// - .env.example documents the CRM/WhatsApp environment variables.
// - The docs (02 pipeline design, 03 GSC/GA4/Bing/Cloudflare checklist) exist.
// - GA4 event helpers still default item_name; the quote form payload and the
//   concierge payload carry the canonical CRM fields.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const CRM_FIELDS = [
  'arrival_date',
  'flight_number',
  'pickup_zone',
  'dropoff_zone',
  'pax_count',
  'language',
  'currency',
  'service_interest',
];

test('crm-pipeline exports the canonical CRM custom fields', () => {
  const crm = require('../src/lib/api/crm-pipeline');
  assert.deepStrictEqual(crm.CRM_CUSTOM_FIELDS, CRM_FIELDS);
  assert.strictEqual(typeof crm.collectCrmFields, 'function');
  assert.strictEqual(typeof crm.sendCrmPipeline, 'function');
  assert.strictEqual(typeof crm.buildWaMeUrl, 'function');
  assert.strictEqual(typeof crm.buildGuestWelcome, 'function');
  assert.strictEqual(typeof crm.buildDeskAlert, 'function');
});

test('collectCrmFields derives canonical fields from legacy lead fields', () => {
  const crm = require('../src/lib/api/crm-pipeline');
  const fields = crm.collectCrmFields({ name: 'A B', date: '2027-01-10', travellers: 3, services: ['Safari', 'Transfer'] });
  assert.strictEqual(fields.arrival_date, '2027-01-10');
  assert.strictEqual(fields.pax_count, 3);
  assert.strictEqual(fields.service_interest, 'Safari, Transfer');
  assert.strictEqual(fields.language, 'en');
  assert.strictEqual(fields.currency, 'USD');
  const explicit = crm.collectCrmFields({ arrival_date: '2027-02-01', pax_count: 4, service_interest: 'Transfer', language: 'fr', currency: 'EUR', flight_number: 'KE123' });
  assert.strictEqual(explicit.arrival_date, '2027-02-01');
  assert.strictEqual(explicit.pax_count, 4);
  assert.strictEqual(explicit.service_interest, 'Transfer');
  assert.strictEqual(explicit.language, 'fr');
  assert.strictEqual(explicit.currency, 'EUR');
  assert.strictEqual(explicit.flight_number, 'KE123');
});

test('normalizeLeadBody maps legacy fields onto the canonical CRM fields', () => {
  const lead = require('../src/lib/api/lead');
  const out = lead.normalizeLeadBody({ name: 'A B', whatsapp: '+255700000000', date: '2027-01-10', travellers: 2, services: 'Safari' });
  assert.strictEqual(out.arrival_date, '2027-01-10');
  assert.strictEqual(out.pax_count, 2);
  assert.strictEqual(out.service_interest, 'Safari');
  const canonical = lead.normalizeLeadBody({ name: 'A B', whatsapp: '+255700000000', arrival_date: '2027-02-01', pax_count: 4, service_interest: 'Transfer', language: 'fr', currency: 'EUR' });
  assert.strictEqual(canonical.arrival_date, '2027-02-01');
  assert.strictEqual(canonical.pax_count, 4);
  assert.strictEqual(canonical.service_interest, 'Transfer');
  assert.strictEqual(canonical.language, 'fr');
  assert.strictEqual(canonical.currency, 'EUR');
});

test('ALLOWED_FIELDS includes the Phase 2 CRM custom fields', () => {
  const { ALLOWED_FIELDS } = require('../src/lib/concierge/validate');
  CRM_FIELDS.forEach(function (f) { assert.ok(ALLOWED_FIELDS.has(f), 'missing allowlist entry: ' + f); });
});

test('.env.example documents the CRM/WhatsApp environment variables', () => {
  const env = read('.env.example');
  ['HUBSPOT_API_KEY', 'BREVO_API_KEY', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_TEMPLATE_LEAD', 'WHATSAPP_TEMPLATE_WELCOME'].forEach(function (v) {
    assert.ok(env.includes(v), 'missing env var: ' + v);
  });
});

test('docs/audits/02-crm-whatsapp-pipeline.md and docs/audits/03-gsc-ga4-bing-cloudflare-checklist.md exist', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/audits/02-crm-whatsapp-pipeline.md')), '02 doc missing');
  assert.ok(fs.existsSync(path.join(ROOT, 'docs/audits/03-gsc-ga4-bing-cloudflare-checklist.md')), '03 doc missing');
});

test('main.js trackEvent defaults item_name', () => {
  const main = read('public/js/main.js');
  assert.match(main, /item_name: \(eventParams && eventParams\.item_name\) \|\| \(eventParams && eventParams\.event_label\) \|\| eventName/);
});

test('sns-quote.js sends the canonical CRM fields and GA params', () => {
  const js = read('public/js/sns-quote.js');
  assert.ok(js.includes('arrival_date: form.travel_dates.value || null'));
  assert.ok(js.includes('pax_count: parseInt('));
  assert.ok(js.includes('service_interest: form.interests.value || null'));
  assert.ok(js.includes('language: currentLanguage()'));
  assert.ok(js.includes('currency: String(currentCurrency()).toUpperCase()'));
  assert.ok(js.includes('language: currentLanguage(),\n            currency: String(currentCurrency()).toUpperCase()'));
});

test('concierge.js buildLeadPayload sends the canonical CRM fields', () => {
  const js = read('public/js/concierge.js');
  assert.ok(js.includes('arrival_date: getDateValue() || null'));
  assert.ok(js.includes('pax_count: getTravelersCount() || null'));
  assert.ok(js.includes('service_interest: state.selectedSlugs.length ? state.selectedSlugs.join(\', \') : null'));
  assert.ok(js.includes('language: analyticsLanguage()'));
  assert.ok(js.includes('currency: String(analyticsCurrency()).toUpperCase()'));
});

test('lead.js records crm_status and calls the CRM pipeline', () => {
  const js = read('src/lib/api/lead.js');
  assert.ok(js.includes("require('./crm-pipeline')"));
  assert.ok(js.includes('crmPipeline.sendCrmPipeline(lead)'));
  assert.ok(js.includes('crm_status'));
  assert.ok(js.includes('arrival_date: body.arrival_date || body.date || null'));
});

/**
 * First-party cookieless conversion & engagement telemetry endpoint.
 * Records daily aggregate counts in SNS_KV (no cookies, no IPs, no user IDs, no PII).
 */
'use strict';

const { corsHeaders, checkRateLimit, getClientIP, isAllowedOrigin } = require('../concierge/security');
const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');
const { normalizeCountry } = require('./geo');

const ALLOWED_EVENTS = new Set([
  'whatsapp_click',
  'whatsapp_click_transfer',
  'whatsapp_click_tour',
  'quote_started',
  'phone_call_click',
  'concierge_start',
  'concierge_booking_opened',
  'lead_submitted',
  'fast_quote_submit',
  'quote_requested',
  'enquiry_submit',
  'booking_click',
  'review_submitted',
  'fare_calculator_open',
  'map_load',
  'scroll_depth_90',
  'file_download',
]);

const BOT_UA_RE = /\b(bot|crawl|spider|slurp|headless|lighthouse|pagespeed|puppeteer|playwright|curl|wget|python-requests)\b/i;
const MAX_PAYLOAD_BYTES = 2048;
const MAX_DAILY_PAGE_KEYS = 50;

function ensureStore() {
  try { return getGlobalStore(); } catch (e) {
    const s = createStore('memory');
    setGlobalStore(s);
    return s;
  }
}

function sanitizeFunnel(raw) {
  if (typeof raw !== 'string') return 'general';
  const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32);
  return clean || 'general';
}

function sanitizePage(raw) {
  if (typeof raw !== 'string') return '/';
  let p = raw.trim();
  if (!p) return '/';
  try {
    if (/^https?:\/\//i.test(p)) p = new URL(p).pathname;
  } catch (e) { /* treat as path */ }
  p = p.split('?')[0].split('#')[0];
  if (!p.startsWith('/')) p = '/' + p;
  return p.slice(0, 160) || '/';
}

function utcDayKey(date) {
  const d = date instanceof Date ? date : new Date();
  return 'stats:' + d.toISOString().slice(0, 10);
}

exports.handler = async function (event) {
  const origin = event && event.headers && event.headers.origin;
  const headers = Object.assign({}, corsHeaders(origin), { 'Cache-Control': 'no-store' });

  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (!event || event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  if (origin && !isAllowedOrigin(origin)) {
    return { statusCode: 403, headers, body: JSON.stringify({ error: 'Origin not allowed' }) };
  }

  const rawBody = typeof event.body === 'string' ? event.body : '';
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_PAYLOAD_BYTES) {
    return { statusCode: 413, headers, body: JSON.stringify({ error: 'Payload too large' }) };
  }

  const ua = (event.headers && event.headers['user-agent']) || '';
  if (BOT_UA_RE.test(ua)) {
    return { statusCode: 202, headers, body: JSON.stringify({ accepted: false, reason: 'bot_filtered' }) };
  }

  let body;
  try {
    body = JSON.parse(rawBody);
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  const eventName = typeof body.event === 'string' ? body.event.trim() : '';
  if (!ALLOWED_EVENTS.has(eventName)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Unsupported event' }) };
  }

  const store = ensureStore();
  const ip = getClientIP(event);
  const rl = await checkRateLimit(ip, 'track', 120, 3600000, store);
  if (!rl.allowed) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests' }) };
  }

  const funnel = sanitizeFunnel(body.funnel);
  const page = sanitizePage(body.page);
  const country = normalizeCountry(event.headers && event.headers['cf-ipcountry']) || 'UNKNOWN';
  const key = utcDayKey();

  try {
    const existing = (await store.getJSON(key)) || {
      date: key.slice(6),
      total: 0,
      events: {},
      funnels: {},
      countries: {},
      pages: {},
    };

    existing.total = (existing.total || 0) + 1;
    existing.events = existing.events || {};
    existing.funnels = existing.funnels || {};
    existing.countries = existing.countries || {};
    existing.pages = existing.pages || {};

    existing.events[eventName] = (existing.events[eventName] || 0) + 1;
    existing.funnels[funnel] = (existing.funnels[funnel] || 0) + 1;
    existing.countries[country] = (existing.countries[country] || 0) + 1;

    if (Object.prototype.hasOwnProperty.call(existing.pages, page) ||
        Object.keys(existing.pages).length < MAX_DAILY_PAGE_KEYS) {
      existing.pages[page] = (existing.pages[page] || 0) + 1;
    }

    await store.setJSON(key, existing);
    return { statusCode: 204, headers, body: '' };
  } catch (e) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Telemetry store unavailable' }) };
  }
};

exports.ALLOWED_EVENTS = ALLOWED_EVENTS;
exports.sanitizePage = sanitizePage;
exports.sanitizeFunnel = sanitizeFunnel;
exports.utcDayKey = utcDayKey;

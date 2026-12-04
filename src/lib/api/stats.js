/**
 * Staff telemetry & conversion summary endpoint (GET /api/stats?days=30).
 * Protected by STAFF_PASSCODE (returns 503 if unset, 401 if unauthorized).
 * Returns strictly aggregate counts — zero PII.
 */
'use strict';

const { corsHeaders, checkRateLimit, getClientIP } = require('../concierge/security');
const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');

function ensureStore() {
  try { return getGlobalStore(); } catch (e) {
    const s = createStore('memory');
    setGlobalStore(s);
    return s;
  }
}

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) {
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i % Math.max(1, b.length));
    }
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function mergeCounts(target, source) {
  if (!source || typeof source !== 'object') return;
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      target[k] = (target[k] || 0) + v;
    }
  }
}

function topSorted(map, limit) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit || 25)
    .reduce((acc, [k, v]) => { acc[k] = v; return acc; }, {});
}

exports.handler = async function (event) {
  const origin = event && event.headers && event.headers.origin;
  const headers = Object.assign({}, corsHeaders(origin), { 'Cache-Control': 'no-store' });

  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (!event || event.httpMethod !== 'GET') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const staffPasscode = process.env.STAFF_PASSCODE;
  if (!staffPasscode) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Staff access not configured' }) };
  }

  const store = ensureStore();
  const ip = getClientIP(event);
  const rl = await checkRateLimit(ip, 'stats', 30, 3600000, store);
  if (!rl.allowed) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests' }) };
  }

  const authHeader = event.headers && (event.headers.authorization || event.headers.Authorization);
  if (!authHeader) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Authorization required' }) };
  }
  const provided = authHeader.replace(/^Bearer\s+/i, '');
  if (!timingSafeEqual(provided, staffPasscode)) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'Invalid passcode' }) };
  }

  const rawDays = event.queryStringParameters && Number(event.queryStringParameters.days);
  const days = Number.isFinite(rawDays) ? Math.max(1, Math.min(90, Math.floor(rawDays))) : 30;

  const now = new Date();
  const cutoffMs = now.getTime() - days * 86400000;
  const daily = [];
  const events = {};
  const funnels = {};
  const countries = {};
  const pages = {};
  let totalEvents = 0;

  try {
    for (let i = 0; i < days; i++) {
      const d = new Date(now.getTime() - i * 86400000).toISOString().slice(0, 10);
      const doc = await store.getJSON('stats:' + d);
      if (doc) {
        totalEvents += doc.total || 0;
        mergeCounts(events, doc.events);
        mergeCounts(funnels, doc.funnels);
        mergeCounts(countries, doc.countries);
        mergeCounts(pages, doc.pages);
        daily.push({ date: d, total: doc.total || 0, events: doc.events || {} });
      }
    }

    const leadKeys = await store.list('lead:');
    let leadsInWindow = 0;
    const leadStatuses = {};
    for (const item of leadKeys) {
      const lead = await store.getJSON(item.key);
      if (!lead) continue;
      const st = lead.status || 'unknown';
      leadStatuses[st] = (leadStatuses[st] || 0) + 1;
      const ts = lead.created_at ? Date.parse(lead.created_at) : NaN;
      if (Number.isFinite(ts) && ts >= cutoffMs) leadsInWindow++;
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        days,
        total_events: totalEvents,
        events: topSorted(events, 30),
        funnels: topSorted(funnels, 20),
        countries: topSorted(countries, 30),
        top_pages: topSorted(pages, 30),
        leads: {
          total_persisted: leadKeys.length,
          in_window: leadsInWindow,
          by_status: leadStatuses,
        },
        daily,
      }),
    };
  } catch (e) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Unable to load stats' }) };
  }
};

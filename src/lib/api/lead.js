/**
 * Lead capture endpoint — platform-neutral handler.
 * Normalise widget payload → validate → idempotency check → save first → alerts → respond.
 * Response is 201 with { reference } only after save succeeds.
 *
 * PATCH NOTE: the live widget (public/js/concierge-v2.js) sends camelCase and
 * extra fields (consentContact, serviceSlugs, adults, children, ...). The
 * validator has a strict allowlist, so every submit used to fail with 400.
 * normalizeLeadBody() maps the widget payload onto the allowlisted schema
 * BEFORE validation. Validation rules themselves are unchanged.
 */
'use strict';

const { validateLead, isPayloadTooLarge, normalizeE164, ALLOWED_FIELDS } = require('../concierge/validate');
const { corsHeaders, checkRateLimit, checkBotSignals, getClientIP, isAllowedOrigin, verifyTurnstileToken } = require('../concierge/security');
const { generateReference } = require('../concierge/reference');
const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');
const { CONFIG } = require('../concierge/catalogue');
const { sha256Hex } = require('../concierge/webcrypto');
const crmPipeline = require('./crm-pipeline');

// Ensure store is initialized
function ensureStore() {
  try { getGlobalStore(); } catch (e) {
    setGlobalStore(createStore('memory'));
  }
}

function toInt(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.floor(n) : null;
}

/**
 * Map the widget payload onto the server's allowlisted lead schema.
 * - keeps only allowlisted fields (extra widget fields are dropped, not rejected)
 * - consentContact/consentMarketing -> consent_contact/consent_marketing
 * - adults + children -> travellers
 * - serviceSlugs[] / hotelSlug -> services (comma separated)
 * - 00-prefixed numbers -> +prefixed
 * - over-long notes are truncated instead of rejected
 * Already-correct payloads pass through unchanged.
 */
function normalizeLeadBody(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;

  const out = {};
  for (const key of ALLOWED_FIELDS) {
    if (raw[key] !== undefined) out[key] = raw[key];
  }

  if (out.consent_contact === undefined && raw.consentContact !== undefined) {
    out.consent_contact = raw.consentContact;
  }
  if (out.consent_marketing === undefined && raw.consentMarketing !== undefined) {
    out.consent_marketing = raw.consentMarketing;
  }

  // Map native HTML form fields (no-JS submissions) onto the allowlisted schema
  if (out.whatsapp === undefined && typeof raw.phone === 'string' && raw.phone.trim()) {
    out.whatsapp = raw.phone.trim();
  }
  if (out.date === undefined && typeof raw.travel_dates === 'string' && raw.travel_dates.trim()) {
    out.date = raw.travel_dates.trim().slice(0, 100);
  }
  if (out.travellers === undefined && raw.group_size !== undefined) {
    const parsed = parseInt(String(raw.group_size), 10);
    if (Number.isFinite(parsed) && parsed > 0) out.travellers = parsed;
  }
  if (out.services === undefined && typeof raw.interests === 'string' && raw.interests.trim()) {
    out.services = raw.interests.trim().slice(0, 500);
  }
  if (out.notes === undefined && typeof raw.message === 'string' && raw.message.trim()) {
    out.notes = raw.message.trim().slice(0, 2000);
  }
  if (out.consent_contact === undefined && raw.consent_contact !== undefined) {
    const v = raw.consent_contact;
    out.consent_contact = (v === true || v === 'true' || v === 'on' || v === '1');
  }

  if (out.travellers === undefined && (raw.adults !== undefined || raw.children !== undefined)) {
    const total = (toInt(raw.adults) || 0) + (toInt(raw.children) || 0);
    if (total > 0) out.travellers = total;
  }

  if (out.services === undefined) {
    const slugs = [];
    if (Array.isArray(raw.serviceSlugs)) {
      raw.serviceSlugs.forEach(function (s) {
        if (typeof s === 'string' && s.trim()) slugs.push(s.trim().slice(0, 100));
      });
    }
    if (typeof raw.hotelSlug === 'string' && raw.hotelSlug.trim()) {
      slugs.push('hotel:' + raw.hotelSlug.trim().slice(0, 100));
    }
    if (slugs.length) out.services = slugs.join(', ').slice(0, 500);
  }

  if (typeof out.whatsapp === 'string') {
    let w = out.whatsapp.trim();
    if (/^00\d/.test(w)) w = '+' + w.slice(2);
    out.whatsapp = w;
  }

  if (typeof out.notes === 'string' && out.notes.length > 2000) {
    out.notes = out.notes.slice(0, 2000);
  }

  for (const attrKey of ['referral_code', 'utm_source', 'utm_medium', 'utm_campaign']) {
    if (out[attrKey] === null || out[attrKey] === '') {
      delete out[attrKey];
    } else if (typeof out[attrKey] === 'string') {
      const cleaned = out[attrKey].trim().replace(/[^\w\-.:]/g, '').slice(0, 80);
      if (cleaned) out[attrKey] = cleaned;
      else delete out[attrKey];
    }
  }

  // Phase 2 CRM canonical fields: derive from the legacy field names
  if (out.arrival_date === undefined && out.date !== undefined) out.arrival_date = out.date;
  if (out.pax_count === undefined && out.travellers !== undefined) out.pax_count = out.travellers;
  if (out.service_interest === undefined && out.services !== undefined) out.service_interest = out.services;

  return out;
}

/** Build reply link server-side: always targets Spice & Sail business channels */
function buildReplyLink(ref, whatsapp, email, lead) {
  const businessNumber = (CONFIG && CONFIG.whatsappNumber) ? CONFIG.whatsappNumber : '255707939265';
  const businessEmail = (CONFIG && CONFIG.businessEmail) ? CONFIG.businessEmail : 'philip.jumbe@spiceandsail.com';
  if (whatsapp) {
    let msg = 'Hi Spice & Sail! My reference is ' + ref + '. I would like to follow up on my enquiry.';
    if (lead) {
      const extra = [];
      if (lead.date) extra.push('Preferred date: ' + lead.date);
      if (lead.travellers) extra.push('Travellers: ' + lead.travellers);
      if (lead.services) extra.push('Services: ' + (Array.isArray(lead.services) ? lead.services.join(', ') : lead.services));
      if (extra.length) msg += '\n' + extra.join('\n');
    }
    return 'https://wa.me/' + businessNumber + '?text=' + encodeURIComponent(msg);
  }
  if (email) {
    return 'mailto:' + businessEmail + '?subject=' + encodeURIComponent('Spice & Sail Enquiry ' + ref);
  }
  return null;
}

/** Hash payload for idempotency — includes passengers & notes to avoid stale duplicate collisions */
async function payloadHash(body) {
  const key = JSON.stringify({
    n: body.name,
    w: body.whatsapp,
    e: body.email,
    s: body.services,
    d: body.date,
    t: body.travellers,
    notes: body.notes
  });
  return (await sha256Hex(key)).slice(0, 16);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Build branded guest confirmation email (sent when lead.email is supplied) */
function buildGuestConfirmationEmail(lead, reference) {
  const businessNumber = (CONFIG && CONFIG.whatsappNumber) ? CONFIG.whatsappNumber : '255707939265';
  const waUrl = 'https://wa.me/' + businessNumber + '?text=' + encodeURIComponent('Hi Spice & Sail! My reference is ' + reference + '.');
  const lines = [
    'Karibu ' + lead.name + '!',
    '',
    'Thank you for contacting Spice & Sail Zanzibar. Your planning reference is: ' + reference,
    '',
    'Enquiry summary:',
    lead.services ? '- Requested: ' + lead.services : null,
    lead.date ? '- Preferred date: ' + lead.date : null,
    lead.travellers ? '- Travellers: ' + lead.travellers : null,
    lead.nights ? '- Hotel nights: ' + lead.nights : null,
    lead.rooms ? '- Hotel rooms: ' + lead.rooms : null,
    '',
    'What happens next:',
    'Our local team in Mbuzini, Zanzibar confirms final availability, exact inclusions, and any secure deposit link within business hours (Every day, 06:00-23:00 EAT).',
    'No payment has been charged.',
    '',
    'Need a faster reply? Message us anytime on WhatsApp with reference ' + reference + ':',
    waUrl,
    '',
    'Warm regards,',
    'Spice & Sail Zanzibar (Phima East Africa Limited)',
    'https://spiceandsail.com',
  ].filter(Boolean).join('\n');

  const rowsHtml = [
    ['Reference', reference],
    lead.services ? ['Requested Services', lead.services] : null,
    lead.date ? ['Preferred Date', lead.date] : null,
    lead.travellers ? ['Travellers', String(lead.travellers)] : null,
    lead.nights ? ['Hotel Nights', String(lead.nights)] : null,
    lead.rooms ? ['Hotel Rooms', String(lead.rooms)] : null,
  ].filter(Boolean).map(([k, v]) =>
    '<tr><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">' + escapeHtml(k) +
    '</td><td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;color:#0C1A24;">' + escapeHtml(v) + '</td></tr>'
  ).join('');

  const html = '<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#0C1A24;">' +
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">' +
    '<div style="background:#003853;color:#ffffff;padding:24px 28px;">' +
    '<div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#D4AF37;font-weight:700;">Spice &amp; Sail Zanzibar</div>' +
    '<h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;">Enquiry Received — ' + escapeHtml(reference) + '</h1>' +
    '</div>' +
    '<div style="padding:24px 28px;line-height:1.6;">' +
    '<p style="margin-top:0;">Karibu <strong>' + escapeHtml(lead.name) + '</strong>,</p>' +
    '<p>Thank you for reaching out to our Zanzibar team. We have logged your enquiry under reference <strong>' + escapeHtml(reference) + '</strong>. No payment has been taken.</p>' +
    '<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">' + rowsHtml + '</table>' +
    '<p style="background:#f0f9ff;border-left:4px solid #005f8a;padding:12px 16px;border-radius:0 8px 8px 0;font-size:14px;color:#0C1A24;">' +
    '<strong>Next step:</strong> Our local team confirms final availability, exact inclusions, and any secure payment link within business hours (Every day, 06:00–23:00 EAT).' +
    '</p>' +
    '<div style="margin:24px 0;text-align:center;">' +
    '<a href="' + escapeHtml(waUrl) + '" style="display:inline-block;background:#25D366;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:8px;">Continue on WhatsApp</a>' +
    '</div>' +
    '<p style="font-size:12px;color:#64748b;margin-bottom:0;">Spice &amp; Sail Zanzibar · Mbuzini, Mjini Magharibi, Zanzibar · <a href="https://spiceandsail.com" style="color:#005f8a;">spiceandsail.com</a></p>' +
    '</div></div></body></html>';

  return {
    from: 'Spice & Sail Zanzibar <bookings@spiceandsail.com>',
    reply_to: (CONFIG && CONFIG.businessEmail) ? CONFIG.businessEmail : 'philip.jumbe@spiceandsail.com',
    to: lead.email,
    subject: 'Your Zanzibar Enquiry Reference: ' + reference + ' | Spice & Sail',
    text: lines,
    html: html,
  };
}

/** Try to send alerts (best-effort, never blocks save) */
async function sendAlerts(lead, reference) {
  const results = [];
  const webhookUrls = [
    process.env.WHATSAPP_OPS_WEBHOOK_URL,
    process.env.OPS_WEBHOOK_URL,
    process.env.DISCORD_WEBHOOK_URL,
    process.env.SLACK_WEBHOOK_URL,
  ].filter(Boolean);

  const brief = '🔔 New Lead: ' + reference + '\n' +
    'Name: ' + lead.name + '\n' +
    (lead.whatsapp ? 'WhatsApp: [redacted]\n' : '') +
    (lead.email ? 'Email: [redacted]\n' : '') +
    (lead.date ? 'Date: ' + lead.date + '\n' : '') +
    (lead.travellers ? 'Travellers: ' + lead.travellers + '\n' : '') +
    (lead.services ? 'Services: ' + lead.services + '\n' : '') +
    (lead.referral_code ? 'Partner Ref: ' + lead.referral_code + '\n' : '') +
    (lead.nights ? 'Hotel nights: ' + lead.nights + '\n' : '') +
    (lead.rooms ? 'Hotel rooms: ' + lead.rooms + '\n' : '');

  for (const url of webhookUrls) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: brief, content: brief }),
        signal: AbortSignal.timeout(5000),
      });
      results.push({ url: '[webhook]', status: resp.ok ? 'sent' : 'failed' });
    } catch (e) {
      results.push({ url: '[webhook]', status: 'error' });
    }
  }

  // Telegram Bot instant group notification (free, reaches all drivers/guides/experts on mobile)
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    try {
      const tgBrief = '🔔 New Spice & Sail Lead: ' + reference + '\n' +
        'Name: ' + lead.name + '\n' +
        (lead.whatsapp ? 'WhatsApp: https://wa.me/' + String(lead.whatsapp).replace(/\D/g, '') + '\n' : '') +
        (lead.date ? 'Date: ' + lead.date + '\n' : '') +
        (lead.travellers ? 'Travellers: ' + lead.travellers + '\n' : '') +
        (lead.services ? 'Services: ' + lead.services + '\n' : '') +
        (lead.referral_code ? 'Partner Ref: ' + lead.referral_code + '\n' : '') +
        (lead.notes ? 'Notes: ' + lead.notes.slice(0, 350) : '');
      const tgResp = await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN.trim() + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID.trim(),
          text: tgBrief,
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(5000),
      });
      results.push({ channel: 'telegram', status: tgResp.ok ? 'sent' : 'failed' });
    } catch (e) {
      results.push({ channel: 'telegram', status: 'error' });
    }
  }

  // Email alert via Resend if configured
  if (process.env.RESEND_API_KEY && process.env.ALERT_EMAIL) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.RESEND_API_KEY },
        body: JSON.stringify({
          from: 'alerts@spiceandsail.com',
          to: process.env.ALERT_EMAIL,
          subject: 'New Lead: ' + reference,
          text: brief,
        }),
        signal: AbortSignal.timeout(5000),
      });
      results.push({ channel: 'email', status: resp.ok ? 'sent' : 'failed' });
    } catch (e) {
      results.push({ channel: 'email', status: 'error' });
    }
  }

  // Instant guest confirmation email via Resend when guest email is provided
  if (process.env.RESEND_API_KEY && lead.email) {
    try {
      const guestMail = buildGuestConfirmationEmail(lead, reference);
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + process.env.RESEND_API_KEY },
        body: JSON.stringify(guestMail),
        signal: AbortSignal.timeout(5000),
      });
      results.push({ channel: 'guest_email', status: resp.ok ? 'sent' : 'failed' });
    } catch (e) {
      results.push({ channel: 'guest_email', status: 'error' });
    }
  }

  return results.length > 0 ? (results.some(r => r.status === 'sent') ? 'sent' : 'failed') : 'unconfigured';
}

exports.handler = async function (event) {
  const origin = event.headers && event.headers.origin;
  const headers = corsHeaders(origin);

  // CORS preflight
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  // Origin check
  if (origin && !isAllowedOrigin(origin)) {
    return { statusCode: 403, headers: headers, body: JSON.stringify({ error: 'Origin not allowed' }) };
  }

  // Payload size check
  if (isPayloadTooLarge(event.body)) {
    return { statusCode: 413, headers: headers, body: JSON.stringify({ error: 'Payload too large' }) };
  }

  ensureStore();
  const store = getGlobalStore();

  // Rate limit: 10 requests per IP per hour
  const ip = getClientIP(event);
  const rl = await checkRateLimit(ip, 'lead', 10, 3600000, store);
  if (!rl.allowed) {
    return { statusCode: 429, headers: headers, body: JSON.stringify({ error: 'Too many requests. Please try again later.' }) };
  }

  // Parse body
  let body;
  try {
    body = JSON.parse(event.body);
  } catch (e) {
    // Accept native HTML form submissions (application/x-www-form-urlencoded)
    try {
      const params = new URLSearchParams(event.body || '');
      const obj = {};
      for (const [k, v] of params.entries()) obj[k] = v;
      if (Object.keys(obj).length === 0) throw new Error('empty');
      body = obj;
    } catch (e2) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid request body' }) };
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  // Verify Cloudflare Turnstile token before normalizing (never persist token)
  const turnstileToken = body.turnstile_token || body['cf-turnstile-response'] || null;
  if (turnstileToken !== null) {
    delete body.turnstile_token;
    delete body['cf-turnstile-response'];
  }
  const turnstileCheck = await verifyTurnstileToken(turnstileToken, ip);
  if (!turnstileCheck.ok) {
    return { statusCode: 403, headers: headers, body: JSON.stringify({ error: 'Security verification failed. Please retry.' }) };
  }

  // Map the widget's payload shape onto the allowlisted schema
  body = normalizeLeadBody(body);

  // Bot check
  const botCheck = checkBotSignals(body);
  if (botCheck.isBot) {
    return { statusCode: 422, headers: headers, body: JSON.stringify({ error: 'Submission rejected' }) };
  }

  // Validate
  const validation = validateLead(body);
  if (!validation.valid) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Validation failed', details: validation.errors }) };
  }

  // Idempotency: session_id + payload hash
  const sessionId = body.session_id || 'anon';
  const hash = await payloadHash(body);
  const idempotencyKey = 'idem:' + sessionId + ':' + hash;

  try {
    const existing = await store.getJSON(idempotencyKey);
    if (existing && existing.reference) {
      // Double submit — return same reference, don't create new lead
      return {
        statusCode: 201,
        headers: headers,
        body: JSON.stringify({
          reference: existing.reference,
          reply_link: existing.reply_link,
          status: 'request_received',
        }),
      };
    }
  } catch (e) { /* store read failed, continue with new lead */ }

  // Generate reference
  let reference;
  try {
    reference = await generateReference(store);
  } catch (e) {
    return { statusCode: 503, headers: headers, body: JSON.stringify({ error: 'Unable to generate reference. Please try again.' }) };
  }

  // Build the lead record
  const lead = {
    reference: reference,
    name: body.name.trim(),
    whatsapp: body.whatsapp ? normalizeE164(body.whatsapp) : null,
    email: body.email ? body.email.trim().toLowerCase() : null,
    date: body.date || null,
    travellers: body.travellers ? Number(body.travellers) : null,
    services: body.services || null,
    nights: body.nights ? Number(body.nights) : null,
    rooms: body.rooms ? Number(body.rooms) : null,
    notes: body.notes ? body.notes.slice(0, 2000) : null,
    referral_code: body.referral_code || null,
    utm_source: body.utm_source || null,
    utm_medium: body.utm_medium || null,
    utm_campaign: body.utm_campaign || null,
    // Phase 2 CRM custom fields (also derivable from the legacy fields above)
    arrival_date: body.arrival_date || body.date || null,
    flight_number: body.flight_number || null,
    pickup_zone: body.pickup_zone || null,
    dropoff_zone: body.dropoff_zone || null,
    pax_count: body.pax_count || body.travellers || null,
    language: body.language || 'en',
    currency: body.currency || 'USD',
    service_interest: body.service_interest || body.services || null,
    consent_contact: true,
    consent_marketing: body.consent_marketing === true || body.consent_marketing === 'true',
    privacy_notice_version: body.privacy_notice_version || CONFIG.privacyNoticeVersion || '1.0',
    status: 'request_received',
    alert_status: 'pending',
    crm_status: 'unconfigured',
    created_at: new Date().toISOString(),
    ip_hash: (await sha256Hex(ip)).slice(0, 8),
    session_id: sessionId,
  };

  // SAVE FIRST — lead must be stored before any alert attempt
  try {
    await store.setJSON('lead:' + reference, lead);
  } catch (e) {
    // Save failed — return 503, never show success
    return { statusCode: 503, headers: headers, body: JSON.stringify({ error: 'Unable to save your enquiry. Please try again or contact us via WhatsApp.' }) };
  }

  // Build reply link
  const replyLink = buildReplyLink(reference, lead.whatsapp, lead.email, lead);

  // Store idempotency record
  try {
    await store.setJSON(idempotencyKey, { reference: reference, reply_link: replyLink });
  } catch (e) { /* non-critical */ }

  // CRM + WhatsApp pipeline (best effort, never blocks the lead save)
  let crmStatus = 'unconfigured';
  try {
    const summary = await crmPipeline.sendCrmPipeline(lead);
    if (summary.crm === 'hubspot' || summary.crm === 'brevo') {
      crmStatus = 'sent';
    } else if (summary.crm === 'failed') {
      crmStatus = 'failed';
    }
  } catch (e) {
    crmStatus = 'error';
  }

  // ALERTS SECOND — best effort, never blocks
  let alertStatus = 'unconfigured';
  try {
    alertStatus = await sendAlerts(lead, reference);
  } catch (e) {
    alertStatus = 'error';
  }

  // Update lead with alert status
  try {
    lead.alert_status = alertStatus;
    lead.crm_status = crmStatus;
    await store.setJSON('lead:' + reference, lead);
  } catch (e) { /* non-critical */ }

  return {
    statusCode: 201,
    headers: headers,
    body: JSON.stringify({
      reference: reference,
      reply_link: replyLink,
      status: 'request_received',
      crm_status: crmStatus,
    }),
  };
};

exports.normalizeLeadBody = normalizeLeadBody;

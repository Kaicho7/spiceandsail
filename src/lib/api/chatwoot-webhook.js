/**
 * Chatwoot outgoing webhook -> WhatsApp Cloud API.
 *
 * Staff reply in the Chatwoot shared inbox, Chatwoot posts message_created to
 * /api/chatwoot-webhook?token=<CHATWOOT_WEBHOOK_SECRET>, and this handler sends
 * the reply to the guest through Meta's Graph API.
 *
 * Only agent messages (sender.type === 'user'), non-private outgoing messages
 * are relayed. Bot/private-note traffic is ignored.
 */
'use strict';

const { getGlobalStore } = require('../concierge/store');
const { timingSafeEqual } = require('../concierge/webcrypto');

const MAX_TEXT_LENGTH = 3800;

function getSendConfig() {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  return {
    accessToken: accessToken,
    phoneNumberId: phoneNumberId,
    graphVersion: (process.env.WHATSAPP_GRAPH_VERSION || 'v21.0').trim(),
    isLiveMessaging: Boolean(accessToken && phoneNumberId),
  };
}

/** Send a text reply to a guest (or record it in sandbox mode). */
async function sendWhatsAppText(toDigits, bodyText) {
  const cfg = getSendConfig();
  const payload = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toDigits,
    type: 'text',
    text: { preview_url: false, body: String(bodyText || '').slice(0, MAX_TEXT_LENGTH) },
  };

  if (!cfg.isLiveMessaging) {
    return { sent: true, mode: 'sandbox', to: toDigits, payload: payload };
  }

  const url = 'https://graph.facebook.com/' + cfg.graphVersion + '/' + cfg.phoneNumberId + '/messages';
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + cfg.accessToken,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const data = await resp.json().catch(function () { return null; });
    return {
      sent: resp.ok,
      mode: 'live',
      status: resp.status,
      to: toDigits,
      messageId: data && data.messages && data.messages[0] && data.messages[0].id || null,
      error: resp.ok ? null : (data && data.error && data.error.message) || ('HTTP ' + resp.status),
    };
  } catch (e) {
    return { sent: false, mode: 'live', to: toDigits, error: e && e.message || 'Graph API error' };
  }
}

exports.handler = async function (event) {
  const jsonHeaders = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: jsonHeaders, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const secret = (process.env.CHATWOOT_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    return { statusCode: 503, headers: jsonHeaders, body: JSON.stringify({ error: 'CHATWOOT_WEBHOOK_SECRET not configured' }) };
  }

  const headers = event.headers || {};
  const qs = event.queryStringParameters || {};
  const provided = String(headers['x-chatwoot-secret'] || qs.token || '').trim();
  if (!provided || !timingSafeEqual(secret, provided)) {
    return { statusCode: 401, headers: jsonHeaders, body: JSON.stringify({ error: 'Invalid webhook secret' }) };
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) {
    return { statusCode: 400, headers: jsonHeaders, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  // Chatwoot posts flat payloads: { event, message_type, content, private, conversation, sender, id }
  if (body.event !== 'message_created') {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'event' }) };
  }
  if (body.message_type !== 'outgoing' || body.private) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'not_agent_reply' }) };
  }
  if (!body.sender || body.sender.type !== 'user') {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'not_human' }) };
  }

  const conversationId = body.conversation && body.conversation.id;
  if (!conversationId) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'no_conversation' }) };
  }

  const store = getGlobalStore();
  const mapping = await store.getJSON('cw_guest:' + conversationId).catch(function () { return null; });
  const digits = mapping && (mapping.digits || mapping);
  if (!digits) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'no_guest_mapping' }) };
  }

  const content = String(body.content || '').trim();
  if (!content) {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'empty_content' }) };
  }

  // Chatwoot may retry the webhook; never send the same message twice.
  const msgId = String(body.id || '');
  if (msgId) {
    const claimed = await store.setJSON('cw_msg:' + msgId, { at: Date.now() }, { onlyIfNew: true }).catch(function () { return true; });
    if (!claimed) {
      return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: 'duplicate' }) };
    }
  }

  const sent = await sendWhatsAppText(String(digits), content);
  return {
    statusCode: 200,
    headers: jsonHeaders,
    body: JSON.stringify({ ok: true, sent: sent.sent, mode: sent.mode, messageId: sent.messageId || null }),
  };
};

exports._internals = { getSendConfig, sendWhatsAppText };

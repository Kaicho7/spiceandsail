/**
 * Chatwoot bridge (option B: concierge + human handoff).
 *
 * Mirrors inbound WhatsApp Cloud conversations into a Chatwoot shared inbox so
 * staff can see every guest thread and reply from one place.
 *
 * - Inbound: Meta -> /api/whatsapp-webhook (this site) -> Chatwoot API
 * - Outbound: staff replies in Chatwoot -> /api/chatwoot-webhook -> Meta Graph API
 *
 * Every call is best-effort: a Chatwoot outage must never break the guest
 * webhook or the concierge.
 */
'use strict';

const TIMEOUT_MS = 4000;
const MAX_CONTENT = 3800;

function getChatwootConfig() {
  const baseUrl = (process.env.CHATWOOT_BASE_URL || '').trim().replace(/\/$/, '');
  const accountId = (process.env.CHATWOOT_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CHATWOOT_API_TOKEN || '').trim();
  const inboxId = (process.env.CHATWOOT_INBOX_ID || '').trim();
  return {
    baseUrl: baseUrl,
    accountId: accountId,
    apiToken: apiToken,
    inboxId: inboxId,
    enabled: Boolean(baseUrl && accountId && apiToken && inboxId) && process.env.CHATWOOT_FORWARD !== 'false',
  };
}

async function cwFetch(cfg, path, options) {
  const url = cfg.baseUrl + '/api/v1/accounts/' + cfg.accountId + path;
  const resp = await fetch(url, {
    method: (options && options.method) || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'api_access_token': cfg.apiToken,
    },
    body: options && options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await resp.json().catch(function () { return null; });
  return { ok: resp.ok, status: resp.status, data: data };
}

/** Chatwoot API responses have changed shape across versions; find the numeric id. */
function extractId(data, preferredPaths) {
  if (!data || typeof data !== 'object') return null;
  for (const path of preferredPaths) {
    let cur = data;
    for (const part of path.split('.')) {
      cur = cur && cur[part];
    }
    if (cur !== undefined && cur !== null && /^\d+$/.test(String(cur))) return Number(cur);
  }
  return null;
}

async function findOrCreateContact(cfg, store, digits, name) {
  const key = 'cw_contact:' + digits;
  const cached = await store.getJSON(key).catch(function () { return null; });
  if (cached && cached.id) return cached.id;

  // Search first so a wiped KV never creates duplicate contacts.
  let contactId = null;
  const search = await cwFetch(cfg, '/contacts/search?q=' + encodeURIComponent(digits));
  if (search.ok && search.data) {
    const list = Array.isArray(search.data.payload) ? search.data.payload
      : Array.isArray(search.data.payload && search.data.payload.contacts) ? search.data.payload.contacts
      : Array.isArray(search.data) ? search.data : [];
    const match = list.find(function (c) {
      return c && String(c.phone_number || '').replace(/\D/g, '').endsWith(digits);
    });
    if (match && match.id) contactId = Number(match.id);
  }

  if (!contactId) {
    const created = await cwFetch(cfg, '/contacts', {
      method: 'POST',
      body: {
        name: name || ('WhatsApp +' + digits),
        phone_number: '+' + digits,
        inbox_id: Number(cfg.inboxId),
      },
    });
    if (!created.ok) return null;
    contactId = extractId(created.data, ['payload.contact.id', 'payload.id', 'contact.id', 'id']);
  }

  if (contactId) {
    await store.setJSON(key, { id: contactId, name: name || null, at: new Date().toISOString() }).catch(function () {});
  }
  return contactId;
}

async function findOrCreateConversation(cfg, store, contactId, digits, sourceId) {
  const key = 'cw_conv:' + digits;
  const cached = await store.getJSON(key).catch(function () { return null; });

  if (cached && cached.id) {
    const check = await cwFetch(cfg, '/conversations/' + cached.id);
    const status = check.data && (check.data.status || (check.data.payload && check.data.payload.status));
    if (check.ok && (status === 'open' || status === 'pending')) return cached.id;
  }

  const created = await cwFetch(cfg, '/conversations', {
    method: 'POST',
    body: {
      source_id: (sourceId || digits) + '-' + Date.now(),
      inbox_id: Number(cfg.inboxId),
      contact_id: contactId,
      status: 'open',
    },
  });
  if (!created.ok) return null;
  const conversationId = extractId(created.data, ['payload.id', 'id', 'payload.conversation.id']);
  if (conversationId) {
    await store.setJSON(key, { id: conversationId, at: new Date().toISOString() }).catch(function () {});
    await store.setJSON('cw_guest:' + conversationId, { digits: digits }).catch(function () {});
  }
  return conversationId;
}

async function postMessage(cfg, conversationId, content, extra) {
  return cwFetch(cfg, '/conversations/' + conversationId + '/messages', {
    method: 'POST',
    body: Object.assign({ content: String(content || '').slice(0, MAX_CONTENT) }, extra || {}),
  });
}

/**
 * Mirror one inbound guest message into Chatwoot.
 * Returns { forwarded, reason?, conversationId? } and never throws.
 */
async function forwardInboundToChatwoot(opts) {
  const cfg = getChatwootConfig();
  if (!cfg.enabled) return { forwarded: false, reason: 'not_configured' };
  if (!opts || !opts.store || !opts.digits) return { forwarded: false, reason: 'missing_input' };

  try {
    const contactId = await findOrCreateContact(cfg, opts.store, opts.digits, opts.name);
    if (!contactId) return { forwarded: false, reason: 'contact_failed' };

    const conversationId = await findOrCreateConversation(cfg, opts.store, contactId, opts.digits, opts.waMessageId);
    if (!conversationId) return { forwarded: false, reason: 'conversation_failed' };

    // Keep the reverse mapping fresh even when the conversation was reused.
    await opts.store.setJSON('cw_guest:' + conversationId, { digits: opts.digits }).catch(function () {});

    const text = String(opts.text || '').trim() || '[media message]';
    const incoming = await postMessage(cfg, conversationId, text, { message_type: 'incoming' });
    if (!incoming.ok) return { forwarded: false, reason: 'message_failed', conversationId: conversationId };

    if (opts.conciergeReply) {
      await postMessage(cfg, conversationId, '🤖 Concierge reply: ' + opts.conciergeReply, {
        message_type: 'outgoing',
        private: true,
      });
    }
    if (opts.needsHuman) {
      await postMessage(
        cfg,
        conversationId,
        '🛎️ Needs a human reply' + (opts.approvalId ? ' (' + opts.approvalId + ')' : '') +
          '. Verify availability/pickup and answer the guest.',
        { message_type: 'outgoing', private: true }
      );
    }

    return { forwarded: true, contactId: contactId, conversationId: conversationId };
  } catch (e) {
    return { forwarded: false, reason: 'error', error: e && e.message };
  }
}

module.exports = {
  getChatwootConfig,
  forwardInboundToChatwoot,
  _internals: { cwFetch, extractId, findOrCreateContact, findOrCreateConversation, postMessage },
};

/**
 * WhatsApp Business Cloud Webhook + Human-in-the-Loop Approval Gate.
 *
 * - GET  /api/whatsapp-webhook : Meta webhook verification challenge
 * - POST /api/whatsapp-webhook : HMAC-SHA256 verified inbound events
 *   - Guest messages -> dedup -> KV conversation state -> shared concierge turn
 *   - Booking / availability / custom requests -> held in SNS_KV for staff approval
 *   - Staff approver buttons/commands -> Approve / Hold / Decline -> guest confirmation
 *
 * Works in sandbox mode (records outbound payloads without network calls) whenever
 * WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID are unset.
 */
'use strict';

const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');
const { generateReference } = require('../concierge/reference');
const { hmacSha256Hex, timingSafeEqual, randomBytesHex } = require('../concierge/webcrypto');
const { getService, CONFIG } = require('../concierge/catalogue');
const { checkCustomQuote, minimumProfitableAmount } = require('../concierge/pricing');
const { runConciergeTurn } = require('./chat');
const { getDepositConfig, buildPaymentLinks } = require('./payment-link');
const { forwardInboundToChatwoot } = require('./chatwoot-bridge');

const MAX_WA_BODY_BYTES = 65536;
const MAX_TEXT_LENGTH = 3800;

function ensureStore() {
  try { getGlobalStore(); } catch (e) {
    setGlobalStore(createStore('memory'));
  }
}

/** Normalize a phone number to international digits (Tanzania local 06/07 -> 255...) */
function normalizeWaDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && (digits.startsWith('07') || digits.startsWith('06'))) {
    return '255' + digits.slice(1);
  }
  if (digits.length === 9 && (digits.startsWith('7') || digits.startsWith('6'))) {
    return '255' + digits;
  }
  return digits;
}

function parseApproverList(raw) {
  const out = [];
  const seen = new Set();
  String(raw || '').split(',').forEach(function (part) {
    const d = normalizeWaDigits(part.trim());
    if (d && d.length >= 8 && !seen.has(d)) {
      seen.add(d);
      out.push(d);
    }
  });
  return out;
}

function getConfig() {
  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  return {
    verifyToken: (process.env.WHATSAPP_VERIFY_TOKEN || '').trim(),
    appSecret: (process.env.WHATSAPP_APP_SECRET || '').trim(),
    accessToken: accessToken,
    phoneNumberId: phoneNumberId,
    graphVersion: (process.env.WHATSAPP_GRAPH_VERSION || 'v21.0').trim(),
    allowUnsigned: process.env.WHATSAPP_ALLOW_UNSIGNED === 'true',
    staffApprovers: parseApproverList(process.env.STAFF_APPROVER_WHATSAPP || ''),
    siteUrl: (process.env.SITE_URL || process.env.URL || 'https://spiceandsail.com').replace(/\/$/, ''),
    isLiveMessaging: Boolean(accessToken && phoneNumberId),
  };
}

/** Verify Meta X-Hub-Signature-256 header against raw request body */
async function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret || !signatureHeader || typeof signatureHeader !== 'string') return false;
  const trimmed = signatureHeader.trim().toLowerCase();
  if (!trimmed.startsWith('sha256=')) return false;
  const expected = 'sha256=' + await hmacSha256Hex(appSecret, rawBody || '');
  return timingSafeEqual(expected, trimmed);
}

/** Convert site Markdown into clean WhatsApp formatting with absolute URLs */
function formatForWhatsApp(text, siteUrl) {
  const base = (siteUrl || 'https://spiceandsail.com').replace(/\/$/, '');
  return String(text || '')
    // [label](/relative) -> label (https://spiceandsail.com/relative)
    .replace(/\[([^\]]+)\]\((\/[^)\s]*)\)/g, function (_, label, path) {
      return label + ' (' + base + path + ')';
    })
    // [label](https://...) -> label (https://...)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
    // Markdown bold **x** -> WhatsApp *x*
    .replace(/\*\*([^*\n]+)\*\*/g, '*$1*')
    // Markdown heading ### Title -> *Title*
    .replace(/^#{1,3}\s+(.+)$/gm, '*$1*')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

/** Lightweight multilingual detection for WhatsApp messages */
function detectWaLanguage(text, fallback) {
  const s = String(text || '');
  if (/[\u0600-\u06FF]/.test(s)) return 'ar';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
  if (/\b(bonjour|salut|merci|combien|co[uû]te|prix|tarif|transfert|a[eé]roport|r[eé]server|h[oô]tel)\b/i.test(s)) return 'fr';
  if (/\b(ciao|buongiorno|buonasera|grazie|quanto|costa|prezzo|trasferimento|aeroporto|prenotare|albergo)\b/i.test(s)) return 'it';
  if (/\b(hallo|guten\s+tag|danke|wie\s?viel|kostet|preis|flughafen|buchen|unterkunft)\b/i.test(s)) return 'de';
  if (/\b(cze[sś][cć]|dzie[nń]\s+dobry|ile\s+kosztuje|lotnisko|rezerwacja)\b/i.test(s)) return 'pl';
  if (/\b(jambo|karibu|hello|hi|how\s+much|price|transfer|airport|safari|hotel|book)\b/i.test(s)) return 'en';
  return fallback || 'en';
}

/** Determine whether a guest message requires human desk approval before confirmation */
function shouldRequireHumanApproval(turn, message) {
  if (!turn) return false;
  if (turn.isTerminal) return true;
  if (turn.intent === 'availability' || turn.intent === 'hotel_stay') return true;
  if (/\b(custom|tailor|bespoke|discount|negotiate|coaster|minibus|large\s+group)\b/i.test(String(message || ''))) {
    return true;
  }
  return false;
}

/** Send a Graph API payload (or record cleanly in sandbox mode) */
async function postGraphPayload(cfg, payload, outboundLog) {
  if (!cfg.isLiveMessaging) {
    const record = { sent: true, mode: 'sandbox', to: payload.to || null, payload: payload };
    if (outboundLog) outboundLog.push(record);
    return record;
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
    const record = {
      sent: resp.ok,
      mode: 'live',
      status: resp.status,
      to: payload.to || null,
      messageId: data && data.messages && data.messages[0] && data.messages[0].id || null,
      error: resp.ok ? null : (data && data.error && data.error.message) || ('HTTP ' + resp.status),
    };
    if (outboundLog) outboundLog.push(record);
    return record;
  } catch (e) {
    const record = {
      sent: false,
      mode: 'live',
      to: payload.to || null,
      error: e && e.message || 'Graph API error',
    };
    if (outboundLog) outboundLog.push(record);
    return record;
  }
}

async function sendWhatsAppText(cfg, toDigits, bodyText, outboundLog) {
  return postGraphPayload(cfg, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toDigits,
    type: 'text',
    text: {
      preview_url: false,
      body: String(bodyText || '').slice(0, MAX_TEXT_LENGTH),
    },
  }, outboundLog);
}

async function sendWhatsAppButtons(cfg, toDigits, bodyText, buttons, outboundLog) {
  const safeButtons = (buttons || []).slice(0, 3).map(function (b) {
    return {
      type: 'reply',
      reply: {
        id: String(b.id).slice(0, 256),
        title: String(b.title).slice(0, 20),
      },
    };
  });
  return postGraphPayload(cfg, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toDigits,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text: String(bodyText || '').slice(0, 1024) },
      action: { buttons: safeButtons },
    },
  }, outboundLog);
}

async function markWhatsAppRead(cfg, messageId) {
  if (!cfg.isLiveMessaging || !messageId) return { ok: false, skipped: true };
  return postGraphPayload(cfg, {
    messaging_product: 'whatsapp',
    status: 'read',
    message_id: messageId,
  });
}

async function generateApprovalId(store) {
  for (let i = 0; i < 10; i++) {
    const id = 'WA-' + randomBytesHex(3).toUpperCase();
    const existing = await store.getJSON('wa_approval:' + id);
    if (!existing) return id;
  }
  return 'WA-' + Date.now().toString(36).toUpperCase().slice(-6);
}

async function notifyOpsWebhooks(summaryText) {
  const urls = [
    process.env.WHATSAPP_OPS_WEBHOOK_URL,
    process.env.OPS_WEBHOOK_URL,
    process.env.DISCORD_WEBHOOK_URL,
    process.env.SLACK_WEBHOOK_URL,
  ].filter(Boolean);

  for (const url of urls) {
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: summaryText, content: summaryText }),
        signal: AbortSignal.timeout(4000),
      });
    } catch (e) { /* best effort */ }
  }

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    try {
      await fetch('https://api.telegram.org/bot' + process.env.TELEGRAM_BOT_TOKEN.trim() + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID.trim(),
          text: String(summaryText || '').slice(0, 3800),
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch (e) { /* best effort */ }
  }
}

function buildApprovalBrief(approval) {
  const prof = approval.profile || {};
  const lines = [
    '🛎️ *Approval Needed: ' + approval.approvalId + '*',
    'Guest: ' + (approval.guestName || 'Guest') + ' (+' + approval.guestDigits + ')',
    'Reply link: https://wa.me/' + approval.guestDigits,
    'Intent: ' + approval.intent + (approval.activeSlug ? ' (' + approval.activeSlug + ')' : ''),
    'Party: ' + (prof.adults || 2) + ' adults' + (prof.children ? ', ' + prof.children + ' children' : ''),
    prof.dates ? 'Dates: ' + prof.dates : 'Dates: TBD',
    prof.pickupZone ? 'Pickup zone: ' + prof.pickupZone : null,
    prof.tourMode ? 'Preference: ' + prof.tourMode : null,
    prof.dietary ? 'Dietary: ' + prof.dietary : null,
    approval.quote && approval.quote.totalLow ? 'Catalogue quote: $' + approval.quote.totalLow + ' USD' : null,
    approval.quote && approval.quote.totalLow && !String(approval.quote.serviceSlug || '').startsWith('hotel:')
      ? 'Protected floor: $' + minimumProfitableAmount(approval.quote.totalLow, approval.activeSlug).amount + ' USD (min ' + (CONFIG.minMarginPercent || 15) + '% margin; below this needs OVERRIDE)'
      : null,
    approval.depositConfig && approval.depositConfig.percent > 0
      ? 'Deposit rule: ' + approval.depositConfig.percent + '% ($' + Math.round((approval.quote ? approval.quote.totalLow : 0) * (approval.depositConfig.percent / 100)) + ' USD)'
      : null,
    '',
    'Guest wrote: "' + String(approval.userMessage || '').slice(0, 220) + '"',
    '',
    'Tap a button or reply:',
    'QUOTE ' + approval.approvalId + ' <USD> [note]',
    'OVERRIDE ' + approval.approvalId + ' <USD> [reason]',
  ].filter(Boolean);
  return lines.join('\n');
}

async function notifyStaffForApproval(approval, cfg, outboundLog) {
  const brief = buildApprovalBrief(approval);
  const buttons = [
    { id: 'wa_approve:' + approval.approvalId, title: '✅ Approve' },
    { id: 'wa_hold:' + approval.approvalId, title: '⏸️ Check / Hold' },
    { id: 'wa_decline:' + approval.approvalId, title: '❌ Decline' },
  ];

  for (const staffDigits of cfg.staffApprovers) {
    await sendWhatsAppButtons(cfg, staffDigits, brief, buttons, outboundLog);
  }
  await notifyOpsWebhooks(brief);
}

/** Parse staff interactive button click or text command */
function parseStaffDecision(buttonId, textBody) {
  const btn = String(buttonId || '').trim();
  const btnMatch = /^wa_(approve|hold|decline):(WA-[A-Z0-9]+)$/i.exec(btn);
  if (btnMatch) {
    return {
      action: btnMatch[1].toLowerCase(),
      approvalId: btnMatch[2].toUpperCase(),
      customAmountUsd: null,
      note: '',
    };
  }

  const txt = String(textBody || '').trim();
  const cmdMatch = /^(APPROVE|HOLD|DECLINE|QUOTE|OVERRIDE)\s+(WA-[A-Z0-9]+)(?:\s+(\d+(?:\.\d+)?))?(?:\s+([\s\S]+))?$/i.exec(txt);
  if (cmdMatch) {
    const action = cmdMatch[1].toLowerCase();
    const amount = cmdMatch[3] ? Number(cmdMatch[3]) : null;
    const note = (cmdMatch[4] || '').trim();
    return {
      action: action,
      approvalId: cmdMatch[2].toUpperCase(),
      customAmountUsd: Number.isFinite(amount) && amount > 0 ? amount : null,
      note: note,
    };
  }

  return null;
}

/** Build guest approval text and persist canonical lead record */
async function handleStaffDecision(opts) {
  const { senderDigits, decision, cfg, store, outboundLog } = opts;
  const key = 'wa_approval:' + decision.approvalId;
  const approval = await store.getJSON(key);

  if (!approval) {
    await sendWhatsAppText(cfg, senderDigits, 'Approval ID ' + decision.approvalId + ' was not found or has expired.', outboundLog);
    return { ok: false, reason: 'approval_not_found' };
  }

  if (approval.status === 'approved' || approval.status === 'declined') {
    await sendWhatsAppText(
      cfg,
      senderDigits,
      decision.approvalId + ' is already ' + approval.status + (approval.bookingReference ? ' (' + approval.bookingReference + ')' : '') + '.',
      outboundLog
    );
    return { ok: true, status: approval.status, alreadyDecided: true };
  }

  const now = new Date().toISOString();

  if (decision.action === 'hold') {
    approval.status = 'on_hold';
    approval.updatedAt = now;
    approval.decidedBy = senderDigits;
    await store.setJSON(key, approval);

    await sendWhatsAppText(
      cfg,
      approval.guestDigits,
      'Jambo ' + (approval.guestName || '') + '! Our Zanzibar operations team is currently confirming live availability for your request (' + approval.approvalId + ') and will message you back shortly.',
      outboundLog
    );
    await sendWhatsAppText(cfg, senderDigits, '⏸️ Marked ' + approval.approvalId + ' as ON HOLD and updated the guest.', outboundLog);
    return { ok: true, status: 'on_hold', approvalId: approval.approvalId };
  }

  if (decision.action === 'decline') {
    approval.status = 'declined';
    approval.updatedAt = now;
    approval.decidedBy = senderDigits;
    await store.setJSON(key, approval);

    const guestDecline = decision.note
      ? 'Jambo! Thank you for contacting Spice & Sail (' + approval.approvalId + '). ' + decision.note
      : 'Jambo! Thank you for checking with Spice & Sail (' + approval.approvalId + '). Unfortunately we cannot confirm this exact slot — please reply with alternative dates or times and we will gladly check fresh options.';
    await sendWhatsAppText(cfg, approval.guestDigits, guestDecline, outboundLog);
    await sendWhatsAppText(cfg, senderDigits, '❌ Declined ' + approval.approvalId + ' and notified the guest.', outboundLog);
    return { ok: true, status: 'declined', approvalId: approval.approvalId };
  }

  // Approve or Quote override
  const ref = await generateReference(store);
  const prof = approval.profile || {};
  const svc = approval.activeSlug ? getService(approval.activeSlug) : null;
  const guardQuote = (approval.quote && approval.quote.totalLow && !String(approval.quote.serviceSlug || '').startsWith('hotel:'))
    ? approval.quote
    : null;
  if (decision.customAmountUsd && guardQuote) {
    const check = checkCustomQuote(approval.activeSlug, decision.customAmountUsd, guardQuote);
    if (check.belowFloor && decision.action !== 'override') {
      const warning = '⛔ ' + decision.approvalId + ' custom quote $' + decision.customAmountUsd +
        ' is below the protected floor $' + check.floor + ' (published $' + guardQuote.totalLow +
        ', min ' + check.minMarginPercent + '% margin). Reply OVERRIDE ' + decision.approvalId + ' ' +
        decision.customAmountUsd + ' <reason> to authorise an owner override.';
      await sendWhatsAppText(cfg, senderDigits, warning, outboundLog);
      return { ok: false, reason: 'below_margin_floor', floor: check.floor };
    }
    if (check.belowFloor && decision.action === 'override') {
      decision.note = '[owner margin override below $' + check.floor + '] ' + (decision.note || '');
    }
  }
  const finalAmount = decision.customAmountUsd || (approval.quote && approval.quote.totalLow) || null;
  const depCfg = approval.depositConfig || (svc ? getDepositConfig(svc) : { percent: 0, label: 'Confirmed by our team' });

  let paymentLine = '';
  if (svc && finalAmount) {
    const depAmount = depCfg.percent > 0 ? Math.round(finalAmount * (depCfg.percent / 100)) : 0;
    const links = await buildPaymentLinks(
      { totalLow: finalAmount },
      svc,
      depCfg,
      prof.adults || 2,
      prof.children || 0,
      ref
    );
    const onlineLink = links.find(function (l) { return !l.manual; });
    const onlineUrl = onlineLink && onlineLink.generateUrl ? await onlineLink.generateUrl() : null;

    if (depCfg.percent > 0 && depAmount > 0) {
      const instructionLines = onlineLink && Array.isArray(onlineLink.instructions) && onlineLink.instructions.length > 0
        ? '\n' + onlineLink.instructions.map(function (step) { return '• ' + step; }).join('\n')
        : '';
      paymentLine = '\nDeposit to lock slot: ' + depCfg.percent + '% ($' + depAmount + ' USD of $' + finalAmount + ' USD).' +
        (onlineUrl ? '\nPay securely here: ' + onlineUrl + instructionLines : '\nOur team will share your local M-Pesa / card / bank link right here if needed.');
    } else {
      paymentLine = '\n' + (depCfg.label || 'Zero advance deposit — pay driver on arrival.');
    }
  }

  const leadRecord = {
    reference: ref,
    name: approval.guestName || 'WhatsApp Guest',
    whatsapp: '+' + approval.guestDigits,
    email: null,
    date: prof.dates || null,
    travellers: (prof.adults || 2) + (prof.children || 0),
    services: approval.activeSlug || (approval.matchedHotels && approval.matchedHotels.join(', ')) || 'general',
    notes: approval.userMessage + (decision.note ? ' | Staff note: ' + decision.note : ''),
    consent_contact: true,
    consent_marketing: false,
    source: 'whatsapp_cloud',
    approval_id: approval.approvalId,
    approved_total_usd: finalAmount,
    status: 'confirmed',
    created_at: now,
  };
  await store.setJSON('lead:' + ref, leadRecord);

  approval.status = 'approved';
  approval.updatedAt = now;
  approval.decidedBy = senderDigits;
  approval.bookingReference = ref;
  approval.approvedAmountUsd = finalAmount;
  await store.setJSON(key, approval);

  const guestMsg = [
    '*Karibu! Your Spice & Sail request is approved.*',
    'Booking Reference: *' + ref + '*',
    svc ? 'Experience: ' + svc.name : null,
    prof.dates ? 'Date: ' + prof.dates : null,
    'Party: ' + (prof.adults || 2) + ' adults' + (prof.children ? ', ' + prof.children + ' children' : ''),
    finalAmount ? 'Confirmed Rate: *$' + finalAmount + ' USD*' : null,
    decision.note ? 'Team Note: ' + decision.note : null,
    paymentLine ? paymentLine.trim() : null,
    '',
    'Reply anytime here if you need pickup adjustments or flight number updates.',
  ].filter(Boolean).join('\n');

  await sendWhatsAppText(cfg, approval.guestDigits, guestMsg, outboundLog);
  await sendWhatsAppText(
    cfg,
    senderDigits,
    '✅ Approved ' + approval.approvalId + ' -> Saved ' + ref + ' and notified +' + approval.guestDigits + '.',
    outboundLog
  );

  return { ok: true, status: 'approved', approvalId: approval.approvalId, reference: ref };
}

/** Extract usable text and interaction details from a Cloud API message object */
function extractInboundMessage(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const type = msg.type || 'unknown';
  let text = '';
  let buttonId = '';

  if (type === 'text' && msg.text && typeof msg.text.body === 'string') {
    text = msg.text.body.trim();
  } else if (type === 'interactive' && msg.interactive) {
    if (msg.interactive.button_reply) {
      buttonId = msg.interactive.button_reply.id || '';
      text = msg.interactive.button_reply.title || buttonId;
    } else if (msg.interactive.list_reply) {
      buttonId = msg.interactive.list_reply.id || '';
      text = msg.interactive.list_reply.title || buttonId;
    }
  } else if (type === 'button' && msg.button) {
    text = msg.button.text || msg.button.payload || '';
  }

  return {
    id: msg.id || '',
    fromDigits: normalizeWaDigits(msg.from || ''),
    type: type,
    text: text,
    buttonId: buttonId,
  };
}

/** Process an inbound guest WhatsApp message */
async function handleGuestMessage(opts) {
  const { inbound, contactName, cfg, store, outboundLog } = opts;

  // Non-text media (voice notes, photos, PDFs, location pins): escalate cleanly
  if (!inbound.text) {
    const mediaNotice = 'Jambo' + (contactName ? ' ' + contactName : '') +
      '! Thank you for your ' + inbound.type + ' message. Our Zanzibar team will review it and reply shortly — or type your dates, pickup hotel, and tour/transfer name here for an instant fixed quote.';
    await sendWhatsAppText(cfg, inbound.fromDigits, mediaNotice, outboundLog);

    if (cfg.staffApprovers.length > 0) {
      const alertText = '📎 *WhatsApp ' + inbound.type + ' received*\nFrom: ' +
        (contactName || 'Guest') + ' (+' + inbound.fromDigits + ')\nPlease review in WhatsApp Manager / team inbox.';
      for (const staffDigits of cfg.staffApprovers) {
        await sendWhatsAppText(cfg, staffDigits, alertText, outboundLog);
      }
      await notifyOpsWebhooks(alertText);
    }

    const cwMedia = await forwardInboundToChatwoot({
      store: store,
      digits: inbound.fromDigits,
      name: contactName,
      text: '[' + inbound.type + ' message]',
      waMessageId: inbound.id,
      needsHuman: true,
    });
    return { ok: true, action: 'media_escalated', type: inbound.type, chatwoot: cwMedia.forwarded };
  }

  const convKey = 'wa_conv:' + inbound.fromDigits;
  const conv = (await store.getJSON(convKey)) || {
    profile: {},
    history: [],
    lang: 'en',
    contactName: contactName || 'Guest',
  };

  const lang = detectWaLanguage(inbound.text, conv.lang || 'en');
  conv.lang = lang;
  if (contactName) conv.contactName = contactName;

  const turn = await runConciergeTurn({
    message: inbound.text,
    profile: conv.profile || {},
    history: conv.history || [],
    lang: lang,
    channel: 'whatsapp',
  });

  conv.profile = turn.profile || conv.profile || {};
  conv.history = (conv.history || [])
    .concat([
      { role: 'user', content: inbound.text.slice(0, 600) },
      { role: 'assistant', content: String(turn.message || '').slice(0, 600) },
    ])
    .slice(-10);
  conv.updatedAt = new Date().toISOString();
  await store.setJSON(convKey, conv);

  const needsApproval = shouldRequireHumanApproval(turn, inbound.text);
  const formattedReply = formatForWhatsApp(turn.message, cfg.siteUrl);

  if (!needsApproval) {
    // On first generic greeting / unstructured hello, send 3 quick-reply buttons for <15s self-service routing
    if (turn.intent === 'general' && conv.history.length <= 2) {
      const welcomeButtons = [
        { id: 'Airport transfers', title: 'Airport Transfer' },
        { id: 'Show all tours', title: 'Day & Sea Tours' },
        { id: 'Tell me about mainland Tanzania safaris', title: 'Mainland Safari' },
      ];
      await sendWhatsAppButtons(cfg, inbound.fromDigits, formattedReply.slice(0, 1024), welcomeButtons, outboundLog);
    } else {
      await sendWhatsAppText(cfg, inbound.fromDigits, formattedReply, outboundLog);
    }
    if (turn.intent === 'quote' || turn.intent === 'availability') {
      const slugInfo = (turn.profile && turn.profile.activeSlug) || 'general';
      await notifyOpsWebhooks(
        '💬 *WhatsApp Quote Inquiry*\nGuest: ' + (conv.contactName || 'Guest') + ' (+' + inbound.fromDigits + ')\n' +
        'Service: ' + slugInfo + '\nReply: https://wa.me/' + inbound.fromDigits + '\nMsg: "' + inbound.text.slice(0, 180) + '"'
      );
    }
    const cwReply = await forwardInboundToChatwoot({
      store: store,
      digits: inbound.fromDigits,
      name: conv.contactName,
      text: inbound.text,
      waMessageId: inbound.id,
      conciergeReply: formattedReply,
    });
    return {
      ok: true,
      action: 'replied',
      intent: turn.intent,
      lang: lang,
      needsApproval: false,
      chatwoot: cwReply.forwarded,
    };
  }

  const approvalId = await generateApprovalId(store);
  const activeSlug = turn.profile && turn.profile.activeSlug || (turn.matchedSlugs && turn.matchedSlugs[0]) || null;
  const svc = activeSlug ? getService(activeSlug) : null;
  const depositConfig = svc ? getDepositConfig(svc) : null;

  const approval = {
    approvalId: approvalId,
    status: 'pending',
    guestDigits: inbound.fromDigits,
    guestName: conv.contactName || contactName || 'Guest',
    lang: lang,
    intent: turn.intent,
    activeSlug: activeSlug,
    matchedHotels: turn.matchedHotels || [],
    profile: turn.profile || {},
    quote: turn.quote || null,
    depositConfig: depositConfig,
    userMessage: inbound.text.slice(0, 600),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    decidedBy: null,
    bookingReference: null,
  };
  await store.setJSON('wa_approval:' + approvalId, approval);

  const pendingFooter = '\n\n*Pending Team Confirmation (' + approvalId + '):* ' +
    'Our Zanzibar desk is verifying live availability & pickup timing now before any deposit is requested (' +
    (CONFIG.replyWindow || 'Every day, 06:00–23:00 EAT') + ').';
  const guestPendingMsg = (formattedReply + pendingFooter).slice(0, MAX_TEXT_LENGTH);

  await sendWhatsAppText(cfg, inbound.fromDigits, guestPendingMsg, outboundLog);
  await notifyStaffForApproval(approval, cfg, outboundLog);

  const cwApproval = await forwardInboundToChatwoot({
    store: store,
    digits: inbound.fromDigits,
    name: conv.contactName,
    text: inbound.text,
    waMessageId: inbound.id,
    conciergeReply: formattedReply,
    needsHuman: true,
    approvalId: approvalId,
  });

  return {
    ok: true,
    action: 'approval_requested',
    approvalId: approvalId,
    intent: turn.intent,
    lang: lang,
    needsApproval: true,
    chatwoot: cwApproval.forwarded,
  };
}

exports.handler = async function (event) {
  const jsonHeaders = { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff' };
  const cfg = getConfig();

  // 1. Meta Webhook Verification (GET)
  if (event.httpMethod === 'GET') {
    const qs = event.queryStringParameters || {};
    const mode = qs['hub.mode'];
    const token = qs['hub.verify_token'];
    const challenge = qs['hub.challenge'];

    if (!cfg.verifyToken) {
      return { statusCode: 503, headers: jsonHeaders, body: JSON.stringify({ error: 'WHATSAPP_VERIFY_TOKEN not configured' }) };
    }
    if (mode === 'subscribe' && challenge && timingSafeEqual(cfg.verifyToken, String(token || ''))) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        body: String(challenge),
      };
    }
    return { statusCode: 403, headers: jsonHeaders, body: JSON.stringify({ error: 'Forbidden' }) };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: jsonHeaders, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  if (event.body && new TextEncoder().encode(String(event.body)).length > MAX_WA_BODY_BYTES) {
    return { statusCode: 413, headers: jsonHeaders, body: JSON.stringify({ error: 'Payload too large' }) };
  }

  // 2. Signature verification (fail closed unless explicitly testing with WHATSAPP_ALLOW_UNSIGNED=true)
  if (!cfg.appSecret) {
    if (!cfg.allowUnsigned) {
      return { statusCode: 503, headers: jsonHeaders, body: JSON.stringify({ error: 'WHATSAPP_APP_SECRET not configured' }) };
    }
  } else {
    const sigHeader = event.headers && (event.headers['x-hub-signature-256'] || event.headers['X-Hub-Signature-256']);
    const valid = await verifyMetaSignature(event.body || '', sigHeader, cfg.appSecret);
    if (!valid) {
      return { statusCode: 401, headers: jsonHeaders, body: JSON.stringify({ error: 'Invalid webhook signature' }) };
    }
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) {
    return { statusCode: 400, headers: jsonHeaders, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  if (!body || body.object !== 'whatsapp_business_account') {
    return { statusCode: 200, headers: jsonHeaders, body: JSON.stringify({ ok: true, ignored: true }) };
  }

  ensureStore();
  const store = getGlobalStore();
  const outboundLog = [];
  const results = [];

  const entries = Array.isArray(body.entry) ? body.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry && entry.changes) ? entry.changes : [];
    for (const change of changes) {
      const val = (change && change.value) || {};
      const contacts = Array.isArray(val.contacts) ? val.contacts : [];
      const contactByWaId = new Map();
      contacts.forEach(function (c) {
        const d = normalizeWaDigits(c && c.wa_id);
        const name = c && c.profile && c.profile.name;
        if (d && name) contactByWaId.set(d, name);
      });

      const messages = Array.isArray(val.messages) ? val.messages : [];
      for (const rawMsg of messages) {
        const inbound = extractInboundMessage(rawMsg);
        if (!inbound || !inbound.fromDigits) continue;

        // Deduplicate Meta webhook retries by wamid
        if (inbound.id) {
          const claimed = await store.setJSON('wa_msg:' + inbound.id, {
            at: Date.now(),
            from: inbound.fromDigits,
          }, { onlyIfNew: true });
          if (!claimed) {
            results.push({ id: inbound.id, action: 'duplicate_skipped' });
            continue;
          }
        }

        await markWhatsAppRead(cfg, inbound.id);

        // Staff approver flow (buttons or text commands from allowlisted numbers)
        if (cfg.staffApprovers.includes(inbound.fromDigits)) {
          const decision = parseStaffDecision(inbound.buttonId, inbound.text);
          if (decision) {
            const staffOutcome = await handleStaffDecision({
              senderDigits: inbound.fromDigits,
              decision: decision,
              cfg: cfg,
              store: store,
              outboundLog: outboundLog,
            });
            results.push(Object.assign({ id: inbound.id, role: 'staff' }, staffOutcome));
            continue;
          }
        }

        // Guest flow
        const contactName = contactByWaId.get(inbound.fromDigits) || '';
        const guestOutcome = await handleGuestMessage({
          inbound: inbound,
          contactName: contactName,
          cfg: cfg,
          store: store,
          outboundLog: outboundLog,
        });
        results.push(Object.assign({ id: inbound.id, role: 'guest' }, guestOutcome));
      }
    }
  }

  return {
    statusCode: 200,
    headers: jsonHeaders,
    body: JSON.stringify({
      ok: true,
      mode: cfg.isLiveMessaging ? 'live' : 'sandbox',
      processed: results,
      outbound: cfg.isLiveMessaging ? outboundLog.length : outboundLog,
    }),
  };
};

exports._internals = {
  normalizeWaDigits,
  parseApproverList,
  verifyMetaSignature,
  formatForWhatsApp,
  detectWaLanguage,
  shouldRequireHumanApproval,
  parseStaffDecision,
  extractInboundMessage,
};

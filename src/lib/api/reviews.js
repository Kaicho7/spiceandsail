/**
 * Review Collection Engine
 * - Stores reviews in the platform KV store
 * - Displays reviews on site
 * - Automates post-trip review requests
 * - Syndicates to Google/TripAdvisor
 */
'use strict';

const { corsHeaders, isAllowedOrigin, checkRateLimit, getClientIP } = require('../concierge/security');
const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');
const { catalogue, CONFIG } = require('../concierge/catalogue');
const { isPayloadTooLarge, isValidE164 } = require('../concierge/validate');

const REVIEW_RETENTION_SECONDS = 3 * 365 * 24 * 60 * 60;
const REVIEW_RETENTION_MS = REVIEW_RETENTION_SECONDS * 1000;
const VALID_LANGUAGES = new Set(['en', 'it', 'de', 'fr', 'pl']);
const SERVICE_SLUGS = new Set((catalogue.services || []).map(service => service.slug));

function ensureStore() {
  try { getGlobalStore(); } catch (e) {
    setGlobalStore(createStore('memory'));
  }
}

// Use Web Crypto API (available in Cloudflare Workers) instead of node:crypto
function randomHex(bytes = 8) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(str) {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateReviewId() {
  return 'rev_' + randomHex(8);
}

async function payloadHash(body) {
  const key = JSON.stringify({
    bookingRef: body.bookingRef,
    phone: body.phone,
    serviceSlug: body.serviceSlug,
  });
  const hash = await sha256Hex(key);
  return hash.slice(0, 16);
}

function reviewKey(serviceSlug, reviewId) {
  return 'review:' + serviceSlug + ':' + reviewId;
}

function keyName(item) {
  return typeof item === 'string' ? item : item && (item.key || item.name);
}

function isExpiredReview(review) {
  const createdAt = Date.parse(review && review.createdAt);
  return Number.isFinite(createdAt) && Date.now() - createdAt >= REVIEW_RETENTION_MS;
}

function remainingReviewTtl(review) {
  const createdAt = Date.parse(review && review.createdAt);
  return Number.isFinite(createdAt)
    ? Math.max(60, Math.ceil((createdAt + REVIEW_RETENTION_MS - Date.now()) / 1000))
    : 60;
}

async function loadReviews(store, serviceSlug) {
  const reviews = [];
  const seenIds = new Set();
  const newKeys = await store.list(serviceSlug ? 'review:' + serviceSlug + ':' : 'review:');
  for (const item of newKeys || []) {
    const key = keyName(item);
    if (!key) continue;
    const review = await store.getJSON(key);
    if (review && review.id && !isExpiredReview(review) && !seenIds.has(review.id)) {
      seenIds.add(review.id);
      reviews.push(review);
    }
  }

  const legacyKeys = serviceSlug
    ? ['reviews:' + serviceSlug]
    : (await store.list('reviews:')).map(keyName).filter(Boolean);
  for (const key of legacyKeys) {
    const stored = await store.getJSON(key);
    for (const review of stored && Array.isArray(stored.reviews) ? stored.reviews : []) {
      if (review && review.id && !isExpiredReview(review) && !seenIds.has(review.id)) {
        seenIds.add(review.id);
        reviews.push(review);
      }
    }
  }

  return reviews.sort((a, b) => {
    const aCreatedAt = Date.parse(a.createdAt);
    const bCreatedAt = Date.parse(b.createdAt);
    return (Number.isFinite(bCreatedAt) ? bCreatedAt : 0) -
      (Number.isFinite(aCreatedAt) ? aCreatedAt : 0);
  });
}

function validBookingRef(value) {
  return typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value);
}

// Review request templates (multilingual)
const REVIEW_TEMPLATES = {
  en: {
    subject: 'How was your {serviceName}? 🌊',
    greeting: 'Jambo {name}! Thank you for choosing Spice & Sail Zanzibar.',
    body: 'We hope you had an amazing time on your {serviceName}. Your feedback helps us improve and helps other travelers choose with confidence.',
    gbp: '📍 Google Review (takes 30 seconds): {gbpLink}',
    ta: '⭐ TripAdvisor Review: {taLink}',
    direct: 'Or simply reply to this message with your thoughts — we read every message.',
    thanks: 'Asante sana! The Spice & Sail Team',
    unsubscribe: 'Reply STOP to opt out of review requests.',
  },
  it: {
    subject: 'Com\'è andato il tuo {serviceName}? 🌊',
    greeting: 'Jambo {name}! Grazie per aver scelto Spice & Sail Zanzibar.',
    body: 'Speriamo che abbiate apprezzato il vostro {serviceName}. Il tuo feedback ci aiuta a migliorare e aiuta altri viaggiatori a scegliere con fiducia.',
    gbp: '📍 Recensione Google (30 secondi): {gbpLink}',
    ta: '⭐ Recensione TripAdvisor: {taLink}',
    direct: 'Oppure rispondi semplicemente a questo messaggio con i tuoi pensieri — leggiamo tutto.',
    thanks: 'Asante sana! Il Team Spice & Sail',
    unsubscribe: 'Rispondi STOP per non ricevere più richieste di recensioni.',
  },
  de: {
    subject: 'Wie war dein {serviceName}? 🌊',
    greeting: 'Jambo {name}! Vielen Dank, dass Sie Spice & Sail Zanzibar gewählt haben.',
    body: 'Wir hoffen, Sie haben Ihr {serviceName} genossen. Ihr Feedback hilft uns, uns zu verbessern, und anderen Reisenden bei der Entscheidung.',
    gbp: '📍 Google Bewertung (30 Sekunden): {gbpLink}',
    ta: '⭐ TripAdvisor Bewertung: {taLink}',
    direct: 'Oder antworten Sie einfach auf diese Nachricht mit Ihren Gedanken — wir lesen jede Nachricht.',
    thanks: 'Asante sana! Das Spice & Sail Team',
    unsubscribe: 'Antworten Sie STOP, um keine Bewertungsanfragen mehr zu erhalten.',
  },
  fr: {
    subject: 'Comment s\'est passé votre {serviceName} ? 🌊',
    greeting: 'Jambo {name}! Merci d\'avoir choisi Spice & Sail Zanzibar.',
    body: 'Nous espérons que vous avez apprécié votre {serviceName}. Votre avis nous aide à nous améliorer et aide les autres voyageurs à choisir en confiance.',
    gbp: '📍 Avis Google (30 secondes) : {gbpLink}',
    ta: '⭐ Avis TripAdvisor : {taLink}',
    direct: 'Ou répondez simplement à ce message avec vos impressions — nous lisons tout.',
    thanks: 'Asante sana ! L\'équipe Spice & Sail',
    unsubscribe: 'Répondez STOP pour ne plus recevoir de demandes d\'avis.',
  },
  pl: {
    subject: 'Jak przebiegło Twoje {serviceName}? 🌊',
    greeting: 'Jambo {name}! Dziękujemy za wybranie Spice & Sail Zanzibar.',
    body: 'Mamy nadzieję, że podobało Ci się Twoje {serviceName}. Twoja opinia pomaga nam się doskonalić i innym podróżnym w podejmowaniu decyzji.',
    gbp: '📍 Recenzja Google (30 sekund): {gbpLink}',
    ta: '⭐ Recenzja TripAdvisor: {taLink}',
    direct: 'Lub po prostu odpowiedz na tę wiadomość swoimi myślami — czytamy wszystko.',
    thanks: 'Asante sana! Zespół Spice & Sail',
    unsubscribe: 'Odpowiedz STOP, aby nie otrzymywać więcej prośb o recenzje.',
  }
};

function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) {
    let result = 0;
    for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

function getTemplate(lang) {
  return REVIEW_TEMPLATES[lang] || REVIEW_TEMPLATES.en;
}

function buildReviewMessage(template, data) {
  let message = template.greeting + '\n\n' + template.body + '\n\n';
  if (data.gbpLink) message += template.gbp.replace('{gbpLink}', data.gbpLink) + '\n\n';
  if (data.taLink) message += template.ta.replace('{taLink}', data.taLink) + '\n\n';
  message += template.direct + '\n\n' + template.thanks + '\n\n' + template.unsubscribe;
  return message
    .replace(/{name}/g, data.name || 'there')
    .replace(/{serviceName}/g, data.serviceName || 'experience');
}

exports.handler = async function (event) {
  const origin = event.headers && event.headers.origin;
  const headers = corsHeaders(origin);

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: headers, body: '' };
  }

  if (event.httpMethod === 'GET') {
    // GET /review-capture?serviceSlug=... - returns review stats for display
    const url = new URL(event.rawUrl);
    const serviceSlug = url.searchParams.get('serviceSlug');
    const requestedLimit = parseInt(url.searchParams.get('limit') || '10', 10);
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(50, requestedLimit)) : 10;

    if (serviceSlug && !SERVICE_SLUGS.has(serviceSlug)) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Unknown service' }) };
    }
    
    ensureStore();
    const store = getGlobalStore();
    
    try {
      const reviews = await loadReviews(store, serviceSlug);
      
      const approved = reviews.filter(r => r.status === 'approved');
      const avgRating = approved.length ? (approved.reduce((sum, r) => sum + r.rating, 0) / approved.length).toFixed(1) : null;
      
      return {
        statusCode: 200,
        headers: headers,
        body: JSON.stringify({
          total: reviews.length,
          approved: approved.length,
          avgRating,
          reviews: approved.slice(0, limit).map(r => ({
            id: r.id,
            rating: r.rating,
            text: r.text,
            author: r.authorName || 'Anonymous',
            serviceSlug: r.serviceSlug,
            createdAt: r.createdAt,
            source: r.source || 'direct',
          }))
        })
      };
    } catch (e) {
      console.error('[REVIEWS READ ERROR]', e && e.message);
      return { statusCode: 503, headers: headers, body: JSON.stringify({ error: 'Reviews are temporarily unavailable' }) };
    }
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  if (origin && !isAllowedOrigin(origin)) {
    return { statusCode: 403, headers: headers, body: JSON.stringify({ error: 'Origin not allowed' }) };
  }

  if (isPayloadTooLarge(event.body)) {
    return { statusCode: 413, headers: headers, body: JSON.stringify({ error: 'Payload too large' }) };
  }

  ensureStore();
  const store = getGlobalStore();

  // Rate limit
  const ip = getClientIP(event);
  const rl = await checkRateLimit(ip, 'review-capture', 30, 3600000, store);
  if (!rl.allowed) {
    return { statusCode: 429, headers: headers, body: JSON.stringify({ error: 'Too many requests' }) };
  }

  let body;
  try { body = JSON.parse(event.body); } catch (e) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  const action = body.action === undefined ? 'request' : body.action;
  if (!['request', 'submit', 'moderate'].includes(action)) {
    return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid action' }) };
  }

  if (action === 'request') {
    // Trigger a review request (sent via WhatsApp by the client or via webhook)
    const { bookingRef, phone, serviceSlug, serviceName, language = 'en', name } = body;
    
    if (!validBookingRef(bookingRef) || !isValidE164(phone) || !SERVICE_SLUGS.has(serviceSlug)) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Missing required fields: bookingRef, phone, serviceSlug' }) };
    }
    if ((name !== undefined && (typeof name !== 'string' || name.length > 120)) ||
        (serviceName !== undefined && (typeof serviceName !== 'string' || serviceName.length > 120)) ||
        !VALID_LANGUAGES.has(language)) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid review request fields' }) };
    }

    // Check if review already requested for this booking
    const hash = await payloadHash(body);
    const idempotencyKey = 'review_request:' + hash;
    try {
      const existing = await store.getJSON(idempotencyKey);
      if (existing) {
        return { statusCode: 200, headers: headers, body: JSON.stringify({ success: true, message: 'Review already requested', alreadySent: true }) };
      }
    } catch (e) { /* continue */ }

    const svc = catalogue.services.find(s => s.slug === serviceSlug);
    const template = getTemplate(language);
    
    const gbpLink = (process.env.GBP_REVIEW_LINK || 'https://search.google.com/local/writereview?placeid=ChIJDaCuLADVXBgRG7Nzas1rBqo').trim();
    const taLink = (process.env.TRIPADVISOR_REVIEW_LINK || '').trim();
    
    const messageData = {
      name: name || 'there',
      serviceName: svc.name || serviceName,
      gbpLink,
      taLink,
    };
    
    const whatsappMessage = buildReviewMessage(template, messageData);
    const whatsappUrl = `https://wa.me/255707939265?text=${encodeURIComponent(whatsappMessage)}`;
    
    // Store idempotency record
    await store.setJSON(idempotencyKey, { 
      sentAt: new Date().toISOString(),
      serviceSlug,
      language,
    });

    return {
      statusCode: 200,
      headers: headers,
      body: JSON.stringify({
        success: true,
        message: 'Review request prepared',
        whatsappMessage,
        whatsappUrl,
        gbpLink,
        taLink,
      })
    };
  }

  if (action === 'submit') {
    // Submit a review (from customer via WhatsApp reply or website form)
    const { bookingRef, phone, serviceSlug, rating, text, authorName, source = 'direct' } = body;
    
    const numericRating = Number(rating);
    if (!validBookingRef(bookingRef) || !isValidE164(phone) || !SERVICE_SLUGS.has(serviceSlug) ||
        !Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Missing required fields: bookingRef, phone, serviceSlug, rating' }) };
    }
    if ((text !== undefined && (typeof text !== 'string' || text.length > 2000)) ||
        (authorName !== undefined && (typeof authorName !== 'string' || authorName.length > 100)) ||
        (source !== undefined && (typeof source !== 'string' || source.length > 32)) ||
        (body.language !== undefined && !VALID_LANGUAGES.has(body.language))) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid review fields' }) };
    }

    // Idempotency check
    const hash = await payloadHash({ bookingRef, phone, serviceSlug });
    const idempotencyKey = 'review_submit:' + hash;
    try {
      const existing = await store.getJSON(idempotencyKey);
      if (existing) {
        return { statusCode: 200, headers: headers, body: JSON.stringify({ success: true, message: 'Review already submitted', reviewId: existing.reviewId }) };
      }
    } catch (e) { /* continue */ }

    const reviewId = generateReviewId();
    const service = catalogue.services.find(s => s.slug === serviceSlug);
    const review = {
      id: reviewId,
      bookingRef,
      serviceSlug,
      serviceName: service.name,
      rating: numericRating,
      text: (text || '').trim(),
      authorName: (authorName || 'Anonymous').trim(),
      source,
      status: 'pending', // pending, approved, rejected
      createdAt: new Date().toISOString(),
      language: body.language || 'en',
    };

    await store.setJSON(reviewKey(serviceSlug, reviewId), review);

    // Store idempotency record
    await store.setJSON(idempotencyKey, { reviewId, submittedAt: new Date().toISOString() });

    // If 5-star, trigger Google/TripAdvisor redirect suggestion
    let redirectSuggestion = null;
    if (numericRating === 5) {
      redirectSuggestion = {
        message: 'Would you also share your experience on Google or TripAdvisor?',
        gbpLink: (process.env.GBP_REVIEW_LINK || 'https://search.google.com/local/writereview?placeid=ChIJDaCuLADVXBgRG7Nzas1rBqo').trim(),
        taLink: (process.env.TRIPADVISOR_REVIEW_LINK || '').trim(),
      };
    }

    return {
      statusCode: 201,
      headers: headers,
      body: JSON.stringify({
        success: true,
        reviewId,
        message: 'Review submitted successfully',
        redirectSuggestion,
      })
    };
  }

  if (action === 'moderate') {
    const staffPasscode = process.env.STAFF_PASSCODE;
    if (!staffPasscode) {
      return { statusCode: 503, headers: headers, body: JSON.stringify({ error: 'Staff access not configured' }) };
    }
    const authHeader = event.headers && (event.headers.authorization || event.headers.Authorization);
    if (!authHeader) {
      return { statusCode: 401, headers: headers, body: JSON.stringify({ error: 'Authorization required' }) };
    }
    const providedCode = authHeader.replace(/^Bearer\s+/i, '');
    if (!timingSafeEqual(providedCode, staffPasscode)) {
      return { statusCode: 401, headers: headers, body: JSON.stringify({ error: 'Invalid passcode' }) };
    }

    const { reviewId, serviceSlug, status } = body;
    
    if (typeof reviewId !== 'string' || !/^rev_[a-f0-9]{16}$/.test(reviewId) ||
        !SERVICE_SLUGS.has(serviceSlug) || !['approved', 'rejected'].includes(status)) {
      return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Missing required fields' }) };
    }

    const key = reviewKey(serviceSlug, reviewId);
    try {
      const review = await store.getJSON(key);
      if (review && !isExpiredReview(review)) {
        review.status = status;
        review.moderatedAt = new Date().toISOString();
        await store.setJSON(key, review, { expirationTtl: remainingReviewTtl(review) });
        return { statusCode: 200, headers: headers, body: JSON.stringify({ success: true, message: 'Review moderated' }) };
      }

      const legacyKey = 'reviews:' + serviceSlug;
      const stored = await store.getJSON(legacyKey);
      if (stored && Array.isArray(stored.reviews)) {
        const activeReviews = stored.reviews.filter(r => r && !isExpiredReview(r));
        const legacyReview = activeReviews.find(r => r.id === reviewId);
        if (legacyReview) {
          legacyReview.status = status;
          legacyReview.moderatedAt = new Date().toISOString();
          stored.reviews = activeReviews;
          const remainingTtls = activeReviews.map(remainingReviewTtl);
          await store.setJSON(legacyKey, stored, { expirationTtl: Math.min(...remainingTtls) });
          return { statusCode: 200, headers: headers, body: JSON.stringify({ success: true, message: 'Review moderated' }) };
        }
      }
    } catch (e) {
      console.error('[REVIEW MODERATION ERROR]', e && e.message);
      return { statusCode: 503, headers: headers, body: JSON.stringify({ error: 'Review moderation is temporarily unavailable' }) };
    }
    
    return { statusCode: 404, headers: headers, body: JSON.stringify({ error: 'Review not found' }) };
  }

  return { statusCode: 400, headers: headers, body: JSON.stringify({ error: 'Invalid action' }) };
};
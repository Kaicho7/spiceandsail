/**
 * Review Capture System - platform-neutral handler
 * Builds a post-service WhatsApp review request with configured GBP/TripAdvisor links.
 */
const { corsHeaders, isAllowedOrigin, checkRateLimit, getClientIP } = require('../concierge/security');
const { getGlobalStore, createStore, setGlobalStore } = require('../concierge/store');
const { isPayloadTooLarge, isValidE164 } = require('../concierge/validate');

function ensureStore() {
  try { getGlobalStore(); } catch (e) {
    setGlobalStore(createStore('memory'));
  }
}

exports.handler = async (event) => {
  const reqOrigin = event.headers && (event.headers.origin || event.headers.Origin);
  const headers = Object.assign({ 'Cache-Control': 'no-store' }, corsHeaders(reqOrigin));

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const origin = reqOrigin || (event.headers && (event.headers.referer || event.headers.Referer));
  if (origin && !isAllowedOrigin(origin)) {
    return { statusCode: 403, headers, body: JSON.stringify({ error: 'Origin not allowed' }) };
  }

  if (isPayloadTooLarge(event.body)) {
    return { statusCode: 413, headers, body: JSON.stringify({ error: 'Payload too large' }) };
  }

  ensureStore();
  const store = getGlobalStore();
  const ip = getClientIP(event);
  const rl = await checkRateLimit(ip, 'review-capture', 10, 3600000, store);
  if (!rl.allowed) {
    return { statusCode: 429, headers, body: JSON.stringify({ error: 'Too many requests. Please try again later.' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid request body' }) };
  }

  try {
    const { phone, serviceType, serviceName, bookingRef, language = 'en' } = body;

    if (!phone || !serviceType || typeof serviceType !== 'string' || !isValidE164(phone)) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing or invalid required fields: phone, serviceType' }) };
    }

    const displayService = (typeof serviceName === 'string' && serviceName.trim())
      ? serviceName.trim().slice(0, 120)
      : serviceType.trim().slice(0, 120);

    // Review links are owner-configured; never substitute placeholder URLs.
    const gbpLink = (process.env.GBP_REVIEW_LINK || 'https://search.google.com/local/writereview?placeid=ChIJDaCuLADVXBgRG7Nzas1rBqo').trim();
    const tripadvisorLink = (process.env.TRIPADVISOR_REVIEW_LINK || '').trim();
    const whatsappNumber = '255707939265'; // Spice & Sail Business WhatsApp

    // Multilingual templates
    const templates = {
      en: {
        greeting: 'Jambo! Thank you for choosing Spice & Sail Zanzibar.',
        service: `We hope you enjoyed your ${displayService}.`,
        ask: 'Your feedback helps us improve and helps other travelers choose with confidence.',
        gbp: '📍 Google Review (takes 30 seconds):',
        ta: '⭐ TripAdvisor Review:',
        direct: 'Or simply reply to this WhatsApp with your thoughts — we read every message.',
        thanks: 'Asante sana! The Spice & Sail Team',
        unsubscribe: 'Reply STOP to opt out of review requests.'
      },
      it: {
        greeting: 'Jambo! Grazie per aver scelto Spice & Sail Zanzibar.',
        service: `Speriamo che abbiate apprezzato il vostro ${displayService}.`,
        ask: 'Il tuo feedback ci aiuta a migliorare e aiuta altri viaggiatori a scegliere con fiducia.',
        gbp: '📍 Recensione Google (30 secondi):',
        ta: '⭐ Recensione TripAdvisor:',
        direct: 'Oppure rispondi semplicemente a questo WhatsApp con i tuoi pensieri — leggiamo tutto.',
        thanks: 'Asante sana! Il Team Spice & Sail',
        unsubscribe: 'Rispondi STOP per non ricevere più richieste di recensioni.'
      },
      de: {
        greeting: 'Jambo! Vielen Dank, dass Sie Spice & Sail Zanzibar gewählt haben.',
        service: `Wir hoffen, Sie haben Ihr ${displayService} genossen.`,
        ask: 'Ihr Feedback hilft uns, uns zu verbessern, und anderen Reisenden bei der Entscheidung.',
        gbp: '📍 Google Bewertung (30 Sekunden):',
        ta: '⭐ TripAdvisor Bewertung:',
        direct: 'Oder antworten Sie einfach auf diese WhatsApp mit Ihren Gedanken — wir lesen jede Nachricht.',
        thanks: 'Asante sana! Das Spice & Sail Team',
        unsubscribe: 'Antworten Sie STOP, um keine Bewertungsanfragen mehr zu erhalten.'
      },
      fr: {
        greeting: 'Jambo! Merci d\'avoir choisi Spice & Sail Zanzibar.',
        service: `Nous espérons que vous avez apprécié votre ${displayService}.`,
        ask: 'Votre avis nous aide à nous améliorer et aide les autres voyageurs à choisir en confiance.',
        gbp: '📍 Avis Google (30 secondes) :',
        ta: '⭐ Avis TripAdvisor :',
        direct: 'Ou répondez simplement à ce WhatsApp avec vos impressions — nous lisons tout.',
        thanks: 'Asante sana ! L\'équipe Spice & Sail',
        unsubscribe: 'Répondez STOP pour ne plus recevoir de demandes d\'avis.'
      },
      pl: {
        greeting: 'Jambo! Dziękujemy za wybranie Spice & Sail Zanzibar.',
        service: `Mamy nadzieję, że podobało Ci się Twoje ${displayService}.`,
        ask: 'Twoja opinia pomaga nam się doskonalić i innym podróżnym w podejmowaniu decyzji.',
        gbp: '📍 Recenzja Google (30 sekund):',
        ta: '⭐ Recenzja TripAdvisor:',
        direct: 'Lub po prostu odpowiedz na ten WhatsApp swoimi myślami — czytamy wszystko.',
        thanks: 'Asante sana! Zespół Spice & Sail',
        unsubscribe: 'Odpowiedz STOP, aby nie otrzymywać więcej prośb o recenzje.'
      }
    };

    const t = templates[language] || templates.en;
    const reviewLinks = [];
    if (gbpLink) reviewLinks.push(`${t.gbp}\n${gbpLink}`);
    if (tripadvisorLink) reviewLinks.push(`${t.ta}\n${tripadvisorLink}`);

    // Build the WhatsApp message; it is returned for the client to send manually.
    const message = [t.greeting, t.service, t.ask, ...reviewLinks, t.direct, t.thanks, t.unsubscribe].join('\n\n');

    console.log(`[REVIEW REQUEST] Service: ${displayService || 'n/a'}, Ref: ${bookingRef || 'n/a'}`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'Review request prepared',
        whatsappMessage: message,
        gbpLink,
        tripadvisorLink,
        whatsappDirectLink: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`
      })
    };

  } catch (error) {
    console.error('[REVIEW CAPTURE ERROR]', error.message);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
};
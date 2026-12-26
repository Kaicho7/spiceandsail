/**
 * CRM + WhatsApp lead pipeline (Phase 2).
 *
 * Every lead that passes the /api/lead handler is pushed into HubSpot Free
 * CRM (or Brevo Free when HubSpot keys are absent) via the public REST APIs,
 * then a WhatsApp Business Cloud API message goes to the Mbuzini desk
 * (+255 707 939 265) and the guest receives an instant, language-matched
 * welcome reply that references the published rates.
 *
 * When no CRM/WhatsApp API keys are configured in the Cloudflare Pages
 * environment, every external step is skipped and the caller falls back to
 * a pre-filled wa.me redirect.
 *
 * Required environment variables (Cloudflare Pages → Settings → Environment
 * Variables, mirrored in .env.example):
 *   HUBSPOT_API_KEY            Bearer token for https://api.hubapi.com
 *   BREVO_API_KEY              Brevo API key (fallback CRM)
 *   WHATSAPP_ACCESS_TOKEN      WhatsApp Business Cloud API token
 *   WHATSAPP_PHONE_NUMBER_ID   WhatsApp Business phone number ID
 *   WHATSAPP_TEMPLATE_LEAD     template name for the desk alert (default spice-sail-lead-alert)
 *   WHATSAPP_TEMPLATE_WELCOME template name for the guest welcome (default spice-sail-welcome)
 * Optional: WHATSAPP_GRAPH_VERSION (default v21.0), BUSINESS_WHATSAPP (desk number, default 255707939265).
 *
 * Custom CRM fields (exact property names in HubSpot/Brevo):
 *   arrival_date, flight_number, pickup_zone, dropoff_zone, pax_count,
 *   language, currency, service_interest
 */
'use strict';

const CRM_CUSTOM_FIELDS = [
  'arrival_date',
  'flight_number',
  'pickup_zone',
  'dropoff_zone',
  'pax_count',
  'language',
  'currency',
  'service_interest',
];

const HUBSPOT_API_BASE = 'https://api.hubapi.com';
const BREVO_API_BASE = 'https://api.brevo.com';
const DEFAULT_DESK_PHONE = '255707939265';
const DEFAULT_TEMPLATE_LEAD = 'spice-sail-lead-alert';
const DEFAULT_TEMPLATE_WELCOME = 'spice-sail-welcome';

function env(name) {
  return (typeof process !== 'undefined' && process.env) ? process.env[name] : undefined;
}

function hubspotApiKey() {
  return env('HUBSPOT_API_KEY') ||
    (env('CRM_PROVIDER') === 'hubspot' ? env('CRM_API_KEY') : '');
}

function hasHubspot() {
  return Boolean(hubspotApiKey());
}

function hasBrevo() {
  return Boolean(env('BREVO_API_KEY'));
}

function hasWhatsappCloud() {
  return Boolean(env('WHATSAPP_ACCESS_TOKEN') && env('WHATSAPP_PHONE_NUMBER_ID'));
}

function digitsOnly(value) {
  return String(value || '').replace(/[^\d]/g, '');
}

function deskPhone() {
  return digitsOnly(env('BUSINESS_WHATSAPP') || DEFAULT_DESK_PHONE);
}

function e164(phone) {
  const d = digitsOnly(phone);
  return d ? '+' + d : null;
}

// ---------------------------------------------------------------------------
// Lead -> CRM custom fields
// ---------------------------------------------------------------------------

/**
 * Map a lead record (or widget payload) onto the canonical CRM custom
 * fields. Canonical fields pass through; legacy field names are derived.
 */
function collectCrmFields(lead) {
  const out = {};
  if (lead && typeof lead === 'object') {
    CRM_CUSTOM_FIELDS.forEach(function (key) {
      const v = lead[key];
      if (v !== undefined && v !== null && v !== '') out[key] = v;
    });
  }
  if (out.arrival_date === undefined && lead && lead.date) out.arrival_date = lead.date;
  if (out.pax_count === undefined && lead && lead.travellers !== undefined && lead.travellers !== null) {
    out.pax_count = lead.travellers;
  }
  if (out.service_interest === undefined && lead && lead.services) {
    out.service_interest = Array.isArray(lead.services) ? lead.services.join(', ') : String(lead.services);
  }
  if (out.language === undefined) out.language = (lead && lead.language) || 'en';
  if (out.currency === undefined) out.currency = (lead && lead.currency) || 'USD';
  if (out.pickup_zone === undefined && lead) {
    const m = /Pickup \/ hotel: (.+)/.exec(String(lead.notes || ''));
    if (m) out.pickup_zone = m[1].trim();
  }
  return out;
}

// ---------------------------------------------------------------------------
// Human-readable message builders
// ---------------------------------------------------------------------------

const GREETINGS = {
  en: 'Jambo Spice & Sail!',
  fr: 'Bonjour Spice & Sail !',
  it: 'Ciao Spice & Sail!',
  de: 'Hallo Spice & Sail!',
  pl: 'Cześć Spice & Sail!',
  ar: 'مرحبا بـ Spice & Sail!',
  ru: 'Здравствуйте, Spice & Sail!',
  es: '¡Hola Spice & Sail!',
  nl: 'Hallo Spice & Sail!',
};

const LANGUAGE_NAMES = {
  en: 'English', fr: 'Français', it: 'Italiano', de: 'Deutsch',
  pl: 'Polski', ar: 'العربية', ru: 'Русский', es: 'Español', nl: 'Nederlands',
};

// Meta Cloud API template language codes. English templates are registered as
// en_US; the other supported locales use their two-letter codes.
const META_LANGUAGE_CODES = {
  en: 'en_US', fr: 'fr', it: 'it', de: 'de', pl: 'pl', ar: 'ar', ru: 'ru', es: 'es', nl: 'nl',
};

function languageCodeFor(lang) {
  if (lang && LANGUAGE_NAMES[lang]) return lang;
  return 'en';
}

function serviceInterest(lead) {
  if (!lead) return 'your enquiry';
  if (lead.service_interest) return lead.service_interest;
  if (lead.services) return Array.isArray(lead.services) ? lead.services.join(', ') : String(lead.services);
  return 'your enquiry';
}

function summaryLines(lead) {
  const f = collectCrmFields(lead || {});
  const lines = [];
  if (f.arrival_date) lines.push('Arrival date: ' + f.arrival_date);
  if (lead && lead.date) lines.push('Preferred date: ' + lead.date);
  if (f.pax_count !== undefined) lines.push('Guests: ' + f.pax_count);
  if (f.flight_number) lines.push('Flight: ' + f.flight_number);
  if (f.pickup_zone) lines.push('Pickup: ' + f.pickup_zone);
  if (f.dropoff_zone) lines.push('Drop-off: ' + f.dropoff_zone);
  if (f.service_interest) lines.push('Interested in: ' + f.service_interest);
  return lines;
}

/** Language-matched welcome reply for the guest, with the published rates note. */
function buildGuestWelcome(lead) {
  const lang = languageCodeFor((lead && (lead.language || (lead && lead.crm && lead.crm.language))) || 'en');
  const greet = GREETINGS[lang] || GREETINGS.en;
  const lines = [greet + ' Welcome to Spice & Sail Zanzibar!'];
  const sum = summaryLines(lead);
  if (sum.length) {
    lines.push('');
    lines.push.apply(lines, sum);
  }
  lines.push('');
  lines.push('Our team is checking live availability and will confirm the published rate for "' + serviceInterest(lead) + '" within 2 hours (business hours: every day, 06:00-23:00 EAT).');
  lines.push('Published rates are always visible on spiceandsail.com.');
  return lines.join('\n');
}

/** Alert to the Mbuzini desk about a new lead. */
function buildDeskAlert(lead) {
  const lang = languageCodeFor((lead && lead.language) || 'en');
  const greet = GREETINGS[lang] || GREETINGS.en;
  const lines = [greet + ' New Spice & Sail lead'];
  if (lead && lead.name) lines.push('Name: ' + lead.name);
  if (lead && lead.email) lines.push('Email: ' + lead.email);
  if (lead && lead.whatsapp) lines.push('WhatsApp: ' + e164(lead.whatsapp));
  const sum = summaryLines(lead);
  if (sum.length) {
    lines.push('');
    lines.push.apply(lines, sum);
  }
  lines.push('');
  lines.push('Log the lead and contact the guest.');
  return lines.join('\n');
}

/** Pre-filled wa.me redirect used when CRM/WhatsApp API keys are not set. */
function buildWaMeUrl(lead) {
  const text = 'Hi Spice & Sail! ' + (lead && lead.name ? 'I am ' + lead.name + '. ' : '') +
    'I would like to follow up on my enquiry.' +
    (lead && lead.reference ? ' My reference is ' + lead.reference : '') + '.';
  return 'https://wa.me/' + deskPhone() + '?text=' + encodeURIComponent(text);
}

// ---------------------------------------------------------------------------
// HubSpot Free CRM
// ---------------------------------------------------------------------------

let hubspotPropertiesChecked = false;

async function hubspotFetch(path, init) {
  const resp = await fetch(HUBSPOT_API_BASE + path, init);
  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error('HubSpot API ' + resp.status + ': ' + detail.slice(0, 200));
  }
  if (resp.status === 204) return null;
  return resp.json();
}

/** Best-effort: create the custom fields if they do not exist yet. */
async function ensureHubspotCustomProperties() {
  if (hubspotPropertiesChecked) return;
  hubspotPropertiesChecked = true;
  try {
    const list = await hubspotFetch('/properties/v2/contacts/properties?archived=false', { headers: { Authorization: 'Bearer ' + hubspotApiKey() } });
    const existing = new Set((list || []).map(function (p) { return p && p.name; }));
    for (const field of CRM_CUSTOM_FIELDS) {
      if (existing.has(field)) continue;
      const label = field.split('_').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
      await hubspotFetch('/crm/v3/properties/contacts', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + hubspotApiKey(), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: field,
          label: label,
          description: 'Spice & Sail Phase 2 lead field',
          type: 'string',
          fieldType: 'text',
          groupName: 'contactinformation',
        }),
      });
    }
  } catch (e) {
    // Property auto-creation is best-effort; the contact push below still works
    // if the account already defines these properties.
  }
}

async function pushToHubSpot(lead) {
  const fields = collectCrmFields(lead);
  const properties = {};
  if (lead && lead.email) properties.email = String(lead.email);
  if (lead && lead.name) properties.firstname = String(lead.name).split(' ')[0];
  Object.keys(fields).forEach(function (k) { properties[k] = String(fields[k]); });
  if (lead && lead.whatsapp) properties.phone = String(lead.whatsapp);

  await ensureHubspotCustomProperties();
  const body = { associations: [], properties: properties };
  const resp = await hubspotFetch('/crm/v3/objects/contacts', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + hubspotApiKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return resp;
}

// ---------------------------------------------------------------------------
// Brevo Free (fallback CRM)
// ---------------------------------------------------------------------------

async function brevoFetch(path, init) {
  const resp = await fetch(BREVO_API_BASE + path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, init));
  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error('Brevo API ' + resp.status + ': ' + detail.slice(0, 200));
  }
  if (resp.status === 204) return null;
  return resp.json();
}

async function pushToBrevo(lead) {
  const fields = collectCrmFields(lead);
  const data = {};
  if (lead && lead.name) data.name = String(lead.name);
  if (lead && lead.email) data.email = String(lead.email);
  if (lead && lead.whatsapp) data.whatsapp = String(lead.whatsapp);
  const customFields = {};
  Object.keys(fields).forEach(function (k) { customFields[k] = String(fields[k]); });
  await brevoFetch('/v3/contacts', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + env('BREVO_API_KEY') },
    body: JSON.stringify({ data: data, customFields: customFields }),
  });
}

// ---------------------------------------------------------------------------
// WhatsApp Business Cloud API (template messages)
// ---------------------------------------------------------------------------

function graphVersion() {
  return String(env('WHATSAPP_GRAPH_VERSION') || 'v21.0').trim() || 'v21.0';
}

async function graphFetch(path, init) {
  const token = env('WHATSAPP_ACCESS_TOKEN');
  return fetch('https://graph.facebook.com/' + graphVersion() + path, Object.assign({
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
  }, init));
}

function templateComponents(messageText) {
  return [{ type: 'body', parameters: [{ type: 'text', text: String(messageText || '') }] }];
}

async function sendWhatsAppTemplate(toPhone, templateName, languageCode, messageText) {
  const toDigits = digitsOnly(toPhone);
  if (!toDigits) return null;
  const url = '/' + digitsOnly(env('WHATSAPP_PHONE_NUMBER_ID')) + '/messages';
  const body = {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: toDigits,
    type: 'template',
    template: {
      name: templateName,
      language: { code: META_LANGUAGE_CODES[languageCode] || 'en_US' },
      components: templateComponents(messageText),
    },
  };
  const resp = await graphFetch(url, { method: 'POST', body: JSON.stringify(body) });
  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error('WhatsApp API ' + resp.status + ': ' + detail.slice(0, 200));
  }
  return resp.json();
}

async function sendDeskAlert(lead) {
  const templateName = env('WHATSAPP_TEMPLATE_LEAD') || DEFAULT_TEMPLATE_LEAD;
  const lang = languageCodeFor((lead && lead.language) || 'en');
  return sendWhatsAppTemplate(e164(deskPhone()), templateName, lang, buildDeskAlert(lead));
}

async function sendGuestWelcome(lead) {
  if (!lead || !lead.whatsapp) return null;
  const templateName = env('WHATSAPP_TEMPLATE_WELCOME') || DEFAULT_TEMPLATE_WELCOME;
  const lang = languageCodeFor((lead && lead.language) || 'en');
  return sendWhatsAppTemplate(e164(lead.whatsapp), templateName, lang, buildGuestWelcome(lead));
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

/**
 * Push the lead into the CRM (HubSpot, then Brevo fallback) and trigger the
 * WhatsApp Business Cloud API messages. Every external step is best-effort
 * and never throws: the lead has already been saved at this point.
 * Returns a status summary object.
 */
async function sendCrmPipeline(lead) {
  const summary = { crm: 'unconfigured', whatsapp: 'unconfigured', wa_me_fallback: false };

  if (hasHubspot()) {
    try {
      await pushToHubSpot(lead);
      summary.crm = 'hubspot';
    } catch (e) {
      if (hasBrevo()) {
        try {
          await pushToBrevo(lead);
          summary.crm = 'brevo';
        } catch (e2) {
          summary.crm = 'failed';
        }
      } else {
        summary.crm = 'failed';
      }
    }
  } else if (hasBrevo()) {
    try {
      await pushToBrevo(lead);
      summary.crm = 'brevo';
    } catch (e) {
      summary.crm = 'failed';
    }
  }

  if (hasWhatsappCloud()) {
    try {
      await sendDeskAlert(lead);
      summary.whatsapp = 'desk_alert_sent';
    } catch (e) { /* best-effort */ }
    try {
      await sendGuestWelcome(lead);
      summary.whatsapp = summary.whatsapp ? summary.whatsapp + '+welcome_sent' : 'welcome_sent';
    } catch (e) { /* best-effort */ }
  }

  if (!hasHubspot() && !hasBrevo() && !hasWhatsappCloud()) {
    // Graceful fallback: the caller uses the pre-filled wa.me redirect.
    summary.wa_me_fallback = true;
  }
  return summary;
}

exports.CRM_CUSTOM_FIELDS = CRM_CUSTOM_FIELDS;
exports.collectCrmFields = collectCrmFields;
exports.buildGuestWelcome = buildGuestWelcome;
exports.buildDeskAlert = buildDeskAlert;
exports.buildWaMeUrl = buildWaMeUrl;
exports.sendCrmPipeline = sendCrmPipeline;
exports.hasHubspot = hasHubspot;
exports.hasBrevo = hasBrevo;
exports.hasWhatsappCloud = hasWhatsappCloud;

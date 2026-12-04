/**
 * Edge geo-detection endpoint — returns visitor country and whether strict
 * opt-in cookie consent (EEA + UK + Switzerland) applies.
 *
 * Uses Cloudflare's CF-IPCountry header; never reads or stores IP addresses.
 * Fails closed (eea: true) when the country header is missing or unknown.
 */
'use strict';

const { corsHeaders } = require('../concierge/security');

const EEA_UK_CH_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU',
  'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'GB', 'UK', 'CH',
]);

function normalizeCountry(raw) {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return null;
  return code;
}

function isStrictConsentCountry(countryCode) {
  if (!countryCode) return true;
  return EEA_UK_CH_COUNTRIES.has(countryCode);
}

exports.handler = async function (event) {
  const origin = event && event.headers && event.headers.origin;
  const headers = Object.assign({}, corsHeaders(origin), {
    'Cache-Control': 'private, no-store',
    'Vary': 'CF-IPCountry, Origin',
  });

  if (event && event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event && event.httpMethod !== 'GET' && event.httpMethod !== 'HEAD') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  const rawCountry = event && event.headers && event.headers['cf-ipcountry'];
  const country = normalizeCountry(rawCountry);
  const eea = isStrictConsentCountry(country);

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ country, eea }),
  };
};

exports.EEA_UK_CH_COUNTRIES = EEA_UK_CH_COUNTRIES;
exports.normalizeCountry = normalizeCountry;
exports.isStrictConsentCountry = isStrictConsentCountry;

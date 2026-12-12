#!/usr/bin/env node
/**
 * Generate WhatsApp Business / Meta Commerce Catalog CSV and SKU Reference
 * directly from src/data/concierge-catalogue.json (single source of truth).
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const catalogue = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/concierge-catalogue.json'), 'utf8'));
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/site.json'), 'utf8'));

const SITE_URL = (site.url || 'https://spiceandsail.com').replace(/\/$/, '');
const WA_NUM = (catalogue.config && catalogue.config.whatsappNumber) || '255707939265';

function serviceUrl(svc) {
  if (svc.type === 'package') return `${SITE_URL}/packages/${svc.slug}/`;
  if (svc.type === 'transfer') {
    const trMap = {
      'airport-transfer-znz-to-stone-town': '/transfers/airport-to-stone-town/',
      'airport-transfer-znz-to-nungwikendwa': '/transfers/airport-to-nungwi/',
      'airport-transfer-znz-to-pajejambiani': '/transfers/airport-to-paje/',
      'airport-transfer-znz-to-matemwe': '/transfers/airport-to-matemwe/',
      'airport-transfer-znz-to-kizimkazi': '/transfers/airport-to-michamvi/',
      'stone-town-to-nungwi': '/transfers/stone-town-to-nungwi/',
    };
    return `${SITE_URL}${trMap[svc.slug] || '/transfers/'}`;
  }
  if (svc.category === 'SAF') {
    const safMap = {
      'mikumi-nyerere-day-safari': '/safaris/mikumi-day-trip/',
      'serengeti-3day-flyin': '/safaris/serengeti-3day-flyin/',
      'saadani-national-park-safari': '/safaris/saadani-national-park/',
      'selous-nyerere-fly-in-safari': '/safaris/selous-nyerere/',
    };
    return `${SITE_URL}${safMap[svc.slug] || '/safaris/'}`;
  }
  if (svc.type === 'rental') return `${SITE_URL}/transfers/`;
  if (svc.type === 'experience') return `${SITE_URL}/experiences/`;
  return `${SITE_URL}/tours/${svc.slug}/`;
}

function depositLabel(svc) {
  const pct = (svc.pricing && svc.pricing.depositPercent) || 0;
  if (pct === 0) return '0% deposit (pay on arrival)';
  return `${pct}% deposit via secure link`;
}

function collectionFor(svc) {
  if (svc.type === 'transfer') return 'Airport & Ferry Transfers';
  if (svc.category === 'SAF') return 'Mainland Safaris';
  if (svc.type === 'package') return 'Packages & VIP';
  if (svc.type === 'rental') return 'Self-Drive Rentals';
  return 'Day Tours & Marine';
}

function csvCell(v) {
  const s = String(v == null ? '' : v).replace(/\r?\n/g, ' ').trim();
  return `"${s.replace(/"/g, '""')}"`;
}

const rows = [[
  'id',
  'title',
  'description',
  'availability',
  'condition',
  'price',
  'link',
  'image_link',
  'brand',
  'collection',
  'deposit_rule',
  'whatsapp_prefill_link',
]];

const mdLines = [
  '# Spice & Sail — WhatsApp Business Catalog (Auto-Generated from `concierge-catalogue.json`)',
  '',
  `Generated from catalogue version \`${catalogue.version}\` — **do not edit prices manually here**. Run \`node scripts/export-whatsapp-catalog.js\` after any catalogue update.`,
  '',
  '## Collections & SKUs',
  '',
];

const byCollection = new Map();
for (const svc of catalogue.services || []) {
  if (svc.hotelSlug) continue; // skip hotel-bundled duplicates from primary catalog list
  const p = svc.pricing || {};
  const minPrice = p.min != null ? `${Number(p.min).toFixed(2)} USD` : '';
  const url = serviceUrl(svc);
  const img = svc.image ? `${SITE_URL}${svc.image}` : `${SITE_URL}/images/logo.png`;
  const dep = depositLabel(svc);
  const col = collectionFor(svc);
  const desc = [
    svc.shortDescription || svc.description || svc.name,
    p.tieredDisplay ? `Rates: ${p.tieredDisplay}.` : (p.display ? `Rate: ${p.display}.` : ''),
    `Deposit: ${dep}.`,
    svc.duration ? `Duration: ${svc.duration}.` : '',
  ].filter(Boolean).join(' ');
  const waLink = `https://wa.me/${WA_NUM}?text=${encodeURIComponent(`Jambo Spice & Sail! I'd like to book ${svc.name} (${url}). Please share availability.`)}`;

  rows.push([
    svc.id || svc.slug,
    svc.name,
    desc.slice(0, 999),
    'in stock',
    'new',
    minPrice,
    url,
    img,
    'Spice & Sail Zanzibar',
    col,
    dep,
    waLink,
  ]);

  if (!byCollection.has(col)) byCollection.set(col, []);
  byCollection.get(col).push({ svc, p, url, dep });
}

for (const [col, items] of byCollection.entries()) {
  mdLines.push(`### ${col}`);
  mdLines.push('');
  mdLines.push('| SKU | Service | Published Rate | Deposit Rule | Direct Page |');
  mdLines.push('| :--- | :--- | :--- | :--- | :--- |');
  for (const { svc, p, url, dep } of items) {
    mdLines.push(`| \`${svc.id || svc.slug}\` | ${svc.name} | ${p.display || 'On request'} (${p.basis || 'unit'}) | ${dep} | ${url} |`);
  }
  mdLines.push('');
}

fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs/whatsapp-catalog.csv'), rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n');
fs.writeFileSync(path.join(ROOT, 'docs/whatsapp-catalog-skus.md'), mdLines.join('\n') + '\n');

console.log(`Exported ${rows.length - 1} SKUs to docs/whatsapp-catalog.csv and docs/whatsapp-catalog-skus.md`);

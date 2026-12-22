'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

// Hotel-name queries from GSC with impressions but 0 clicks. Hotel pages exist
// primarily to convert guests staying there into transfers, excursions, safaris,
// car/scooter hire & planning guides (not room booking referrals).
const CTR_TARGETS = {
  'spice-island-hotel-resort': 'Spice Island Hotel',
  'azanzi-beach-hotel': 'Azanzi Beach Hotel',
  'spice-palace-hotel': 'Spice Palace Hotel',
  'oxygen-paje': 'Oxygen Paje',
  'hakuna-matata-beach-lodge': 'Hakuna Matata Bububu',
  'house-of-spices': 'House of Spices',
  'hodi-hodi-zanzibar': 'Hodi Hodi Zanzibar',
  'breezes-beach-club-spa': 'Breezes Beach Club',
  'fun-beach-resort': 'Fun Beach Resort',
  'fundu-lagoon': 'Fundu Lagoon',
  'emerson-spice': 'Emerson Spice',
};

test('hotel-name CTR targets lead with transfers, excursions, safaris & guest services', () => {
  const problems = [];
  for (const [slug, name] of Object.entries(CTR_TARGETS)) {
    const file = path.join(ROOT, 'src/pages/hotels', slug + '.njk');
    const src = fs.readFileSync(file, 'utf8');
    const title = (src.match(/^title: "(.*)"$/m) || [])[1] || '';
    const desc = (src.match(/^description: "(.*)"$/m) || [])[1] || '';
    if (!title.startsWith(name)) problems.push(`${slug}: title does not lead with "${name}"`);
    if (title.length > 60) problems.push(`${slug}: title is ${title.length} chars (max 60)`);
    if (!/transfer|tour|safari|hire|mnemba/i.test(title)) problems.push(`${slug}: title lacks transfer/tour/safari/hire hook`);
    if (/\brates\b/i.test(title)) problems.push(`${slug}: title still leads with room "Rates" instead of guest services`);
    if (desc.length > 158) problems.push(`${slug}: description is ${desc.length} chars (max 158)`);
    if (!/transfer/i.test(desc) || !/safari/i.test(desc)) problems.push(`${slug}: description lacks transfer + safari conversion hooks`);
    if (src.includes('Ready to check dates?')) problems.push(`${slug}: non-partner page still uses room-booking bottom CTA`);
  }
  assert.deepEqual(problems, []);
});

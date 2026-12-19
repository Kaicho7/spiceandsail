'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const LANGS = ['it', 'de', 'fr', 'pl', 'ar', 'ru', 'es', 'nl'];

test('guest reviews carry every locale and the template falls back to English', () => {
  const reviews = JSON.parse(read('src/data/reviews.json'));
  assert.ok(reviews.length > 0);
  for (const review of reviews) {
    assert.ok(review.textTranslations, `${review.id}: translations missing`);
    for (const lang of LANGS) {
      assert.ok(review.textTranslations[lang], `${review.id}: ${lang} missing`);
    }
  }
  const tpl = read('src/_includes/reviews-list.njk');
  assert.ok(tpl.includes('r.textTranslations[reviewLang]'), 'template must render the locale translation');
  assert.ok(tpl.includes("else 'en'"), 'original English must be marked as the fallback language');
  assert.ok(tpl.includes('reviews_translated_note'), 'translated reviews need a disclosure');
  assert.ok(!tpl.includes('guest{{ groupPlural }}'), 'guest count must not use a hardcoded English plural');
});

test('public reply-time promises match the canonical 2-hour window', () => {
  const translations = JSON.parse(read('src/data/translations.json')).strings;
  for (const [lang, text] of Object.entries(translations.whatsapp_docs_desc)) {
    assert.doesNotMatch(text, /minutes|minuti|Minuten|minutos|minuten/i, `${lang} promises minutes instead of hours`);
  }
  assert.match(translations.whatsapp_docs_desc.en, /within 2 hours/i);
  assert.match(read('src/pages/cancellation.njk'), /Replies within 2 hours during business hours/);
});

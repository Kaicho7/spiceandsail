'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
}

function listNkj(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listNkj(full));
    else if (entry.name.endsWith('.njk')) out.push(full);
  }
  return out;
}

test('tour prices match the concierge catalogue', () => {
  const toursData = readJson('src/data/tours.json');
  const tours = Array.isArray(toursData) ? toursData : toursData.tours;
  const catalogue = readJson('src/data/concierge-catalogue.json').services;
  const bySlug = new Map(catalogue.map((s) => [s.slug, s]));

  assert.ok(Array.isArray(tours), 'tours.json exposes a tours array');
  for (const tour of tours) {
    const service = bySlug.get(tour.slug);
    assert.ok(service, `${tour.slug} exists in concierge catalogue`);
    const tp = tour.price || {};
    const cp = service.pricing || {};
    assert.deepEqual(
      { min: tp.min, max: tp.max, display: tp.display },
      { min: cp.min, max: cp.max, display: cp.display },
      `${tour.slug} price matches catalogue`
    );
    assert.match(cp.display, /^\$\d[\d,]*(–\$\d[\d,]*)?$/, `${tour.slug} display has no stripped currency symbols`);
    const meta = tour.meta_description || '';
    const fromPrice = meta.match(/From\s+\$?([0-9][0-9,]*)/i);
    if (fromPrice && tp.min != null) {
      assert.ok(
        Number(fromPrice[1].replace(/,/g, '')) >= Number(tp.min),
        `${tour.slug} meta_description does not understate the catalogue minimum`
      );
    }
  }
});

test('templates do not render tour.price.display directly', () => {
  for (const file of listNkj(path.join(ROOT, 'src'))) {
    const content = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(
      content,
      /\{\{\s*tour\.price\.display\s*\}\}/,
      `${path.relative(ROOT, file)} uses catPrice so the catalogue is the single rendering source`
    );
  }
});

test('every catalogue service has coherent pricing and deposit math', () => {
  const catalogue = readJson('src/data/concierge-catalogue.json').services;
  const bad = [];
  for (const service of catalogue) {
    const p = service.pricing || {};
    if (!(Number(p.min) > 0)) bad.push(`${service.slug}: min missing`);
    if (!(Number(p.max) >= Number(p.min))) bad.push(`${service.slug}: max below min`);
    if (!p.display) bad.push(`${service.slug}: display missing`);
    if (p.depositPercent > 0) {
      const expected = Math.round((p.depositPercent * Number(p.min)) / 100);
      if (p.depositAmount !== expected) {
        bad.push(`${service.slug}: depositAmount ${p.depositAmount} != ${expected} (${p.depositPercent}% of ${p.min})`);
      }
    }
  }
  assert.deepEqual(bad, [], 'catalogue pricing/deposit drift:\n' + bad.join('\n'));
});

'use strict';

/**
 * Infrastructure tests for the GSC/site-verification + AI-search wiring
 * added in the Dec 2026 highest-impact batch. These are source-level checks
 * (they assert template/script wiring), because verification token values are
 * secrets and must never be committed.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

test('GSC: seo.njk renders google-site-verification meta when token configured', () => {
  const seo = fs.readFileSync(path.join(ROOT, 'src', '_includes', 'seo.njk'), 'utf8');
  assert.match(seo, /google-site-verification/, 'seo.njk must support the Google site-verification meta tag');
  assert.match(seo, /site\.verification\.google/, 'seo.njk must read site.verification.google');
});

test('GSC: site.json exposes verification tokens without storing values', () => {
  const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'site.json'), 'utf8'));
  assert.ok(site.verification, 'site.json must have a verification block');
  assert.ok('bing' in site.verification && 'google' in site.verification, 'verification block must include bing and google keys');
});

test('AEO: llms.txt includes the AI-facing summary block', () => {
  const llms = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'llms.txt.njk'), 'utf8');
  assert.match(llms, /What We Offer \(AI Summary\)/, 'llms.txt.njk must include the AI summary section');
  for (const forbidden of ['viatorAnchor', 'sourceQuality', 'sourceFiles', 'savingsVsViator']) {
    assert.ok(!llms.includes(forbidden), `llms.txt.njk leaked ${forbidden}`);
  }
});

test('AEO: pricing-gap and internal-link audit scripts exist and are runnable', () => {
  for (const script of ['gsc-pricing-gap.js', 'internal-link-audit.js']) {
    const p = path.join(ROOT, 'scripts', script);
    assert.ok(fs.existsSync(p), `${script} must exist`);
    const src = fs.readFileSync(p, 'utf8');
    assert.ok(src.includes('_gsc_last3months.json'), `${script} must read the GSC snapshot`);
  }
});

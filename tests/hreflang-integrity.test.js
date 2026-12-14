'use strict';
/**
 * Gate: every hreflang alternate declared in dist/sitemap.xml must resolve to
 * a built page in dist/. Preconditions: `npm run build` has run.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://spiceandsail.com';

function pathForUrl(url) {
  const u = new URL(url);
  let p = decodeURIComponent(u.pathname).replace(/^\/+|\/+$/g, '');
  if (p === '') p = 'index';
  const candidate = path.join(DIST, p, 'index.html');
  if (fs.existsSync(candidate)) return candidate;
  const htmlCandidate = path.join(DIST, p + '.html');
  if (fs.existsSync(htmlCandidate)) return htmlCandidate;
  return null;
}

test('sitemap hreflang alternates resolve to built pages', () => {
  const sitemapPath = path.join(DIST, 'sitemap.xml');
  assert.ok(fs.existsSync(sitemapPath), 'dist/sitemap.xml missing — run `npm run build` first');
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const alternates = [];
  for (const m of xml.matchAll(/<xhtml:link[^>]*rel="alternate"[^>]*href="([^"]+)"[^>]*\/>/g)) {
    alternates.push(m[1]);
  }
  assert.ok(alternates.length > 0, 'no hreflang alternates found in sitemap');
  const missing = alternates.filter((u) => u.startsWith(SITE) && !pathForUrl(u));
  assert.deepStrictEqual(missing, [],
    `${missing.length} sitemap alternate(s) have no built page:\n  ` + missing.join('\n  '));

  // Reciprocity across sitemap <url> clusters
  const clusters = new Map();
  for (const m of xml.matchAll(/<url><loc>([^<]+)<\/loc>([\s\S]*?)<\/url>/g)) {
    const loc = m[1].trim();
    const map = new Map();
    for (const am of m[2].matchAll(/<xhtml:link\s+rel="alternate"\s+hreflang="([^"]+)"\s+href="([^"]+)"/g)) {
      map.set(am[1], am[2]);
    }
    if (map.size > 0) clusters.set(loc, map);
  }
  const missingReturn = [];
  for (const [src, map] of clusters.entries()) {
    for (const [lang, tgt] of map.entries()) {
      const tgtMap = clusters.get(tgt);
      if (!tgtMap || ![...tgtMap.values()].includes(src)) {
        missingReturn.push(`${src} (${lang}) -> ${tgt}`);
      }
    }
  }
  assert.deepStrictEqual(missingReturn, [],
    `${missingReturn.length} sitemap hreflang alternate(s) lack a reciprocal return tag:\n  ` + missingReturn.slice(0, 15).join('\n  '));
});

test('rendered HTML hreflang clusters are 100% reciprocal', () => {
  const htmlAlts = new Map();
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === 'index.html') {
        const rel = '/' + path.relative(DIST, path.dirname(full)).replace(/\\/g, '/');
        const url = SITE + (rel === '/.' || rel === '/' ? '/' : rel + '/');
        const html = fs.readFileSync(full, 'utf8');
        const alts = new Set();
        for (const m of html.matchAll(/<link\s+rel="alternate"\s+hreflang="[^"]+"\s+href="([^"]+)"/g)) {
          alts.add(m[1]);
        }
        if (alts.size > 0) htmlAlts.set(url, alts);
      }
    }
  }
  walk(DIST);
  assert.ok(htmlAlts.size > 0, 'no HTML pages with hreflang found');
  const missing = [];
  for (const [src, alts] of htmlAlts.entries()) {
    for (const tgt of alts) {
      const tgtAlts = htmlAlts.get(tgt);
      if (!tgtAlts || !tgtAlts.has(src)) missing.push(`${src} -> ${tgt}`);
    }
  }
  assert.deepStrictEqual(missing, [],
    `${missing.length} HTML hreflang link(s) lack a reciprocal return tag:\n  ` + missing.slice(0, 15).join('\n  '));
});

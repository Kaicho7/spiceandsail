'use strict';

/**
 * Submit key & updated URLs from dist/sitemap.xml to IndexNow (Bing, Yandex, Naver, Seznam).
 * Usage: node scripts/ping-indexnow.js
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'data', 'site.json'), 'utf8'));
const sitemapPath = path.join(ROOT, 'dist', 'sitemap.xml');

async function main() {
  if (!site.indexnow_key) {
    console.error('Missing indexnow_key in src/data/site.json');
    process.exit(1);
  }
  if (!fs.existsSync(sitemapPath)) {
    console.error('Missing dist/sitemap.xml — run npm run build first');
    process.exit(1);
  }

  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const urlList = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1].trim());
  const host = new URL(site.url).host;

  const payload = {
    host,
    key: site.indexnow_key,
    keyLocation: `${site.url}/${site.indexnow_key}.txt`,
    urlList: urlList.slice(0, 10000),
  };

  const resp = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  const body = await resp.text();
  console.log(`IndexNow status=${resp.status} submitted=${payload.urlList.length} body=${body.slice(0, 200)}`);
  if (!resp.ok && resp.status !== 202) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('ping-indexnow error:', err);
  process.exit(1);
});

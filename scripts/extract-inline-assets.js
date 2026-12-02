'use strict';

/*
 * Moves rendered executable inline scripts and style blocks into same-origin
 * assets. This allows script-src to reject inline JavaScript without changing
 * page behaviour or weakening the policy with unsafe-inline.
 */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'dist');
const jsDir = path.join(root, 'js', 'inline');
const cssDir = path.join(root, 'css', 'inline');
fs.mkdirSync(jsDir, { recursive: true });
fs.mkdirSync(cssDir, { recursive: true });

function hash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
}

function writeAsset(dir, extension, content) {
  const file = `${hash(content)}.${extension}`;
  const destination = path.join(dir, file);
  if (!fs.existsSync(destination)) fs.writeFileSync(destination, `${content}\n`);
  return file;
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(file);
    return entry.isFile() && entry.name.endsWith('.html') ? [file] : [];
  });
}

let scripts = 0;
let styles = 0;
for (const file of htmlFiles(root)) {
  let html = fs.readFileSync(file, 'utf8');
  html = html.replace(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi, (all, attrs, content) => {
    // JSON-LD is data, not executable JavaScript. Keep it inline for crawlers.
    if (/\btype\s*=\s*["']application\/ld\+json["']/i.test(attrs)) return all;
    const asset = writeAsset(jsDir, 'js', content);
    scripts += 1;
    return `<script src="/js/inline/${asset}" defer></script>`;
  });
  html = html.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (all, attrs, content) => {
    const asset = writeAsset(cssDir, 'css', content);
    styles += 1;
    return `<link rel="stylesheet" href="/css/inline/${asset}">`;
  });
  fs.writeFileSync(file, html);
}

console.log(`inline-assets: externalized ${scripts} executable scripts and ${styles} style blocks`);

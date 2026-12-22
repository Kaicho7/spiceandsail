#!/usr/bin/env node
/**
 * Render HTML documents to crisp A4 magazine PDFs using Playwright Chromium.
 * Usage: node scripts/render-pdfs-playwright.js <manifest.json>
 * manifest.json = [{ "html": "/abs/path/in.html", "pdf": "/abs/path/out.pdf", "footerLeft": "..." }]
 */
const fs = require('fs');
const path = require('path');

let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require('/tmp/opencode/pw/node_modules/playwright');
}

async function main() {
  const manifestPath = process.argv[2];
  if (!manifestPath) {
    console.error('Usage: node render-pdfs-playwright.js <manifest.json>');
    process.exit(1);
  }
  const jobs = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const browser = await playwright.chromium.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    for (const job of jobs) {
      fs.mkdirSync(path.dirname(job.pdf), { recursive: true });
      const fileUrl = 'file://' + path.resolve(job.html);
      await page.goto(fileUrl, { waitUntil: 'load', timeout: 60000 });
      await page.emulateMedia({ media: 'print' });
      await page.pdf({
        path: job.pdf,
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        displayHeaderFooter: false,
      });
      const stat = fs.statSync(job.pdf);
      console.log(`Rendered ${path.basename(job.pdf)} (${(stat.size / 1024).toFixed(1)} KB)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

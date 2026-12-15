#!/usr/bin/env node
/**
 * Fail the build if server-side template syntax leaks into rendered HTML.
 * This catches the class of bug where a Nunjucks expression or translation
 * variable is printed literally on a production page.
 */
const fs = require("fs");
const path = require("path");

const dist = path.join(__dirname, "..", "dist");
const offenders = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith(".html")) check(full);
  }
}

function check(file) {
  const text = fs.readFileSync(file, "utf8");
  const patterns = [/\{\{[^{}]*\}\}/g, /\{%[^{}]*%\}/g];
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const line = text.slice(0, match.index).split("\n").length;
      offenders.push(`${path.relative(dist, file)}:${line}: ${match[0]}`);
    }
  }
}

if (!fs.existsSync(dist)) {
  console.error("check-placeholders: dist/ not found. Run the Eleventy build first.");
  process.exit(1);
}

walk(dist);

if (offenders.length) {
  console.error(`check-placeholders: ${offenders.length} unresolved template expression(s) found:`);
  for (const item of offenders.slice(0, 50)) console.error("  " + item);
  if (offenders.length > 50) console.error(`  ... and ${offenders.length - 50} more`);
  process.exit(1);
}

console.log("check-placeholders: OK");

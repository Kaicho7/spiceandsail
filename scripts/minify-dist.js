'use strict';

/**
 * Minify built CSS and JS files in dist/ using esbuild.
 * Keeps public/ source files readable for editing and source-level tests while
 * cutting production CSS/JS payload sizes in dist/.
 */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const DIST = path.join(__dirname, '..', 'dist');

function walk(dir, exts) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (entry.isFile() && exts.includes(path.extname(entry.name))) out.push(full);
  }
  return out;
}

async function main() {
  const files = [
    ...walk(path.join(DIST, 'css'), ['.css']),
    ...walk(path.join(DIST, 'js'), ['.js']),
  ];

  let beforeBytes = 0;
  let afterBytes = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file, 'utf8');
    const ext = path.extname(file).slice(1);
    beforeBytes += Buffer.byteLength(raw, 'utf8');
    const res = await esbuild.transform(raw, {
      loader: ext,
      minify: true,
      target: ext === 'js' ? 'es2020' : undefined,
      legalComments: 'none',
    });
    fs.writeFileSync(file, res.code);
    afterBytes += Buffer.byteLength(res.code, 'utf8');
  }

  const savedKb = ((beforeBytes - afterBytes) / 1024).toFixed(1);
  console.log(`minify-dist: minified ${files.length} CSS/JS assets (${(beforeBytes / 1024).toFixed(1)} KB -> ${(afterBytes / 1024).toFixed(1)} KB, saved ${savedKb} KB)`);
}

main().catch((err) => {
  console.error('minify-dist failed:', err);
  process.exit(1);
});

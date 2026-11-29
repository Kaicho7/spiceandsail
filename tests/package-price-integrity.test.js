'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const packages = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packages.json'), 'utf8'));

test('pkg-04: display price matches the authoritative price bounds', () => {
  const pkg = packages.find((entry) => entry.id === 'PKG-04');
  assert.ok(pkg, 'PKG-04 must exist');
  assert.strictEqual(pkg.price_display, pkg.price.display, 'stale display price must not underquote the VIP package');
  assert.strictEqual(pkg.price_display, '$1,450–$1,950');
});

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

test('hygiene: local artifacts are absent from the worktree', () => {
  const root = path.join(__dirname, '..');
  const forbidden = [
    'BUILD_TOKEN',
    'Run',
    'In a separate terminal window, test if port 20128 responds',
    'booking.zip',
    'handoff-source.zip',
  ];
  for (const f of forbidden) {
    assert.strictEqual(fs.existsSync(path.join(root, f)), false, `${f} should not exist`);
  }
  assert.strictEqual(fs.existsSync(path.join(root, '.netlify')), false, '.netlify/ should not exist');
});

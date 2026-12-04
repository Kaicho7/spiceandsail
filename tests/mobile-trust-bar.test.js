'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

test('mobile trust bar is a compact 36px single-line ticker and skip-link is hidden until focus', () => {
  const css = fs.readFileSync(path.join(ROOT, 'public', 'css', 'eco-swahili.css'), 'utf8');
  assert.ok(css.includes('.skip-link{position:absolute;left:-9999px'), '.skip-link must be hidden off-screen until focused');
  assert.ok(css.includes('.skip-link:focus{'), '.skip-link:focus must reveal skip link on keyboard focus');
  assert.ok(css.includes('height: 36px;'), 'trust bar must stay compact at 36px');
  assert.ok(css.includes('bottom: calc(64px + env(safe-area-inset-bottom, 0px));'), 'trust bar must clear mobile-contact-bar');
  assert.ok(css.includes('.sns-trust-bar__cta {\n  display: none;\n}'), 'duplicate CTA row must remain hidden on mobile');
  assert.ok(css.includes('body.sns-trust-bar-open .sns3-launcher'), 'chat launcher must shift above visible trust bar');

  const js = fs.readFileSync(path.join(ROOT, 'public', 'js', 'sns-trust-bar.js'), 'utf8');
  new vm.Script(js, { filename: 'public/js/sns-trust-bar.js' });
  assert.ok(js.includes('.tour-mobile-sticky-cta'), 'trust bar must defer to tour sticky CTA');
  assert.ok(js.includes('snsTrustClose'), 'trust bar must support dismiss button');

  const homeHtml = fs.readFileSync(path.join(ROOT, 'dist', 'index.html'), 'utf8');
  assert.ok(homeHtml.includes('id="snsTrustClose"'), 'built HTML must include dismiss button');
  assert.ok(homeHtml.includes('sns-trust-badge__text'), 'built HTML must include single-line badge text spans');
  assert.match(homeHtml, /\/js\/sns-trust-bar\.js\?v=[a-z0-9]+/i, 'trust-bar script must be cache-busted');
});

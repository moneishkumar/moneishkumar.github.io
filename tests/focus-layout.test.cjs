'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../focus/index.html'), 'utf8');
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
function rules(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(escaped + '\\{([^}]+)\\}'));
  assert(match, 'Missing rule: ' + selector);
  return match[1];
}
assert.match(rules('.conversation-grid'), /align-items:center/);
assert.match(rules('.conversation-grid'), /flex-direction:column/);
assert.match(rules('.conversation-grid>.reveal:last-child'), /margin-inline:auto/);
assert.match(rules('.conversation-grid>.reveal:last-child'), /max-width:560px/);
assert.match(rules('.conversation-grid>.reveal:last-child'), /width:100%/);
assert.match(rules('.hero-grid'), /margin:auto/);
assert.match(rules('.hero-grid'), /max-width:770px/);
assert.match(rules('.video-shell'), /margin-inline:auto/);
assert.match(rules('.video-shell'), /max-width:100%/);
assert.match(rules('.video-shell video'), /width:100%/);
assert.match(rules('.conversation-grid video'), /aspect-ratio:1\/1/);
assert.equal((html.match(/<button\b[^>]*\bdata-conversation="[123]"/g) || []).length, 3);
console.log('FOCUS video centering CSS rules and all three video selectors pass.');
console.log('This is a structural CSS regression check, not rendered-browser evidence.');

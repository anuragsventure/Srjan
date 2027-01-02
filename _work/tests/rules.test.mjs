// The small pure rules: text safety, link names and the room filters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { esc, isEmail, norm, safeUrl, slugOf } from '../../js/app/text.js';
import { eraOf, regionOf, typeOf } from '../../js/app/filters.js';

test('text from people cannot become page code', () => { assert.equal(esc(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;'); assert.equal(esc(null), ''); assert.equal(esc(0), '0'); });
test('only web addresses become links', () => {
  for (const u of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example', 'hello', '']) assert.equal(safeUrl(u), '', u);
  assert.equal(safeUrl('https://a.example/x'), 'https://a.example/x'); assert.equal(safeUrl('a.example/x'), 'https://a.example/x');
});
test('link names', () => { assert.equal(slugOf('Café & Bar: A Study'), 'cafe-and-bar-a-study'); assert.equal(norm('Édouard'), 'edouard'); });
test('email check', () => { for (const x of ['a@b.co', 'a.b+c@d.example']) assert.ok(isEmail(x)); for (const x of ['', 'a', 'a@b', 'a b@c.d', '@b.co']) assert.ok(!isEmail(x), x); });
test('filters', () => { assert.equal(eraOf({ yr: 1499 }), 'Before 1500'); assert.equal(eraOf({ yr: 1900 }), '1900 onward'); assert.equal(regionOf({ loc: 'Jaipur', t: 'Hawa Mahal' }), 'India'); assert.equal(typeOf({ t: 'Sun Temple' }), 'Temples and Sacred Places'); });

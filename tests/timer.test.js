import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dragFraction, slideFromAddress } from '../extension/timer.js';

test('reads slide id from hash and query string', () => {
  assert.equal(slideFromAddress('', '#slide=id.g1'), 'id.g1');
  assert.equal(slideFromAddress('', '#foo=1&slide=id.g2&bar=3'), 'id.g2');
  assert.equal(slideFromAddress('?slide=id.p1', '#slide=id.g2'), 'id.g2');
  assert.equal(slideFromAddress('?slide=id.p2', ''), 'id.p2');
  assert.equal(slideFromAddress('?slide=id.p2', '#section'), 'id.p2');
  assert.equal(slideFromAddress('', ''), null);
});

test('drag fraction clamps inside free space and guards non-positive space', () => {
  assert.equal(dragFraction(250, 1000), 0.25);
  assert.equal(dragFraction(-50, 1000), 0);
  assert.equal(dragFraction(1500, 1000), 1);
  assert.equal(dragFraction(0, 0), 0);
  assert.equal(dragFraction(40, 0), 0);
  assert.equal(dragFraction(-20, -100), 0);
});

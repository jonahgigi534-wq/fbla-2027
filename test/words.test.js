/**
 * Tests for writing counts into sentences, so the site never says "1 items".
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countOf } from '../src/js/domain/words.js';

test('one of a thing takes the singular', () => {
  assert.equal(countOf(1, 'item'), '1 item');
});

test('none and many take the plural', () => {
  assert.equal(countOf(0, 'item'), '0 items');
  assert.equal(countOf(12, 'row'), '12 rows');
});

test('a plural that is not just an added s can be given', () => {
  assert.equal(countOf(1, 'item is', 'items are'), '1 item is');
  assert.equal(countOf(4, 'item is', 'items are'), '4 items are');
});

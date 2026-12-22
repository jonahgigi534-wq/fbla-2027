/**
 * Tests for counts in sentences, so the site never says "1 items", and for typo matching.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countOf, isWithinOneEdit } from '../src/js/domain/words.js';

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

test('treats a one letter difference as the same word', () => {
  assert.equal(isWithinOneEdit('vegetarian', 'vegitarian'), true);
  assert.equal(isWithinOneEdit('discount', 'discounts'), true);
  assert.equal(isWithinOneEdit('order', 'oder'), true);
});

test('treats two swapped letters as one typo', () => {
  assert.equal(isWithinOneEdit('bayou', 'bayuo'), true);
  assert.equal(isWithinOneEdit('bayou', 'abyuo'), false);
});

test('does not treat genuinely different words as the same', () => {
  assert.equal(isWithinOneEdit('vegetarian', 'vegan'), false);
  assert.equal(isWithinOneEdit('pickup', 'delivery'), false);
});

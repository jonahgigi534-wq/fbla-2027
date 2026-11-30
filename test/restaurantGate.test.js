/**
 * Tests for when a customer is asked to pick a restaurant first.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { needsRestaurantFirst } from '../src/js/app/restaurantGate.js';

const NOT_CHOSEN = { hasChosenLocation: false };
const CHOSEN = { hasChosenLocation: true };

test('the menu, an item, the cart, and checkout wait for a restaurant', () => {
  for (const screen of ['menu', 'menu-category', 'item', 'cart', 'checkout']) {
    assert.equal(needsRestaurantFirst(screen, NOT_CHOSEN), true, screen);
  }
});

test('once a restaurant is picked nothing waits', () => {
  for (const screen of ['menu', 'menu-category', 'item', 'cart', 'checkout']) {
    assert.equal(needsRestaurantFirst(screen, CHOSEN), false, screen);
  }
});

test('screens that do not depend on the restaurant never wait', () => {
  for (const screen of ['home', 'locations', 'help', 'orders', 'manager-queue']) {
    assert.equal(needsRestaurantFirst(screen, NOT_CHOSEN), false, screen);
  }
});

test('saved state from before the choice existed counts as not chosen', () => {
  assert.equal(needsRestaurantFirst('menu', {}), true);
});

/**
 * Tests for what the header decides: which link marks the current page, what it says
 * about the restaurant, and how it reads the bag out loud.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  NAV_LINKS,
  bagLabel,
  headerRestaurant,
  isCurrentLink,
} from '../src/js/ui/components/siteHeader.js';

/**
 * Finds a header link by its label.
 *
 * @param {string} label The link's text.
 * @returns {object} The link.
 */
function linkNamed(label) {
  return NAV_LINKS.find((link) => link.label === label);
}

test('the staff side is reached through Sign in, not a link of its own', () => {
  assert.equal(
    NAV_LINKS.some((link) => link.path.startsWith('/manager')),
    false
  );
});

test('an item page still marks Menu as the current page', () => {
  assert.equal(isCurrentLink(linkNamed('Menu'), '/item/apple-pie-slice'), true);
  assert.equal(isCurrentLink(linkNamed('Menu'), '/menu/pies'), true);
  assert.equal(isCurrentLink(linkNamed('Help'), '/item/apple-pie-slice'), false);
});

test('one order and the spending page both belong to My orders', () => {
  assert.equal(isCurrentLink(linkNamed('My orders'), '/order/1042'), true);
  assert.equal(isCurrentLink(linkNamed('My orders'), '/spending'), true);
  assert.equal(isCurrentLink(linkNamed('Order now'), '/orders'), false);
});

test('the restaurant shows only once the customer has picked one', () => {
  assert.equal(headerRestaurant({ locationId: 'katy', hasChosenLocation: false }), null);
  assert.deepEqual(headerRestaurant({ locationId: 'katy', hasChosenLocation: true }), {
    name: 'Katy',
    phone: '(281) 717-8400',
  });
});

test('an unknown restaurant id shows nothing rather than breaking the header', () => {
  assert.equal(headerRestaurant({ locationId: 'nowhere', hasChosenLocation: true }), null);
});

test('the bag is read out with the right word for one item', () => {
  assert.equal(bagLabel(0), 'Your order is empty');
  assert.equal(bagLabel(1), 'Your order, 1 item');
  assert.equal(bagLabel(4), 'Your order, 4 items');
});

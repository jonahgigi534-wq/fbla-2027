/**
 * Tests for what a customer can do to an order after placing it.
 *
 * Node has no localStorage, so the store falls back to memory, which is all these need.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getState, update } from '../src/js/app/store.js';
import { changeOrderLine, reorder } from '../src/js/app/orderActions.js';
import { ALL_ITEMS } from '../src/js/data/menu.js';
import { createLine } from '../src/js/domain/cart.js';
import { calculateOrderTotals } from '../src/js/domain/pricing.js';
import { ORDER_STATUSES } from '../src/js/domain/orders.js';

/** Items on the shelf right now that need no notice. */
const onTheShelf = ALL_ITEMS.filter((item) => item.stock >= 5 && item.leadTimeHours === 0);

/**
 * Builds an order the kitchen has not started yet.
 *
 * @param {number} orderNumber Its number.
 * @param {object[]} lines Its lines.
 * @param {object} [options] How it was placed.
 * @param {string} [options.orderTypeId] 'pickup', 'delivery', or 'dine-in'.
 * @param {number} [options.tipBasisPoints] The tip chosen at checkout.
 * @returns {object} The order.
 */
function receivedOrder(orderNumber, lines, { orderTypeId = 'pickup', tipBasisPoints = 0 } = {}) {
  return {
    orderNumber,
    placedAt: new Date().toISOString(),
    locationId: getState().locationId,
    orderTypeId,
    status: ORDER_STATUSES[0],
    lines,
    promoCode: null,
    totals: calculateOrderTotals(lines, { orderTypeId, tipBasisPoints }),
  };
}

/**
 * Saves an order at the top of the list.
 *
 * @param {object} order The order to save.
 * @returns {void}
 */
function saveOrder(order) {
  update((current) => ({ orders: [order, ...current.orders] }));
}

/**
 * Finds a saved order by its number.
 *
 * @param {number} orderNumber The order to find.
 * @returns {object|undefined} The order as it is saved now.
 */
function savedOrder(orderNumber) {
  return getState().orders.find((order) => order.orderNumber === orderNumber);
}

test("ordering again adds to the cart at today's price and skips what has sold out", () => {
  const [kept, repeated, soldOut] = onTheShelf;
  const oldPriceLine = { ...createLine(repeated, 1), priceCents: 1 };
  saveOrder(receivedOrder(900001, [oldPriceLine, createLine(soldOut, 1)]));
  update(() => ({ cart: [createLine(kept, 1)], stockOverrides: { [soldOut.id]: 0 } }));

  const result = reorder(900001);

  const { cart } = getState();
  assert.equal(result.ok, true);
  assert.match(result.message, /1 item from that order is sold out/);
  assert.ok(
    cart.some((line) => line.itemId === kept.id),
    'the cart keeps what was in it'
  );
  assert.equal(cart.find((line) => line.itemId === repeated.id).priceCents, repeated.priceCents);
  assert.ok(!cart.some((line) => line.itemId === soldOut.id));
});

test('changing an order keeps the tip it was placed with', () => {
  const order = receivedOrder(900002, [createLine(onTheShelf[0], 2)], { tipBasisPoints: 1800 });
  saveOrder(order);

  const result = changeOrderLine(900002, order.lines[0].lineId, 1);

  assert.equal(result.ok, true);
  assert.equal(savedOrder(900002).totals.tip, order.totals.tip);
});

test('a delivery order cannot be changed to below the delivery minimum', () => {
  const item = onTheShelf.find(
    (candidate) => candidate.priceCents >= 800 && candidate.priceCents < 1500
  );
  const order = receivedOrder(900003, [createLine(item, 2)], { orderTypeId: 'delivery' });
  saveOrder(order);

  const result = changeOrderLine(900003, order.lines[0].lineId, 1);

  assert.equal(result.ok, false);
  assert.match(result.message, /delivery minimum/);
  assert.equal(savedOrder(900003).lines[0].quantity, 2);
});

test('ordering again adds what is left of an item that is running low, and says so', () => {
  const item = onTheShelf[3];
  saveOrder(receivedOrder(900009, [createLine(item, 3)]));
  update(() => ({ cart: [], stockOverrides: { [item.id]: 2 } }));

  const result = reorder(900009);

  assert.equal(result.ok, true);
  assert.equal(getState().cart.find((line) => line.itemId === item.id).quantity, 2);
  assert.match(result.message, /running low, so 2 went in, not 3/);
  assert.doesNotMatch(result.message, /sold out/);
});

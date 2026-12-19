/**
 * Tests for the generated order history.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSeedOrders } from '../src/js/data/seedOrders.js';
import { CANCELED, ORDER_STATUSES } from '../src/js/domain/orders.js';
import { localDateKey } from '../src/js/domain/localDates.js';
import { MINIMUM_PREP_MINUTES, formatSlot } from '../src/js/domain/slots.js';
import { checkDeliveryMinimum } from '../src/js/domain/orderRules.js';

const orders = generateSeedOrders(new Date('2026-11-01T12:00:00'));

test('a newer sample order always has a higher number', () => {
  // The history is newest first, so the numbers should only ever go down.
  for (let index = 1; index < orders.length; index += 1) {
    const newer = orders[index - 1].orderNumber;
    const older = orders[index].orderNumber;
    assert.ok(older < newer, `order ${older} is listed after order ${newer}`);
  }
});

test("a sample order's slot is on the day it was placed, by the local clock", () => {
  // An evening order in Houston is already tomorrow in UTC. Keyed by the UTC date, it
  // would fill a slot on the wrong day and show today's slots as partly booked.
  assert.ok(orders.every((order) => order.slotKey.startsWith(localDateKey(order.placedAt))));
});

test('every sample order has a status the rest of the program knows', () => {
  const known = [...ORDER_STATUSES, CANCELED];
  assert.ok(orders.every((order) => known.includes(order.status)));
});

test('the history includes some canceled orders', () => {
  assert.ok(orders.some((order) => order.status === CANCELED));
});

test('a sample order is ready at the first slot after the prep time', () => {
  for (const order of orders) {
    const placed = new Date(order.placedAt);
    const placedMinute = placed.getHours() * 60 + placed.getMinutes();
    const readyMinute = Number(order.slotKey.split(':')[1]);
    const wait = readyMinute - placedMinute;
    assert.ok(
      wait >= MINIMUM_PREP_MINUTES && wait < MINIMUM_PREP_MINUTES + 15,
      `order ${order.orderNumber}`
    );
    assert.equal(order.slotLabel, formatSlot(readyMinute));
  }
});

test('every sample delivery order would have passed checkout', () => {
  const deliveries = orders.filter((order) => order.orderTypeId === 'delivery');
  assert.ok(deliveries.length > 0);
  for (const order of deliveries) {
    assert.equal(checkDeliveryMinimum(order.totals.goods, 'delivery').valid, true);
  }
});

/**
 * Tests for semantic order rules.
 *
 * Every one of these takes the moment to test as an argument, which is what makes
 * "is that card expired on this date" a test rather than something that only fails
 * once the calendar catches up.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSlots } from '../src/js/domain/slots.js';
import {
  checkBudgetCap,
  checkCardExpiration,
  checkCartStock,
  checkDateRange,
  checkDeliveryMinimum,
  checkDeliveryZip,
  checkSlot,
  checkSpendingLimit,
} from '../src/js/domain/orderRules.js';

const kirby = {
  id: 'kirby',
  name: 'Kirby',
  hoursLabel: 'Monday to Sunday, 7:00 AM to midnight',
  deliveryZips: ['77005', '77098'],
  hours: Array.from({ length: 7 }, () => ({ openMinute: 420, closeMinute: 1440 })),
};

const tuesdayEvening = new Date(2026, 8, 8, 18, 0);

test('accepts a ZIP the restaurant delivers to', () => {
  assert.equal(checkDeliveryZip('77098', kirby).valid, true);
});

test('refuses a ZIP outside the area and offers pickup instead', () => {
  const result = checkDeliveryZip('90210', kirby);
  assert.equal(result.valid, false);
  assert.match(result.message, /does not deliver to 90210/);
  assert.match(result.message, /pickup/);
});

test('the delivery minimum applies only to delivery', () => {
  assert.equal(checkDeliveryMinimum(500, 'pickup').valid, true);
  assert.equal(checkDeliveryMinimum(500, 'dine-in').valid, true);
  assert.equal(checkDeliveryMinimum(500, 'delivery').valid, false);
});

test('says how much more is needed to reach the delivery minimum', () => {
  const result = checkDeliveryMinimum(900, 'delivery');
  assert.match(result.message, /Add \$6\.00 more/);
});

test('a card is good through the end of its stated month', () => {
  const endOfApril = new Date(2029, 3, 30);
  assert.equal(checkCardExpiration('04/29', endOfApril).valid, true);
});

test('a card expired last month is refused', () => {
  assert.equal(checkCardExpiration('01/25', tuesdayEvening).valid, false);
  assert.equal(checkCardExpiration('08/26', new Date(2026, 8, 1)).valid, false);
});

test('a future card passes', () => {
  assert.equal(checkCardExpiration('04/29', tuesdayEvening).valid, true);
});

test('a missing time is refused before anything else', () => {
  assert.equal(checkSlot({ slot: null, location: kirby, now: tuesdayEvening }).valid, false);
});

test('a time in the past is refused', () => {
  const slot = { minute: 600, dayOffset: 0, key: 'k' };
  const result = checkSlot({ slot, location: kirby, now: tuesdayEvening });
  assert.equal(result.valid, false);
  assert.match(result.message, /already passed/);
});

test('a time inside the prep window explains why', () => {
  const slot = { minute: 18 * 60 + 10, dayOffset: 0, key: 'k' };
  const result = checkSlot({ slot, location: kirby, now: tuesdayEvening });
  assert.equal(result.valid, false);
  assert.match(result.message, /kitchen needs time/);
});

test('a catering order cannot be ready before its notice period', () => {
  const slot = { minute: 20 * 60, dayOffset: 0, key: 'k' };
  const result = checkSlot({ slot, location: kirby, now: tuesdayEvening, leadTimeHours: 48 });
  assert.equal(result.valid, false);
  assert.match(result.message, /48 hours' notice/);
});

test('a time outside opening hours names the hours', () => {
  const slot = { minute: 5 * 60, dayOffset: 1, key: 'k' };
  const result = checkSlot({ slot, location: kirby, now: tuesdayEvening });
  assert.equal(result.valid, false);
  assert.match(result.message, /closed at that time/);
});

test('a full slot is refused even though it is otherwise fine', () => {
  const slot = { minute: 20 * 60, dayOffset: 0, key: 'full-slot' };
  const orders = Array.from({ length: 4 }, () => ({
    locationId: 'kirby',
    slotKey: 'full-slot',
    status: 'Received',
  }));
  const result = checkSlot({ slot, location: kirby, now: tuesdayEvening, orders });
  assert.equal(result.valid, false);
  assert.match(result.message, /just filled up/);
});

test('a canceled order does not hold its slot', () => {
  const slot = { minute: 20 * 60, dayOffset: 0, key: 'slot' };
  const orders = Array.from({ length: 4 }, () => ({
    locationId: 'kirby',
    slotKey: 'slot',
    status: 'Canceled',
  }));
  assert.equal(checkSlot({ slot, location: kirby, now: tuesdayEvening, orders }).valid, true);
});

test('clearing a budget cap is always allowed', () => {
  assert.equal(checkBudgetCap(null, 5000).valid, true);
});

test('a cap below the current cart is refused rather than instantly broken', () => {
  const result = checkBudgetCap(1000, 2685);
  assert.equal(result.valid, false);
  assert.match(result.message, /\$26\.85/);
});

test('a cap of zero or less is refused', () => {
  assert.equal(checkBudgetCap(0, 100).valid, false);
  assert.equal(checkBudgetCap(-500, 100).valid, false);
});

test('a backwards date range says to swap them', () => {
  const result = checkDateRange('2026-06-30', '2026-06-01');
  assert.equal(result.valid, false);
  assert.match(result.message, /Swap them/);
});

test('a range of a single day is fine', () => {
  assert.equal(checkDateRange('2026-06-01', '2026-06-01').valid, true);
});

test('a missing date is refused', () => {
  assert.equal(checkDateRange('', '2026-06-01').valid, false);
});

/** A small menu for the stock checks: three slices on the shelf, one whole pie. */
const SHELF = {
  slice: { id: 'slice', name: 'Apple Pie Slice', stock: 3 },
  whole: { id: 'whole', name: 'Apple Pie Whole', stock: 1 },
};
const onShelf = (itemId) => SHELF[itemId];

test('an order that only takes what is on the shelf passes', () => {
  const lines = [
    { itemId: 'slice', quantity: 3 },
    { itemId: 'whole', quantity: 1 },
  ];
  assert.equal(checkCartStock(lines, onShelf, {}).valid, true);
});

test('a dish staff marked sold out after it went in the cart stops the order', () => {
  const result = checkCartStock([{ itemId: 'slice', quantity: 1 }], onShelf, { slice: 0 });
  assert.equal(result.valid, false);
  assert.match(result.message, /Apple Pie Slice just sold out/);
});

test('two lines of the same dish are counted together against the stock', () => {
  const lines = [
    { itemId: 'slice', quantity: 2 },
    { itemId: 'slice', quantity: 2 },
  ];
  const result = checkCartStock(lines, onShelf, {});
  assert.equal(result.valid, false);
  assert.match(result.message, /Only 3 of the Apple Pie Slice/);
});

test('a tip that takes the order over the limit is stopped, with the amount over', () => {
  const result = checkSpendingLimit(4210, 4000);
  assert.equal(result.valid, false);
  assert.match(result.message, /\$2\.10 over your \$40\.00 spending limit/);
});

test('an order at the limit, or with no limit set, goes through', () => {
  assert.equal(checkSpendingLimit(4000, 4000).valid, true);
  assert.equal(checkSpendingLimit(999999, null).valid, true);
});

test('a time picked before the page sat open is no longer offered later', () => {
  const pickedAtSix = buildSlots({ location: kirby, now: tuesdayEvening })[0];
  const anHourLater = new Date(2026, 8, 8, 19, 0);
  const pastMidnight = new Date(2026, 8, 9, 0, 10);

  for (const now of [anHourLater, pastMidnight]) {
    const offeredNow = buildSlots({ location: kirby, now });
    const slot = offeredNow.find((candidate) => candidate.key === pickedAtSix.key);
    const result = checkSlot({ slot, location: kirby, now });
    assert.equal(result.valid, false);
    assert.match(result.message, /choose a time that is still open/);
  }
});

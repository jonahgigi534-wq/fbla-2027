/**
 * Tests for the customer spending cap.
 *
 * The removal advice is the part worth protecting. A plain most-expensive-first rule
 * tells someone two dollars over to drop the twenty dollar steak, which is useless
 * advice, so the tests pin the cheapest-that-covers behavior.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_STATUS, evaluateBudget, suggestRemovals } from '../src/js/domain/budget.js';
import { calculateOrderTotals } from '../src/js/domain/pricing.js';

const lines = [
  { name: 'Ribeye Dinner', priceCents: 2095, quantity: 1 },
  { name: 'Bayou Goo', priceCents: 495, quantity: 2 },
  { name: 'Coffee', priceCents: 295, quantity: 1 },
];

test('no cap means never over', () => {
  const verdict = evaluateBudget(9999999, null);
  assert.equal(verdict.status, BUDGET_STATUS.under);
  assert.equal(verdict.capCents, null);
});

test('comfortably inside the cap reads as under', () => {
  assert.equal(evaluateBudget(2000, 5000).status, BUDGET_STATUS.under);
});

test('past 85 percent of the cap reads as close', () => {
  assert.equal(evaluateBudget(4400, 5000).status, BUDGET_STATUS.close);
});

test('exactly on the cap is still allowed', () => {
  const verdict = evaluateBudget(5000, 5000);
  assert.notEqual(verdict.status, BUDGET_STATUS.over);
  assert.equal(verdict.remainingCents, 0);
});

test('a penny over is over', () => {
  const verdict = evaluateBudget(5001, 5000);
  assert.equal(verdict.status, BUDGET_STATUS.over);
  assert.equal(verdict.overByCents, 1);
});

test('remaining never goes negative', () => {
  assert.equal(evaluateBudget(6200, 5000).remainingCents, 0);
});

/**
 * Adds up lines with no tax or fees, so the gap in each test is exactly the one named.
 *
 * @param {object[]} cartLines The lines to add up.
 * @returns {number} Their value, in cents.
 */
function plainTotal(cartLines) {
  return cartLines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
}

/**
 * Names what the cart would suggest removing when it is a given amount over its cap.
 *
 * @param {number} overByCents How far over the cap the lines above are.
 * @returns {string[]} The names of the lines suggested.
 */
function namesWhenOverBy(overByCents) {
  const cap = plainTotal(lines) - overByCents;
  return suggestRemovals(lines, cap, plainTotal).map((line) => line.name);
}

test('an order inside the cap, or with no cap, needs no removals', () => {
  assert.deepEqual(suggestRemovals(lines, null, plainTotal), []);
  assert.deepEqual(suggestRemovals(lines, plainTotal(lines), plainTotal), []);
});

test('suggests the cheapest line that closes a small gap', () => {
  assert.deepEqual(namesWhenOverBy(200), ['Coffee']);
});

test('steps up to the next line when the cheapest is not enough', () => {
  assert.deepEqual(namesWhenOverBy(400), ['Bayou Goo']);
});

test('picks one big line over several small ones when it fits', () => {
  assert.deepEqual(namesWhenOverBy(1200), ['Ribeye Dinner']);
});

test('combines lines when no single one covers the gap', () => {
  assert.deepEqual(namesWhenOverBy(2500), ['Ribeye Dinner', 'Bayou Goo']);
});

test('counts a line by its quantity, not its unit price', () => {
  // Bayou Goo is $4.95 each but $9.90 on the line, so it covers a $6 gap.
  assert.deepEqual(namesWhenOverBy(600), ['Bayou Goo']);
});

test('never suggests emptying the cart', () => {
  assert.deepEqual(namesWhenOverBy(3300), []);
});

test('never suggests a removal that brings back the delivery fee', () => {
  const delivery = [
    { name: 'Whole pie', priceCents: 3400, quantity: 1 },
    { name: 'Coffee', priceCents: 295, quantity: 1 },
  ];
  const totalFor = (cartLines) =>
    calculateOrderTotals(cartLines, { orderTypeId: 'delivery' }).total;
  const cap = totalFor(delivery) - 100;
  // Dropping the coffee covers the dollar on its own, but it takes the order under
  // the free delivery line, and the fee that comes back costs more than it saved.
  assert.ok(totalFor([delivery[0]]) > cap);
  assert.deepEqual(
    suggestRemovals(delivery, cap, totalFor).map((line) => line.name),
    ['Whole pie']
  );
});

test('never suggests a removal that costs a promo its minimum spend', () => {
  const promo = { code: 'TEST15', kind: 'percent', basisPoints: 1500, minimumSpendCents: 3000 };
  const order = [
    { name: 'Family meal', priceCents: 2900, quantity: 1 },
    { name: 'Coffee', priceCents: 295, quantity: 1 },
  ];
  const totalFor = (cartLines) => calculateOrderTotals(cartLines, { promo }).total;
  const cap = totalFor(order) - 100;
  // Without the coffee the order is under $30, so the 15 percent comes off too.
  assert.ok(totalFor([order[0]]) > cap);
  assert.deepEqual(
    suggestRemovals(order, cap, totalFor).map((line) => line.name),
    ['Family meal']
  );
});

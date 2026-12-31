/**
 * Tests for the busiest days and hours, what moved, and the dates read from a question.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readDates } from '../src/js/domain/reportDates.js';
import {
  endsOf,
  hourPattern,
  mainCause,
  movesSince,
  totalsOf,
  weekdayPattern,
  wholeDaysOnly,
} from '../src/js/domain/reportPatterns.js';

/**
 * Builds an order placed at a local time in November 2026, which starts on a Sunday.
 *
 * @param {number} number Order number.
 * @param {number} day The day of the month.
 * @param {number} hour The hour.
 * @param {object} [more] Anything else to set.
 * @returns {object} An order shaped like a real one.
 */
function placed(number, day, hour, { total = 1000, locationId = 'kirby', itemId = 'pie' } = {}) {
  return {
    orderNumber: number,
    placedAt: new Date(2026, 10, day, hour, 15).toISOString(),
    locationId,
    orderTypeId: 'pickup',
    status: 'Complete',
    lines: [{ itemId, categoryId: 'pies', priceCents: 500, quantity: 2 }],
    totals: { total },
  };
}

const options = { startDate: '2026-11-08', endDate: '2026-11-16', metric: 'orders' };

test('a weekday is averaged over how many of them the range holds', () => {
  // Two Sundays (8 and 15) with three orders between them, and one Tuesday with two.
  const orders = [
    placed(1, 8, 9),
    placed(2, 15, 9),
    placed(3, 15, 10),
    placed(4, 10, 9),
    placed(5, 10, 9),
  ];
  const pattern = weekdayPattern(orders, options, '2026-11-20');
  assert.equal(pattern[0].value, 1.5);
  assert.equal(pattern[2].value, 2);
  assert.equal(endsOf(pattern).high.label, 'Tuesday');
});

test('today is left out of a longer range but not out of a report on today', () => {
  assert.equal(wholeDaysOnly(options, '2026-11-16').endDate, '2026-11-15');
  const today = { ...options, startDate: '2026-11-16' };
  assert.equal(wholeDaysOnly(today, '2026-11-16').endDate, '2026-11-16');
});

test('quiet hours between busy ones are kept as zero', () => {
  const pattern = hourPattern([placed(1, 9, 9), placed(2, 9, 12)], options, '2026-11-20');
  assert.deepEqual(
    pattern.map((entry) => entry.label),
    ['9 am', '10 am', '11 am', '12 pm']
  );
  assert.equal(pattern[1].value, 0);
});

test('a pattern with no sales has no busiest day', () => {
  assert.equal(endsOf(weekdayPattern([], options, '2026-11-20')), null);
  assert.deepEqual(hourPattern([], options, '2026-11-20'), []);
});

test('something that stopped selling still shows as a fall', () => {
  const orders = [
    placed(1, 1, 9),
    placed(2, 9, 9),
    placed(3, 2, 9, { locationId: 'katy', total: 2500 }),
  ];
  const range = { startDate: '2026-11-08', endDate: '2026-11-14' };
  const moves = movesSince(orders, { ...range, metric: 'revenue', groupBy: 'location' });
  assert.deepEqual(moves[moves.length - 1], {
    key: 'katy',
    now: 0,
    before: 2500,
    difference: -2500,
  });
});

test('a change in revenue is put down to orders, their size, or both', () => {
  const before = { orders: 100, averageOrder: 1000 };
  assert.equal(mainCause({ orders: 80, averageOrder: 1000 }, before), 'orders');
  assert.equal(mainCause({ orders: 100, averageOrder: 800 }, before), 'averageOrder');
  assert.equal(mainCause({ orders: 90, averageOrder: 900 }, before), 'both');
  assert.equal(mainCause({ orders: 0, averageOrder: 0 }, before), null);
});

test('totals for one dish count its lines only', () => {
  const orders = [placed(1, 9, 9), placed(2, 9, 9, { itemId: 'coffee' })];
  const totals = totalsOf(orders, options, (line) => line.itemId === 'pie');
  assert.deepEqual(totals, { revenue: 1000, units: 2, orders: 1, averageOrder: 1000 });
});

/** Questions with the dates they mean, asked on Monday, November 30, 2026. */
const DATES = [
  ['how did we do today', '2026-11-30', '2026-11-30'],
  ['sales yesterday', '2026-11-29', '2026-11-29'],
  ['last week', '2026-11-22', '2026-11-28'],
  ['this week', '2026-11-29', '2026-11-30'],
  ['last month', '2026-10-01', '2026-10-31'],
  ['this month', '2026-11-01', '2026-11-30'],
  ['the past 14 days', '2026-11-17', '2026-11-30'],
  ['the last two weeks', '2026-11-17', '2026-11-30'],
  ['in october', '2026-10-01', '2026-10-31'],
  ['in december', '2025-12-01', '2025-12-31'],
  ['on nov 24', '2026-11-24', '2026-11-24'],
  ['revenue on 11/24', '2026-11-24', '2026-11-24'],
  ['last saturday', '2026-11-28', '2026-11-28'],
  ['last monday', '2026-11-23', '2026-11-23'],
];

for (const [question, startDate, endDate] of DATES) {
  test(`reads the dates in "${question}"`, () => {
    assert.deepEqual(readDates(question, '2026-11-30'), { startDate, endDate });
  });
}

test('words that only look like dates are left alone', () => {
  for (const question of [
    'what sells best',
    'how are saturdays',
    'may i see the report',
    'is revenue up compared to last month',
    'sales on 13/45',
  ]) {
    assert.equal(readDates(question, '2026-11-30'), null, question);
  }
});

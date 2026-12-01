/**
 * Tests for report dates and the shapes the report charts are drawn from.
 *
 * The first case is the bug that started this file: orders are stored in UTC, and
 * reading the date straight off the stored string put every evening order on the
 * next day. Orders here are built from local times so the tests mean the same thing
 * in any time zone.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  daysAgo,
  daysInRange,
  eachDate,
  localDateKey,
  weekStart,
} from '../src/js/domain/localDates.js';
import {
  buildReport,
  compareWithPreviousPeriod,
  previousPeriod,
} from '../src/js/domain/reports.js';
import {
  dailySeries,
  hourLabel,
  trendSeries,
  weekHourGrid,
  weekdayCounts,
} from '../src/js/domain/reportSeries.js';

/**
 * Builds an order placed at a local date and time.
 *
 * @param {number} number Order number.
 * @param {number[]} when Year, month (1 to 12), day, hour.
 * @param {number} total Order total in cents.
 * @returns {object} An order shaped like a real one.
 */
function placed(number, [year, month, day, hour], total = 1000) {
  return {
    orderNumber: number,
    placedAt: new Date(year, month - 1, day, hour, 30).toISOString(),
    locationId: 'kirby',
    orderTypeId: 'pickup',
    status: 'Complete',
    lines: [{ itemId: 'pie', categoryId: 'pies', priceCents: total, quantity: 1 }],
    totals: { total },
  };
}

test('an order placed late in the evening counts on the day it was placed', () => {
  const late = placed(1, [2026, 11, 14, 23]);
  assert.equal(localDateKey(late.placedAt), '2026-11-14');
  const report = buildReport([late], {
    startDate: '2026-11-14',
    endDate: '2026-11-14',
    groupBy: 'day',
  });
  assert.deepEqual(
    report.rows.map((row) => row.key),
    ['2026-11-14']
  );
});

test('today is the local date even late at night', () => {
  assert.equal(daysAgo(0, new Date(2026, 10, 30, 23, 59)), '2026-11-30');
  assert.equal(daysAgo(6, new Date(2026, 10, 30, 23, 59)), '2026-11-24');
});

test('dates move by whole calendar days, across a month end', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(daysInRange('2026-11-01', '2026-11-30'), 30);
  assert.deepEqual(eachDate('2026-11-29', '2026-12-01'), [
    '2026-11-29',
    '2026-11-30',
    '2026-12-01',
  ]);
  assert.deepEqual(eachDate('2026-12-01', '2026-11-29'), []);
});

test('a week starts on the Sunday on or before the date', () => {
  // 2026-11-19 is a Thursday.
  assert.equal(weekStart('2026-11-19'), '2026-11-15');
  assert.equal(weekStart('2026-11-15'), '2026-11-15');
});

test('the period before a 30 day range is the 30 days right before it', () => {
  assert.deepEqual(previousPeriod('2026-11-01', '2026-11-30'), {
    startDate: '2026-10-02',
    endDate: '2026-10-31',
  });
});

test('the day by day line has every day, with quiet days as zero', () => {
  const orders = [placed(1, [2026, 11, 2, 9], 500), placed(2, [2026, 11, 4, 20], 700)];
  const series = dailySeries(orders, { startDate: '2026-11-02', endDate: '2026-11-04' }, 'revenue');
  assert.deepEqual(series, [
    { date: '2026-11-02', value: 500 },
    { date: '2026-11-03', value: 0 },
    { date: '2026-11-04', value: 700 },
  ]);
});

test('the earlier line is only drawn when the history covers it', () => {
  const orders = [placed(1, [2026, 11, 3, 9]), placed(2, [2026, 11, 6, 9])];
  const covered = trendSeries(orders, { startDate: '2026-11-05', endDate: '2026-11-06' }, 'orders');
  assert.equal(covered.previous.length, 2);
  const uncovered = trendSeries(
    orders,
    { startDate: '2026-11-03', endDate: '2026-11-06' },
    'orders'
  );
  assert.equal(uncovered.previous, null);
});

test('a 30 day range holds five of some weekdays and four of others', () => {
  // November 2026 starts on a Sunday, so Sunday, Monday, and Tuesday come round five times.
  const counts = weekdayCounts('2026-11-01', '2026-11-30');
  assert.deepEqual(counts, [5, 5, 4, 4, 4, 4, 4]);
});

test('the busiest cell is judged per week, so an extra Sunday does not win it', () => {
  // Five Sundays with 2 orders each at 9 am: 10 orders, 2 a week.
  // Four Saturdays with 3 orders each at 9 am: 12 orders, 3 a week.
  const orders = [];
  for (const day of [1, 8, 15, 22, 29]) {
    orders.push(
      placed(orders.length, [2026, 11, day, 9]),
      placed(orders.length + 1, [2026, 11, day, 9])
    );
  }
  for (const day of [7, 14, 21, 28]) {
    for (let i = 0; i < 3; i += 1) {
      orders.push(placed(orders.length, [2026, 11, day, 9]));
    }
  }
  const grid = weekHourGrid(orders, { startDate: '2026-11-01', endDate: '2026-11-30' });
  assert.equal(grid.busiest.name, 'Saturday');
  assert.equal(grid.busiest.perWeek, 3);
  // The findings sentence quotes this count. Leaving it off once printed "across
  // undefined Saturdays".
  assert.equal(grid.busiest.weeks, 4);
  assert.deepEqual(grid.hours, [9]);
  assert.equal(grid.rows[0].name, 'Monday');
});

test('an empty range gives an empty grid rather than failing', () => {
  const grid = weekHourGrid([], { startDate: '2026-11-01', endDate: '2026-11-07' });
  assert.deepEqual(grid.hours, []);
  assert.equal(grid.busiest, null);
});

test('shares of average order value are shares of revenue, since averages do not add', () => {
  const orders = [placed(1, [2026, 11, 2, 9], 3000), placed(2, [2026, 11, 2, 10], 1000)];
  orders[1].locationId = 'westheimer';
  const { rows } = compareWithPreviousPeriod(orders, {
    startDate: '2026-11-02',
    endDate: '2026-11-02',
    groupBy: 'location',
    metric: 'averageOrder',
  });
  const shares = Object.fromEntries(rows.map((row) => [row.key, row.share]));
  assert.deepEqual(shares, { kirby: 75, westheimer: 25 });
});

test('hours are written the way people say them', () => {
  assert.deepEqual([0, 9, 12, 21].map(hourLabel), ['12 am', '9 am', '12 pm', '9 pm']);
});

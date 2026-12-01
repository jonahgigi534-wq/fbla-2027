/**
 * Tests for the generated report findings.
 *
 * These have to be true. A sentence that contradicts the table under it is worse
 * than no sentence at all, so the tests check the figures rather than the wording.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInsights,
  busiestTimeInsight,
  moverInsights,
  periodSummaryInsight,
  stockWarningInsight,
  topPerformerInsight,
} from '../src/js/domain/insights.js';

/**
 * Builds a compared row the way compareWithPreviousPeriod does.
 *
 * @param {string} key The row key.
 * @param {number} revenue Revenue now, in cents.
 * @param {number|null} before Revenue in the period before, or null for none.
 * @param {number} [units] Items sold now.
 * @returns {object} The row.
 */
function row(key, revenue, before, units = 10) {
  return {
    key,
    revenue,
    units,
    orders: 5,
    previous: before === null ? null : { key, revenue: before, units, orders: 5 },
  };
}

const rows = [row('pies', 4000, 3571), row('burgers', 1000, 1053)];

const stockFor = (item, overrides) => overrides[item.id] ?? item.stock;
const catalog = [
  { id: 'a', name: 'Key Lime Pie Slice', stock: 40 },
  { id: 'b', name: 'Texan Omelette', stock: 40 },
  { id: 'c', name: 'Apple Pie Slice', stock: 40 },
];

const grid = {
  busiest: { name: 'Saturday', hour: 21, orders: 48, weeks: 4, perWeek: 12 },
};

test('names the biggest earner with its share and how its revenue moved', () => {
  const sentence = topPerformerInsight(rows, (key) => key);
  assert.match(sentence, /pies/);
  assert.match(sentence, /80%/);
  assert.match(sentence, /up 12%/);
});

test('the top earner is found whatever order the rows come in', () => {
  const sentence = topPerformerInsight([...rows].reverse(), (key) => key);
  assert.match(sentence, /^pies/);
});

test('the change quoted is revenue even when another measure is chosen', () => {
  // Items sold doubled while revenue rose 12%. The sentence is about revenue, so it
  // has to say 12%, which an earlier version got wrong by reading the table's measure.
  const unitsRow = { ...row('pies', 4000, 3571, 20), changePercent: 100 };
  const sentence = topPerformerInsight([unitsRow], (key) => key);
  assert.match(sentence, /up 12%/);
  assert.ok(!/100%/.test(sentence.replace('100% of the total', '')));
});

test('a share is of the rows themselves, not of a total with tax in it', () => {
  // Two categories of menu sales adding to $50. Pies is 80% of that.
  assert.match(
    topPerformerInsight(rows, (key) => key),
    /80% of the total/
  );
});

test('says plainly when there is no baseline to compare against', () => {
  const sentence = topPerformerInsight([row('pies', 100, null)], (key) => key);
  assert.match(sentence, /nothing to compare/);
});

test('leaves the change out entirely when the comparison is switched off', () => {
  const sentence = topPerformerInsight(rows, (key) => key, false);
  assert.ok(!/period before|compare/.test(sentence));
});

test('says nothing at all when there are no rows', () => {
  assert.equal(
    topPerformerInsight([], (key) => key),
    null
  );
});

test('names the biggest climb and the biggest drop', () => {
  const { climb, drop } = moverInsights(
    [row('pies', 4000, 2000), row('burgers', 1000, 2000), row('coffee', 1500, 1500)],
    (key) => key
  );
  assert.match(climb, /^pies, up 100%/);
  assert.match(drop, /^burgers, down 50%/);
});

test('a row too small to matter is not named as a mover', () => {
  // Coffee doubled from almost nothing. A percentage on a base that small means little.
  const { climb } = moverInsights([row('pies', 9000, 10000), row('coffee', 100, 50)], (key) => key);
  assert.equal(climb, null);
});

test('names the busiest hour of the week and its average', () => {
  const sentence = busiestTimeInsight(grid);
  assert.match(sentence, /Saturdays from 9 pm/);
  assert.match(sentence, /48 orders across 4 Saturdays, about 12 each time/);
});

test('stays quiet about the busiest time when there were no orders', () => {
  assert.equal(busiestTimeInsight({ busiest: null }), null);
});

test('summarises a period against the one before it', () => {
  const sentence = periodSummaryInsight(
    { orders: 100, revenue: 50000, averageOrder: 500 },
    { orders: 80, revenue: 40000, averageOrder: 500 }
  );
  assert.match(sentence, /100 orders/);
  assert.match(sentence, /up 25%/);
});

test('a period the history does not span gets no percentage', () => {
  // These are the real ninety day figures. Trusting the partial baseline reported
  // a rise of twelve thousand percent, which is the bug this guards.
  const sentence = periodSummaryInsight(
    { orders: 2287, revenue: 8015790, averageOrder: 3505 },
    { orders: 21, revenue: 66144, averageOrder: 3149 },
    false
  );
  assert.match(sentence, /nothing to compare it against/);
  assert.ok(!/%/.test(sentence), 'no percentage should appear at all');
});

test('an empty range says so rather than dividing by zero', () => {
  const sentence = periodSummaryInsight({ orders: 0, revenue: 0, averageOrder: 0 }, { revenue: 0 });
  assert.match(sentence, /No orders/);
});

test('names what is running low, lowest first', () => {
  const sentence = stockWarningInsight(catalog, { a: 2, b: 6 }, stockFor);
  assert.match(sentence, /Key Lime Pie Slice \(2\)/);
  assert.match(sentence, /Texan Omelette \(6\)/);
  assert.ok(sentence.indexOf('Key Lime') < sentence.indexOf('Texan'));
});

test('counts what is already sold out separately', () => {
  const sentence = stockWarningInsight(catalog, { a: 0, b: 0 }, stockFor);
  assert.match(sentence, /2 items are sold out/);
});

test('stays quiet when nothing needs restocking', () => {
  assert.equal(stockWarningInsight(catalog, {}, stockFor), null);
});

test('collecting findings labels each one and drops the ones with nothing to say', () => {
  const findings = buildInsights({
    rows,
    current: { orders: 28, revenue: 5000, averageOrder: 178 },
    previous: { orders: 20, revenue: 4000, averageOrder: 200 },
    grid,
    labelFor: (key) => key,
    catalog,
    stockOverrides: {},
    stockFor,
  });
  assert.deepEqual(
    findings.map((finding) => finding.id),
    ['overall', 'top', 'climb', 'drop', 'busiest']
  );
  assert.equal(findings[0].tone, 'up');
  assert.ok(findings.every((finding) => finding.label && finding.text));
});

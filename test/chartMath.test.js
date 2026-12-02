/**
 * Tests for the arithmetic behind the report charts.
 *
 * A chart that puts a gridline at $1,137 or draws a quiet day as a dip to zero tells
 * a manager something that is not true, so these check the numbers the drawing is
 * built from rather than the drawing.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  areaPath,
  extremes,
  labelIndexes,
  linePath,
  niceTicks,
  runsOf,
  xAt,
  yAt,
} from '../src/js/ui/components/chartMath.js';

test('gridlines land on round numbers and reach past the highest value', () => {
  assert.deepEqual(niceTicks(87), [0, 25, 50, 75, 100]);
  assert.deepEqual(niceTicks(340000), [0, 100000, 200000, 300000, 400000]);
  const ticks = niceTicks(1137);
  assert.ok(ticks[ticks.length - 1] >= 1137);
  assert.ok(ticks.every((tick) => tick % 250 === 0));
});

test('an empty chart still gets a scale rather than dividing by zero', () => {
  assert.deepEqual(niceTicks(0), [0, 1]);
});

test('points spread edge to edge, and a single point sits in the middle', () => {
  assert.equal(xAt(0, 5), 0);
  assert.equal(xAt(4, 5), CHART_WIDTH);
  assert.equal(xAt(0, 1), CHART_WIDTH / 2);
  assert.equal(yAt(0, 100), CHART_HEIGHT);
  assert.equal(yAt(100, 100), 0);
});

test('a missing value breaks the line instead of dropping it to zero', () => {
  assert.deepEqual(runsOf([5, null, 7, 8]), [
    [[0, 5]],
    [
      [2, 7],
      [3, 8],
    ],
  ]);
  const path = linePath([5, null, 7, 8], 10);
  assert.equal(path.match(/M/g).length, 2);
  assert.ok(!path.includes(`,${CHART_HEIGHT}.0L`), 'no point should sit on the baseline');
});

test('the shaded area closes along the bottom of the chart', () => {
  const path = areaPath([2, 4], 4);
  assert.match(path, /^M0\.0,300\.0/);
  assert.match(path, /Z$/);
});

test('dates under the axis include both ends and never crowd', () => {
  assert.deepEqual(labelIndexes(4), [0, 1, 2, 3]);
  const picks = labelIndexes(30);
  assert.equal(picks.length, 6);
  assert.equal(picks[0], 0);
  assert.equal(picks[picks.length - 1], 29);
});

test('the highest and lowest days skip the gaps', () => {
  assert.deepEqual(extremes([null, 4, 9, 2, null]), { high: 2, low: 3 });
  assert.equal(extremes([null, null]), null);
});

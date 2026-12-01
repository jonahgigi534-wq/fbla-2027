/**
 * The arithmetic behind the report charts, kept apart from the drawing so it can be
 * tested without a browser.
 *
 * Charts are drawn in a fixed box of CHART_WIDTH by CHART_HEIGHT units and stretched
 * to fit, with the text laid over the top in HTML so it never stretches with them.
 */

/** Width of the drawing box, in chart units. */
export const CHART_WIDTH = 1000;

/** Height of the drawing box, in chart units. */
export const CHART_HEIGHT = 300;

/** Steps a scale may use, times a power of ten. Round numbers people read at a glance. */
const NICE_STEPS = [1, 2, 2.5, 5, 10];

/**
 * Picks the gridlines for a value axis that starts at zero.
 *
 * @param {number} max The largest value to fit.
 * @param {number} [count] Roughly how many gridlines above zero.
 * @returns {number[]} Gridline values from zero up, the last at or above max.
 */
export function niceTicks(max, count = 4) {
  if (!(max > 0)) {
    return [0, 1];
  }
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * NICE_STEPS.find((candidate) => candidate * power >= rough);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step);
}

/**
 * Places point number index of count across the drawing box.
 *
 * @param {number} index Which point, from zero.
 * @param {number} count How many points there are.
 * @returns {number} Its x position in chart units.
 */
export function xAt(index, count) {
  return count <= 1 ? CHART_WIDTH / 2 : (index / (count - 1)) * CHART_WIDTH;
}

/**
 * Places a value up the drawing box.
 *
 * @param {number} value The value.
 * @param {number} top The value at the top of the box.
 * @returns {number} Its y position in chart units, zero at the top.
 */
export function yAt(value, top) {
  return CHART_HEIGHT - (top === 0 ? 0 : (value / top) * CHART_HEIGHT);
}

/**
 * Splits a list of values into unbroken runs, so a missing value leaves a gap in the
 * line rather than a drop to zero that never happened.
 *
 * @param {Array<number|null>} values One per point. Null where there is nothing.
 * @returns {Array<Array<number[]>>} Runs of [index, value] pairs.
 */
export function runsOf(values) {
  const runs = [];
  let current = [];
  values.forEach((value, index) => {
    if (value === null || value === undefined) {
      if (current.length > 0) {
        runs.push(current);
      }
      current = [];
      return;
    }
    current.push([index, value]);
  });
  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}

/**
 * Writes one point of a path.
 *
 * @param {string} command 'M' to start a run, 'L' to continue it.
 * @param {number} x Position across, in chart units.
 * @param {number} y Position down, in chart units.
 * @returns {string} Such as 'L250.0,120.5'.
 */
function point(command, x, y) {
  return `${command}${x.toFixed(1)},${y.toFixed(1)}`;
}

/**
 * Writes the path for a line through the values.
 *
 * @param {Array<number|null>} values One per point.
 * @param {number} top The value at the top of the box.
 * @returns {string} An SVG path, empty when there is nothing to draw.
 */
export function linePath(values, top) {
  return runsOf(values)
    .map((run) =>
      run
        .map(([index, value], step) =>
          point(step === 0 ? 'M' : 'L', xAt(index, values.length), yAt(value, top))
        )
        .join('')
    )
    .join('');
}

/**
 * Writes the path for the shaded area under the line.
 *
 * @param {Array<number|null>} values One per point.
 * @param {number} top The value at the top of the box.
 * @returns {string} An SVG path closed along the bottom of the box.
 */
export function areaPath(values, top) {
  return runsOf(values)
    .map((run) => {
      const first = xAt(run[0][0], values.length);
      const last = xAt(run[run.length - 1][0], values.length);
      const line = run
        .map(([index, value]) => point('L', xAt(index, values.length), yAt(value, top)))
        .join('');
      return `${point('M', first, CHART_HEIGHT)}${line}${point('L', last, CHART_HEIGHT)}Z`;
    })
    .join('');
}

/**
 * Picks which points get a date under the axis, so the labels never crowd.
 *
 * Always includes the first and last point, with the rest spread evenly between.
 *
 * @param {number} count How many points there are.
 * @param {number} [most] The most labels to show.
 * @returns {number[]} Point indexes, in order, without repeats.
 */
export function labelIndexes(count, most = 6) {
  if (count <= most) {
    return Array.from({ length: count }, (_, index) => index);
  }
  const picks = Array.from({ length: most }, (_, slot) =>
    Math.round((slot / (most - 1)) * (count - 1))
  );
  return [...new Set(picks)];
}

/**
 * Finds the highest and lowest points, ignoring missing ones.
 *
 * @param {Array<number|null>} values One per point.
 * @returns {{high: number, low: number}|null} Their indexes, or null with no values.
 */
export function extremes(values) {
  let high = -1;
  let low = -1;
  values.forEach((value, index) => {
    if (value === null || value === undefined) {
      return;
    }
    if (high < 0 || value > values[high]) {
      high = index;
    }
    if (low < 0 || value < values[low]) {
      low = index;
    }
  });
  return high < 0 ? null : { high, low };
}

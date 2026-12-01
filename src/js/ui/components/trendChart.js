/**
 * A day by day line chart, with the period before drawn faintly behind it, and the
 * small sparklines on the headline figures.
 *
 * The lines are SVG stretched to fit the box. The axis labels, the marker, and the
 * readout are HTML laid over the top, so text stays crisp at any width and never
 * stretches with the drawing.
 *
 * Hover or tap reads a day. With the chart focused, the arrow keys step through the
 * days and each one is read out, so the chart works without a mouse.
 */

import { el, svgEl } from '../dom.js';
import {
  CHART_HEIGHT,
  CHART_WIDTH,
  areaPath,
  extremes,
  labelIndexes,
  linePath,
  niceTicks,
  xAt,
  yAt,
} from './chartMath.js';

/**
 * Turns a chart position into a percentage for CSS.
 *
 * @param {number} units A position in chart units.
 * @param {number} span The full width or height in chart units.
 * @returns {string} Such as '42.5%'.
 */
function percent(units, span) {
  return `${((units / span) * 100).toFixed(2)}%`;
}

/**
 * Builds the SVG drawing: gridlines, the earlier line, the shaded area, and the line.
 *
 * @param {Array<number|null>} values This period, one per day.
 * @param {Array<number|null>|null} before The period before, or null.
 * @param {number[]} ticks Gridline values.
 * @returns {SVGElement} The drawing.
 */
function drawing(values, before, ticks) {
  const top = ticks[ticks.length - 1];
  const grid = ticks.map((tick) =>
    svgEl('line', {
      class: 'trend__grid',
      x1: 0,
      x2: CHART_WIDTH,
      y1: yAt(tick, top),
      y2: yAt(tick, top),
      'vector-effect': 'non-scaling-stroke',
    })
  );
  return svgEl(
    'svg',
    {
      class: 'trend__svg',
      viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    [
      svgEl('defs', {}, [
        svgEl('linearGradient', { id: 'trend-fill', x1: 0, x2: 0, y1: 0, y2: 1 }, [
          svgEl('stop', { offset: '0%', class: 'trend__fill-top' }),
          svgEl('stop', { offset: '100%', class: 'trend__fill-bottom' }),
        ]),
      ]),
      ...grid,
      before
        ? svgEl('path', {
            class: 'trend__line trend__line--before',
            d: linePath(before, top),
            'vector-effect': 'non-scaling-stroke',
          })
        : null,
      svgEl('path', { class: 'trend__area', d: areaPath(values, top) }),
      svgEl('path', {
        class: 'trend__line',
        d: linePath(values, top),
        'vector-effect': 'non-scaling-stroke',
      }),
    ].filter(Boolean)
  );
}

/**
 * Builds the value labels up the left side.
 *
 * @param {number[]} ticks Gridline values.
 * @param {Function} formatShort Writes a value briefly.
 * @returns {HTMLElement} The axis.
 */
function valueAxis(ticks, formatShort) {
  const top = ticks[ticks.length - 1];
  return el(
    'div',
    { class: 'trend__y', 'aria-hidden': 'true' },
    ticks.map((tick) =>
      el('span', {
        class: 'trend__tick',
        style: `top: ${percent(yAt(tick, top), CHART_HEIGHT)}`,
        text: formatShort(tick),
      })
    )
  );
}

/**
 * Builds the date labels along the bottom.
 *
 * @param {object[]} points This period's points.
 * @param {Function} formatDate Writes a date briefly.
 * @returns {HTMLElement} The axis.
 */
function dateAxis(points, formatDate) {
  const indexes = labelIndexes(points.length);
  return el(
    'div',
    { class: 'trend__x', 'aria-hidden': 'true' },
    indexes.map((index, position) => {
      const isFirst = position === 0 && indexes.length > 1;
      const isLast = position === indexes.length - 1 && indexes.length > 1;
      const edge = isFirst ? ' trend__date--first' : isLast ? ' trend__date--last' : '';
      return el('span', {
        class: `trend__date${edge}`,
        style: `left: ${percent(xAt(index, points.length), CHART_WIDTH)}`,
        text: formatDate(points[index].date),
      });
    })
  );
}

/**
 * Writes the sentence a screen reader hears for the whole chart.
 *
 * @param {object} options The chart options.
 * @returns {string} The summary.
 */
function summaryOf({ title, current, formatValue, formatDate }) {
  const values = current.map((point) => point.value);
  const ends = extremes(values);
  const range = `${formatDate(current[0].date)} to ${formatDate(current[current.length - 1].date)}`;
  if (!ends) {
    return `${title}, ${range}. No orders in this range.`;
  }
  const high = current[ends.high];
  const low = current[ends.low];
  return `${title}, ${range}. Highest ${formatDate(high.date, true)} at ${formatValue(high.value)}. Lowest ${formatDate(low.date, true)} at ${formatValue(low.value)}. Use the left and right arrow keys to read each day.`;
}

/**
 * Builds the readout text for one day.
 *
 * @param {object} options The chart options.
 * @param {number} index Which day.
 * @returns {{date: string, value: string, before: string|null}} The lines of the readout.
 */
function readoutFor({ current, previous, formatValue, formatDate }, index) {
  const point = current[index];
  const earlier = previous ? previous[index] : null;
  return {
    date: formatDate(point.date, true),
    value: point.value === null ? 'No orders' : formatValue(point.value),
    before: earlier
      ? `${formatDate(earlier.date, true)}: ${earlier.value === null ? 'no orders' : formatValue(earlier.value)}`
      : null,
  };
}

/**
 * Wires the marker and readout to the pointer and the arrow keys.
 *
 * @param {object} parts The plot, the canvas, the marker pieces, and the live region.
 * @param {object} options The chart options.
 * @param {number} top The value at the top of the scale.
 * @returns {void}
 */
function attachReadout(parts, options, top) {
  const { plot, canvas, cursor, dot, tip, live } = parts;
  const count = options.current.length;
  let active = count - 1;

  const show = (index, shouldAnnounce) => {
    active = Math.max(0, Math.min(count - 1, index));
    const left = percent(xAt(active, count), CHART_WIDTH);
    const value = options.current[active].value;
    const lines = readoutFor(options, active);
    cursor.style.left = left;
    dot.style.left = left;
    dot.style.top = percent(yAt(value ?? 0, top), CHART_HEIGHT);
    dot.hidden = value === null;
    tip.replaceChildren(
      el('span', { class: 'trend__tip-date', text: lines.date }),
      el('strong', { class: 'trend__tip-value', text: lines.value }),
      lines.before ? el('span', { class: 'trend__tip-before', text: lines.before }) : ''
    );
    tip.style.left = left;
    tip.dataset.side = active / Math.max(count - 1, 1) > 0.6 ? 'left' : 'right';
    plot.classList.add('is-reading');
    if (shouldAnnounce) {
      const earlier = lines.before ? ` Period before, ${lines.before}.` : '';
      live.textContent = `${lines.date}, ${lines.value}.${earlier}`;
    }
  };
  const hide = () => plot.classList.remove('is-reading');

  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    show(Math.round(((event.clientX - box.left) / box.width) * (count - 1)), false);
  });
  canvas.addEventListener('pointerleave', () => {
    if (document.activeElement !== plot) {
      hide();
    }
  });
  plot.addEventListener('focus', () => show(active, true));
  plot.addEventListener('blur', hide);
  plot.addEventListener('keydown', (event) => {
    const moves = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: count - 1 };
    if (event.key in moves) {
      event.preventDefault();
      show(moves[event.key], true);
    }
  });
}

/**
 * Builds the trend chart.
 *
 * @param {object} options What to draw.
 * @param {string} options.title What the chart shows, such as "Revenue by day".
 * @param {Array<{date: string, value: number|null}>} options.current This period.
 * @param {Array<{date: string, value: number|null}>|null} options.previous The period
 *   before, day for day, or null when there is none to draw.
 * @param {Function} options.formatValue Writes a value in full.
 * @param {Function} options.formatShort Writes a value briefly, for the axis.
 * @param {Function} options.formatDate Writes a date. A second argument of true asks
 *   for the weekday too.
 * @returns {HTMLElement} The chart.
 */
export function trendChart(options) {
  const { current, previous, formatShort, formatDate } = options;
  const values = current.map((point) => point.value);
  const before = previous ? previous.map((point) => point.value) : null;
  const ticks = niceTicks(Math.max(0, ...values, ...(before ?? [])));
  const top = ticks[ticks.length - 1];

  const cursor = el('div', { class: 'trend__cursor', 'aria-hidden': 'true' });
  const dot = el('div', { class: 'trend__dot', 'aria-hidden': 'true' });
  const tip = el('div', { class: 'trend__tip', 'aria-hidden': 'true' });
  const canvas = el('div', { class: 'trend__canvas' }, [
    drawing(values, before, ticks),
    cursor,
    dot,
    tip,
  ]);
  const live = el('div', { class: 'visually-hidden', 'aria-live': 'polite' });
  const plot = el(
    'div',
    {
      class: 'trend__plot',
      tabindex: '0',
      role: 'group',
      'aria-label': summaryOf(options),
      'data-focus-key': 'report-trend',
    },
    [valueAxis(ticks, formatShort), canvas, dateAxis(current, formatDate)]
  );

  attachReadout({ plot, canvas, cursor, dot, tip, live }, options, top);
  return el('div', { class: 'trend' }, [plot, live]);
}

/**
 * Builds a small line with no axes, to show the shape of a figure over the period.
 *
 * @param {Array<number|null>} values One per day.
 * @returns {SVGElement} The sparkline, hidden from screen readers since the figure
 *   beside it says the same thing in words.
 */
export function sparkline(values) {
  const top = Math.max(1, ...values.filter((value) => value !== null));
  return svgEl(
    'svg',
    {
      class: 'sparkline',
      viewBox: `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    [
      svgEl('path', { class: 'sparkline__area', d: areaPath(values, top) }),
      svgEl('path', {
        class: 'sparkline__line',
        d: linePath(values, top),
        'vector-effect': 'non-scaling-stroke',
      }),
    ]
  );
}

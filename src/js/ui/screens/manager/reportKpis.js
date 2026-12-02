/**
 * The four headline figures across the top of the report.
 *
 * Each one shows the figure, how it moved against the period before, and a small line
 * of its shape day by day. Each is also a button: pressing it charts that measure in
 * the trend below and ranks the breakdown table by it, so picking what to analyze
 * happens on the number itself.
 */

import { el } from '../../dom.js';
import { sparkline } from '../../components/trendChart.js';
import { percentChange } from '../../../domain/reports.js';
import { dailySeries } from '../../../domain/reportSeries.js';
import { formatMetric, metricLabel } from './reportView.js';

/** The figures in the order they are shown, each with a note on what it counts. */
const KPIS = [
  { metric: 'revenue', note: 'Order totals, with tax and delivery' },
  { metric: 'orders', note: 'Canceled orders left out' },
  { metric: 'averageOrder', label: 'Average order', note: 'Revenue divided by orders' },
  { metric: 'units', note: 'Every item on every order' },
];

/** How each direction of change is drawn and read out. */
const TONES = {
  up: { arrow: '▲', words: 'Up' },
  down: { arrow: '▼', words: 'Down' },
  flat: { arrow: '■', words: 'Level,' },
};

/**
 * Lists one value per day for the sparkline. A day with no orders has no average, so
 * it is left as a gap rather than drawn as an average of zero.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {string} metric Which measure.
 * @returns {Array<number|null>} One value per day.
 */
function dailyValues(orders, options, metric) {
  return dailySeries(orders, options, metric).map(({ value }) =>
    metric === 'averageOrder' && value === 0 ? null : value
  );
}

/**
 * Builds the line saying how a figure moved.
 *
 * @param {number} now The figure this period.
 * @param {number} before The figure the period before.
 * @param {string} metric Which measure.
 * @param {boolean} isPreviousComplete Whether the history spans the period before.
 * @returns {HTMLElement} The line.
 */
function deltaLine(now, before, metric, isPreviousComplete) {
  if (!isPreviousComplete) {
    return el('span', {
      class: 'kpi__delta kpi__delta--none',
      text: 'No earlier period on record',
    });
  }
  const change = percentChange(now, before);
  const was = el('span', { class: 'kpi__was', text: `vs ${formatMetric(before, metric)}` });
  if (change === null) {
    return el('span', { class: 'kpi__delta kpi__delta--none' }, ['New this period ', was]);
  }
  const tone = change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  return el('span', { class: `kpi__delta kpi__delta--${tone}` }, [
    el('span', { class: 'kpi__pill' }, [
      el('span', { 'aria-hidden': 'true', text: `${TONES[tone].arrow} ` }),
      el('span', { class: 'visually-hidden', text: `${TONES[tone].words} ` }),
      `${Math.abs(change)}%`,
    ]),
    was,
  ]);
}

/**
 * Builds one headline figure.
 *
 * @param {object} kpi An entry from KPIS.
 * @param {object} context Everything the strip was given.
 * @returns {HTMLElement} The tile, as a button.
 */
function kpiTile(kpi, { comparison, orders, options, isComparing, metric, onPick }) {
  const now = comparison.current.totals[kpi.metric];
  const before = comparison.previous.totals[kpi.metric];
  const isPicked = kpi.metric === metric;
  return el(
    'button',
    {
      class: `kpi${isPicked ? ' is-picked' : ''}`,
      type: 'button',
      'aria-pressed': String(isPicked),
      'data-focus-key': `report-kpi-${kpi.metric}`,
      onClick: () => onPick(kpi.metric),
    },
    [
      el('span', { class: 'kpi__top' }, [
        el('span', { class: 'kpi__label', text: kpi.label ?? metricLabel(kpi.metric) }),
        el('span', {
          class: 'kpi__tag',
          'aria-hidden': 'true',
          text: isPicked ? 'Charted' : 'Chart it',
        }),
      ]),
      el('span', { class: 'kpi__value', text: formatMetric(now, kpi.metric) }),
      isComparing ? deltaLine(now, before, kpi.metric, comparison.isPreviousComplete) : null,
      sparkline(dailyValues(orders, options, kpi.metric)),
      el('span', { class: 'kpi__note', text: kpi.note }),
    ]
  );
}

/**
 * Builds the row of headline figures.
 *
 * @param {object} context What to show.
 * @param {object} context.comparison What compareWithPreviousPeriod returned.
 * @param {object[]} context.orders Every order, for the sparklines.
 * @param {object} context.options The report options.
 * @param {boolean} context.isComparing Whether the comparison is switched on.
 * @param {string} context.metric The measure currently charted.
 * @param {Function} context.onPick Called with a measure when its tile is pressed.
 * @returns {HTMLElement} The row.
 */
export function kpiStrip(context) {
  return el(
    'section',
    { class: 'kpis', 'aria-label': 'Headline figures. Press one to chart it.' },
    KPIS.map((kpi) => kpiTile(kpi, context))
  );
}

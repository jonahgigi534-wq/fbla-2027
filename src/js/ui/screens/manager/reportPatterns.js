/**
 * The two smaller charts on the report: when the restaurants are busiest, and how the
 * chosen measure splits between pickup, delivery, and dine in.
 */

import { el } from '../../dom.js';
import { blockChart } from '../../components/blockChart.js';
import { donutChart } from '../../components/donutChart.js';
import { segmented } from '../../components/segmented.js';
import { formatMetric, formatMetricShort, metricLabel } from '../../../app/reportNames.js';
import { measured } from '../../../app/reportScope.js';
import { ORDER_TYPES } from '../../../app/store.js';
import { daysAgo } from '../../../domain/localDates.js';
import { endsOf, hourPattern, weekdayPattern } from '../../../domain/reportPatterns.js';
import { buildReport } from '../../../domain/reports.js';
import { view } from './reportView.js';

/** The two ways to look at when people order. */
const PATTERN_CHOICES = [
  { id: 'weekday', label: 'Day' },
  { id: 'hour', label: 'Hour' },
];

/** The color of each order type. It stays with the type whatever is filtered. */
const TYPE_COLORS = {
  pickup: 'var(--chart-1)',
  delivery: 'var(--chart-2)',
  'dine-in': 'var(--chart-3)',
};

/**
 * Builds the chart of the busiest days or hours.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {Function} redraw Redraws the report.
 * @returns {HTMLElement} The card.
 */
export function busiestCard(orders, options, redraw) {
  const isByDay = view.patternBy === 'weekday';
  const entries = (isByDay ? weekdayPattern : hourPattern)(orders, options, daysAgo(0));
  const ends = endsOf(entries);
  const usual = isByDay ? ' on average' : ' on an average day';
  const average = options.metric === 'averageOrder' ? '' : usual;

  return el('section', { class: 'report-card busiest', 'aria-labelledby': 'busiest-title' }, [
    el('header', { class: 'report-card__head report-card__head--row' }, [
      el('h2', {
        class: 'report-card__title',
        id: 'busiest-title',
        text: isByDay ? 'Busiest days' : 'Busiest hours',
      }),
      segmented({
        label: 'Show the busiest',
        choices: PATTERN_CHOICES,
        value: view.patternBy,
        focusKey: 'report-pattern',
        className: 'segmented--small',
        onSelect: (id) => {
          view.patternBy = id;
          redraw();
        },
      }),
    ]),
    ends
      ? blockChart({
          entries,
          tallestKey: ends.high.key,
          format: (value) => `${measured(value, options.metric)}${average}`,
          blockWorth: (value) => measured(value, options.metric),
          shorten: (label) => (isByDay ? label.slice(0, 3) : label.replace(/ (.)m$/, '$1')),
        })
      : el('p', { class: 'breakdown__none', text: 'No orders fall inside this range.' }),
  ]);
}

/**
 * Builds the donut of order types. It ignores the order type filter, so the whole stays
 * in view and the chosen part is picked out of it.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {Function} onFilter Redraws the page and its controls after a filter changes.
 * @returns {HTMLElement} The card.
 */
export function orderTypeCard(orders, options, onFilter) {
  // Averages do not add up to a whole, so the split is of revenue then.
  const metric = options.metric === 'averageOrder' ? 'revenue' : options.metric;
  const { rows } = buildReport(orders, { ...options, orderTypeId: '', groupBy: 'orderType' });
  const byType = new Map(rows.map((row) => [row.key, row[metric]]));
  const total = rows.reduce((sum, row) => sum + row[metric], 0);
  const parts = ORDER_TYPES.map(({ id, label }) => {
    const value = byType.get(id) ?? 0;
    return {
      key: id,
      label,
      value,
      color: TYPE_COLORS[id],
      figure: formatMetric(value, metric),
      share: `${total === 0 ? 0 : Math.round((value / total) * 100)}%`,
    };
  });

  return el('section', { class: 'report-card', 'aria-labelledby': 'types-title' }, [
    el('header', { class: 'report-card__head' }, [
      el('h2', { class: 'report-card__title', id: 'types-title', text: 'Order types' }),
    ]),
    total === 0
      ? el('p', { class: 'breakdown__none', text: 'No orders fall inside this range.' })
      : donutChart({
          parts,
          whole: { figure: formatMetricShort(total, metric), label: metricLabel(metric) },
          pickedKey: options.orderTypeId,
          onPick: (key) => {
            view.orderTypeId = view.orderTypeId === key ? '' : key;
            onFilter();
          },
        }),
    el('p', {
      class: 'breakdown__note',
      text: options.orderTypeId
        ? 'The report is showing one order type. Press it again to show them all.'
        : 'Press one to see the report for it alone.',
    }),
  ]);
}

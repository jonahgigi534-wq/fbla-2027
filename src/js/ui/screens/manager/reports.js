/**
 * Sales reports.
 *
 * Read top to bottom it answers four questions: how did the period go (the headline
 * figures), how did it move day to day (the trend), what stands out and when are we
 * busy (the findings and the heat grid), and what made it up (the breakdown).
 *
 * Everything on the page is worked out from the same filtered orders, so no two parts
 * of it can disagree. Every control redraws the whole report.
 */

import { el, keepFocus, render } from '../../dom.js';
import { trendChart } from '../../components/trendChart.js';
import { heatGrid } from '../../components/heatGrid.js';
import { managerTabs, withManagerAccess } from './shell.js';
import { getState } from '../../../app/store.js';
import { ALL_ITEMS } from '../../../data/menu.js';
import { compareWithPreviousPeriod } from '../../../domain/reports.js';
import { trendSeries, weekHourGrid } from '../../../domain/reportSeries.js';
import { buildInsights } from '../../../domain/insights.js';
import { stockFor } from '../../../domain/inventory.js';
import { isDateRangeUsable } from '../../../domain/orderRules.js';
import { formatUSD } from '../../../domain/money.js';
import { daysAgo, daysInRange } from '../../../domain/localDates.js';
import { controls } from './reportControls.js';
import { exportCsv } from './reportExport.js';
import { kpiStrip } from './reportKpis.js';
import { breakdownCard, orderedRows } from './reportTable.js';
import {
  filterSummary,
  formatDay,
  formatMetric,
  formatMetricShort,
  formatRange,
  labelForKey,
  metricLabel,
  reportOptions,
  setMetric,
  view,
} from './reportView.js';

/** The route this screen lives at. */
const PATH = '/manager/reports';

/**
 * Says what the period is being measured against, for the header.
 *
 * @param {object|null} comparison What compareWithPreviousPeriod returned, or null.
 * @returns {string|null} The phrase, or null when the comparison is off.
 */
function comparisonPhrase(comparison) {
  if (!view.isComparing || !comparison) {
    return null;
  }
  if (!comparison.isPreviousComplete) {
    return 'No earlier period on record';
  }
  return `Against ${formatRange(comparison.range.startDate, comparison.range.endDate)}`;
}

/**
 * Builds the Export and Print buttons.
 *
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @param {HTMLElement} csvFallback Where the CSV goes when a download is refused.
 * @returns {HTMLElement} The buttons.
 */
function bandActions(comparison, csvFallback) {
  return el('div', { class: 'report-band__actions' }, [
    el(
      'button',
      {
        class: 'button report-band__button',
        type: 'button',
        onClick: () => exportCsv(orderedRows(comparison.rows), csvFallback, view.isComparing),
      },
      'Export CSV'
    ),
    el(
      'button',
      {
        class: 'button report-band__button report-band__button--ghost',
        type: 'button',
        onClick: () => window.print(),
      },
      'Print'
    ),
  ]);
}

/**
 * Builds the dark band across the top: what the report covers, and the ways to take
 * it away.
 *
 * @param {object|null} comparison What compareWithPreviousPeriod returned, or null
 *   when the dates are unusable.
 * @param {HTMLElement} csvFallback Where the CSV goes when a download is refused.
 * @returns {HTMLElement} The band.
 */
function headerBand(comparison, csvFallback) {
  const days = daysInRange(view.startDate, view.endDate);
  const chips = [...filterSummary(), comparisonPhrase(comparison)].filter(Boolean);
  const prepared = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return el('header', { class: 'report-band' }, [
    el('div', { class: 'report-band__text' }, [
      el('p', { class: 'report-band__eyebrow', text: 'House of Pies, manager reports' }),
      el('h1', { class: 'report-band__title', text: 'Sales report' }),
      comparison
        ? el('p', { class: 'report-band__period' }, [
            formatRange(view.startDate, view.endDate),
            el('span', { class: 'report-band__days', text: `${days} day${days === 1 ? '' : 's'}` }),
          ])
        : null,
      el(
        'ul',
        { class: 'report-band__chips', 'aria-label': 'Filters in force' },
        chips.map((chip) => el('li', { text: chip }))
      ),
      el('p', { class: 'report-band__stamp', text: `Prepared ${prepared}` }),
    ]),
    comparison ? bandActions(comparison, csvFallback) : null,
  ]);
}

/**
 * Builds the card holding the day by day chart for the chosen measure.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @returns {HTMLElement} The card.
 */
function trendCard(orders, options) {
  const series = trendSeries(orders, options, view.metric);
  // A day with no orders has no average order, so it is a gap, not a zero.
  const clean = (points) =>
    points.map((point) => ({
      ...point,
      value: view.metric === 'averageOrder' && point.value === 0 ? null : point.value,
    }));
  const previous = view.isComparing && series.previous ? clean(series.previous) : null;
  const title = `${metricLabel(view.metric)} by day`;

  return el('section', { class: 'report-card trend-card', 'aria-labelledby': 'trend-title' }, [
    el('header', { class: 'report-card__head report-card__head--row' }, [
      el('h2', { class: 'report-card__title', id: 'trend-title', text: title }),
      el('ul', { class: 'trend-legend', 'aria-hidden': 'true' }, [
        el('li', { class: 'trend-legend__now', text: 'This period' }),
        previous ? el('li', { class: 'trend-legend__before', text: 'Period before' }) : null,
      ]),
    ]),
    trendChart({
      title,
      current: clean(series.current),
      previous,
      formatValue: (value) => formatMetric(value, view.metric),
      formatShort: (value) => formatMetricShort(value, view.metric),
      formatDate: formatDay,
    }),
    view.endDate === daysAgo(0)
      ? el('p', {
          class: 'breakdown__note',
          text: `${formatDay(view.endDate)} is today and still under way, so its point is the day so far.`,
        })
      : null,
  ]);
}

/**
 * Builds the card of findings.
 *
 * @param {Array<{id: string, label: string, tone: string, text: string}>} findings
 *   From buildInsights.
 * @returns {HTMLElement} The card.
 */
function findingsCard(findings) {
  return el('section', { class: 'report-card findings', 'aria-labelledby': 'findings-title' }, [
    el('header', { class: 'report-card__head' }, [
      el('h2', { class: 'report-card__title', id: 'findings-title', text: 'What stands out' }),
      el('p', {
        class: 'report-card__sub',
        text: 'Worked out from the same figures as the table, always in revenue.',
      }),
    ]),
    el(
      'ul',
      { class: 'findings__list' },
      findings.map((finding) =>
        el('li', { class: `finding finding--${finding.tone}` }, [
          el('span', { class: 'finding__label', text: finding.label }),
          el('p', { class: 'finding__text', text: finding.text }),
        ])
      )
    ),
  ]);
}

/**
 * Builds the card holding the weekday by hour grid.
 *
 * @param {object} grid The result of weekHourGrid.
 * @returns {HTMLElement} The card.
 */
function heatCard(grid) {
  return el('section', { class: 'report-card heat-card', 'aria-labelledby': 'heat-title' }, [
    el('header', { class: 'report-card__head' }, [
      el('h2', { class: 'report-card__title', id: 'heat-title', text: 'When orders come in' }),
      el('p', {
        class: 'report-card__sub',
        text: 'Orders in an average week, by weekday and hour. Darker is busier.',
      }),
    ]),
    heatGrid({ grid, formatMoney: formatUSD }),
  ]);
}

/**
 * Builds everything below the controls for usable dates.
 *
 * @param {object} state The app state.
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @param {Function} redraw Redraws the report.
 * @returns {HTMLElement[]} The sections, in reading order.
 */
function reportBody(state, comparison, redraw) {
  const options = reportOptions();
  const grid = weekHourGrid(state.orders, options);
  const findings = buildInsights({
    rows: comparison.rows,
    current: comparison.current.totals,
    previous: comparison.previous.totals,
    grid,
    labelFor: labelForKey,
    catalog: ALL_ITEMS,
    stockOverrides: state.stockOverrides,
    stockFor,
    isPreviousComplete: comparison.isPreviousComplete,
    isComparing: view.isComparing,
  });

  return [
    kpiStrip({
      comparison,
      orders: state.orders,
      options,
      isComparing: view.isComparing,
      metric: view.metric,
      onPick: (metric) => {
        setMetric(metric);
        redraw();
      },
    }),
    trendCard(state.orders, options),
    el('div', { class: 'report-pair' }, [findingsCard(findings), heatCard(grid)]),
    breakdownCard(comparison, redraw),
  ];
}

/**
 * Renders the reports screen.
 *
 * @param {HTMLElement} container The main element to render into.
 * @returns {void}
 */
export function renderManagerReports(container) {
  withManagerAccess(container, PATH, () => {
    /**
     * Rebuilds the report for whatever the controls currently say, keeping focus on
     * the control that was just used.
     *
     * @returns {void}
     */
    function draw() {
      keepFocus(() => {
        const state = getState();
        const rangeCheck = isDateRangeUsable(view.startDate, view.endDate);
        const csvFallback = el('div', { class: 'csv-fallback' });
        const comparison = rangeCheck.valid
          ? compareWithPreviousPeriod(state.orders, reportOptions())
          : null;
        const body = comparison
          ? reportBody(state, comparison, draw)
          : [el('div', { class: 'banner banner--danger', role: 'alert' }, rangeCheck.message)];

        render(container, [
          el('div', { class: 'report' }, [
            headerBand(comparison, csvFallback),
            managerTabs(PATH),
            controls(draw),
            ...body,
            csvFallback,
          ]),
        ]);
      });
    }

    draw();
  });
}

/**
 * Sales reports.
 *
 * Read top to bottom it answers how the period went (the headline figures), how it moved
 * day to day (the trend), when and how people ordered (the two small charts), and what
 * made it up (the breakdown). The assistant beside the charts answers the rest.
 *
 * Everything on the page is worked out from the same filtered orders, so no two parts
 * of it can disagree. Every control redraws the whole report.
 */

import { el, keepFocus, render } from '../../dom.js';
import { trendChart } from '../../components/trendChart.js';
import { managerTabs, withManagerAccess } from './shell.js';
import { getState } from '../../../app/store.js';
import { compareWithPreviousPeriod } from '../../../domain/reports.js';
import { trendSeries } from '../../../domain/reportSeries.js';
import { checkDateRange } from '../../../domain/orderRules.js';
import { daysAgo, daysInRange } from '../../../domain/localDates.js';
import { countOf } from '../../../domain/words.js';
import { controls, markActivePreset } from './reportControls.js';
import { createReportAsk } from './reportAsk.js';
import { exportCsv } from './reportExport.js';
import { kpiStrip } from './reportKpis.js';
import { busiestCard, orderTypeCard } from './reportPatterns.js';
import { breakdownCard, orderedRows } from './reportTable.js';
import {
  formatDay,
  formatMetric,
  formatMetricShort,
  formatRange,
  metricLabel,
} from '../../../app/reportNames.js';
import { filterSummary, reportOptions, setMetric, showSettings, view } from './reportView.js';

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
        class: 'button',
        type: 'button',
        onClick: () => exportCsv(orderedRows(comparison.rows), csvFallback, view.isComparing),
      },
      'Export CSV'
    ),
    el(
      'button',
      {
        class: 'button button--secondary',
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
      el('h1', { class: 'report-band__title', text: 'Sales report' }),
      comparison
        ? el('p', { class: 'report-band__period' }, [
            formatRange(view.startDate, view.endDate),
            el('span', { class: 'report-band__days', text: countOf(days, 'day') }),
          ])
        : null,
      el('p', {
        class: 'report-band__stamp',
        text: [...chips, `Prepared ${prepared}`].join(' · '),
      }),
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
 * Builds everything below the controls for usable dates.
 *
 * @param {object} state The app state.
 * @param {object} comparison What compareWithPreviousPeriod returned.
 * @param {object} parts What the sections need from the screen.
 * @param {Function} parts.redraw Redraws the report.
 * @param {Function} parts.redrawAll Redraws the controls too, after a filter changes.
 * @param {HTMLElement} parts.askNode The assistant's card, kept between redraws.
 * @returns {HTMLElement[]} The sections, in reading order.
 */
function reportBody(state, comparison, { redraw, redrawAll, askNode }) {
  const options = reportOptions();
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
    el('div', { class: 'report-grid' }, [
      trendCard(state.orders, options),
      askNode,
      busiestCard(state.orders, options, redraw),
      orderTypeCard(state.orders, options, redrawAll),
    ]),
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
    // The heading and the figures are redrawn without the controls between them, so a
    // date box being typed in is never replaced under the cursor.
    const bandHost = el('div', {});
    const bodyHost = el('div', { class: 'report' });
    const ask = createReportAsk((options) => {
      showSettings(options);
      draw();
    });

    /**
     * Rebuilds the heading and the figures for whatever the controls say.
     *
     * @returns {void}
     */
    function drawReport() {
      keepFocus(() => {
        const state = getState();
        const rangeCheck = checkDateRange(view.startDate, view.endDate);
        const csvFallback = el('div', { class: 'csv-fallback' });
        const comparison = rangeCheck.valid
          ? compareWithPreviousPeriod(state.orders, reportOptions())
          : null;
        const body = comparison
          ? reportBody(state, comparison, {
              redraw: drawReport,
              redrawAll: draw,
              askNode: ask.node,
            })
          : [el('div', { class: 'banner banner--danger', role: 'alert' }, rangeCheck.message)];

        render(bandHost, [headerBand(comparison, csvFallback)]);
        render(bodyHost, [...body, csvFallback]);
        markActivePreset(container);
        ask.refresh();
      });
    }

    /**
     * Rebuilds the whole screen, controls included, keeping focus on the control used.
     *
     * @returns {void}
     */
    function draw() {
      keepFocus(() => {
        render(container, [
          el('div', { class: 'report' }, [
            managerTabs(PATH),
            bandHost,
            controls(draw, drawReport),
            bodyHost,
          ]),
        ]);
        drawReport();
      });
    }
    draw();
  });
}

/**
 * What the reports screen is currently set to, and the helpers every part of it uses
 * to read that and to write figures and dates the way a person would.
 */

import { ORDER_TYPES } from '../../../app/store.js';
import { findCategory, findItem } from '../../../data/menu.js';
import { findLocation } from '../../../data/locations.js';
import { GROUP_BY_OPTIONS, METRIC_OPTIONS, TIME_GROUPINGS } from '../../../domain/reports.js';
import { formatUSD } from '../../../domain/money.js';
import { daysAgo, daysInRange, startOfDay } from '../../../domain/localDates.js';
import { hourLabel } from '../../../domain/reportSeries.js';

/** Ready made ranges, because typing two dates to see last week is tedious. */
export const RANGE_PRESETS = [
  { id: '7', label: '7 days', days: 7 },
  { id: '30', label: '30 days', days: 30 },
  { id: '90', label: '90 days', days: 90 },
];

/** How many rows the breakdown shows before Show all is pressed. */
export const TOP_ROWS = 10;

/** What the manager has the controls set to. Kept across visits to the screen. */
export const view = {
  startDate: daysAgo(29),
  endDate: daysAgo(0),
  locationId: '',
  orderTypeId: '',
  groupBy: 'category',
  metric: 'revenue',
  sortBy: 'revenue',
  sortDirection: 'desc',
  isComparing: true,
  isShowingAll: false,
  rowQuery: '',
};

/**
 * Finds the preset the current dates match, if any.
 *
 * @returns {string|null} The preset id, or null for a range picked by hand.
 */
export function activePreset() {
  if (view.endDate !== daysAgo(0)) {
    return null;
  }
  const days = daysInRange(view.startDate, view.endDate);
  return RANGE_PRESETS.find((preset) => preset.days === days)?.id ?? null;
}

/**
 * Sets the dates to a preset, ending today.
 *
 * @param {{days: number}} preset One of RANGE_PRESETS.
 * @returns {void}
 */
export function applyPreset(preset) {
  view.startDate = daysAgo(preset.days - 1);
  view.endDate = daysAgo(0);
}

/**
 * Whether the breakdown is grouped by a stretch of time.
 *
 * @returns {boolean} True for day, week, and hour.
 */
export function isTimeGrouping() {
  return TIME_GROUPINGS.includes(view.groupBy);
}

/**
 * Changes what the breakdown is grouped by. Stretches of time read best in time
 * order, everything else biggest first.
 *
 * @param {string} groupBy One of the GROUP_BY_OPTIONS ids.
 * @returns {void}
 */
export function setGroupBy(groupBy) {
  view.groupBy = groupBy;
  view.isShowingAll = false;
  view.rowQuery = '';
  if (isTimeGrouping()) {
    view.sortBy = 'key';
    view.sortDirection = 'asc';
  } else {
    view.sortBy = view.metric;
    view.sortDirection = 'desc';
  }
}

/**
 * Changes the measure the charts and shares use. The table follows it unless it is
 * being read in time order.
 *
 * @param {string} metric One of the METRIC_OPTIONS ids.
 * @returns {void}
 */
export function setMetric(metric) {
  view.metric = metric;
  if (view.sortBy !== 'key') {
    view.sortBy = metric;
    view.sortDirection = 'desc';
  }
}

/**
 * Sorts the table by a column, flipping the direction when it is already sorted by it.
 *
 * @param {string} column 'key' or one of the METRIC_OPTIONS ids.
 * @returns {void}
 */
export function sortByColumn(column) {
  if (view.sortBy === column) {
    view.sortDirection = view.sortDirection === 'desc' ? 'asc' : 'desc';
    return;
  }
  view.sortBy = column;
  view.sortDirection = column === 'key' ? 'asc' : 'desc';
}

/**
 * Writes a date the short way, such as "Tue, Nov 4".
 *
 * @param {string} isoDate A date such as '2026-11-04'.
 * @param {boolean} [withWeekday] Whether to start with the day of the week.
 * @returns {string} The date.
 */
export function formatDay(isoDate, withWeekday = false) {
  return startOfDay(isoDate).toLocaleDateString('en-US', {
    weekday: withWeekday ? 'short' : undefined,
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Writes a range of dates, with the year once at the end.
 *
 * @param {string} startDate The first day.
 * @param {string} endDate The last day.
 * @returns {string} For example "Nov 2 to Dec 1, 2026".
 */
export function formatRange(startDate, endDate) {
  const year = startOfDay(endDate).getFullYear();
  if (startDate === endDate) {
    return `${formatDay(startDate, true)}, ${year}`;
  }
  return `${formatDay(startDate)} to ${formatDay(endDate)}, ${year}`;
}

/**
 * Turns a row key into something readable.
 *
 * @param {string} key The row key.
 * @returns {string} A name a person would recognize.
 */
export function labelForKey(key) {
  switch (view.groupBy) {
    case 'item':
      return findItem(key)?.name ?? key;
    case 'category':
      return findCategory(key)?.name ?? key;
    case 'location':
      return findLocation(key)?.name ?? key;
    case 'orderType':
      return ORDER_TYPES.find((type) => type.id === key)?.label ?? key;
    case 'day':
      return formatDay(key, true);
    case 'week':
      return `Week of ${formatDay(key)}`;
    case 'hour':
      return hourLabel(Number(key.slice(0, 2)));
    default:
      return key;
  }
}

/**
 * Reads a measure's settings.
 *
 * @param {string} metric One of the METRIC_OPTIONS ids.
 * @returns {object|undefined} Its label and whether it is money.
 */
function metricOption(metric) {
  return METRIC_OPTIONS.find((option) => option.id === metric);
}

/**
 * Tells whether a measure is an amount of money, held in cents.
 *
 * @param {string} metric One of the METRIC_OPTIONS ids.
 * @returns {boolean} True for revenue and average order.
 */
export function isMoneyMetric(metric) {
  return metricOption(metric)?.isMoney === true;
}

/**
 * Formats a measure for display.
 *
 * @param {number} value The figure.
 * @param {string} metric Which measure it is.
 * @returns {string} Money or a plain count.
 */
export function formatMetric(value, metric) {
  return isMoneyMetric(metric) ? formatUSD(value) : value.toLocaleString('en-US');
}

/**
 * Formats a measure briefly, for chart axes where there is no room for cents.
 *
 * @param {number} value The figure.
 * @param {string} metric Which measure it is.
 * @returns {string} For example "$1.2k" or "340".
 */
export function formatMetricShort(value, metric) {
  const isMoney = isMoneyMetric(metric);
  const amount = isMoney ? value / 100 : value;
  const short =
    Math.abs(amount) >= 1000 ? `${Math.round(amount / 100) / 10}k` : String(Math.round(amount));
  return isMoney ? `$${short}` : short;
}

/**
 * Reads the label of a measure.
 *
 * @param {string} metric One of the METRIC_OPTIONS ids.
 * @returns {string} Such as "Revenue".
 */
export function metricLabel(metric) {
  return metricOption(metric)?.label ?? metric;
}

/**
 * Reads the label of a grouping.
 *
 * @param {string} groupBy One of the GROUP_BY_OPTIONS ids.
 * @returns {string} Such as "Menu category".
 */
export function groupLabel(groupBy) {
  return GROUP_BY_OPTIONS.find((option) => option.id === groupBy)?.label ?? groupBy;
}

/**
 * Describes the filters in force, for the header and the printed page.
 *
 * @returns {string[]} One phrase per filter, such as "Westheimer" or "Delivery only".
 */
export function filterSummary() {
  const phrases = [view.locationId ? findLocation(view.locationId)?.name : 'All restaurants'];
  const type = ORDER_TYPES.find((candidate) => candidate.id === view.orderTypeId);
  phrases.push(type ? `${type.label} only` : 'All order types');
  return phrases.filter(Boolean);
}

/**
 * Gives the options the report functions take, from the current view.
 *
 * @returns {object} Dates, filters, grouping, and measure.
 */
export function reportOptions() {
  return {
    startDate: view.startDate,
    endDate: view.endDate,
    locationId: view.locationId,
    orderTypeId: view.orderTypeId,
    groupBy: view.groupBy,
    metric: view.metric,
  };
}

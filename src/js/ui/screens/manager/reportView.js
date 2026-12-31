/**
 * What the reports screen is currently set to, and the helpers every part of it uses
 * to read and change that.
 */

import { ORDER_TYPES } from '../../../app/store.js';
import { nameOf } from '../../../app/reportNames.js';
import { findLocation } from '../../../data/locations.js';
import { TIME_GROUPINGS } from '../../../domain/reports.js';
import { daysAgo, daysInRange } from '../../../domain/localDates.js';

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
  patternBy: 'weekday',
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
 * Names a row of the breakdown as it is grouped now.
 *
 * @param {string} key The row key.
 * @returns {string} A name a person would recognize.
 */
export function labelForKey(key) {
  return nameOf(view.groupBy, key);
}

/**
 * Sets the report to what an answer was about, so the page shows the same figures.
 *
 * @param {object} settings Any of the dates, filters, measure, and grouping.
 * @returns {void}
 */
export function showSettings({ metric, groupBy, ...filters }) {
  Object.assign(view, filters);
  if (metric) {
    setMetric(metric);
  }
  if (groupBy) {
    setGroupBy(groupBy);
  }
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

/**
 * How the sales report writes things: names in place of ids, and dates and figures the
 * way a person would. Shared by the reports screen and the assistant on it.
 */

import { ORDER_TYPES } from './store.js';
import { findLocation } from '../data/locations.js';
import { findCategory, findItem } from '../data/menu.js';
import { GROUP_BY_OPTIONS, METRIC_OPTIONS } from '../domain/reports.js';
import { hourLabel } from '../domain/reportSeries.js';
import { startOfDay } from '../domain/localDates.js';
import { formatUSD } from '../domain/money.js';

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
 * @param {string} groupBy One of the GROUP_BY_OPTIONS ids.
 * @param {string} key The row key.
 * @returns {string} A name a person would recognize.
 */
export function nameOf(groupBy, key) {
  switch (groupBy) {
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

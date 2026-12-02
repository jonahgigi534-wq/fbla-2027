/**
 * The day by day lines the report's charts are drawn from, for the chosen period and
 * the one before it.
 *
 * They are worked out from the same filtered orders as the table, so a chart can
 * never show something the table does not.
 */

import { buildReport, coversPeriod, previousPeriod } from './reports.js';
import { eachDate } from './localDates.js';

/**
 * Lists one figure per day of a range, with the days that had no orders as zero.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options: dates and filters.
 * @param {string} metric Which measure to read off each day.
 * @returns {Array<{date: string, value: number}>} One entry per day, in order.
 */
export function dailySeries(orders, options, metric) {
  const report = buildReport(orders, { ...options, groupBy: 'day' });
  const byDate = new Map(report.rows.map((row) => [row.key, row]));
  return eachDate(options.startDate, options.endDate).map((date) => ({
    date,
    value: byDate.get(date)?.[metric] ?? 0,
  }));
}

/**
 * Builds the trend line for a period and, when the history covers it, the same line
 * for the period before, so the two can be laid over each other day for day.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options: dates and filters.
 * @param {string} metric Which measure to plot.
 * @returns {{current: object[], previous: object[]|null}} The two lines. The second is
 *   null when there is no complete earlier period to draw.
 */
export function trendSeries(orders, options, metric) {
  const current = dailySeries(orders, options, metric);
  const range = previousPeriod(options.startDate, options.endDate);
  const previous = coversPeriod(orders, range.startDate)
    ? dailySeries(orders, { ...options, ...range }, metric)
    : null;
  return { current, previous };
}

/**
 * Writes an hour of the day the way a person says it.
 *
 * @param {number} hour 0 to 23.
 * @returns {string} For example "9 am", "12 pm", or "12 am" for midnight.
 */
export function hourLabel(hour) {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${hour < 12 ? 'am' : 'pm'}`;
}

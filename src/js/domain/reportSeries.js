/**
 * The shapes the report's charts are drawn from: a day by day line for the chosen
 * period and the one before it, and a grid of weekday against hour showing when the
 * orders come in.
 *
 * Both are worked out from the same filtered orders as the table, so a chart can
 * never show something the table does not.
 */

import { buildReport, coversPeriod, filterOrders, previousPeriod } from './reports.js';
import { daysInRange, eachDate, startOfDay } from './localDates.js';

/** The weekdays in the order the grid lists them, Monday first so the weekend sits together. */
export const WEEKDAYS = [
  { day: 1, name: 'Monday' },
  { day: 2, name: 'Tuesday' },
  { day: 3, name: 'Wednesday' },
  { day: 4, name: 'Thursday' },
  { day: 5, name: 'Friday' },
  { day: 6, name: 'Saturday' },
  { day: 0, name: 'Sunday' },
];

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
 * Counts how many times each weekday falls inside a range.
 *
 * A 30 day range holds five of some weekdays and four of others. Dividing by this
 * keeps the grid from making a weekday look busy just because it came round once
 * more.
 *
 * @param {string} startDate The first day.
 * @param {string} endDate The last day.
 * @returns {number[]} Seven counts, indexed Sunday 0 to Saturday 6.
 */
export function weekdayCounts(startDate, endDate) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  if (daysInRange(startDate, endDate) < 1) {
    return counts;
  }
  for (const date of eachDate(startDate, endDate)) {
    counts[startOfDay(date).getDay()] += 1;
  }
  return counts;
}

/**
 * Tallies orders and revenue into weekday and hour buckets.
 *
 * @param {object[]} orders The orders to tally, already filtered.
 * @returns {{tally: Map<string, object>, hours: number[]}} Totals keyed "day-hour",
 *   and every hour from the earliest order to the latest.
 */
function tallyByWeekdayHour(orders) {
  const tally = new Map();
  let first = 24;
  let last = -1;
  for (const order of orders) {
    const placed = new Date(order.placedAt);
    const key = `${placed.getDay()}-${placed.getHours()}`;
    const cell = tally.get(key) ?? { orders: 0, revenue: 0 };
    tally.set(key, { orders: cell.orders + 1, revenue: cell.revenue + order.totals.total });
    first = Math.min(first, placed.getHours());
    last = Math.max(last, placed.getHours());
  }
  const hours = last < 0 ? [] : Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return { tally, hours };
}

/**
 * Builds the weekday by hour grid.
 *
 * Each cell holds the orders placed in that hour on that weekday across the range,
 * and the average per week, which is what the shading uses.
 *
 * @param {object[]} orders Every order.
 * @param {object} filters The dates, restaurant, and order type the report is set to.
 * @returns {{hours: number[], rows: object[], peak: number, busiest: object|null}} The
 *   hours across the top, one row per weekday, the highest weekly average, and the
 *   busiest cell, or null when there were no orders.
 */
export function weekHourGrid(orders, filters) {
  const { tally, hours } = tallyByWeekdayHour(filterOrders(orders, filters));
  const occurrences = weekdayCounts(filters.startDate, filters.endDate);
  let busiest = null;

  const rows = WEEKDAYS.map(({ day, name }) => ({
    day,
    name,
    weeks: occurrences[day],
    cells: hours.map((hour) => {
      const cell = tally.get(`${day}-${hour}`) ?? { orders: 0, revenue: 0 };
      const perWeek = occurrences[day] === 0 ? 0 : cell.orders / occurrences[day];
      const entry = { hour, ...cell, perWeek };
      if (cell.orders > 0 && (!busiest || perWeek > busiest.perWeek)) {
        busiest = { ...entry, day, name, weeks: occurrences[day] };
      }
      return entry;
    }),
  }));

  return { hours, rows, peak: busiest ? busiest.perWeek : 0, busiest };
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

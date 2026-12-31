/**
 * What a report's orders have in common: which day of the week and which hour are
 * busiest, what moved since the period before, and what one dish or restaurant did.
 *
 * Used by the charts on the reports screen and by its assistant, so an answer can never
 * disagree with the page beside it.
 */

import { buildReport, coversPeriod, filterOrders, previousPeriod } from './reports.js';
import { hourLabel } from './reportSeries.js';
import { addDays, eachDate, startOfDay } from './localDates.js';

/** Days of the week, Sunday first, the way Date counts them. */
export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/**
 * Leaves today out of a longer range. Today is still under way, so counting it as a
 * whole day would make its weekday look slow.
 *
 * @param {object} options The report options.
 * @param {string} today Today's date.
 * @returns {object} The options, ending yesterday when they ended today.
 */
export function wholeDaysOnly(options, today) {
  if (options.endDate !== today || options.startDate >= today) {
    return options;
  }
  return { ...options, endDate: addDays(today, -1) };
}

/**
 * Works out the figure for an average day, or the average order, which is already one.
 *
 * @param {{revenue: number, units: number, orders: number}} sums What the days add up to.
 * @param {string} metric Which measure.
 * @param {number} days How many days they cover.
 * @returns {number} Cents for money, one decimal place for counts.
 */
function perDay(sums, metric, days) {
  if (metric === 'averageOrder') {
    return sums.orders === 0 ? 0 : Math.round(sums.revenue / sums.orders);
  }
  if (days === 0) {
    return 0;
  }
  const average = sums[metric] / days;
  return metric === 'revenue' ? Math.round(average) : Math.round(average * 10) / 10;
}

/**
 * Adds up rows of a report.
 *
 * @param {object[]} rows Rows from buildReport.
 * @returns {{revenue: number, units: number, orders: number}} The sums.
 */
function addUp(rows) {
  return rows.reduce(
    (sums, row) => ({
      revenue: sums.revenue + row.revenue,
      units: sums.units + row.units,
      orders: sums.orders + row.orders,
    }),
    { revenue: 0, units: 0, orders: 0 }
  );
}

/**
 * Averages each day of the week. A range can hold five Mondays and four Tuesdays, so
 * totals would favor whichever day turned up more often.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options, with the measure.
 * @param {string} today Today's date.
 * @returns {Array<{key: string, label: string, value: number, days: number}>} Seven
 *   entries, Sunday first.
 */
export function weekdayPattern(orders, options, today) {
  const range = wholeDaysOnly(options, today);
  const { rows } = buildReport(orders, { ...range, groupBy: 'day' });
  const dates = eachDate(range.startDate, range.endDate);
  return WEEKDAYS.map((label, weekday) => {
    const isThisDay = (date) => startOfDay(date).getDay() === weekday;
    const days = dates.filter(isThisDay).length;
    const sums = addUp(rows.filter((row) => isThisDay(row.key)));
    return { key: String(weekday), label, value: perDay(sums, options.metric, days), days };
  });
}

/**
 * Averages each hour of the day, from the first hour with an order to the last.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options, with the measure.
 * @param {string} today Today's date.
 * @returns {Array<{key: string, label: string, value: number, days: number}>} One entry
 *   per hour, or none when there were no orders.
 */
export function hourPattern(orders, options, today) {
  const range = wholeDaysOnly(options, today);
  const { rows } = buildReport(orders, { ...range, groupBy: 'hour' });
  if (rows.length === 0) {
    return [];
  }
  const days = eachDate(range.startDate, range.endDate).length;
  const byHour = new Map(rows.map((row) => [Number(row.key.slice(0, 2)), row]));
  const first = Math.min(...byHour.keys());
  const last = Math.max(...byHour.keys());
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const hour = first + index;
    const row = byHour.get(hour);
    return {
      key: String(hour),
      label: hourLabel(hour),
      value: row ? perDay(row, options.metric, days) : 0,
      days,
    };
  });
}

/**
 * Finds the highest and lowest entries of a pattern.
 *
 * @param {Array<{value: number, days: number}>} pattern From weekdayPattern or
 *   hourPattern.
 * @returns {{high: object, low: object}|null} The two entries, or null with no sales.
 */
export function endsOf(pattern) {
  const counted = pattern.filter((entry) => entry.days > 0);
  if (!counted.some((entry) => entry.value > 0)) {
    return null;
  }
  return {
    high: counted.reduce((best, entry) => (entry.value > best.value ? entry : best)),
    low: counted.reduce((worst, entry) => (entry.value < worst.value ? entry : worst)),
  };
}

/**
 * Lists how far each group moved since the period before, including a group that sold
 * before and has sold nothing since.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options, with the grouping and the measure.
 * @param {{startDate: string, endDate: string}} [earlier] What to measure against. The
 *   same number of days just before, unless told otherwise.
 * @returns {Array<{key: string, now: number, before: number, difference: number}>}
 *   Biggest rise first, or nothing when the history does not cover the period before.
 */
export function movesSince(
  orders,
  options,
  earlier = previousPeriod(options.startDate, options.endDate)
) {
  if (!coversPeriod(orders, earlier.startDate)) {
    return [];
  }
  const current = buildReport(orders, options);
  const previous = buildReport(orders, { ...options, ...earlier });
  const nowByKey = new Map(current.rows.map((row) => [row.key, row[options.metric]]));
  const beforeByKey = new Map(previous.rows.map((row) => [row.key, row[options.metric]]));
  return [...new Set([...nowByKey.keys(), ...beforeByKey.keys()])]
    .map((key) => {
      const now = nowByKey.get(key) ?? 0;
      const before = beforeByKey.get(key) ?? 0;
      return { key, now, before, difference: now - before };
    })
    .sort((a, b) => b.difference - a.difference || a.key.localeCompare(b.key));
}

/**
 * Splits a change in revenue between the number of orders and the size of each one.
 *
 * Revenue is one times the other, so their logarithms add up and each can be given its
 * fair part of the change.
 *
 * @param {{orders: number, averageOrder: number}} now This period's totals.
 * @param {{orders: number, averageOrder: number}} before The period before's totals.
 * @returns {'orders'|'averageOrder'|'both'|null} Which did most of it, or null when
 *   either period had no sales.
 */
export function mainCause(now, before) {
  if (now.orders * now.averageOrder * before.orders * before.averageOrder === 0) {
    return null;
  }
  const byOrders = Math.log(now.orders / before.orders);
  const bySize = Math.log(now.averageOrder / before.averageOrder);
  const whole = Math.abs(byOrders) + Math.abs(bySize);
  if (whole === 0) {
    return null;
  }
  const part = Math.abs(byOrders) / whole;
  if (part >= 0.6) {
    return 'orders';
  }
  return part <= 0.4 ? 'averageOrder' : 'both';
}

/**
 * Totals only some of what was ordered, such as one dish or every pie, at menu price.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {function(object): boolean} isCounted Whether an order line counts.
 * @returns {{revenue: number, units: number, orders: number, averageOrder: number}} The
 *   totals. Orders counts each order once, however many of its lines match.
 */
export function totalsOf(orders, options, isCounted) {
  const matches = filterOrders(orders, options)
    .map((order) => order.lines.filter(isCounted))
    .filter((lines) => lines.length > 0);
  const lines = matches.flat();
  const revenue = lines.reduce((sum, line) => sum + line.priceCents * line.quantity, 0);
  return {
    revenue,
    units: lines.reduce((sum, line) => sum + line.quantity, 0),
    orders: matches.length,
    averageOrder: matches.length === 0 ? 0 : Math.round(revenue / matches.length),
  };
}

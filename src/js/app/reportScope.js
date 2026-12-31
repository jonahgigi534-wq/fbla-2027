/**
 * Works out which orders an answer about the report covers, what they are measured
 * against, and how to say so in a sentence.
 */

import { formatDay, formatMetric, formatRange, nameOf } from './reportNames.js';
import { buildReport, coversPeriod, percentChange, previousPeriod } from '../domain/reports.js';
import { addDays, daysInRange, localDateKey, startOfDay } from '../domain/localDates.js';
import { WEEKDAYS, totalsOf } from '../domain/reportPatterns.js';

/** How each measure is named in the middle of a sentence, on its own. */
export const METRIC_NAMES = {
  revenue: 'revenue',
  units: 'items sold',
  orders: 'orders',
  averageOrder: 'the average order',
};

/**
 * Turns a question into report options, starting from what the page is showing.
 *
 * @param {object} asked The question, from app/reportReading.js.
 * @param {object} view The report options on screen.
 * @returns {object} The options to answer with.
 */
export function optionsFor(asked, view) {
  const isEvery = asked.isEverywhere || (asked.topic === 'rank' && asked.groupBy === 'location');
  return {
    ...view,
    ...(asked.dates ?? {}),
    metric: asked.metric ?? view.metric,
    locationId: asked.places[0] ?? (isEvery ? '' : view.locationId),
    orderTypeId: asked.orderTypes[0] ?? view.orderTypeId,
  };
}

/**
 * Finds what a stretch of days is measured against: the same number of days just before,
 * or for one day the same weekday a week earlier, since a Saturday is no match for a
 * Friday.
 *
 * @param {object} options The report options.
 * @returns {{startDate: string, endDate: string, words: string}} The earlier stretch,
 *   and how to name it.
 */
export function baselineFor({ startDate, endDate }) {
  if (startDate === endDate) {
    const day = addDays(startDate, -7);
    return { startDate: day, endDate: day, words: `the ${weekdayOf(day)} before` };
  }
  return {
    ...previousPeriod(startDate, endDate),
    words: `the ${daysInRange(startDate, endDate)} days before`,
  };
}

/**
 * Names the weekday of a date.
 *
 * @param {string} date A date.
 * @returns {string} Such as "Saturday".
 */
function weekdayOf(date) {
  return WEEKDAYS[startOfDay(date).getDay()];
}

/**
 * Totals the orders an answer covers, now and in the stretch before.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {object|null} food The dish or part of the menu asked about, if any.
 * @returns {{now: object, before: object|null, baseline: object}} The totals. Before is
 *   null when the history does not reach back that far.
 */
export function totalsFor(orders, options, food = null) {
  const total = (settings) =>
    food
      ? totalsOf(orders, settings, (line) => food.itemIds.has(line.itemId))
      : buildReport(orders, { ...settings, groupBy: 'day' }).totals;
  const baseline = baselineFor(options);
  return {
    now: total(options),
    before: coversPeriod(orders, baseline.startDate)
      ? total({ ...options, startDate: baseline.startDate, endDate: baseline.endDate })
      : null,
    baseline,
  };
}

/**
 * Says how a figure moved.
 *
 * @param {number} now The figure.
 * @param {number|null} before The figure before, or null when it is not known.
 * @param {string} metric Which measure.
 * @param {string} words What it is measured against.
 * @returns {string} Such as "up 4.1% from $3,640.20 in the 30 days before", or empty
 *   when there is nothing to measure against.
 */
export function changeWords(now, before, metric, words) {
  if (before === null) {
    return '';
  }
  const change = percentChange(now, before);
  if (change === null) {
    return now === 0 ? '' : `up from none ${words.startsWith('the ') ? 'in ' : ''}${words}`;
  }
  if (change === 0) {
    return `level with ${words}`;
  }
  return `${change > 0 ? 'up' : 'down'} ${Math.abs(change)}% from ${formatMetric(before, metric)} ${/^the \d/.test(words) ? 'in' : 'on'} ${words}`;
}

/**
 * Names the dates an answer covers.
 *
 * @param {object} options The report options.
 * @param {string} today Today's date.
 * @returns {string} Such as "from Dec 2 to Dec 31, 2026", "today so far", or "on Thu,
 *   Dec 24, 2026".
 */
export function datesInWords({ startDate, endDate }, today) {
  if (startDate === endDate) {
    return startDate === today ? 'today so far' : `on ${formatRange(startDate, endDate)}`;
  }
  return `from ${formatRange(startDate, endDate)}`;
}

/**
 * Names whose orders an answer covers.
 *
 * @param {object} options The report options.
 * @returns {string} Such as "Katy delivery", "All restaurants", or "Pickup".
 */
export function scopeInWords({ locationId, orderTypeId }) {
  const place = locationId ? nameOf('location', locationId) : '';
  const type = orderTypeId ? nameOf('orderType', orderTypeId) : '';
  if (place && type) {
    return `${place} ${type.toLowerCase()}`;
  }
  return place || type || 'All restaurants';
}

/**
 * Names whose orders an answer covers, to put at the end of a sentence.
 *
 * @param {object} options The report options.
 * @returns {string} Such as " at Katy for delivery", or nothing for the whole report.
 */
export function scopeAtEnd({ locationId, orderTypeId }) {
  const place = locationId ? ` at ${nameOf('location', locationId)}` : '';
  return `${place}${orderTypeId ? ` for ${nameOf('orderType', orderTypeId).toLowerCase()}` : ''}`;
}

/**
 * Writes a figure with what it counts.
 *
 * @param {number} value The figure.
 * @param {string} metric Which measure.
 * @returns {string} Such as "$120.50 in revenue", "103 orders", or "$33.80 an order".
 */
export function measured(value, metric) {
  const figure = formatMetric(value, metric);
  switch (metric) {
    case 'revenue':
      return `${figure} in revenue`;
    case 'orders':
      return `${figure} ${value === 1 ? 'order' : 'orders'}`;
    case 'averageOrder':
      return `${figure} an order`;
    default:
      return `${figure} sold`;
  }
}

/**
 * Says there is nothing to report, and when the history starts if that is why.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {string} today Today's date.
 * @returns {string} The sentence.
 */
export function nothingFound(orders, options, today) {
  const dates = orders.map((order) => localDateKey(order.placedAt));
  const first = dates.reduce((earliest, date) => (date < earliest ? date : earliest), today);
  const why = options.startDate < first ? ` The order history starts on ${formatDay(first)}.` : '';
  return `There are no orders${scopeAtEnd(options)} ${datesInWords(options, today)}.${why}`;
}

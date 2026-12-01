/**
 * Calendar dates as the restaurant sees them, in local time.
 *
 * Orders are stored with toISOString, which is UTC. Reading the date straight off
 * that string put every order placed after 6 pm in Houston on the next day, and the
 * evening is the busiest stretch, so the day totals, the date filter, and the period
 * comparison were all off. Every report date goes through here instead.
 *
 * Dates are passed around as 'YYYY-MM-DD' strings, which sort and compare correctly
 * as plain text.
 */

/** Milliseconds in a day, for counting the days between two midnights. */
const MS_PER_DAY = 86400000;

/**
 * Writes a moment as its local calendar date.
 *
 * @param {Date|string} moment A Date, or an ISO timestamp such as an order's placedAt.
 * @returns {string} The local date, such as '2026-11-30'.
 */
export function localDateKey(moment) {
  const date = moment instanceof Date ? moment : new Date(moment);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Turns a date string into local midnight on that day.
 *
 * @param {string} isoDate A date such as '2026-11-30'.
 * @returns {Date} Midnight at the start of it, local time.
 */
export function startOfDay(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Moves a date forward or back by whole days.
 *
 * Done on the calendar rather than by adding hours, so the day the clocks change
 * still moves by exactly one date.
 *
 * @param {string} isoDate A date such as '2026-11-30'.
 * @param {number} days How many days to move, negative for earlier.
 * @returns {string} The new date.
 */
export function addDays(isoDate, days) {
  const date = startOfDay(isoDate);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

/**
 * Counts the days in a range, both ends included.
 *
 * @param {string} startDate The first day.
 * @param {string} endDate The last day.
 * @returns {number} How many days, so the same date twice is 1.
 */
export function daysInRange(startDate, endDate) {
  return Math.round((startOfDay(endDate) - startOfDay(startDate)) / MS_PER_DAY) + 1;
}

/**
 * Lists every date in a range, both ends included.
 *
 * @param {string} startDate The first day.
 * @param {string} endDate The last day.
 * @returns {string[]} Each date in order, or nothing when the range runs backwards.
 */
export function eachDate(startDate, endDate) {
  const count = daysInRange(startDate, endDate);
  return Array.from({ length: Math.max(count, 0) }, (_, index) => addDays(startDate, index));
}

/**
 * Finds the Sunday that starts the week a date falls in.
 *
 * @param {string} isoDate A date.
 * @returns {string} The Sunday on or before it.
 */
export function weekStart(isoDate) {
  return addDays(isoDate, -startOfDay(isoDate).getDay());
}

/**
 * Gives the date a number of days before today.
 *
 * @param {number} days How far back, 0 for today.
 * @param {Date} [now] The moment to count back from.
 * @returns {string} The date.
 */
export function daysAgo(days, now = new Date()) {
  return addDays(localDateKey(now), -days);
}

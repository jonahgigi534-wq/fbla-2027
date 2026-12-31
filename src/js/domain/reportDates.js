/**
 * Reads the dates in a question about the sales report, such as "last week", "in
 * November", "on Dec 24", or "the past 14 days".
 */

import { addDays, localDateKey, startOfDay, weekStart } from './localDates.js';

/** Month names. The first three letters of each are enough to spot one. */
const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

/** Days of the week, Sunday first. */
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** A month name, whole or shortened. */
const MONTH_PATTERN =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';

/** Longest stretch "the past N days" can ask for. */
const LONGEST_DAYS = 366;

/**
 * Writes a year, month, and day as a date, or null when there is no such day.
 *
 * @param {number} year The year.
 * @param {number} month 0 to 11.
 * @param {number} day The day of the month.
 * @returns {string|null} Such as '2026-12-24'.
 */
function dateFrom(year, month, day) {
  const date = new Date(year, month, day);
  return date.getMonth() === month && date.getDate() === day ? localDateKey(date) : null;
}

/**
 * Gives the whole of a month, up to today when it is this one.
 *
 * @param {number} year The year.
 * @param {number} month 0 to 11, or outside it to reach another year.
 * @param {string} today Today's date.
 * @returns {{startDate: string, endDate: string}} The month.
 */
function wholeMonth(year, month, today) {
  const startDate = localDateKey(new Date(year, month, 1));
  const end = localDateKey(new Date(year, month + 1, 0));
  return { startDate, endDate: end > today && startDate <= today ? today : end };
}

/**
 * Reads one named day, such as "dec 24" or "12/24", as the latest one not in the future.
 *
 * @param {string} text The question in lowercase.
 * @param {string} today Today's date.
 * @returns {string|null} The date, or null when none is named.
 */
function namedDay(text, today) {
  const written = text.match(
    new RegExp(`\\b(${MONTH_PATTERN})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?! days)`)
  );
  const slashed = text.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (!written && !slashed) {
    return null;
  }
  const month = written
    ? MONTHS.findIndex((name) => name.startsWith(written[1].slice(0, 3)))
    : Number(slashed[1]) - 1;
  const day = Number(written ? written[2] : slashed[2]);
  const year = startOfDay(today).getFullYear();
  const thisYear = dateFrom(year, month, day);
  return thisYear !== null && thisYear > today ? dateFrom(year - 1, month, day) : thisYear;
}

/**
 * Reads a month asked about as a whole, such as "in november".
 *
 * @param {string} text The question in lowercase.
 * @param {string} today Today's date.
 * @returns {{startDate: string, endDate: string}|null} The latest such month.
 */
function namedMonth(text, today) {
  // "May" and "march" are ordinary words too, so those need "in" in front of them.
  const found =
    text.match(new RegExp(`\\b(?:in|during|for|of) (${MONTH_PATTERN})\\b`)) ??
    text.match(/\b(january|february|april|june|july|august|september|october|november|december)\b/);
  if (!found) {
    return null;
  }
  const now = startOfDay(today);
  const month = MONTHS.findIndex((name) => name.startsWith(found[1].slice(0, 3)));
  return wholeMonth(now.getFullYear() - (month > now.getMonth() ? 1 : 0), month, today);
}

/**
 * Reads "today", "yesterday", or the latest of a named weekday, as in "last Saturday" or
 * "how did Saturday go".
 * "Saturdays" is about all of them, so it is left alone.
 *
 * @param {string} text The question in lowercase.
 * @param {string} today Today's date.
 * @returns {string|null} The date, or null when none is named.
 */
function nearbyDay(text, today) {
  if (/\b(?:today|tonight|so far today)\b/.test(text)) {
    return today;
  }
  if (/\byesterday\b/.test(text)) {
    return addDays(today, -1);
  }
  const weekday = text.match(new RegExp(`\\b(${DAYS.join('|')})\\b`));
  if (!weekday) {
    return null;
  }
  const back = (startOfDay(today).getDay() - DAYS.indexOf(weekday[1]) + 7) % 7;
  return addDays(today, back === 0 && /\blast\b/.test(text) ? -7 : -back);
}

/**
 * Reads a stretch of days, such as "this month" or "the past two weeks".
 *
 * @param {string} text The question in lowercase.
 * @param {string} today Today's date.
 * @returns {{startDate: string, endDate: string}|null} The stretch.
 */
function nearbyStretch(text, today) {
  const counted = text.match(
    /\b(?:last|past|previous) (\d{1,3}|two|three|four) (day|week|month)s?\b/
  );
  if (counted) {
    const count = { two: 2, three: 3, four: 4 }[counted[1]] ?? Number(counted[1]);
    const days = count * { day: 1, week: 7, month: 30 }[counted[2]];
    return days >= 1 && days <= LONGEST_DAYS
      ? { startDate: addDays(today, 1 - days), endDate: today }
      : null;
  }
  const now = startOfDay(today);
  if (/\bthis week\b/.test(text)) {
    return { startDate: weekStart(today), endDate: today };
  }
  if (/\b(?:last|previous|past) week\b/.test(text)) {
    const end = addDays(weekStart(today), -1);
    return { startDate: weekStart(end), endDate: end };
  }
  if (/\bthis month\b/.test(text)) {
    return wholeMonth(now.getFullYear(), now.getMonth(), today);
  }
  if (/\b(?:last|previous|past) month\b/.test(text)) {
    return wholeMonth(now.getFullYear(), now.getMonth() - 1, today);
  }
  return null;
}

/**
 * Finds the dates a question is about.
 *
 * @param {string} question Whatever was typed.
 * @param {string} today Today's date.
 * @returns {{startDate: string, endDate: string}|null} The range, or null when the
 *   question names none and the report's own dates apply.
 */
export function readDates(question, today) {
  const text = question.toLowerCase().replace(/\s+/g, ' ');
  // "Compared to last month" names what to measure against, which is not the range.
  const asked = text.replace(
    /\b(?:than|vs\.?|versus|compared (?:to|with)|since) (?:the )?(?:last|previous|past) (?:week|month|\d+ days)\b/g,
    ''
  );
  const day = namedDay(asked, today) ?? nearbyDay(asked, today);
  if (day) {
    return { startDate: day, endDate: day };
  }
  return nearbyStretch(asked, today) ?? namedMonth(asked, today);
}

/**
 * The Pie Assistant's answers about opening hours: now, on a day, or at a time.
 *
 * When the one restaurant asked about is closed, the answer names the nearest open one.
 */

import { nearestFirst } from './geo.js';
import { describeStatus, formatMinute, isOpenAllDay, isOpenAt, MINUTES_PER_DAY } from './hours.js';
import { listOf } from './menuAnswers.js';

/**
 * Reads the days a question asks about.
 *
 * @param {string} text The corrected question.
 * @param {Date} now The current moment.
 * @param {string[]} dayNames Day names, Sunday first.
 * @returns {number[]} Day indexes, empty when no day is named.
 */
function daysIn(text, now, dayNames) {
  const today = now.getDay();
  const named = dayNames
    .map((name, index) => ({ index, name: name.toLowerCase() }))
    .filter(({ name }) => new RegExp(`\\b${name}s?\\b`).test(text))
    .map(({ index }) => index);
  if (/\bweekends?\b/.test(text)) {
    named.push(6, 0);
  }
  if (/\btomorrow\b/.test(text)) {
    named.push((today + 1) % 7);
  }
  return named;
}

/**
 * Reads a clock time such as 3am, 10:30 pm, noon, or midnight.
 *
 * @param {string} raw The question as typed.
 * @returns {number|null} Minutes past midnight, or null when no time is given.
 */
export function timeIn(raw) {
  const text = raw.toLowerCase();
  if (/\bnoon\b/.test(text)) {
    return MINUTES_PER_DAY / 2;
  }
  if (/\bmidnight\b/.test(text)) {
    return 0;
  }
  const match = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m|p\.m)\b/);
  if (!match || Number(match[1]) > 12 || Number(match[1]) === 0) {
    return null;
  }
  const hour = (Number(match[1]) % 12) + (match[3].startsWith('p') ? 12 : 0);
  return hour * 60 + Number(match[2] ?? 0);
}

/**
 * Says when a restaurant is open on one day of the week.
 *
 * @param {object} location A restaurant.
 * @param {number} day Day index, Sunday is 0.
 * @returns {string} Such as 'open 7:00 AM to midnight'.
 */
function hoursOn(location, day) {
  if (isOpenAllDay(location, day)) {
    return 'open 24 hours';
  }
  const { openMinute, closeMinute } = location.hours[day];
  const end = closeMinute >= MINUTES_PER_DAY ? 'midnight' : formatMinute(closeMinute);
  return `open ${formatMinute(openMinute)} to ${end}`;
}

/**
 * Names the nearest restaurant that is open, for when the one asked about is not.
 *
 * @param {object} closed The restaurant that is closed.
 * @param {object[]} locations Every restaurant.
 * @param {Date} moment When it has to be open.
 * @param {string} when 'now' or 'then'.
 * @returns {string} A sentence with a space before it, or an empty string.
 */
function openElsewhere(closed, locations, moment, when) {
  const open = locations.filter((location) => isOpenAt(location, moment));
  if (open.length === 0) {
    return '';
  }
  const [{ location, miles }] = nearestFirst(open, closed);
  return ` ${location.name} is open ${when}, about ${Math.round(miles)} miles from ${closed.name}.`;
}

/**
 * Answers whether restaurants are open at a time.
 *
 * @param {object[]} locations The restaurants asked about.
 * @param {number} minute Minutes past midnight.
 * @param {object} when The days asked about, now, dayNames, and every restaurant.
 * @returns {string} The answer.
 */
function openAtTime(locations, minute, { days, now, dayNames, every }) {
  // Midnight is the start of the next day, which is when the doors close.
  const day = days[0] ?? (minute === 0 ? (now.getDay() + 1) % 7 : now.getDay());
  const moment = new Date(now);
  moment.setDate(moment.getDate() + ((day - now.getDay() + 7) % 7));
  moment.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  const open = locations.filter((location) => isOpenAt(location, moment));
  const time = `${minute === 0 ? 'midnight' : formatMinute(minute)}${days.length > 0 ? ` on ${dayNames[day]}` : ''}`;
  if (locations.length === 1) {
    const [only] = locations;
    const elsewhere = open.length > 0 ? '' : openElsewhere(only, every, moment, 'then');
    return `${open.length > 0 ? 'Yes' : 'No'}, ${only.name} is ${open.length > 0 ? 'open' : 'closed'} at ${time}. Its hours: ${only.hoursLabel}.${elsewhere}`;
  }
  if (open.length === 0) {
    return `None of the restaurants are open at ${time}.`;
  }
  return open.length === locations.length
    ? `Yes, all six restaurants are open at ${time}.`
    : `At ${time}, ${listOf(open.map((location) => location.name))} ${open.length === 1 ? 'is' : 'are'} open and the others are closed.`;
}

/**
 * Answers a question about opening hours.
 *
 * @param {object[]} named The restaurants named, or an empty array for all of them.
 * @param {string} text The corrected question.
 * @param {string} raw The question as typed.
 * @param {object} context locations, now, and dayNames.
 * @returns {string} The answer.
 */
export function answerHours(named, text, raw, { locations, now, dayNames }) {
  const about = named.length > 0 ? named : locations;
  const days = daysIn(text, now, dayNames);
  const minute = timeIn(raw);
  if (minute !== null) {
    return openAtTime(about, minute, { days, now, dayNames, every: locations });
  }
  if (/\b24\b|\ball night\b/.test(text)) {
    if (named.length > 0) {
      return named
        .map((location) => {
          const isAlways = location.hours.every((_, day) => isOpenAllDay(location, day));
          return isAlways
            ? `Yes, ${location.name} is open 24 hours every day.`
            : `Not every day. ${location.name}'s hours: ${location.hoursLabel}.`;
        })
        .join(' ');
    }
    const always = about.filter((location) =>
      location.hours.every((_, d) => isOpenAllDay(location, d))
    );
    const some = about.filter(
      (location) =>
        !always.includes(location) && location.hours.some((_, d) => isOpenAllDay(location, d))
    );
    const parts = [
      ...always.map((location) => `${location.name} is open 24 hours every day.`),
      ...some.map((location) => `${location.name}: ${location.hoursLabel}.`),
    ];
    const rest =
      about.length > parts.length ? ' The others open at 7:00 AM and close at midnight.' : '';
    return `${parts.join(' ')}${rest}`.trim();
  }
  if (days.length > 0) {
    return days
      .map((day) => {
        const groups = new Map();
        for (const location of about) {
          const hours = hoursOn(location, day);
          groups.set(hours, [...(groups.get(hours) ?? []), location.name]);
        }
        const parts = [...groups].map(
          ([hours, names]) => `${listOf(names)} ${names.length === 1 ? 'is' : 'are'} ${hours}`
        );
        return `On ${dayNames[day]}, ${parts.join(', and ')}.`;
      })
      .join(' ');
  }
  if (named.length > 0) {
    return named
      .map((location) => {
        const status = describeStatus(location, now, dayNames).text;
        const isAlone = named.length === 1 && !isOpenAt(location, now);
        const elsewhere = isAlone ? openElsewhere(location, locations, now, 'now') : '';
        return `${location.name}: ${status}. Its hours: ${location.hoursLabel}.${elsewhere}`;
      })
      .join(' ');
  }
  const open = locations.filter((location) => isOpenAt(location, now)).length;
  const count = open === locations.length ? 'All six' : `${open} of the six`;
  const lines = locations.map(
    (location) => `${location.name}: ${describeStatus(location, now, dayNames).text}`
  );
  return `${count} restaurants ${open === 1 ? 'is' : 'are'} open right now. ${lines.join('. ')}.`;
}

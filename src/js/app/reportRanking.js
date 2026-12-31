/**
 * The report assistant's answers about best and worst: dishes, restaurants, days, and
 * hours, and what is about to run out.
 */

import { formatMetric, nameOf } from './reportNames.js';
import { datesInWords, measured, nothingFound, scopeAtEnd } from './reportScope.js';
import { ALL_ITEMS } from '../data/menu.js';
import { LOW_STOCK_THRESHOLD, stockFor } from '../domain/inventory.js';
import { addDays } from '../domain/localDates.js';
import { endsOf, hourPattern, weekdayPattern } from '../domain/reportPatterns.js';
import { buildReport, sortRows } from '../domain/reports.js';
import { countOf } from '../domain/words.js';

/** How many rows a list shows. */
const ROWS_SHOWN = 5;

/** How far back sales are counted when saying how fast something is selling. */
const RECENT_DAYS = 7;

/**
 * Says which day of the week or hour is busiest and slowest.
 *
 * @param {'weekday'|'hour'} kind Which pattern.
 * @param {boolean} wantsLow Whether the slow end was asked for.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function patternAnswer(kind, wantsLow, { orders, options, today }) {
  const pattern = (kind === 'weekday' ? weekdayPattern : hourPattern)(orders, options, today);
  const ends = endsOf(pattern);
  if (!ends) {
    return { text: nothingFound(orders, options, today), options };
  }
  const { metric } = options;
  const average = metric === 'averageOrder' ? '' : ' on average';
  const write = (entry) => `${entry.label}, with ${measured(entry.value, metric)}${average}`;
  const [asked, other] = wantsLow ? [ends.low, ends.high] : [ends.high, ends.low];
  const [askedWord, otherWord] = wantsLow ? ['slowest', 'busiest'] : ['busiest', 'slowest'];
  const sorted = [...pattern]
    .filter((entry) => entry.days > 0)
    .sort((a, b) => (wantsLow ? a.value - b.value : b.value - a.value));
  return {
    text: `The ${askedWord} ${kind === 'weekday' ? 'day' : 'hour'}${scopeAtEnd(options)} is ${write(asked)}. The ${otherWord} is ${write(other)}.`,
    list: sorted
      .slice(0, ROWS_SHOWN)
      .map((entry) => ({ label: entry.label, value: formatMetric(entry.value, metric) })),
    options: { ...options, groupBy: kind === 'weekday' ? 'day' : 'hour' },
  };
}

/**
 * Says what share of the menu asked about sold nothing, for a question about the worst
 * sellers.
 *
 * @param {number} sold How many different items sold.
 * @param {object|null} food The part of the menu asked about, if any.
 * @returns {string} A sentence to put first, or nothing when everything sold.
 */
function unsoldNote(sold, food) {
  const total = food ? food.itemIds.size : ALL_ITEMS.length;
  const unsold = total - sold;
  return unsold > 0
    ? `${countOf(unsold, 'item')} of ${total} did not sell at all. Of those that did, `
    : '';
}

/**
 * Ranks dishes, restaurants, order types, or dates, or finds the busiest time.
 *
 * @param {object} asked The question.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
export function rankAnswer(asked, context) {
  const { orders, today } = context;
  const isBusy = /\b(?:busy|busiest|slow|slowest|quiet|quietest|rush|peak)\b/.test(asked.text);
  const groupBy = asked.groupBy ?? (asked.food ? 'item' : isBusy ? 'weekday' : 'item');
  // "Best seller" means the most sold, unless the question brings up money.
  const metric =
    asked.metric === 'averageOrder' || asked.metric === 'orders' || groupBy !== 'item'
      ? context.options.metric
      : asked.metric === 'revenue'
        ? 'revenue'
        : 'units';
  const options = { ...context.options, metric };
  if (groupBy === 'weekday' || groupBy === 'hour') {
    return patternAnswer(groupBy, asked.wantsLow, { ...context, options });
  }

  const all = buildReport(orders, { ...options, groupBy }).rows;
  const isByItem = groupBy === 'item';
  const rows = sortRows(
    isByItem && asked.food ? all.filter((row) => asked.food.itemIds.has(row.key)) : all,
    metric,
    asked.wantsLow ? 'asc' : 'desc'
  );
  if (rows.length === 0) {
    return {
      text: asked.food
        ? `No ${asked.food.name} sold ${datesInWords(options, today)}.`
        : nothingFound(orders, options, today),
      options,
    };
  }

  const top = rows.filter((row) => row[metric] === rows[0][metric]);
  const names = top.slice(0, 2).map((row) => nameOf(groupBy, row.key));
  const figure = measured(rows[0][metric], metric);
  const place = asked.wantsLow ? 'last' : 'first';
  const when = `${datesInWords(options, today)}${scopeAtEnd(options)}`;
  const lead =
    top.length === 1
      ? `${names[0]} comes ${place}, with ${figure} ${when}`
      : `${top.length} tie for ${place} with ${figure} each ${when}, including ${names.join(' and ')}`;
  const unsold = asked.wantsLow && isByItem ? unsoldNote(rows.length, asked.food) : '';
  return {
    text: `${unsold}${lead}.`,
    list: rows.slice(0, ROWS_SHOWN).map((row) => ({
      label: nameOf(groupBy, row.key),
      value: formatMetric(row[metric], metric),
    })),
    options: { ...options, groupBy },
  };
}

/**
 * Lists what is sold out or nearly so, with the fastest sellers first, since those are
 * the ones worth making more of.
 *
 * @param {object} context The orders, the options, today, and staff's stock changes.
 * @returns {object} The answer.
 */
export function stockAnswer({ orders, options, today, stockOverrides }) {
  const recent = buildReport(orders, {
    startDate: addDays(today, 1 - RECENT_DAYS),
    endDate: today,
    groupBy: 'item',
  });
  const soldById = new Map(recent.rows.map((row) => [row.key, row.units]));
  const low = ALL_ITEMS.map((item) => ({
    name: item.name,
    left: stockFor(item, stockOverrides),
    sold: soldById.get(item.id) ?? 0,
  }))
    .filter((item) => item.left <= LOW_STOCK_THRESHOLD)
    .sort((a, b) => b.sold - a.sold || a.left - b.left);
  if (low.length === 0) {
    return {
      text: `Nothing is low. Every item has more than ${LOW_STOCK_THRESHOLD} left.`,
      options,
    };
  }
  const soldOut = low.filter((item) => item.left === 0).length;
  const parts = [
    soldOut > 0 ? `${countOf(soldOut, 'item')} sold out` : '',
    low.length > soldOut
      ? `${countOf(low.length - soldOut, 'item')} down to ${LOW_STOCK_THRESHOLD} or fewer`
      : '',
  ].filter(Boolean);
  return {
    text: `${parts.join(' and ')}. The ones selling fastest this week come first:`,
    list: low.slice(0, ROWS_SHOWN).map((item) => ({
      label: item.name,
      value: item.left === 0 ? 'Sold out' : `${item.left} left`,
    })),
    options,
    path: '/manager/inventory',
  };
}

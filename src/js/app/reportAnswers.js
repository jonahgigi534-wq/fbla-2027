/**
 * The report assistant's own answers, worked out on this device from the same orders and
 * the same functions as the page beside it.
 *
 * Each answer is a sentence or two, sometimes a short list, and the report settings that
 * show the same figures on the page.
 */

import { formatMetric, nameOf } from './reportNames.js';
import { readReportQuestion, withLastQuestion } from './reportReading.js';
import { rankAnswer, stockAnswer } from './reportRanking.js';
import {
  METRIC_NAMES,
  baselineFor,
  changeWords,
  datesInWords,
  measured,
  nothingFound,
  optionsFor,
  scopeAtEnd,
  scopeInWords,
  totalsFor,
} from './reportScope.js';
import { buildReport } from '../domain/reports.js';
import { endsOf, mainCause, movesSince, weekdayPattern } from '../domain/reportPatterns.js';
import { formatUSD } from '../domain/money.js';

/** How many rises or falls a list shows. */
const MOVES_SHOWN = 5;

/** Said when a question is not about the report. */
const NOT_UNDERSTOOD =
  'I can only answer from this sales report. Ask about revenue, orders, a dish, a restaurant, or a stretch of days, such as “how did Katy do last week”.';

/** Things people ask that no order records, and what to say instead. */
const NOT_RECORDED = [
  {
    pattern: /\b(?:profit|margin|costs?|expenses|wages|payroll)\b/,
    text: 'Orders record what customers paid, not what the food or staff cost, so there is no profit figure here. I can give you revenue.',
  },
  {
    pattern: /\b(?:forecast|predict|tomorrow|next (?:week|month|year))\b/,
    text: 'I only know orders that have already been placed, so I cannot tell you what comes next. I can show you which days and hours are usually busiest.',
  },
  {
    pattern: /\b(?:phone|email|address|(?:customers?|peoples?) names?|names? of|who ordered)\b/,
    text: 'I do not look at customer details. I only add up what was ordered.',
  },
];

/**
 * Capitalizes the first letter of a sentence.
 *
 * @param {string} text The sentence.
 * @returns {string} The same, starting with a capital.
 */
function sentence(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Lists the biggest rises or falls of a grouping.
 *
 * @param {object} context The orders, options, and grouping.
 * @param {boolean} wantsFalls Whether to list falls, biggest first.
 * @returns {object[]} Entries from movesSince.
 */
function biggestMoves({ orders, options, groupBy }, wantsFalls) {
  const moves = movesSince(orders, { ...options, groupBy }, baselineFor(options));
  return wantsFalls
    ? [...moves].reverse().filter((move) => move.difference < 0)
    : moves.filter((move) => move.difference > 0);
}

/**
 * Writes how far something moved, with its sign.
 *
 * @param {number} difference The change, in cents for money.
 * @param {string} metric Which measure.
 * @returns {string} Such as "+$120.50" or "-14".
 */
function signed(difference, metric) {
  return `${difference < 0 ? '-' : '+'}${formatMetric(Math.abs(difference), metric)}`;
}

/**
 * Answers a question about one figure: a restaurant, a dish, a weekday, or the lot.
 *
 * @param {object} asked The question.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function figureAnswer(asked, { orders, options, today }) {
  if (asked.weekday !== null) {
    return weekdayAnswer(asked.weekday, { orders, options, today });
  }
  const { now, before, baseline } = totalsFor(orders, options, asked.food);
  const isToday = options.startDate === today;
  const { metric } = options;
  const when = datesInWords(options, today);
  if (now.orders === 0) {
    const nothing = asked.food
      ? `No ${asked.food.name} sold ${when}.`
      : nothingFound(orders, options, today);
    return { text: nothing, options };
  }
  const change = isToday
    ? ''
    : changeWords(now[metric], before && before[metric], metric, baseline.words);
  const tail = change ? ` ${sentence(METRIC_NAMES[metric])}: ${change}.` : '';
  if (asked.food) {
    return {
      text: `${sentence(asked.food.name)}: ${now.units.toLocaleString('en-US')} sold ${when}${scopeAtEnd(options)}, worth ${formatUSD(now.revenue)} at menu price.${tail}`,
      options: { ...options, groupBy: 'item' },
    };
  }
  // The figure asked about goes first, and the others that explain it follow.
  const others = ['revenue', 'orders', 'averageOrder'].filter((id) => id !== metric);
  return {
    text: `${scopeInWords(options)}: ${measured(now[metric], metric)} ${when}, with ${others.map((id) => measured(now[id], id)).join(' and ')}.${tail}`,
    options,
  };
}

/**
 * Answers a question about one day of the week, such as "how are Saturdays".
 *
 * @param {number} weekday 0 for Sunday.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function weekdayAnswer(weekday, { orders, options, today }) {
  const pattern = weekdayPattern(orders, options, today);
  const day = pattern[weekday];
  const rank = pattern.filter((entry) => entry.value > day.value).length + 1;
  const places = ['the busiest', 'second', 'third', 'fourth', 'fifth', 'sixth', 'the slowest'];
  return {
    text: `An average ${day.label}${scopeAtEnd(options)} has ${measured(day.value, options.metric)}, which ranks it ${places[rank - 1]} of the seven days.`,
    options: { ...options, groupBy: 'day' },
  };
}

/**
 * Compares two or more restaurants or order types.
 *
 * @param {object} asked The question.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function versusAnswer(asked, { orders, options, today }) {
  const isPlaces = asked.places.length > 1;
  const groupBy = isPlaces ? 'location' : 'orderType';
  const filter = isPlaces ? 'locationId' : 'orderTypeId';
  const { metric } = options;
  const sides = (isPlaces ? asked.places : asked.orderTypes)
    .map((id) => ({
      name: nameOf(groupBy, id),
      value: totalsFor(orders, { ...options, [filter]: id }).now[metric],
    }))
    .sort((a, b) => b.value - a.value);
  const [first, second] = sides;
  const lead =
    first.value === second.value
      ? `${first.name} and ${second.name} are level`
      : `${first.name} is ahead of ${second.name} by ${formatMetric(first.value - second.value, metric)}`;
  return {
    text: `${lead} on ${METRIC_NAMES[metric]} ${datesInWords(options, today)}.`,
    list: sides.map((side) => ({ label: side.name, value: formatMetric(side.value, metric) })),
    options: { ...options, [filter]: '', groupBy },
  };
}

/**
 * Lists what grew or fell the most.
 *
 * @param {object} asked The question.
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function movesAnswer(asked, { orders, options, today }) {
  const wantsFalls =
    asked.wantsLow ||
    /\b(?:fell|fall|falling|drop|dropped|dropping|down|declin\w*|worse|lost)\b/.test(asked.text);
  // Weekdays and hours have their own chart. For what moved, a part of the menu says more.
  const isSplit = ['item', 'category', 'location', 'orderType'].includes(asked.groupBy);
  const groupBy = isSplit ? asked.groupBy : 'category';
  const moves = biggestMoves({ orders, options, groupBy }, wantsFalls).slice(0, MOVES_SHOWN);
  const { metric } = options;
  const { words } = baselineFor(options);
  if (moves.length === 0) {
    return {
      text: `Nothing ${wantsFalls ? 'fell' : 'grew'} ${datesInWords(options, today)}, or the history does not reach back to ${words}.`,
      options,
    };
  }
  const [top] = moves;
  return {
    text: `${nameOf(groupBy, top.key)} ${wantsFalls ? 'fell' : 'grew'} the most in ${METRIC_NAMES[metric]}, from ${formatMetric(top.before, metric)} to ${formatMetric(top.now, metric)}, against ${words}.`,
    list: moves.map((move) => ({
      label: nameOf(groupBy, move.key),
      value: signed(move.difference, metric),
    })),
    options: { ...options, groupBy },
  };
}

/**
 * Explains what a change is made of: more orders or bigger ones, and where.
 *
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
function whyAnswer({ orders, options, today }) {
  const { now, before, baseline } = totalsFor(orders, options);
  if (now.orders === 0) {
    return { text: nothingFound(orders, options, today), options };
  }
  if (before === null || before.orders === 0) {
    return {
      text: `The order history does not reach back across ${baseline.words}, so there is no change to explain. Try a shorter range.`,
      options,
    };
  }
  const { metric } = options;
  const isDown = now[metric] < before[metric];
  const change = changeWords(now[metric], before[metric], metric, baseline.words);
  const causes = {
    orders: `Most of that is ${isDown ? 'fewer' : 'more'} orders: ${now.orders} against ${before.orders}.`,
    averageOrder: `Most of that is ${isDown ? 'smaller' : 'bigger'} orders: ${formatUSD(now.averageOrder)} each against ${formatUSD(before.averageOrder)}.`,
    both: `The number of orders and the size of each one both played a part: ${now.orders} orders against ${before.orders}, at ${formatUSD(now.averageOrder)} each against ${formatUSD(before.averageOrder)}.`,
  };
  const cause = metric === 'revenue' ? (causes[mainCause(now, before)] ?? '') : '';
  const splits = options.locationId ? ['orderType', 'category'] : ['location', 'category'];
  const moves = splits.flatMap((groupBy) =>
    biggestMoves({ orders, options, groupBy }, isDown)
      .slice(0, 2)
      .map((move) => ({
        label: nameOf(groupBy, move.key),
        value: signed(move.difference, metric),
      }))
  );
  return {
    text: [
      `${options.locationId || options.orderTypeId ? `${scopeInWords(options)} ${METRIC_NAMES[metric]}` : sentence(METRIC_NAMES[metric])}: ${change}.`,
      cause,
      moves.length > 0 ? `The biggest ${isDown ? 'drops' : 'rises'} were here:` : '',
    ]
      .filter(Boolean)
      .join(' '),
    list: moves,
    options: { ...options, groupBy: splits[0] },
  };
}

/**
 * Sums up the report in a few sentences. Also the first thing the assistant says.
 *
 * @param {object} context The orders, the options, and today.
 * @returns {object} The answer.
 */
export function summaryAnswer({ orders, options, today }) {
  const { now, before, baseline } = totalsFor(orders, options);
  if (now.orders === 0) {
    return { text: nothingFound(orders, options, today), options };
  }
  const isToday = options.startDate === today;
  const change = isToday
    ? ''
    : changeWords(now.revenue, before && before.revenue, 'revenue', baseline.words);
  const parts = [`${formatUSD(now.revenue)} in revenue${change ? `, ${change}` : ''}.`];

  const groupBy = options.locationId ? 'category' : 'location';
  const settings = { orders, options: { ...options, metric: 'revenue' }, groupBy };
  const [rise] = isToday ? [] : biggestMoves(settings, false);
  const [fall] = isToday ? [] : biggestMoves(settings, true);
  if (rise && fall) {
    parts.push(
      `${nameOf(groupBy, rise.key)} grew the most (${signed(rise.difference, 'revenue')}) and ${nameOf(groupBy, fall.key)} fell the most (${signed(fall.difference, 'revenue')}).`
    );
  }
  const week = endsOf(weekdayPattern(orders, { ...options, metric: 'orders' }, today));
  if (week && buildReport(orders, { ...options, groupBy: 'day' }).rows.length >= 7) {
    parts.push(`${week.high.label} is the busiest day and ${week.low.label} the slowest.`);
  }
  return { text: parts.join(' '), options };
}

/** What works out the answer to each kind of question. */
const ANSWERS = {
  stock: (asked, context) => stockAnswer(context),
  why: (asked, context) => (asked.food ? figureAnswer(asked, context) : whyAnswer(context)),
  moves: movesAnswer,
  summary: (asked, context) => summaryAnswer(context),
  versus: versusAnswer,
  rank: rankAnswer,
  figure: figureAnswer,
};

/**
 * Answers one question about the report.
 *
 * @param {string} question Whatever was typed.
 * @param {object} context What to answer from.
 * @param {object[]} context.orders Every order.
 * @param {object} context.view The report options on screen.
 * @param {string} context.today Today's date.
 * @param {object} context.stockOverrides Stock changes made by staff.
 * @param {object|null} [last] The question before, for a follow up.
 * @returns {{answer: object|null, note: string, asked: object}} The answer, or null with
 *   a note on what can be asked, and the question to pass back next time.
 */
export function answerReportQuestion(
  question,
  { orders, view, today, stockOverrides },
  last = null
) {
  const asked = withLastQuestion(readReportQuestion(question, today), last);
  const missing = NOT_RECORDED.find(({ pattern }) => pattern.test(asked.text));
  if (missing) {
    return { answer: { text: missing.text, options: view }, note: '', asked };
  }
  if (!asked.topic) {
    return { answer: null, note: NOT_UNDERSTOOD, asked: last ?? asked };
  }
  const context = { orders, options: optionsFor(asked, view), today, stockOverrides };
  return { answer: ANSWERS[asked.topic](asked, context), note: '', asked };
}

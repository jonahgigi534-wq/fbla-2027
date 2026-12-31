/**
 * The AI side of the report assistant: the figures it is given, and what it remembers.
 *
 * The figures are worked out fresh for each question, for the dates and filters that
 * question is about. When this throws, the built in answer is shown instead.
 */

import { askModel, getApiKey } from './aiClient.js';
import { formatMetric, nameOf } from './reportNames.js';
import { changeWords, datesInWords, scopeInWords, totalsFor } from './reportScope.js';
import { MAX_HISTORY_TURNS, buildMessages, cleanAnswer } from '../domain/aiPrompt.js';
import { hourPattern, movesSince, weekdayPattern } from '../domain/reportPatterns.js';
import { buildReportPrompt } from '../domain/reportPrompt.js';
import { METRIC_OPTIONS, buildReport, sortRows } from '../domain/reports.js';

/** How many dishes the model is given from the top of the list. */
const DISHES_GIVEN = 20;

/** The breakdowns the model is given, with the most rows of each. */
const BREAKDOWNS = [
  { groupBy: 'location', title: 'By restaurant', most: 6 },
  { groupBy: 'orderType', title: 'By order type', most: 3 },
  { groupBy: 'category', title: 'By menu category, at menu price', most: 40 },
  { groupBy: 'item', title: `Top ${DISHES_GIVEN} dishes by number sold`, most: DISHES_GIVEN },
  { groupBy: 'day', title: 'By day', most: 92 },
];

/**
 * Writes one breakdown as lines of text.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options.
 * @param {{groupBy: string, title: string, most: number}} breakdown Which one.
 * @returns {{title: string, lines: string[]}} The table.
 */
function describeBreakdown(orders, options, { groupBy, title, most }) {
  const { rows } = buildReport(orders, { ...options, groupBy });
  const sorted =
    groupBy === 'day'
      ? sortRows(rows, 'key', 'asc')
      : sortRows(rows, groupBy === 'item' ? 'units' : 'revenue');
  const moves = new Map(
    groupBy === 'day'
      ? []
      : movesSince(orders, { ...options, groupBy, metric: 'revenue' }).map((move) => [
          move.key,
          move.before,
        ])
  );
  const lines = sorted.slice(0, most).map((row) => {
    const before = moves.has(row.key)
      ? `, revenue the period before ${formatMetric(moves.get(row.key), 'revenue')}`
      : '';
    return `${nameOf(groupBy, row.key)}: ${formatMetric(row.revenue, 'revenue')}, ${row.orders} orders, ${row.units} items${before}`;
  });
  return { title, lines };
}

/**
 * Gathers every figure the model may answer from. Only totals leave this function.
 *
 * @param {object[]} orders Every order.
 * @param {object} options The report options the question is about.
 * @param {string} today Today's date.
 * @returns {{scope: string, totals: string, tables: object[]}} The figures as text.
 */
export function gatherReportFacts(orders, options, today) {
  const { now, before, baseline } = totalsFor(orders, options);
  const totals = METRIC_OPTIONS.map(({ id, label }) => {
    const change = changeWords(now[id], before && before[id], id, baseline.words);
    return `${label}: ${formatMetric(now[id], id)}${change ? `, ${change}` : ''}`;
  }).join('\n');
  const byOrders = { ...options, metric: 'orders' };
  const pattern = (title, entries) => ({
    title,
    lines: entries.map((entry) => `${entry.label}: ${entry.value}`),
  });
  return {
    scope: `${scopeInWords(options)}, ${datesInWords(options, today)}. Today is ${today}.`,
    totals,
    tables: [
      ...BREAKDOWNS.map((breakdown) => describeBreakdown(orders, options, breakdown)),
      pattern('Average orders by weekday', weekdayPattern(orders, byOrders, today)),
      pattern('Average orders a day by hour', hourPattern(orders, byOrders, today)),
    ],
  };
}

/**
 * Writes a built in answer as one piece of text, list and all.
 *
 * @param {{text: string, list?: object[]}|null} answer The answer.
 * @returns {string|null} The text, or null when there was none.
 */
export function asText(answer) {
  if (!answer) {
    return null;
  }
  const rows = (answer.list ?? []).map(({ label, value }) => `${label} ${value}`).join('; ');
  return rows ? `${answer.text} ${rows}` : answer.text;
}

/**
 * Asks the model a question about the report.
 *
 * @param {string} question What was typed.
 * @param {object} context What to answer from.
 * @param {object[]} context.orders Every order.
 * @param {object} context.options The report options the question is about.
 * @param {string} context.today Today's date.
 * @param {object|null} context.lookup The built in answer to the same question.
 * @param {object[]} context.history Earlier questions and answers, oldest first.
 * @returns {Promise<string>} The model's answer.
 * @throws {AiError} From app/aiClient.js, whenever the model could not answer.
 */
export async function askAboutReport(question, { orders, options, today, lookup, history }) {
  const systemPrompt = buildReportPrompt({
    ...gatherReportFacts(orders, options, today),
    lookup: asText(lookup),
  });
  const messages = buildMessages({ systemPrompt, history, question });
  return cleanAnswer(await askModel({ apiKey: getApiKey(), messages }));
}

/**
 * Adds a question and its answer to the conversation, dropping the oldest.
 *
 * @param {object[]} history The conversation so far.
 * @param {string} question What was asked.
 * @param {string} answer What was answered.
 * @returns {object[]} The new conversation.
 */
export function withTurn(history, question, answer) {
  return [
    ...history,
    { role: 'user', content: question },
    { role: 'assistant', content: answer },
  ].slice(-MAX_HISTORY_TURNS * 2);
}

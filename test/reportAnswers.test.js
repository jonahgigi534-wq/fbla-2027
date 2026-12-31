/**
 * Tests for the assistant on the reports screen: that it reads a question the way a
 * manager means it, that its figures match the report, and that only totals reach the AI.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerReportQuestion, summaryAnswer } from '../src/js/app/reportAnswers.js';
import { asText, gatherReportFacts, withTurn } from '../src/js/app/reportConversation.js';
import { readReportQuestion } from '../src/js/app/reportReading.js';
import { REPORT_SUGGESTIONS } from '../src/js/data/reportWords.js';
import { generateSeedOrders } from '../src/js/data/seedOrders.js';
import { buildReportPrompt } from '../src/js/domain/reportPrompt.js';
import { formatUSD } from '../src/js/domain/money.js';
import { buildReport } from '../src/js/domain/reports.js';

const TODAY = '2026-11-30';
const orders = generateSeedOrders(new Date(2026, 10, 30, 14, 30));
const view = {
  startDate: '2026-11-01',
  endDate: TODAY,
  locationId: '',
  orderTypeId: '',
  groupBy: 'category',
  metric: 'revenue',
};

/**
 * Asks one question.
 *
 * @param {string} question The question.
 * @param {object|null} [last] The question before.
 * @param {object} [stockOverrides] Stock changes made by staff.
 * @returns {object} What answerReportQuestion gave.
 */
function ask(question, last = null, stockOverrides = {}) {
  return answerReportQuestion(question, { orders, view, today: TODAY, stockOverrides }, last);
}

/** How each question should be read. */
const READINGS = [
  ['why did revenue change', { topic: 'why' }],
  ['whats the best seller', { topic: 'rank', groupBy: 'item', wantsLow: false }],
  ['worst selling pie', { topic: 'rank', wantsLow: true }],
  ['when are we busiest', { topic: 'rank' }],
  ['what time is the rush', { topic: 'rank', groupBy: 'hour' }],
  ['which restaurant is slowest', { topic: 'rank', groupBy: 'location', wantsLow: true }],
  ['how did katy do last week', { topic: 'figure', places: ['katy'] }],
  ['how are we doing', { topic: 'summary' }],
  ['katy vs cypres', { topic: 'versus', places: ['cypress', 'katy'] }],
  ['delivery or pickup', { topic: 'versus', orderTypes: ['pickup', 'delivery'] }],
  ['avrage order at fuqa', { topic: 'figure', metric: 'averageOrder', places: ['fuqua'] }],
  ['how are saturdays', { weekday: 6 }],
  ['what is running low', { topic: 'stock' }],
  ['which category fell the most', { topic: 'moves', groupBy: 'category' }],
  ['tell me a joke', { topic: null }],
];

for (const [question, expected] of READINGS) {
  test(`reads "${question}"`, () => {
    const asked = readReportQuestion(question, TODAY);
    for (const [key, value] of Object.entries(expected)) {
      assert.deepEqual(asked[key], value, key);
    }
  });
}

test('a figure is the same one the report shows', () => {
  const { totals } = buildReport(orders, { ...view, locationId: 'katy' });
  const { answer } = ask('how much did katy make');
  assert.ok(answer.text.includes(formatUSD(totals.revenue)), answer.text);
  assert.ok(answer.text.includes(`${totals.orders} orders`), answer.text);
  assert.equal(answer.options.locationId, 'katy');
});

test('dates in a question replace the dates on the page', () => {
  const { answer } = ask('sales last week');
  assert.equal(answer.options.startDate, '2026-11-22');
  assert.equal(answer.options.endDate, '2026-11-28');
});

test('a follow up keeps the question and changes what it names', () => {
  const first = ask('how did katy do last week');
  const second = ask('and cypress', first.asked);
  assert.equal(second.answer.options.locationId, 'cypress');
  assert.equal(second.answer.options.startDate, first.answer.options.startDate);
});

test('a dish is found by some of its words, and every pie by the word pie', () => {
  assert.match(ask('how many pecan pies did we sell').answer.text, /pecan pie/i);
  assert.match(ask('how much pie did we sell').answer.text, /^Pies: /);
  assert.match(ask('cheesebureger sales').answer.text, /^Cheeseburger: /);
});

test('the best seller is ranked by number sold, and by money when money is asked for', () => {
  assert.equal(ask('what sells best').answer.options.metric, 'units');
  assert.equal(ask('which dish makes the most money').answer.options.metric, 'revenue');
});

test('what is running low includes something staff just marked sold out', () => {
  const plenty = ask('what is running low').answer.text;
  const after = ask('what is running low', null, { hamburger: 0 });
  assert.notEqual(after.answer.text, plenty);
  assert.equal(after.answer.path, '/manager/inventory');
});

test('it says so when a question is about something orders do not record', () => {
  assert.match(ask('what is our profit').answer.text, /no profit figure/);
  assert.match(ask('what will sales be tomorrow').answer.text, /already been placed/);
  assert.match(ask('list the customer names').answer.text, /customer details/);
  assert.equal(ask('tell me a joke').answer, null);
});

test('dates before the history began say when it starts', () => {
  assert.match(ask('sales in june').answer.text, /history starts on/);
});

test('every suggested question gets an answer', () => {
  for (const question of REPORT_SUGGESTIONS) {
    assert.ok(ask(question).answer?.text, question);
  }
});

test('the opening summary covers an empty report without breaking', () => {
  const options = { ...view, startDate: TODAY, endDate: TODAY };
  assert.match(summaryAnswer({ orders: [], options, today: TODAY }).text, /no orders/);
});

test('the AI is given totals and never a customer', () => {
  const named = orders.map((order) => ({
    ...order,
    customer: { name: 'Zelda Quimby', phone: '7135550199', email: 'zq@example.com' },
  }));
  const lookup = asText(ask('how did katy do').answer);
  const prompt = buildReportPrompt({ ...gatherReportFacts(named, view, TODAY), lookup });
  assert.match(prompt, /BY RESTAURANT\n/);
  assert.ok(prompt.includes(lookup));
  assert.doesNotMatch(prompt, /Zelda|7135550199|zq@example/);
  for (const order of orders.slice(0, 50)) {
    assert.ok(!prompt.includes(`#${order.orderNumber}`));
  }
});

test('the conversation sent along stays short', () => {
  const history = Array.from({ length: 10 }).reduce((so) => withTurn(so, 'q', 'a'), []);
  assert.equal(history.length, 8);
});

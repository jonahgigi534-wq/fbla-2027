/**
 * Tests for the routes the Pie Assistant gives when asked how to do something.
 *
 * A route is only useful if every button it names is really on screen. These tests
 * read the interface source, so renaming a button without updating its route fails
 * here instead of sending a customer looking for something that is not there.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_PATHS, describeRoute, routeSteps } from '../src/js/data/sitePaths.js';
import { INTENTS } from '../src/js/data/assistantKnowledge.js';
import { findAnswer } from '../src/js/domain/assistant.js';

/**
 * Reads every JavaScript file under a folder into one string.
 *
 * @param {string} folder The folder to read.
 * @returns {string} All of their source, joined.
 */
function sourceUnder(folder) {
  return readdirSync(folder, { recursive: true })
    .filter((name) => name.endsWith('.js') && !name.endsWith('sitePaths.js'))
    .map((name) => readFileSync(join(folder, name), 'utf8'))
    .join('\n');
}

const SOURCE = sourceUnder('src/js');

test('every button a route names is written somewhere in the interface', () => {
  for (const path of SITE_PATHS) {
    for (const step of path.steps.filter((entry) => typeof entry !== 'string')) {
      const asText = [`'${step.ui}'`, `\`${step.ui}`, `"${step.ui}"`];
      assert.ok(
        asText.some((form) => SOURCE.includes(form)),
        `"${step.ui}" in "${path.task}" is not a label on any screen`
      );
    }
  }
});

test('a route reads as steps joined by arrows, in order', () => {
  const route = describeRoute({
    task: 'Set a spending limit',
    steps: ['the bag icon', { ui: 'Spending limit' }, { ui: 'Set limit' }],
  });
  assert.equal(route, 'Set a spending limit: the bag icon > Spending limit > Set limit');
});

test('every route has a task and at least two steps', () => {
  for (const path of SITE_PATHS) {
    assert.ok(path.task.length > 0);
    assert.ok(path.steps.length >= 2, `"${path.task}" needs at least two steps`);
  }
});

/** How-to questions, and the start of the route the built in answers should give. */
const HOW_TO_QUESTIONS = [
  ['how do i cancel my order', 'Cancel an order'],
  ['can i change my order', 'Change an order already placed'],
  ['how do i add a tip', 'Add a tip'],
  ['how do i print my receipt', 'Print a receipt'],
  ['can i order the same thing again', 'Order the same thing again'],
  ['where do i sign in as staff', 'Sign in as staff'],
  ['how do i search the menu', 'Search the menu'],
  ['how do i sort by price', 'Sort the menu by price or name'],
  ['how do i hide sold out items', 'Hide sold out items'],
  ['can i leave a note for the kitchen', 'Add several, or leave a note for the kitchen'],
  ['how do i export the report', 'Download or print a report'],
  ['how do i switch restaurant', 'Switch restaurant from any page'],
  ['how much have i spent', 'See how much you have spent'],
];

test('a how-to question gets the route to it, even without the AI', () => {
  for (const [question, task] of HOW_TO_QUESTIONS) {
    const result = findAnswer(INTENTS, question);
    assert.ok(result.matched, `"${question}" was not understood`);
    const path = SITE_PATHS.find((entry) => entry.task === task);
    const answer = result.intent.answer({ question }).text;
    assert.ok(
      answer.includes(routeSteps(path)),
      `"${question}" answered "${answer}" instead of the route for "${task}"`
    );
  }
});

test('questions the assistant already answered still go where they did', () => {
  const kept = [
    ['how do i order', 'how-to-order'],
    ['where is my order', 'order-status'],
    ['out of stock items', 'soldout'],
    ['promo code', 'promo'],
    ['can i set a spending limit', 'budget'],
  ];
  for (const [question, id] of kept) {
    assert.equal(findAnswer(INTENTS, question).intent?.id, id, question);
  }
});

test('no two routes answer the same task', () => {
  const tasks = SITE_PATHS.map((path) => path.task);
  assert.equal(new Set(tasks).size, tasks.length);
});

/**
 * Tests for the assistant's questions about the menu.
 *
 * The first case is the one that started this: "where is bayou goo pie" used to be
 * read as a question about the restaurants, because of the word where, and listed
 * all six of them instead of saying where the pie is on the menu.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findAnswer } from '../src/js/domain/assistant.js';
import { answerFromMenu } from '../src/js/domain/menuAnswers.js';
import { findCategoryMention, findItemMentions } from '../src/js/domain/menuQuestions.js';
import { queryMenu } from '../src/js/domain/search.js';
import { INTENTS } from '../src/js/data/assistantKnowledge.js';
import { ALL_ITEMS, SECTIONS } from '../src/js/data/menu.js';
import { ALLERGEN_LABELS } from '../src/js/data/dietaryRules.js';

/**
 * Asks a question the way the chat does: the topic matcher first, then the menu.
 *
 * @param {string} question What the customer typed.
 * @returns {{topic: string|null, menu: object|null}} The topic chosen and the menu answer.
 */
function ask(question) {
  const result = findAnswer(INTENTS, question);
  const topic = result.matched ? result.intent : null;
  const menu = answerFromMenu(question, topic, {
    items: ALL_ITEMS,
    sections: SECTIONS,
    allergenLabels: ALLERGEN_LABELS,
    search: queryMenu,
  });
  return { topic: topic ? topic.id : null, menu };
}

test('"where is bayou goo pie" says where the pie is, not where the restaurants are', () => {
  const { menu } = ask('where is bayou goo pie');
  assert.ok(menu);
  assert.match(menu.text, /Cream Pies by the Slice/);
  assert.deepEqual(
    menu.items.map((item) => item.id),
    ['bayou-goo-pie-slice', 'bayou-goo-pie-whole']
  );
  assert.ok(menu.links.some((link) => link.path === '/item/bayou-goo-pie-slice'));
});

test('a price question about a dish gives both sizes', () => {
  const { menu } = ask('how much is the bayou goo pie');
  assert.match(menu.text, /\$4\.95/);
  assert.match(menu.text, /\$17\.95/);
});

test('a diet question about a dish gets a straight yes or no', () => {
  assert.match(ask('is bayou goo pie gluten free').menu.text, /^No, .* not gluten free/);
  assert.match(ask('does the bayou goo pie have nuts').menu.text, /^No, .* not nut free/);
  assert.match(ask('is the key lime pie vegetarian').menu.text, /^Yes, /);
});

test('an allergy question never gets a yes the ingredient list cannot back up', () => {
  const { text } = ask('are the mini corn dogs gluten free').menu;
  assert.doesNotMatch(text, /Yes,/);
  assert.match(text, /does not list wheat/);
  assert.match(text, /tell the restaurant/);
});

test('a dish name with a common word still finds the dish, not its category', () => {
  const found = findItemMentions('is the coconut cream pie in stock', ALL_ITEMS);
  assert.deepEqual(
    found.map((item) => item.name),
    ['Coconut Cream Pie Slice', 'Coconut Cream Pie Whole']
  );
});

test('a word in every pie name names no dish on its own', () => {
  assert.deepEqual(findItemMentions('pie', ALL_ITEMS), []);
});

test('the last word of a category is enough when it is the only one ending that way', () => {
  assert.equal(findCategoryMention('do you have burgers', SECTIONS)?.name, 'Crafted Burgers');
  assert.match(ask('do you have burgers').menu.text, /^Yes\. Crafted Burgers has/);
});

test('a whole section can be asked about', () => {
  assert.equal(findCategoryMention('what drinks do you have', SECTIONS)?.name, 'Drinks');
});

test('a topic the assistant knows wins over a loose category match', () => {
  assert.equal(ask('order status').topic, 'order-status');
  assert.equal(ask('order status').menu, null);
  assert.equal(ask('gluten free desserts').menu, null);
});

test('questions about the restaurants themselves still list the restaurants', () => {
  for (const question of [
    'where are you',
    'where is the closest restaurant',
    'how many locations',
  ]) {
    const { topic, menu } = ask(question);
    assert.equal(topic, 'locations', question);
    assert.equal(menu, null, question);
  }
});

test('a where question about food that is not on the menu says so', () => {
  const { menu } = ask('where can i get a cinnamon roll');
  assert.match(menu.text, /^Nothing on the menu is called cinnamon roll/);
});

test('a food word the assistant cannot place is searched for on the menu', () => {
  const { menu } = ask('anything with strawberries');
  assert.ok(menu.items.length > 0);
  assert.ok(menu.items.every((item) => item.stock > 0));
});

test('nonsense gets no menu answer', () => {
  assert.equal(ask('asdfgh').menu, null);
});

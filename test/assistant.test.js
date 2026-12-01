/**
 * Tests for the assistant's matching.
 *
 * These are the questions a judge would actually type, including the misspellings.
 * The typo cases are not decoration: a single fuzzy match has to score above the
 * confidence floor on its own, and an earlier version of this did not, so questions
 * whose only signal was a misspelled keyword fell silently to the fallback.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dishName,
  findAnswer,
  findItemsNamed,
  isWithinOneEdit,
  normalize,
  tokenize,
} from '../src/js/domain/assistant.js';
import { INTENTS } from '../src/js/data/assistantKnowledge.js';
import { ALL_ITEMS } from '../src/js/data/menu.js';

/** Real phrasings mapped to the intent that should answer them. */
const PHRASINGS = [
  ['what is vegetarian', 'diet'],
  ['do you have vegan food', 'diet'],
  ['gluten free?', 'gluten'],
  ['is anything gluten free', 'gluten'],
  ['anything under $10', 'cheap'],
  ['whats the cheapest thing', 'cheap'],
  ['im on a budget', 'cheap'],
  ['what do you recommend', 'popular'],
  ['whats good here', 'popular'],
  ['best seller', 'popular'],
  ['what is sold out', 'soldout'],
  ['out of stock items', 'soldout'],
  ['is anything unavailable', 'soldout'],
  ['when do you close', 'hours'],
  ['are you open now', 'hours'],
  ['what time do you open', 'hours'],
  ['do you deliver', 'delivery'],
  ['is pickup available', 'delivery'],
  ['where is my order', 'order-status'],
  ['track my order', 'order-status'],
  ['whats in my cart', 'cart'],
  ['my basket', 'cart'],
  ['what has nuts', 'allergens'],
  ['im allergic to dairy', 'allergens'],
  ['do you do catering', 'catering'],
  ['i need a tray for an event', 'catering'],
  ['any discounts', 'promo'],
  ['promo code', 'promo'],
  ['how do i order', 'how-to-order'],
  ['how does this work', 'how-to-order'],
  ['where are you located', 'locations'],
  ['how many locations', 'locations'],
  ['can i set a spending limit', 'budget'],
  ['any low calorie options', 'calories'],
  ['something healthy', 'calories'],
  ['hi', 'greeting'],
  ['hello there', 'greeting'],
  ['good morning', 'greeting'],
];

/** The same questions, misspelled the way a phone keyboard produces. */
const MISSPELLINGS = [
  ['vegitarian options', 'diet'],
  ['can i get delivary', 'delivery'],
  ['opening hourz', 'hours'],
  ['deliverry', 'delivery'],
  ['cateering', 'catering'],
  ['recomend something', 'popular'],
  ['whats sold out today', 'soldout'],
  ['do you have a coupon', 'promo'],
];

test('normalises punctuation and casing away', () => {
  assert.equal(normalize("What's VEGETARIAN?!"), 'what s vegetarian');
});

test('drops words too common to tell intents apart', () => {
  assert.deepEqual(tokenize('do you have any vegan food'), ['vegan', 'food']);
});

test('treats a one letter difference as the same word', () => {
  assert.equal(isWithinOneEdit('vegetarian', 'vegitarian'), true);
  assert.equal(isWithinOneEdit('discount', 'discounts'), true);
  assert.equal(isWithinOneEdit('order', 'oder'), true);
});

test('does not treat genuinely different words as the same', () => {
  assert.equal(isWithinOneEdit('vegetarian', 'vegan'), false);
  assert.equal(isWithinOneEdit('pickup', 'delivery'), false);
});

for (const [question, expected] of PHRASINGS) {
  test(`answers "${question}" with the ${expected} intent`, () => {
    const result = findAnswer(INTENTS, question);
    assert.equal(result.matched, true, `"${question}" matched nothing`);
    assert.equal(result.intent.id, expected);
  });
}

for (const [question, expected] of MISSPELLINGS) {
  test(`recovers from the typo in "${question}"`, () => {
    const result = findAnswer(INTENTS, question);
    assert.equal(result.matched, true, `"${question}" matched nothing`);
    assert.equal(result.intent.id, expected);
  });
}

test('nonsense still gets somewhere to go next', () => {
  for (const question of ['zzqqx', 'asdfgh', '????', 'purple monkey dishwasher']) {
    const result = findAnswer(INTENTS, question);
    assert.equal(result.matched, false);
    assert.ok(result.suggestions.length > 0, `"${question}" offered nothing`);
  }
});

test('an empty question offers topics rather than throwing', () => {
  const result = findAnswer(INTENTS, '   ');
  assert.equal(result.matched, false);
  assert.ok(result.suggestions.length > 0);
});

test('a gluten question is never answered with vegetarian counts', () => {
  /*
   * This used to be routed into the diet intent, so asking what was gluten free came
   * back with a tally of vegetarian dishes, and the tour invited people to ask it.
   * Nothing in the catalog carries gluten information, and being confidently wrong
   * about a diet someone may be medically bound to is the worst answer available.
   */
  for (const question of ['what is gluten free', 'gluten free?', 'im coeliac']) {
    const result = findAnswer(INTENTS, question);
    assert.equal(result.matched, true, `"${question}" matched nothing`);
    assert.equal(result.intent.id, 'gluten', `"${question}" reached ${result.intent.id}`);

    // Answered against the real catalog, since the point is what it says about it.
    const answer = result.intent.answer({ items: ALL_ITEMS });
    assert.ok(!/vegetarian|vegan/i.test(answer.text), 'a gluten answer must not talk about diet');
    assert.match(answer.text, /not marked for gluten/);
  }
});

test('a calorie question gets lighter dishes, never the steak', () => {
  // Asked during a rehearsal. It used to match "what should i get" and recommend
  // the ribeye and the burger for a meal under 400 calories.
  const question = 'If i weigh 200 lbs and i want a meal under 400 calorie what should i get';
  const result = findAnswer(INTENTS, question);
  assert.equal(result.intent.id, 'calories');

  const answer = result.intent.answer({ items: ALL_ITEMS });
  assert.match(answer.text, /does not list calories/);
  assert.ok(answer.items.length > 0, 'it should offer something to try');
  assert.ok(answer.items.every((item) => !/steak|burger/i.test(item.name)));
});

test('a greeting gives way to a real question asked in the same breath', () => {
  const delivery = findAnswer(INTENTS, 'hi, do you deliver?');
  assert.equal(delivery.intent.id, 'delivery');
  assert.ok(
    delivery.suggestions.every((intent) => intent.id !== 'greeting'),
    'Hello is not a useful follow up'
  );
  assert.equal(findAnswer(INTENTS, 'hello what is vegetarian').intent.id, 'diet');
});

test('words one typo from a calorie keyword do not reach it', () => {
  for (const question of ['do you take cards', 'can i order eight slices']) {
    const result = findAnswer(INTENTS, question);
    assert.ok(result.intent?.id !== 'calories', `"${question}" was read as a calorie question`);
  }
});

test('every intent can be reached by its own suggested label', () => {
  for (const intent of INTENTS.filter((candidate) => candidate.isSuggested)) {
    const result = findAnswer(INTENTS, intent.label);
    assert.equal(result.matched, true, `the chip "${intent.label}" matched nothing`);
  }
});

/**
 * Finds one intent by id.
 *
 * @param {string} id The intent id.
 * @returns {object} The intent.
 */
function intent(id) {
  return INTENTS.find((candidate) => candidate.id === id);
}

test('the order question sees the same orders the Orders screen lists', () => {
  const orders = [
    {
      orderNumber: 7,
      status: 'Complete',
      slotLabel: 'Collected',
      isSeeded: true,
      isDemoCustomer: true,
    },
  ];
  const answer = intent('order-status').answer({ orders });
  assert.match(answer.text, /order is number 7/);
});

test('generated history that is not this customer stays out of the order answer', () => {
  const orders = [{ orderNumber: 3, isSeeded: true, isDemoCustomer: false }];
  const answer = intent('order-status').answer({ orders });
  assert.match(answer.text, /not placed an order yet/);
});

test('the delivery answer quotes the minimum and free delivery figures from pricing', () => {
  const location = { name: 'Kirby', deliveryZips: ['77098'] };
  const answer = intent('delivery').answer({ location });
  assert.match(answer.text, /start at \$15\.00/);
  assert.match(answer.text, /waived from \$35\.00/);
});

/**
 * Asks the built in matcher a question and answers it against the real catalog.
 *
 * @param {string} question What the customer typed.
 * @returns {{id: string, answer: object}} The intent that answered and its answer.
 */
function ask(question) {
  const result = findAnswer(INTENTS, question);
  assert.equal(result.matched, true, `"${question}" matched nothing`);
  return { id: result.intent.id, answer: result.intent.answer({ items: ALL_ITEMS, question }) };
}

test('a diet question about a named dish answers about that dish', () => {
  // Asked while making the slides. It used to come back with the count of every
  // vegetarian item and never mention the pie that was asked about.
  const { id, answer } = ask('is the bayou goo pie vegeterian?');
  assert.equal(id, 'diet');
  assert.match(answer.text, /^Yes, the Bayou Goo Pie is vegetarian/);
  assert.match(answer.text, /not vegan/);
  assert.deepEqual(
    answer.items.map((item) => item.id),
    ['bayou-goo-pie-slice', 'bayou-goo-pie-whole']
  );
});

test('a named dish that is not vegetarian is answered with a plain no', () => {
  const { answer } = ask('is the bayou city burger vegetarian');
  assert.match(answer.text, /^No, the Bayou City Burger is not vegetarian/);
});

test('an allergen question about a named dish lists that dish', () => {
  const { id, answer } = ask('does the bayou goo pie have nuts');
  assert.equal(id, 'allergens');
  assert.match(answer.text, /Bayou Goo Pie lists dairy, egg, tree nuts and wheat/);
});

test('general diet and allergen questions still get the general answer', () => {
  for (const question of ['what is vegetarian', 'do you have vegan food', 'what has nuts']) {
    const { answer } = ask(question);
    assert.ok(!/^(Yes|No),/.test(answer.text), `"${question}" was read as naming a dish`);
  }
});

test('findItemsNamed matches the dish, not a shorter name inside it', () => {
  assert.deepEqual(findItemsNamed(ALL_ITEMS, 'what is vegetarian'), []);
  assert.deepEqual(
    findItemsNamed(ALL_ITEMS, 'bayou goo pies').map((item) => item.id),
    ['bayou-goo-pie-slice', 'bayou-goo-pie-whole']
  );
  assert.equal(dishName('Bayou Goo Pie Slice'), 'Bayou Goo Pie');
});

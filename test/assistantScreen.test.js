/**
 * The Pie Assistant and the page behind the chat: what it is told about a screen, and how
 * it answers questions such as "the second one" and "why can't I check out".
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { answerQuestion } from '../src/js/app/assistantAnswers.js';
import { applyPromoCode } from '../src/js/app/actions.js';
import { SCREEN_GUIDE } from '../src/js/data/screenGuide.js';
import { ALL_ITEMS, findItem } from '../src/js/data/menu.js';
import { findLocation } from '../src/js/data/locations.js';
import { buildSystemPrompt } from '../src/js/domain/aiPrompt.js';
import {
  blankScreen,
  describeForModel,
  nthShown,
  problemsOn,
  withoutTyped,
} from '../src/js/domain/onScreen.js';
import { checkCardExpiration, checkDeliveryZip } from '../src/js/domain/orderRules.js';
import { ask, converse, liveWith, namesIn } from './helpers/askAssistant.js';

/** The burgers page, scrolled to the top, with its last two tiles below the window. */
const BURGER_IDS = ALL_ITEMS.filter((item) => item.categoryId === 'burgers').map(({ id }) => id);
const BURGERS = {
  ...blankScreen('menu'),
  title: 'Crafted Burgers',
  itemIds: BURGER_IDS,
  inViewIds: BURGER_IDS.slice(0, 6),
  sort: 'Best match',
};

/** A box on the checkout form. */
const box = (label, isFilled, error = null) => ({ label, isFilled, error });

/** Checkout with one box wrong and one empty. */
const CHECKOUT = {
  ...blankScreen('checkout'),
  title: 'Checkout',
  fields: [
    box('Name for the order', true),
    box('Phone number', true, 'A US phone number needs 10 digits, for example (713) 528-3816.'),
    box('Card number', false),
  ],
};

/** An order the kitchen has started. */
const BAKING = {
  orderNumber: 2202,
  status: 'Baking',
  orderTypeId: 'pickup',
  lines: [{ itemId: 'coffee', name: 'Coffee', quantity: 1 }],
};

test('says what page the customer is on and what is listed there', () => {
  const answer = ask('what am i looking at', { screen: BURGERS });

  assert.match(answer.text, /Crafted Burgers/);
  assert.match(answer.text, /8 items are listed: Hamburger/);
});

test('says it can read the page but not what is typed', () => {
  assert.match(ask('can you see my screen', { screen: BURGERS }).text, /never what you type/);
});

test('every page has a description', () => {
  for (const [name, guide] of Object.entries(SCREEN_GUIDE)) {
    const { text } = ask('what is this page', { screen: { ...blankScreen(name), title: 'Title' } });
    assert.ok(text.includes(guide.is.replace('{title}', 'Title')), name);
    assert.ok(text.includes(guide.todo), name);
  }
});

test('the second one is the second dish on the page', () => {
  const second = findItem(BURGER_IDS[1]);

  assert.deepEqual(namesIn(ask('how much is the second one', { screen: BURGERS })), [second.name]);
  assert.deepEqual(namesIn(ask('add number 2 to my cart', { screen: BURGERS })), [second.name]);
});

test('counts from the first dish in view after scrolling', () => {
  const scrolled = { ...BURGERS, inViewIds: BURGER_IDS.slice(3, 6) };

  const answer = ask('tell me about the first one', { screen: scrolled });

  assert.deepEqual(namesIn(answer), [findItem(BURGER_IDS[3]).name]);
});

test('a place past the end of the list is nothing', () => {
  assert.equal(nthShown([{ id: 'a' }], 4), null);
  assert.equal(nthShown([], -1), null);
});

test('compares two dishes by where they are', () => {
  const answer = ask('compare the first two', { screen: BURGERS });

  assert.deepEqual(namesIn(answer), [findItem(BURGER_IDS[0]).name, findItem(BURGER_IDS[1]).name]);
});

test('a list the assistant just gave comes before the page', () => {
  const known = { screen: BURGERS };
  const listed = namesIn(converse(['what vegan drinks do you have'], known));

  const second = converse(['what vegan drinks do you have', 'how much is the second one'], known);
  const third = converse(
    ['what vegan drinks do you have', 'how much is the second one', 'and the third one'],
    known
  );
  const onPage = converse(
    ['what vegan drinks do you have', 'how much is the second one on this page'],
    known
  );

  assert.deepEqual(namesIn(second), [listed[1]]);
  assert.deepEqual(namesIn(third), [listed[2]]);
  assert.deepEqual(namesIn(onPage), [findItem(BURGER_IDS[1]).name]);
});

test('opening another page ends the last list', () => {
  const first = answerQuestion('what vegan drinks do you have', liveWith({ screen: CHECKOUT }));

  const { answer } = answerQuestion(
    'how much is the second one',
    liveWith({ screen: BURGERS }),
    first.conversation
  );

  assert.deepEqual(namesIn(answer), [findItem(BURGER_IDS[1]).name]);
});

test('these and here mean the dishes on the page', () => {
  const cheapest = [...BURGER_IDS].map(findItem).sort((a, b) => a.priceCents - b.priceCents)[0];

  for (const question of ['which of these is cheapest', 'whats the cheapest one here']) {
    const answer = ask(question, { screen: BURGERS });
    assert.match(answer.text, /^On this page, the cheapest/);
    assert.equal(namesIn(answer)[0], cheapest.name);
  }
});

test('here can still mean at the restaurant', () => {
  assert.match(ask('is there parking here', { screen: BURGERS }).text, /does not say/);
});

test('these on the cart page are what is in the cart', () => {
  const screen = { ...blankScreen('cart'), title: 'Your order' };

  const answer = ask('which of these has nuts', {
    screen,
    cart: ['bayou-goo-pie-slice', 'side-french-fries'],
  });

  assert.match(answer.text, /^In this order, 1 item with nuts/);
  assert.match(answer.text, /not tested/);
});

test('says a filter is hiding a dish', () => {
  const screen = { ...BURGERS, itemIds: [], inViewIds: [], filters: ['Vegan'] };

  assert.match(ask('why cant i see the hamburger', { screen }).text, /Vegan filter is on/);
  assert.match(ask('where did everything go', { screen }).text, /Vegan filter is on/);
  assert.match(ask('whats the cheapest one here', { screen }).text, /Nothing is showing/);
});

test('says where a dish is when it is on another page', () => {
  const { text, links } = ask('why dont i see the ribeye steak and eggs', { screen: BURGERS });

  assert.match(text, /not on this page/);
  assert.match(links[0].path, /^\/menu\//);
});

test('explains the checkout button when the order is over the limit', () => {
  const known = {
    screen: { ...blankScreen('cart'), offButtons: ['Over your spending limit'] },
    cart: ['coffee'],
    cartTotalCents: 2500,
    budgetCapCents: 2000,
  };

  for (const question of ['why cant i check out', 'why is the button greyed out']) {
    assert.match(ask(question, known).text, /\$5\.00 over the \$20\.00 spending limit/);
  }
});

test('explains the checkout button when there is nothing in the way', () => {
  const screen = blankScreen('cart');

  assert.match(ask('why cant i check out', { screen }).text, /empty/);
  assert.match(
    ask('why cant i check out', { screen, cart: ['coffee'], cartTotalCents: 300 }).text,
    /Nothing is stopping you/
  );
});

test('a sold out dish is why its Add button is off', () => {
  const [id] = BURGER_IDS;
  const items = ALL_ITEMS.map((item) => (item.id === id ? { ...item, stock: 0 } : item));

  const { text } = ask('why cant i add the first one', { screen: BURGERS, items });

  assert.match(text, new RegExp(`^${findItem(id).name} is sold out`));
});

test('reads out an error and what is still empty at checkout', () => {
  const known = { screen: CHECKOUT, cart: ['coffee'], cartTotalCents: 300 };

  assert.match(ask('what does this error mean', known).text, /^Phone number: .+10 digits/);
  assert.match(ask('what am i missing', known).text, /Still empty: Card number/);
});

test('a code that was refused is explained after the message fades', () => {
  const recentError = withoutTyped(applyPromoCode('my secret').message);
  const screen = { ...blankScreen('cart'), recentError };

  for (const question of ['why didnt my code work', 'why didnt it go through', 'whats wrong']) {
    assert.match(ask(question, { screen, cart: ['coffee'] }).text, /not one we recognize/);
  }
});

test('says so when there is no error on the page', () => {
  assert.match(ask('what does this error mean', { screen: BURGERS }).text, /do not see an error/);
});

test('asks for a restaurant when the menu is waiting on one', () => {
  const screen = {
    ...blankScreen('locations'),
    isAskingFirst: true,
    restaurants: ['Cypress', 'Kirby'],
  };

  const known = { restaurant: null, screen };

  assert.match(ask('why cant i see the menu', known).text, /Choose a restaurant first/);
  assert.match(ask('is the first one open', known).text, /^Cypress/);
});

test('answers about the order on screen, not the latest one', () => {
  const screen = { ...blankScreen('order'), title: 'Order 2202', orderNumber: 2202 };
  const orders = [{ ...BAKING, orderNumber: 2300, status: 'Received' }, BAKING];

  assert.match(ask('is this ready', { screen, orders }).text, /Order 2202 is baking/);
  assert.match(ask('can i cancel this', { screen, orders }).text, /no longer be canceled/);
});

test('this pie on the home page is the one under the pointer', () => {
  const screen = { ...blankScreen('home'), featured: 'Bayou Goo Pie' };

  assert.match(ask('how much is this pie', { screen }).text, /^Bayou Goo Pie is/);
});

test('a sugar free pie is a dish, not a diet for the ordinary one', () => {
  assert.match(ask('how much is the sugar free apple pie').text, /^Sugar Free Apple Pie is/);
});

test('an error never repeats what was typed', () => {
  const zip = checkDeliveryZip('90210', findLocation('kirby')).message;
  const expiry = checkCardExpiration('01/20', new Date(2026, 0, 1)).message;
  const code = applyPromoCode('my secret').message;

  assert.doesNotMatch(withoutTyped(zip), /90210/);
  assert.doesNotMatch(withoutTyped(expiry), /01\/20/);
  assert.doesNotMatch(withoutTyped(code), /secret/i);
  assert.match(withoutTyped(zip), /does not deliver to that ZIP code\. Switch/);
  assert.match(withoutTyped(expiry), /has expired\. Please/);
});

test('a pop up is not counted twice when a box already says it', () => {
  const screen = { ...CHECKOUT, recentError: 'Some details need fixing.' };

  assert.equal(problemsOn(screen).length, 1);
  assert.deepEqual(problemsOn({ ...screen, fields: [] }), ['Some details need fixing.']);
});

test('the model is told the page, its order, and what is wrong', () => {
  const shown = BURGER_IDS.map(findItem);

  const page = describeForModel({ ...BURGERS, filters: ['Seasonal'] }, shown);

  assert.match(page, new RegExp(`1\\. ${shown[0].name}; 2\\. ${shown[1].name}`));
  assert.match(page, /In view now: /);
  assert.match(page, /The Seasonal filter is on/);
  assert.match(describeForModel(CHECKOUT, []), /Boxes still empty: Card number/);
  assert.match(describeForModel(CHECKOUT, []), /Problem shown: Phone number/);
  assert.equal(describeForModel(null, []), null);
});

test('the model is told what the second one meant', () => {
  const { knows } = answerQuestion('is the second one vegan', liveWith({ screen: BURGERS }));

  const prompt = buildSystemPrompt({
    sections: [],
    stockOf: () => 1,
    locations: [],
    selectedLocationId: null,
    now: new Date(2026, 11, 31),
    dayNames: [],
    cart: { lines: [], orderTypeId: 'pickup' },
    orders: [],
    policies: { promos: [] },
    howTo: [],
    routes: [],
    knows,
  });

  assert.match(prompt, new RegExp(`By "the second one" they mean ${findItem(BURGER_IDS[1]).name}`));
  assert.match(prompt, /ON THEIR SCREEN\nPage: menu/);
});

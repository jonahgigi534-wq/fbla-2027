/**
 * Tests for the assistant's questions about the menu, asked the way the chat asks them.
 *
 * The first case is the one that started this: "show me where a cheesbureger is" used to
 * be read as a question about the restaurants, because of the word where, and listed all
 * six of them instead of saying where the burger is on the menu.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemsNamedIn } from '../src/js/domain/menuAnswers.js';
import { readPrice } from '../src/js/domain/menuQuestions.js';
import { ALL_ITEMS, findItem } from '../src/js/data/menu.js';
import { ask, namesIn } from './helpers/askAssistant.js';

test('a misspelled "where" question about a dish says where it is on the menu', () => {
  for (const question of ['show me where a cheesbureger is', 'where is a cheese burger']) {
    const answer = ask(question);
    assert.match(answer.text, /under Crafted Burgers/, question);
    assert.doesNotMatch(answer.text, /3112 Kirby/, question);
    assert.deepEqual(namesIn(answer), ['Cheeseburger'], question);
  }
});

test('"where is bayou goo pie" shows both sizes and links to the pie', () => {
  const answer = ask('where is bayou goo pie');
  assert.match(answer.text, /Cream Pies by the Slice/);
  assert.deepEqual(namesIn(answer), ['Bayou Goo Pie Slice', 'Bayou Goo Pie Whole']);
  assert.ok(answer.links.some((link) => link.path === '/item/bayou-goo-pie-slice'));
});

test('a "where" question about a kind of food says where to look', () => {
  assert.match(ask('where do i find the burgers').text, /^Look in Food, under Crafted Burgers/);
  assert.match(ask('where are the pies').text, /^Look in Bakery\./);
});

test('the name of the restaurant is not read as a pie', () => {
  assert.match(ask('where is house of pies').text, /3112 Kirby Drive/);
});

test('misspelled and shortened names still find the dish', () => {
  const cases = [
    ['hamburgar', 'Hamburger'],
    ['whre is teh bacon chesseburger', 'Bacon Cheeseburger'],
    ['avacado toast', 'Avocado Toast'],
    ['lemonaid', 'Lemonade'],
    ['expresso', 'Espresso'],
    ['sprit', 'Sprite'],
    ['milkshake', 'Milk Shake'],
    ['oj', 'Orange Juice'],
    ['pecan pie', 'Texas Pecan Pie Slice'],
    ['CHEESEBURGER!!!', 'Cheeseburger'],
  ];
  for (const [question, name] of cases) {
    assert.equal(namesIn(ask(question))[0], name, question);
  }
});

test('a price question about a dish gives both sizes, or only the one asked for', () => {
  const both = ask('how much is the bayou goo pie');
  assert.match(both.text, /\$4\.95/);
  assert.match(both.text, /\$17\.95/);
  assert.doesNotMatch(ask('how much is a whole bayou goo pie').text, /\$4\.95/);
});

test('several dishes are added up, with the tax', () => {
  assert.match(ask('how much are 3 cheeseburgers').text, /\$41\.85, or \$45\.30 with tax/);
  const order = ask('how much for a cheeseburger, fries and a coke');
  assert.match(order.text, /\$21\.35/);
  assert.equal(order.items.length, 3);
});

test('two dishes are compared', () => {
  const answer = ask('is the hamburger cheaper than the cheeseburger');
  assert.match(answer.text, /Hamburger is \$1\.00 cheaper/);
});

test('every filter in a question is applied', () => {
  const cheap = ask('kids meals under $8').items;
  assert.ok(cheap.length > 0 && cheap.every((item) => item.priceCents <= 800));

  const vegetarian = ask('vegetarian breakfast under $12').items;
  assert.ok(vegetarian.length > 0);
  for (const item of vegetarian) {
    assert.ok(item.dietaryTags.includes('vegetarian') && item.priceCents <= 1200, item.name);
  }
  const nutFree = ask('pies without nuts').items;
  assert.ok(nutFree.length > 0 && nutFree.every((item) => !item.allergens.includes('tree-nut')));
});

test('the cheapest is really the cheapest', () => {
  const burgers = ALL_ITEMS.filter((item) => item.categoryId === 'burgers' && item.stock > 0);
  const lowest = Math.min(...burgers.map((item) => item.priceCents));
  assert.equal(ask('cheapest burger').items[0].priceCents, lowest);
});

test('a search nothing fits says so, and never bends the filter', () => {
  const answer = ask('vegan pies');
  assert.match(answer.text, /^I could not find any vegan pies/);
  assert.ok(answer.items.every((item) => item.dietaryTags.includes('vegan')));
});

test('no pork leaves out bacon, ham, and sausage as well', () => {
  const text = (item) => `${item.name} ${item.description}`;
  const { items } = ask('breakfast without pork');
  assert.ok(items.length > 0);
  assert.ok(items.every((item) => !/\b(pork|bacon|ham|sausage)\b/i.test(text(item))));
  assert.match(ask('does the texan omelette have pork').text, /^Yes, .* bacon and sausage/);
});

test('a diet question about a dish gets a straight yes or no', () => {
  assert.match(ask('is bayou goo pie gluten free').text, /^No, .* not gluten free/);
  assert.match(ask('does the bayou goo pie have nuts').text, /^Yes, .* has tree nuts/);
  assert.match(ask('is the key lime pie vegetarian').text, /^Yes, /);
  assert.match(ask('is the bayou city burger vegetarian').text, /^No, /);
});

test('an allergy question never gets a yes the ingredient list cannot back up', () => {
  const { text } = ask('is the dinner salad gluten free');
  assert.doesNotMatch(text, /Yes,/);
  assert.match(text, /does not list wheat/);
  assert.match(text, /tell the restaurant/);
});

test('an allergy counts even when another word in the question is unknown', () => {
  const { items, text } = ask('my nephew zebulon is allergic to eggs what can he eat');
  assert.match(text, /without eggs/);
  assert.ok(items.length > 0 && items.every((item) => !item.allergens.includes('egg')));
});

test('fruit pies and corn dogs list the wheat in them', () => {
  assert.ok(findItem('apple-pie-slice').allergens.includes('wheat'));
  assert.match(ask('are the mini corn dogs gluten free').text, /^No, /);
});

test('food that is not on the menu is said to be missing', () => {
  assert.match(ask('do you have pizza').text, /^This menu has no pizza/);
  assert.match(ask('where can i get a cinnamon roll').text, /^Nothing on the menu is called/);
  assert.match(ask('how much is the poutine').text, /^I could not find poutine/);
});

test('nothing sold out is offered in a list', () => {
  for (const question of ['anything with strawberries', 'what pies do you have', 'desserts']) {
    const { items } = ask(question);
    assert.ok(items.length > 0 && items.every((item) => item.stock > 0), question);
  }
});

test('a price limit is read in the ways people type it', () => {
  assert.deepEqual(readPrice('under $5'), { minCents: null, maxCents: 500 });
  assert.deepEqual(readPrice('between 10 and 15 dollars'), { minCents: 1000, maxCents: 1500 });
  assert.deepEqual(readPrice('over $20'), { minCents: 2000, maxCents: null });
  assert.deepEqual(readPrice('open at 5 pm'), { minCents: null, maxCents: null });
});

test('the dishes an AI answer names are found, longest name first', () => {
  const text = 'Try the Bacon Cheeseburger, or a slice of Bayou Goo Pie.';
  assert.deepEqual(
    itemsNamedIn(text, ALL_ITEMS).map((item) => item.name),
    ['Bacon Cheeseburger', 'Bayou Goo Pie Slice']
  );
});

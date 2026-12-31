/**
 * Tests for the rest of what the assistant is asked: restaurants, facts, follow up
 * questions, and things it cannot help with.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSpeller, mistakesBetween } from '../src/js/domain/spelling.js';
import { timeIn } from '../src/js/domain/hoursAnswers.js';
import { answerQuestion } from '../src/js/app/assistantAnswers.js';
import { ask, converse, liveWith, namesIn } from './helpers/askAssistant.js';

test('questions about the restaurants themselves still list the restaurants', () => {
  for (const question of ['where are you', 'how many locations', 'where are you located']) {
    assert.match(ask(question).text, /3112 Kirby Drive/, question);
  }
});

test('one restaurant is answered about on its own', () => {
  assert.match(ask('phone number for cypress').text, /^Cypress is at \(346\) 379-8398/);
  assert.match(ask('is katy open at 2am saturday').text, /^Yes, Katy/);
  assert.match(ask('is westheimer 24 hours').text, /^Not every day/);
  assert.match(ask('are you open at 3am').text, /Fuqua is open/);
});

test('the nearest restaurant is worked out from a ZIP code or a town', () => {
  assert.match(ask('closest restaurant to 77002').text, /^The closest to 77002 is Kirby/);
  assert.match(ask('closest to sugar land').text, /^The closest to Sugar Land is Westheimer/);
  assert.match(ask('which one is closest to me').text, /Tell me a ZIP code/);
});

test('delivery to a ZIP code gets a yes or a no', () => {
  assert.match(ask('do you deliver to 77005').text, /^Yes, Kirby/);
  assert.match(ask('do you deliver to 90210').text, /^No, /);
});

test('a time is read in the ways people type it', () => {
  assert.equal(timeIn('open at 3am'), 180);
  assert.equal(timeIn('are you open'), null);
});

test('a second question is about the dish in the first', () => {
  const first = 'where is bayou goo pie';
  assert.match(converse([first, 'is it vegan']).text, /^No, Bayou Goo Pie/);
  assert.match(converse([first, 'how much is it']).text, /^Bayou Goo Pie is \$4\.95/);
  assert.deepEqual(namesIn(converse([first, 'how much is a whole one'])), ['Bayou Goo Pie Whole']);
});

test('a second question narrows the list in the first', () => {
  const { items, text } = converse(['what pies do you have', 'which ones are without nuts']);
  assert.match(text, /pies without nuts/);
  assert.ok(items.every((item) => !item.allergens.includes('tree-nut')));
});

test('a question about "it" with no dish before asks which one', () => {
  assert.match(ask('how much is it').text, /^Which dish do you mean/);
});

test('leaving something out goes in the note to the kitchen', () => {
  assert.match(ask('cheeseburger with no pickles').text, /Special instructions/);
});

test('questions the site has no answer to say so and give a phone number', () => {
  for (const question of [
    'do you have wifi',
    'is there parking',
    'is it halal',
    'are you hiring',
  ]) {
    const { text } = ask(question);
    assert.match(text, /\(713\) 528-3816/, question);
    assert.doesNotMatch(text, /^Yes/, question);
  }
});

test('paying, promo codes, and small talk are answered', () => {
  assert.match(ask('do you take apple pay').text, /credit or debit card/);
  assert.match(ask('any deals today').text, /PIE10/);
  assert.match(ask('thank you so much').text, /welcome/);
  assert.match(ask('are you a robot').text, /a program and not a person/);
  assert.match(ask('what is 5 + 5').text, /^That is 10\./);
  assert.match(ask('who is the president').text, /outside what I know/);
});

test('an allergic reaction is sent to 911', () => {
  assert.match(ask('im having an allergic reaction').text, /911/);
});

test('nonsense gets no answer', () => {
  for (const question of ['asdfgh', '????', 'purple monkey dishwasher']) {
    assert.equal(ask(question), null, question);
  }
});

test('a swap of two letters counts as one mistake', () => {
  assert.equal(mistakesBetween('teh', 'the'), 1);
  assert.equal(mistakesBetween('waffle', 'waffle'), 0);
});

test('the spelling check leaves words it knows alone', () => {
  const correct = createSpeller(['hash', 'coke', 'cheeseburger'], ['cash', 'joke']);
  assert.deepEqual(correct('cash joke cheesbureger'), ['cash', 'joke', 'cheeseburger']);
  assert.deepEqual(correct('cheese burger'), ['cheeseburger']);
});

test('somebody who picked Cypress is answered about Cypress', () => {
  const live = { restaurant: 'cypress' };
  assert.match(ask('are you open', live).text, /^Cypress: Open now/);
  assert.match(ask('whats your number', live).text, /^Cypress is at \(346\) 379-8398/);
  assert.match(ask('where are you', live).text, /^Cypress is at 25686/);
  assert.match(ask('do you deliver', live).text, /^Yes, Cypress delivers to/);
  assert.match(ask('do you have wifi', live).text, /Cypress can tell you/);
});

test('somebody who says they are in Cypress is answered about Cypress from then on', () => {
  const said = ['im in cyprss', 'where is a cheeseburger'];
  const nobody = { restaurant: null };
  assert.match(converse([...said, 'are you open'], nobody).text, /^Cypress: Open now/);
  assert.match(converse([...said, 'do you deliver'], nobody).text, /^Yes, Cypress delivers/);
  assert.match(converse(['im in the heights', 'are you open'], nobody).text, /^Kirby/);
});

test('being in Cypress with an order set to Kirby is pointed out', () => {
  const answer = converse(['im in cypress', 'when do you close'], { restaurant: 'kirby' });
  assert.match(answer.text, /^Cypress: .* Your order is still set to Kirby/);
});

test('with no restaurant known, none is assumed', () => {
  const nobody = { restaurant: null };
  assert.match(ask('are you open', nobody).text, /^All six/);
  assert.match(ask('do you deliver', nobody).text, /Tell me your ZIP code/);
});

test('asking about every restaurant still gets all six', () => {
  const live = { restaurant: 'cypress' };
  assert.match(ask('which ones are open right now', live).text, /^All six/);
  assert.match(ask('whats open right now', live).text, /^All six/);
});

test('"it" is the restaurant just talked about, and "you" is still their own', () => {
  const live = { restaurant: 'cypress' };
  assert.match(converse(['how about katy', 'when does it close'], live).text, /^Katy:/);
  assert.match(converse(['how about katy', 'are you open'], live).text, /^Cypress:/);
  assert.match(converse(['my friend is in katy', 'are you open'], live).text, /^Cypress:/);
});

test('leaving a place, or picking a restaurant later, is noticed', () => {
  const nobody = { restaurant: null };
  const left = converse(['im in cypress', 'im not in cypress anymore', 'are you open'], nobody);
  assert.match(left.text, /^All six/);
  const first = answerQuestion('im in cypress', liveWith(nobody));
  const later = answerQuestion(
    'are you open',
    liveWith({ restaurant: 'katy' }),
    first.conversation
  );
  assert.match(later.answer.text, /^Katy:/);
});

test('when their restaurant is closed, the nearest open one is named', () => {
  const live = { restaurant: 'cypress', now: new Date(2027, 0, 4, 2, 30) };
  assert.match(ask('are you open', live).text, /^Cypress: Closed.* Fuqua is open now/);
});

test('"this" is the dish on screen', () => {
  const live = { viewedItemId: 'bayou-goo-pie-slice' };
  assert.match(ask('is this vegan', live).text, /^No, Bayou Goo Pie/);
  assert.match(ask('can i get this without whipped cream', live).text, /no whipped cream/);
  assert.match(ask('add this to my cart', live).text, /^Press Add on Bayou Goo Pie/);
  assert.match(ask('can i get this without nuts', live).text, /^No, Bayou Goo Pie is not nut free/);
  assert.match(converse(['where is a cheeseburger', 'how much is it'], live).text, /^Cheeseburger/);
});

test('the cart is checked for a diet or an allergy, and never called safe', () => {
  const live = { cart: ['bayou-goo-pie-slice', 'apple-pie-slice'] };
  assert.match(ask('does my cart have nuts', live).text, /tree nuts in Bayou Goo Pie Slice/);
  assert.match(ask('is everything in my cart vegetarian', live).text, /^Yes, everything/);
  const { text } = ask('does my cart have shellfish', live);
  assert.match(text, /^Nothing in your cart lists shellfish.*tell the restaurant/);
});

test('a dish is weighed against what is left of the spending limit', () => {
  const live = { cartTotalCents: 1700, budgetCapCents: 2000 };
  assert.match(ask('can i afford a pecan pie', live).text, /^Not within your limit/);
  assert.match(ask('how much more can i spend', live).text, /^You have \$3\.00 left/);
});

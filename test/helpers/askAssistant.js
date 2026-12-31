/**
 * Asks the assistant a question in a test, with a menu in stock, an empty cart, and a
 * fixed time: Thursday at 2 in the afternoon.
 */

import { answerQuestion } from '../../src/js/app/assistantAnswers.js';
import { LOCATIONS } from '../../src/js/data/locations.js';
import { ALL_ITEMS, findItem } from '../../src/js/data/menu.js';
import { stockFor } from '../../src/js/domain/inventory.js';

/**
 * Builds what the program holds while the tests ask.
 *
 * @param {object} [known] What to change.
 * @param {string|null} [known.restaurant] The picked restaurant's id, or null for none.
 * @param {string[]} [known.cart] Item ids in the cart, one of each.
 * @returns {object} What answerQuestion takes.
 */
export function liveWith({ restaurant = 'kirby', cart = [], ...rest } = {}) {
  return {
    items: ALL_ITEMS,
    state: { hasChosenLocation: restaurant !== null },
    cart: cart.map((id) => ({ ...findItem(id), itemId: id, quantity: 1 })),
    cartTotalCents: 0,
    orders: [],
    stockOverrides: {},
    stockFor,
    budgetCapCents: null,
    location: LOCATIONS.find((location) => location.id === (restaurant ?? 'kirby')),
    now: new Date(2026, 11, 31, 14, 0),
    ...rest,
  };
}

/**
 * Asks several questions in a row, as one conversation.
 *
 * @param {string[]} questions What the customer types, in order.
 * @param {object} [known] What liveWith takes.
 * @returns {object|null} The last answer.
 */
export function converse(questions, known) {
  let result = { answer: null, conversation: undefined };
  for (const question of questions) {
    result = answerQuestion(question, liveWith(known), result.conversation);
  }
  return result.answer;
}

/**
 * Asks one question.
 *
 * @param {string} question What the customer types.
 * @param {object} [known] What liveWith takes.
 * @returns {object|null} The answer, or null when nothing fits.
 */
export function ask(question, known) {
  return converse([question], known);
}

/**
 * Names the items in an answer.
 *
 * @param {object} answer An answer.
 * @returns {string[]} The names.
 */
export function namesIn(answer) {
  return answer.items.map((item) => item.name);
}

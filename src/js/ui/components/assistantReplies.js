/**
 * What goes inside an assistant message: the built in matcher's answers, the buttons
 * under an AI answer, and the rows of suggested questions.
 */

import { el } from '../dom.js';
import { itemCard } from './itemCard.js';
import { findAnswer } from '../../domain/assistant.js';
import { answerFromMenu } from '../../domain/menuAnswers.js';
import { queryMenu } from '../../domain/search.js';
import { INTENTS } from '../../data/assistantKnowledge.js';
import { getState } from '../../app/store.js';
import { ALL_ITEMS, SECTIONS } from '../../data/menu.js';
import { ALLERGEN_LABELS } from '../../data/dietaryRules.js';
import { findLocation } from '../../data/locations.js';
import { stockFor, withLiveStock } from '../../domain/inventory.js';
import { calculateOrderTotals } from '../../domain/pricing.js';
import { findPromo } from '../../data/promos.js';

/**
 * Assembles everything the matcher's answer functions read.
 *
 * @returns {object} The live context.
 */
function buildContext() {
  const state = getState();
  const promo = state.promoCode ? findPromo(state.promoCode) : null;
  const totals = calculateOrderTotals(state.cart, { orderTypeId: state.orderTypeId, promo });

  return {
    items: withLiveStock(ALL_ITEMS, state.stockOverrides),
    state,
    cart: state.cart,
    cartTotalCents: totals.total,
    orders: state.orders,
    stockOverrides: state.stockOverrides,
    stockFor,
    budgetCapCents: state.budgetCapCents,
    location: findLocation(state.locationId),
    now: new Date(),
  };
}

/**
 * Builds a row of question buttons.
 *
 * @param {object[]} intents Intents to offer.
 * @param {Function} onAsk Called with a question when one is tapped.
 * @returns {HTMLElement} The chips.
 */
export function suggestionChips(intents, onAsk) {
  return el(
    'div',
    { class: 'chat__chips' },
    intents.map((intent) =>
      el(
        'button',
        { class: 'chip', type: 'button', onClick: () => onAsk(intent.label) },
        intent.label
      )
    )
  );
}

/**
 * Builds the buttons that take the customer to a screen.
 *
 * @param {Array<{label: string, path: string}>} links Where to offer.
 * @param {Function} onGo Called with a path; closes the panel and goes there.
 * @returns {HTMLElement|null} The buttons, or null when there are none.
 */
function linkButtons(links, onGo) {
  if (links.length === 0) {
    return null;
  }
  return el(
    'div',
    { class: 'chat__links' },
    links.map((link) =>
      el(
        'button',
        {
          class: 'button button--secondary button--small',
          type: 'button',
          onClick: () => onGo(link.path),
        },
        link.label
      )
    )
  );
}

/**
 * Answers a question about the menu, or about one of the assistant's topics.
 *
 * @param {string} question The question, already trimmed.
 * @returns {{answer: object|null, suggestions: object[]}} The answer, or null when
 *   neither fits, and topics to offer next.
 */
function answerQuestion(question) {
  const result = findAnswer(INTENTS, question);
  const context = buildContext();
  const fromMenu = answerFromMenu(question, result.matched ? result.intent : null, {
    items: context.items,
    sections: SECTIONS,
    allergenLabels: ALLERGEN_LABELS,
    search: queryMenu,
  });
  if (fromMenu) {
    return { answer: fromMenu, suggestions: result.matched ? [] : result.suggestions };
  }
  return {
    answer: result.matched ? result.intent.answer({ ...context, question }) : null,
    suggestions: result.suggestions,
  };
}

/**
 * Builds the built in matcher's answer, with a note first when it is standing in.
 *
 * @param {string} question The question, already trimmed.
 * @param {object} options How the message behaves.
 * @param {string|null} [options.note] Why the model did not answer, if it was asked.
 * @param {Function} options.onAsk Called with a follow up question when one is tapped.
 * @param {Function} options.onGo Called with a path when the customer chooses a screen.
 * @returns {Array<Node|null>} The message contents.
 */
export function matcherReply(question, { note = null, onAsk, onGo }) {
  const { answer, suggestions } = answerQuestion(question);
  const noteLine = note ? el('p', { class: 'chat__followup', text: note }) : null;

  if (!answer) {
    return [
      noteLine,
      el('p', {
        text: 'I did not follow that one. You can name a dish, like bayou goo pie, or try one of these:',
      }),
      suggestionChips(suggestions, onAsk),
    ];
  }

  return [
    noteLine,
    el('p', { text: answer.text }),
    answer.items.length > 0
      ? el(
          'div',
          { class: 'chat__items' },
          answer.items.map((item) => itemCard(item, (chosen) => onGo(`/item/${chosen.id}`)))
        )
      : null,
    linkButtons(answer.links, onGo),
    suggestions.length > 0
      ? el('div', {}, [
          el('p', { class: 'chat__followup', text: 'You could also ask:' }),
          suggestionChips(suggestions, onAsk),
        ])
      : null,
  ];
}

/**
 * Builds an AI answer, with buttons to the screens it relates to.
 *
 * The model writes the text, and the buttons under it come from the matcher. The text
 * is set as text, never HTML.
 *
 * @param {string} question The question, already trimmed.
 * @param {string} text The model's answer.
 * @param {Function} onGo Called with a path when the customer chooses a screen.
 * @returns {Array<Node|null>} The message contents.
 */
export function aiReply(question, text, onGo) {
  const { answer } = answerQuestion(question);
  return [el('p', { text }), linkButtons(answer ? answer.links : [], onGo)];
}

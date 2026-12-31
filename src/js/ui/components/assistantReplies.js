/**
 * What goes inside an assistant message: the built in matcher's answers, the dishes and
 * buttons under an AI answer, and the rows of suggested questions.
 */

import { el } from '../dom.js';
import { readScreen } from '../screenReader.js';
import { itemCard } from './itemCard.js';
import { dishName } from '../../domain/assistant.js';
import { MAX_SHOWN, itemsNamedIn } from '../../domain/menuAnswers.js';
import { answerQuestion } from '../../app/assistantAnswers.js';
import { NEW_CONVERSATION, rememberDishes, rememberList } from '../../app/assistantMemory.js';
import { currentPath, matchPath } from '../../app/router.js';
import { getState } from '../../app/store.js';
import { ALL_ITEMS } from '../../data/menu.js';
import { findLocation } from '../../data/locations.js';
import { stockFor, withLiveStock } from '../../domain/inventory.js';
import { calculateOrderTotals } from '../../domain/pricing.js';
import { findPromo } from '../../data/promos.js';

/** The dish or list being talked about, so "is it vegan" makes sense. */
let conversation = NEW_CONVERSATION;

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
    viewedItemId: matchPath(currentPath())?.params.itemId ?? null,
    screen: readScreen(),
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
 * Builds the tiles for the dishes an answer is about.
 *
 * @param {object[]} items Items with live stock.
 * @param {Function} onGo Called with a path when a tile is chosen.
 * @returns {HTMLElement|null} The tiles, or null when there are none.
 */
function itemTiles(items, onGo) {
  if (items.length === 0) {
    return null;
  }
  return el(
    'div',
    { class: 'chat__items' },
    items.map((item) => itemCard(item, (chosen) => onGo(`/item/${chosen.id}`)))
  );
}

/**
 * Finds the matcher's answer to a question, and remembers what it was about.
 *
 * @param {string} question The question, already trimmed.
 * @returns {{answer: object|null, suggestions: object[], knows: object}} The answer, or
 *   null when nothing fits, topics to offer next, and what it went by.
 */
export function lookUp(question) {
  const result = answerQuestion(question, buildContext(), conversation);
  conversation = result.conversation;
  return result;
}

/**
 * Forgets what was being talked about.
 *
 * @returns {void}
 */
export function forgetDishes() {
  conversation = NEW_CONVERSATION;
}

/**
 * Builds the built in matcher's answer, with a note first when it is standing in.
 *
 * @param {object} found What lookUp gave.
 * @param {object} options How the message behaves.
 * @param {string|null} [options.note] Why the model did not answer, if it was asked.
 * @param {Function} options.onAsk Called with a follow up question when one is tapped.
 * @param {Function} options.onGo Called with a path when the customer chooses a screen.
 * @returns {Array<Node|null>} The message contents.
 */
export function matcherReply({ answer, suggestions }, { note = null, onAsk, onGo }) {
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
    itemTiles(answer.items, onGo),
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
 * Builds an AI answer, with a tile for each dish it names and buttons to the screens it
 * relates to.
 *
 * The model writes the text. The tiles are looked up on the menu, so the price and the
 * stock on them are always right. The text is set as text, never HTML.
 *
 * @param {object} found What lookUp gave for the question.
 * @param {string} text The model's answer.
 * @param {Function} onGo Called with a path when the customer chooses a screen.
 * @returns {Array<Node|null>} The message contents.
 */
export function aiReply(found, text, onGo) {
  const items = itemsNamedIn(text, buildContext().items).slice(0, MAX_SHOWN);
  if (items.length > 0) {
    const names = [...new Set(items.map((item) => dishName(item.name)))];
    conversation = rememberList(rememberDishes(conversation, names), items);
  }
  return [
    el('p', { text }),
    itemTiles(items, onGo),
    linkButtons(found.answer ? found.answer.links : [], onGo),
  ];
}

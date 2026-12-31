/**
 * The Pie Assistant's answers for a customer who is stuck: what an error means, why a
 * button is off, what checkout still needs, and what can be done with the order on screen.
 */

import { listOf } from '../domain/menuAnswers.js';
import { isNarrowed } from '../domain/menuQuestions.js';
import { formatUSD } from '../domain/money.js';
import { blanksOn, orderOnScreen, problemsOn } from '../domain/onScreen.js';
import { canCancel, describeOrderStatus } from '../domain/orders.js';
import { countOf } from '../domain/words.js';

/** Asks about something going wrong. */
const TROUBLE_WORDS =
  /\b(errors?|warning|in red|is it red|its red|this red|red (text|message|box)|went wrong|(did|doing) i? ?(do )?wrong|(whats|what is) wrong|not working|isnt working|(doesnt|didnt|wont) (\w+ ){0,3}(work|go through)|wont let me|not letting me|(fix|solve) (this|it|that)|what does (this|that|it) mean)\b/;

/** Asks about a control that cannot be pressed, or a step that cannot be taken. */
const BLOCKED_WORDS =
  /\b(gr[ea]y(ed)?|disabled|faded|unclickable)\b|\b(why|how come)\b.*\b(cant|cannot|wont|isnt|doesnt|unable|not)\b|\b(cant|cannot|unable to|wont let me) (i )?(check ?out|pay|order|add|press|click|tap|cancel|place|continue|finish)\b/;

/** The step they are stuck on. */
const CHECKOUT_WORDS = /\b(check ?out|pay|place|button|continue|finish|go through|order)\b/;

/** Asks what a form still needs. */
const UNFINISHED_WORDS =
  /\b(left to (fill|do|enter)|missing|blank|(need|have) to (fill|enter|type)|did i forget|forgetting|am i (done|finished|ready)|(is|did) (everything|it all) (filled|done|ready)|what else|(whats|what is) left$)\b/;

/** Asks about the order whose page is open. */
const ORDER_WORDS =
  /\b(status|ready|how long|wheres (my|this)|where is (my|this)|is (it|this|my order) (done|ready|coming)|cancel|(this|my) order)\b/;

/** Asks for the button under an answer. */
const CART_LINKS = [{ label: 'Open your order', path: '/cart' }];

/** Pages that are part of the menu, where a filter can hide a dish. */
export const MENU_PAGES = new Set(['menu', 'search']);

/**
 * Builds an answer.
 *
 * @param {string|Array<string|null|false>} text What to say, or sentences to join.
 * @param {object[]} [items] Items to show.
 * @param {object[]} [links] Screens to offer.
 * @returns {{answer: object}} The answer.
 */
export function reply(text, items = [], links = []) {
  const said = Array.isArray(text) ? text.filter(Boolean).join(' ') : text;
  return { answer: { text: said, items, links } };
}

/**
 * Says what is wrong on the page.
 *
 * @param {string[]} problems From problemsOn.
 * @returns {string} The sentences.
 */
export function describeProblems(problems) {
  return problems.length === 1
    ? problems[0]
    : `${countOf(problems.length, 'thing')} need fixing. ${problems.join(' ')}`;
}

/**
 * Says which boxes are still empty.
 *
 * @param {string[]} blanks Their labels.
 * @returns {string} The sentence.
 */
function describeBlanks(blanks) {
  return `Still empty: ${listOf(blanks)}.`;
}

/**
 * Answers "what does this error mean" from the errors on the page.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer, or null when nothing on the page is wrong
 *   and the question may be about something else.
 */
export function answerTrouble({ text }, { screen }) {
  if (!TROUBLE_WORDS.test(text)) {
    return null;
  }
  const problems = problemsOn(screen);
  if (problems.length > 0) {
    return reply(describeProblems(problems));
  }
  const blanks = blanksOn(screen);
  if (blanks.length > 0) {
    return reply(`I do not see an error yet. ${describeBlanks(blanks)}`);
  }
  return /\b(errors?|warning|red)\b/.test(text)
    ? reply('I do not see an error on this page. If one flashed up, try it again and then ask me.')
    : null;
}

/**
 * Says what stands between the customer and placing the order.
 *
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer, or null when nothing does.
 */
function whyNoCheckout({ screen, cart, cartTotalCents, budgetCapCents }) {
  if (screen.isAskingFirst) {
    return reply(
      'Choose a restaurant first. Each one has its own hours and stock, so the menu and checkout wait for that. Press Order now on the one you want.'
    );
  }
  if (cart.length === 0) {
    return reply(
      'Your order is empty, so there is nothing to check out yet. Add something from the menu first.',
      [],
      [{ label: 'Open the menu', path: '/menu' }]
    );
  }
  if (budgetCapCents !== null && cartTotalCents > budgetCapCents) {
    const over = formatUSD(cartTotalCents - budgetCapCents);
    return reply(
      `Your order is ${over} over the ${formatUSD(budgetCapCents)} spending limit you set, so the checkout button is off. Remove something, or raise the limit under Spending limit.`,
      [],
      CART_LINKS
    );
  }
  if (screen.name === 'cart') {
    return reply('Nothing is stopping you. Press Go to checkout, under the total.');
  }
  if (screen.name !== 'checkout') {
    return null;
  }
  const problems = problemsOn(screen);
  const blanks = blanksOn(screen);
  return problems.length + blanks.length > 0
    ? reply([
        problems.length > 0 && describeProblems(problems),
        blanks.length > 0 && describeBlanks(blanks),
        'Then press Place order.',
      ])
    : reply(
        'Every box is filled in, so press Place order. If something is still wrong, it shows in red and I can read it to you.'
      );
}

/**
 * Answers why a button is off or a step cannot be taken.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
export function answerBlocked({ text, food, request }, context) {
  if (!BLOCKED_WORDS.test(text)) {
    return null;
  }
  const { screen, shown, viewed, orders } = context;
  if (screen.isAskingFirst) {
    return whyNoCheckout(context);
  }
  const order = orderOnScreen(screen, orders);
  if (order && /\b(cancel|change|edit)\b/.test(text)) {
    return answerOrderPage({ text, request }, context);
  }
  const isNamed = food.kind === 'dish';
  const asked = isNamed ? food.dishes.flatMap((dish) => dish.items) : (viewed?.items ?? shown);
  const gone = asked.filter((item) => item.stock === 0);
  const isAboutAdding = isNamed || /\badd\b/.test(text) || !CHECKOUT_WORDS.test(text);
  if (gone.length > 0 && (isAboutAdding || MENU_PAGES.has(screen.name))) {
    const names = listOf(gone.map((item) => item.name));
    return reply(
      `${names} ${gone.length === 1 ? 'is' : 'are'} sold out right now, so the Add button is off. Everything else can still be ordered.`
    );
  }
  return isNamed || !CHECKOUT_WORDS.test(text) ? null : whyNoCheckout(context);
}

/**
 * Answers what a checkout form still needs.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
export function answerUnfinished({ text }, context) {
  if (context.screen.name !== 'checkout' || !UNFINISHED_WORDS.test(text)) {
    return null;
  }
  return whyNoCheckout(context);
}

/**
 * Answers about the order whose page is open, which may not be the latest one.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
export function answerOrderPage({ text, request }, { screen, orders }) {
  const order = orderOnScreen(screen, orders);
  if (!order || !ORDER_WORDS.test(text) || isNarrowed(request)) {
    return null;
  }
  if (!/\b(cancel|change|edit)\b/.test(text)) {
    return reply(
      `Order ${order.orderNumber} is ${order.status.toLowerCase()}. ${describeOrderStatus(order)}`
    );
  }
  return reply(
    canCancel(order)
      ? `Order ${order.orderNumber} is still ${order.status.toLowerCase()}, so you can. Press Cancel this order on this page, or use - and + beside an item to change it.`
      : `Order ${order.orderNumber} is ${order.status.toLowerCase()}, so it can no longer be canceled or changed. That is only possible before the kitchen starts.`
  );
}

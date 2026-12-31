/**
 * The Pie Assistant's answers about the customer's own cart and orders: whether anything
 * in the cart has nuts, whether a dish fits the spending limit, and what they had last.
 */

import { ALLERGY_NOTE, isOpenEnded, listOf } from '../domain/menuAnswers.js';
import { formatUSD } from '../domain/money.js';
import { customerOrders } from '../domain/orders.js';
import { SALES_TAX_BASIS_POINTS } from '../domain/pricing.js';

/** Names the cart. "My order" means the cart while there is something in it. */
const CART_WORDS = /\b(my|the|this) (cart|basket|bag|order)\b/;

/** Asks what is left of the spending limit. */
const LEFT_WORDS =
  /\b(how much (more )?(can|do) i (still )?(spend|have left)|left to spend|left in my budget|over (my )?budget)\b/;

/** Asks what was in an earlier order, not where it is. */
const LAST_ORDER_WORDS =
  /\b(did i (order|get|buy|have)|i (ordered|got|had) last|(whats|what is|what was) in my last order)\b/;

/** Basis points in 100 percent. */
const BASIS_POINTS_PER_WHOLE = 10000;

/** Links under these answers. */
const CART_LINKS = [{ label: 'Open your cart', path: '/cart' }];

/**
 * Builds an answer.
 *
 * @param {string} text What to say.
 * @param {object[]} [items] Items to show.
 * @param {object[]} [links] Screens to offer.
 * @returns {{answer: object}} The answer.
 */
function reply(text, items = [], links = CART_LINKS) {
  return { answer: { text, items, links } };
}

/**
 * Names items as one phrase.
 *
 * @param {object[]} items Menu items.
 * @returns {string} Such as 'Coffee and Apple Pie Slice'.
 */
function names(items) {
  return listOf(items.map((item) => item.name));
}

/**
 * Says which items in the cart list an allergen. It never says the cart is free of one,
 * only that none is listed.
 *
 * @param {object[]} inCart The items.
 * @param {string[]} allergens Allergen ids asked about.
 * @param {Object<string, string>} labels Allergen id to a readable name.
 * @returns {string} The answer.
 */
function allergensInCart(inCart, allergens, labels) {
  const lines = allergens
    .map((id) => ({ id, items: inCart.filter((item) => item.allergens.includes(id)) }))
    .filter(({ items }) => items.length > 0)
    .map(({ id, items }) => `${labels[id].toLowerCase()} in ${names(items)}`);
  const asked = listOf(
    allergens.map((id) => labels[id].toLowerCase()),
    'or'
  );
  const open = inCart.filter(isOpenEnded);
  const choice =
    open.length > 0 ? ` Part of ${names(open)} is your choice, which can add more.` : '';
  return lines.length > 0
    ? `Your cart has ${listOf(lines)}.${choice} ${ALLERGY_NOTE}`
    : `Nothing in your cart lists ${asked}.${choice} ${ALLERGY_NOTE}`;
}

/**
 * Answers whether what is in the cart fits a diet or an allergy.
 *
 * @param {object} request From readRequest.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer, or null when neither is asked about.
 */
function answerCartDiet(request, context) {
  const inCart = context.items.filter((item) =>
    context.cart.some((line) => line.itemId === item.id)
  );
  const words = [...request.containing, ...request.avoid.map((entry) => entry.form)];
  const allergens = [...new Set(words.flatMap((word) => request.allergenIds[word] ?? []))];
  if (allergens.length > 0) {
    return reply(allergensInCart(inCart, allergens, context.allergenLabels));
  }
  const [diet] = request.diets;
  if (!diet) {
    return null;
  }
  const label = diet.replace('-', ' ');
  const against = inCart.filter((item) => !item.dietaryTags.includes(diet));
  return reply(
    against.length === 0
      ? `Yes, everything in your cart is marked ${label}: ${names(inCart)}.`
      : `No. ${names(against)} ${against.length === 1 ? 'is' : 'are'} not marked ${label}.`
  );
}

/**
 * Answers whether a dish fits what is left of the spending limit.
 *
 * @param {object} dish A dish with live stock, and how many of it when that was said.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}} The answer.
 */
function answerAfford(dish, context) {
  const { budgetCapCents, cartTotalCents } = context;
  const [item] = [...dish.items].sort((a, b) => a.priceCents - b.priceCents);
  const cost = Math.round(
    item.priceCents * (1 + SALES_TAX_BASIS_POINTS / BASIS_POINTS_PER_WHOLE) * (dish.quantity ?? 1)
  );
  if (budgetCapCents === null) {
    const text = `${item.name} comes to about ${formatUSD(cost)} with tax. You have not set a spending limit. You can set one in your cart, and it warns you before you go over.`;
    return { ...reply(text, [item]), dishes: [dish] };
  }
  const left = budgetCapCents - cartTotalCents;
  const verdict =
    cost <= left
      ? `Yes. ${item.name} comes to about ${formatUSD(cost)} with tax, and you have ${formatUSD(left)} left of your ${formatUSD(budgetCapCents)} limit.`
      : `Not within your limit. ${item.name} comes to about ${formatUSD(cost)} with tax, and you have ${formatUSD(Math.max(0, left))} left of your ${formatUSD(budgetCapCents)}.`;
  return { ...reply(verdict, [item]), dishes: [dish] };
}

/**
 * Answers how much of the spending limit is left.
 *
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}} The answer.
 */
function answerLeft({ budgetCapCents, cartTotalCents }) {
  if (budgetCapCents === null) {
    return reply(
      `You have not set a spending limit. Your cart comes to ${formatUSD(cartTotalCents)} with tax. Set a limit there and it warns you before you go over.`
    );
  }
  const left = budgetCapCents - cartTotalCents;
  return reply(
    left >= 0
      ? `You have ${formatUSD(left)} left. Your limit is ${formatUSD(budgetCapCents)}, and your cart comes to ${formatUSD(cartTotalCents)} with tax.`
      : `You are ${formatUSD(-left)} over. Your limit is ${formatUSD(budgetCapCents)}, and your cart comes to ${formatUSD(cartTotalCents)} with tax.`
  );
}

/**
 * Answers what was in the most recent order.
 *
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}} The answer.
 */
function answerLastOrder(context) {
  const [latest] = customerOrders(context.orders);
  if (!latest) {
    return reply(
      'You have not placed an order yet.',
      [],
      [{ label: 'Open the menu', path: '/menu' }]
    );
  }
  const lines = latest.lines.map((line) => `${line.quantity} x ${line.name}`);
  const items = context.items.filter((item) =>
    latest.lines.some((line) => line.itemId === item.id)
  );
  return reply(
    `Your last order, number ${latest.orderNumber}, was ${listOf(lines)}, for ${formatUSD(latest.totals.total)}. Open it to order the same again.`,
    items.slice(0, 2),
    [{ label: `Open order ${latest.orderNumber}`, path: `/order/${latest.orderNumber}` }]
  );
}

/**
 * Answers a question that needs the cart, the spending limit, or an earlier order.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer, or null when the question is not about them.
 */
export function answerOwnOrder({ text, request, food }, context) {
  if (LAST_ORDER_WORDS.test(text)) {
    return answerLastOrder(context);
  }
  if (LEFT_WORDS.test(text)) {
    return answerLeft(context);
  }
  const dishes = food.kind === 'dish' ? food.dishes : context.earlier;
  const isPointing = food.kind === 'dish' || /\b(this|it|that)\b/.test(text);
  if (/\bafford\b/.test(text) && isPointing && dishes.length > 0) {
    return answerAfford(dishes[0], context);
  }
  // "What goes with my order" and the like are left to the other answers.
  return CART_WORDS.test(text) && context.cart.length > 0 ? answerCartDiet(request, context) : null;
}

/**
 * The Pie Assistant's answers about the page behind the chat: what it is, how it is set
 * up, why a dish is not showing, and which of the dishes on it fit. Being stuck on
 * something is in assistantStuck.js.
 */

import { listOf } from '../domain/menuAnswers.js';
import { answerWithList } from '../domain/menuLists.js';
import { isNarrowed } from '../domain/menuQuestions.js';
import { formatUSD } from '../domain/money.js';
import { describeFilters, describeShown, orderOnScreen, problemsOn } from '../domain/onScreen.js';
import { describeOrderStatus } from '../domain/orders.js';
import { countOf } from '../domain/words.js';
import { DIETARY_TAGS } from '../data/dietaryRules.js';
import { SCREEN_GUIDE } from '../data/screenGuide.js';
import { PAGE_WORDS, hasOwnList } from './assistantPointing.js';
import {
  MENU_PAGES,
  answerBlocked,
  answerOrderPage,
  answerTrouble,
  answerUnfinished,
  describeProblems,
  reply,
} from './assistantStuck.js';

/** Asks what the page is, or what to do on it. */
const SIGHT_WORDS =
  /\b(what (am i|are we) (looking at|seeing|on)|(what|which) (page|screen) (is this|am i on)|where am i$|(whats|what is) (this|on (this|the|my)) (page|screen)|(can|do) you see (my|the|this|what)|what (do|can) you see|what (can|do|should) i do (here|now|next|on this page)|how does this (page|screen) work|explain this (page|screen)|what does this (page|screen) do|(whats|what is) this (for|about)|what (does|do) (this|these) buttons? do)\b/;

/** Asks why something is not showing. */
const HIDDEN_WORDS =
  /\b((dont|cant|cannot|do not|not) (i )?(see|find|showing|show up|listed)|isnt (here|showing|listed|on)|where did .+ go|(are|is) there only|so few|disappeared|nothing (is )?(here|showing)|no (items|results)|(is|do you see) .+ (here|on (this|the|my) (page|screen)))\b/;

/** Asks how the page is set up. */
const VIEW_WORDS =
  /\b(how many (things|items|dishes|options|choices|results)|(what|which|any) filters?|filters? (is|are|do i have) on|how is (this|it) sorted|what order (is|are))\b/;

/** Points at everything on the page: "these", "which one", "vegan ones here". */
const GROUP_WORDS = /\b(these|those|which ones?|any of (them|this|it))\b/;

/** "Here" as in on the page, not as in at the restaurant. */
const HERE_WORDS = /(?<!\b(sit|park|near|around|from) )\bhere\b/;

/** Only asks for the cheapest or the best, so it means the page they are on. */
const BARE_BEST =
  /^((whats|what is|which is|which one is) )?the (cheapest|most expensive|priciest|best)( one| item| thing)?$/;

/**
 * Answers "what am I looking at" and "what do I do here".
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerSight({ text }, { screen, shown, viewed, cart, cartTotalCents, orders }) {
  const isPlainThis = /^(whats|what is) this$/.test(text) && !viewed && !screen.featured;
  if (!isPlainThis && !SIGHT_WORDS.test(text)) {
    return null;
  }
  const guide = SCREEN_GUIDE[screen.name];
  const order = orderOnScreen(screen, orders);
  const isCart = ['cart', 'checkout'].includes(screen.name);
  const problems = problemsOn(screen);
  const isSeeing = /\b(can|do) you see\b/.test(text);
  return reply([
    isSeeing && 'Yes, I can read the page behind this chat, but never what you type into a form.',
    guide.is.replace('{title}', screen.title),
    screen.isAskingFirst && 'Choose a restaurant and the page you asked for opens.',
    isCart &&
      `It has ${countOf(
        cart.reduce((sum, line) => sum + line.quantity, 0),
        'item'
      )} and comes to ${formatUSD(cartTotalCents)} with tax.`,
    order && describeOrderStatus(order),
    viewed && screen.name === 'item' && `It is ${formatUSD(viewed.items[0].priceCents)}.`,
    MENU_PAGES.has(screen.name) && shown.length > 0 && describeShown(shown),
    screen.filters.length > 0 && describeFilters(screen.filters),
    screen.featured && `The wheel points at ${screen.featured}.`,
    problems.length > 0 ? describeProblems(problems) : guide.todo,
  ]);
}

/**
 * Says why one dish is not on the page.
 *
 * @param {object} dish The dish.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}} The answer.
 */
function whyNotShown(dish, { screen, shown, sections }) {
  const place = shown.findIndex((item) => dish.items.some(({ id }) => id === item.id));
  const dishes = [dish];
  if (place >= 0) {
    const text = `${shown[place].name} is on this page, number ${place + 1} of ${shown.length}.`;
    return { ...reply(text, [shown[place]]), dishes };
  }
  const [item] = dish.items;
  const category = sections
    .flatMap((section) => section.categories)
    .find(({ id }) => id === item.categoryId);
  const hiding = screen.filters.filter((label) => {
    const tag = DIETARY_TAGS.find((known) => known.label === label);
    return tag ? !item.dietaryTags.includes(tag.id) : item.stock === 0;
  });
  if (hiding.length > 0 && category.name === screen.title) {
    const text = `${dish.name} belongs on this page. ${describeFilters(hiding)} That is hiding it, so press the filter again to bring it back.`;
    return { ...reply(text, [item]), dishes };
  }
  const links = [{ label: `See ${category.name}`, path: `/menu/${category.id}` }];
  return {
    ...reply(
      [
        `${dish.name} is not on this page. It is under ${category.name}.`,
        hiding.length > 0 &&
          `${describeFilters(hiding)} That hides it too, so switch it off first.`,
      ],
      [item],
      links
    ),
    dishes,
  };
}

/**
 * Answers why something is not showing on the menu.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerHidden({ text, food, request }, context) {
  const { screen, shown } = context;
  if (!MENU_PAGES.has(screen.name) || !HIDDEN_WORDS.test(text) || isNarrowed(request)) {
    return null;
  }
  if (food.kind === 'dish') {
    return whyNotShown(food.dishes[0], context);
  }
  return screen.filters.length > 0
    ? reply(
        `${describeFilters(screen.filters)} Only what matches is showing, which is ${shown.length === 0 ? 'nothing' : countOf(shown.length, 'item')} here. Press the filter again to bring the rest back.`
      )
    : null;
}

/**
 * Answers how the menu page is set up: how many dishes, which filters, what order.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerView({ text, food, request }, { screen, shown }) {
  const isElsewhere = isNarrowed(request) || ['dish', 'list'].includes(food.kind);
  if (!MENU_PAGES.has(screen.name) || !VIEW_WORDS.test(text) || isElsewhere) {
    return null;
  }
  return reply([
    `This page lists ${countOf(shown.length, 'item')}.`,
    screen.filters.length > 0 ? describeFilters(screen.filters) : 'No filters are on.',
    screen.sort && `The order is ${screen.sort.toLowerCase()}. Change it with Sort by.`,
  ]);
}

/**
 * Chooses the dishes a question like "which of these are vegan" is about.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{items: object[], where: string}|null} The dishes and what to call the list,
 *   or null when it is not about a list on the page.
 */
function groupMeant({ text, food }, { screen, shown, items, conversation }) {
  const isPage = PAGE_WORDS.test(text) || HERE_WORDS.test(text);
  if (hasOwnList(conversation, screen) && !isPage) {
    // A list found by a question is already remembered, with everything that was asked.
    return GROUP_WORDS.test(text) && conversation.food === null
      ? { items: items.filter(({ id }) => conversation.listIds.includes(id)), where: 'Of those' }
      : null;
  }
  const isOrderPage = screen.name === 'order' && /\border\b/.test(text);
  const isGroup = isPage || isOrderPage || GROUP_WORDS.test(text) || BARE_BEST.test(text);
  if (!isGroup || shown.length === 0) {
    return null;
  }
  const named = ['dish', 'list'].includes(food.kind)
    ? shown.filter(({ id }) =>
        food.dishes.some((dish) => dish.items.some((item) => item.id === id))
      )
    : shown;
  const isOrder = !MENU_PAGES.has(screen.name) && screen.itemIds.length === 0;
  return named.length > 0
    ? { items: named, where: isOrder ? 'In this order' : 'On this page' }
    : null;
}

/**
 * Answers which of the dishes on the page fit what was asked.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerGroup(question, context) {
  const { text, request, food } = question;
  const isPage = PAGE_WORDS.test(text) || HERE_WORDS.test(text);
  if (isPage && context.shown.length === 0 && context.screen.filters.length > 0) {
    return reply(
      `Nothing is showing here to choose from. ${describeFilters(context.screen.filters)} Press the filter again to bring the rest back.`
    );
  }
  const isAsking =
    (isPage && food.kind === 'list') ||
    isNarrowed(request) ||
    request.wantsBest ||
    request.isSoldOutAsked ||
    request.aspect === 'price';
  const meant = isAsking ? groupMeant(question, context) : null;
  if (!meant) {
    return null;
  }
  const isNamed = food.kind === 'list';
  const answer = answerWithList([{ items: meant.items }], request, {
    ...context,
    group: isNamed ? food.group : null,
    words: isNamed ? food.words : [],
  });
  const said = answer.text.replace(/^(The|There|None)\b/, (word) => word.toLowerCase());
  return { answer: { ...answer, text: `${meant.where}, ${said}`, links: [] } };
}

/** The kinds of question about a screen, in the order they are tried. */
const STEPS = [
  answerSight,
  answerBlocked,
  answerTrouble,
  answerUnfinished,
  answerHidden,
  answerView,
  answerOrderPage,
  answerGroup,
];

/**
 * Answers a question about the page behind the chat.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion, with the screen and the dishes on it.
 * @returns {{answer: object}|null} The answer, or null when the question is not about it.
 */
export function answerScreen(question, context) {
  if (!context.screen) {
    return null;
  }
  for (const step of STEPS) {
    const found = step(question, context);
    if (found) {
      return found;
    }
  }
  return null;
}

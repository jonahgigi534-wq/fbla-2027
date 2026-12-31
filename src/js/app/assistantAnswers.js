/**
 * How the Pie Assistant answers without the AI. It is also what checks the AI's facts:
 * the answer found here goes along with the question.
 *
 * A question is corrected for typos first, then tried in this order: facts such as
 * paying and parking, the restaurants, a dish or a part of the menu, the assistant's
 * topics such as delivery and promo codes, and small talk. Food comes before topics, so
 * "where is a cheeseburger" is about the menu and never about the six restaurants.
 *
 * It goes by what it already knows: the last dish talked about, the page behind the chat,
 * the cart, and the restaurant the customer picked or said they are near. So "is it vegan",
 * "which of these is cheapest", and "are you open" need no more words than that.
 */

import { findAnswer } from '../domain/assistant.js';
import { dishesCalled, withLiveItems } from '../domain/menuIndex.js';
import { answerWithList } from '../domain/menuLists.js';
import { isNarrowed } from '../domain/menuQuestions.js';
import { answerAboutPlaces } from '../domain/placeAnswers.js';
import { describeForModel, screenKey, shownItems } from '../domain/onScreen.js';
import { readWhereabouts } from '../domain/whereabouts.js';
import { FACTS, SMALL_TALK } from '../data/assistantFacts.js';
import { INTENTS } from '../data/assistantKnowledge.js';
import { INGREDIENT_KINDS } from '../data/assistantWords.js';
import { ALLERGEN_LABELS } from '../data/dietaryRules.js';
import { DAY_NAMES, LOCATIONS } from '../data/locations.js';
import { SECTIONS } from '../data/menu.js';
import { PLACES, ZIP_AREAS, ZIP_POINTS } from '../data/places.js';
import {
  answerChange,
  answerFollowUp,
  answerFood,
  answerIngredient,
  answerOffMenu,
  answerUnknownFood,
} from './assistantFood.js';
import { NEW_CONVERSATION, moveTo, remember, rememberList } from './assistantMemory.js';
import { answerOwnOrder } from './assistantOrder.js';
import { readOnScreen } from './assistantPointing.js';
import { MENU_INDEX, hasPhrase } from './assistantReading.js';
import { answerScreen } from './assistantScreen.js';

/** The towns and ZIP codes the assistant knows. */
const PLACE_TABLES = { places: PLACES, zipPoints: ZIP_POINTS, zipAreas: ZIP_AREAS };

/** Topics about the restaurants. Any other topic is something more being asked. */
const PLACE_TOPICS = new Set(['locations', 'hours', 'delivery', 'greeting']);

/** Words that mean the question is about the order or the site, whatever food it names. */
const SITE_WORDS =
  /\b(my (order|orders|cart|basket|bag|total|receipt)|order status|promo|coupons?|discounts?|deals?|deliver|delivers|delivery|pickup|catering|cater|cancel|refund|spending limit|on a diet|lose weight|low carb|low fat|keto|how do i|how can i order|how to)\b/;

/** Says that a "where" question is about the restaurants, not about food. */
const RESTAURANT_WORDS =
  /\b(restaurants?|locations?|located|stores?|branch|branches|address|you|house of pies|near\w*|closest|directions|eat)\b/;

/** Asks about a restaurant even when the question also names a food, like breakfast. */
const HOURS_WORDS = /\b(open|opens|close|closes|closed|hours|phone|address)\b/;

/**
 * The kinds of answer, in the order they are tried. Each takes the question and the
 * context, and gives null when the question is not its kind.
 */
const STEPS = [
  answerSum,
  answerScreen,
  answerOwnOrder,
  answerFact,
  answerSiteQuestion,
  answerPlace,
  answerMissingFood,
  answerIngredient,
  answerChange,
  answerNamedFood,
  answerWithoutFood,
  answerSmallTalk,
  answerTopic,
  answerUnknownFood,
  answerClosestFood,
];

/**
 * Finds the fact or small talk a question fits.
 *
 * @param {object[]} entries FACTS or SMALL_TALK.
 * @param {string} text The corrected question.
 * @param {object} request From readRequest.
 * @returns {object|null} The entry, or null.
 */
function findFact(entries, text, request) {
  const fits = (entry) =>
    entry.phrases.some((phrase) => hasPhrase(text, phrase)) ||
    (entry.whole ?? []).includes(text) ||
    (entry.pattern?.test(text) ?? false);
  return (
    entries.find(
      (entry) =>
        fits(entry) &&
        !(entry.unless ?? []).some((phrase) => hasPhrase(text, phrase)) &&
        !(entry.isSkippedWithPrice && request.maxCents !== null)
    ) ?? null
  );
}

/**
 * Works out a small sum, such as "5 + 5".
 *
 * @param {object} question From readQuestion.
 * @returns {{answer: object}|null} The answer, or null when it is not a sum.
 */
function answerSum({ raw }) {
  const match = raw.match(
    /^\D*?(-?\d+(?:\.\d+)?)\s*(\+|-|\*|x|\/|plus|minus|times|divided by)\s*(-?\d+(?:\.\d+)?)\s*[=?]*\s*$/i
  );
  if (!match) {
    return null;
  }
  const [first, second] = [Number(match[1]), Number(match[3])];
  const sums = {
    '+': first + second,
    plus: first + second,
    '-': first - second,
    minus: first - second,
    '*': first * second,
    x: first * second,
    times: first * second,
    '/': first / second,
    'divided by': first / second,
  };
  const result = sums[match[2].toLowerCase()];
  return Number.isFinite(result)
    ? { answer: { text: `That is ${Math.round(result * 100) / 100}.`, items: [], links: [] } }
    : null;
}

/**
 * Answers from the facts, such as paying and parking.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerFact({ text, request }, context) {
  const fact = findFact(FACTS, text, request);
  return fact && { answer: fact.answer({ ...context, question: text }) };
}

/**
 * Answers from the assistant's topics, such as promo codes and spending limits.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, suggestions: object[]}|null} The answer.
 */
function answerTopic({ text, food }, context) {
  const { matched, intent, suggestions } = context.topic;
  // "Where is the cinnamon roll" is about food, even though there is none to find.
  const isAboutFood = food.kind === 'closest' || food.kind === 'unknown';
  if (matched && intent.id === 'locations' && isAboutFood && !RESTAURANT_WORDS.test(text)) {
    return null;
  }
  return matched ? { answer: intent.answer({ ...context, question: text }), suggestions } : null;
}

/**
 * Answers a question about the order or the site, whatever food it also names.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerSiteQuestion(question, context) {
  const isAboutFood = question.isInFull || question.request.aspect === 'add';
  if (isAboutFood || !SITE_WORDS.test(question.text)) {
    return null;
  }
  return context.topic.matched
    ? (findPlaceAnswer(question, context) ?? answerTopic(question, context))
    : null;
}

/**
 * Answers a question about the restaurants. Food wins unless opening hours are asked for.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerPlace(question, context) {
  const isAboutFood = isFoodNamed(question) && !HOURS_WORDS.test(question.text);
  return isAboutFood ? null : findPlaceAnswer(question, context);
}

/**
 * Looks a question up in the restaurant list.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function findPlaceAnswer({ words, raw, request }, context) {
  const { matched, intent } = context.topic;
  const answer = answerAboutPlaces(words, raw, {
    ...context,
    isAskingMore: isNarrowed(request) || (matched && !PLACE_TOPICS.has(intent.id)),
    locations: LOCATIONS,
    dayNames: DAY_NAMES,
  });
  return answer && { answer };
}

/**
 * Whether a question names a dish or a part of the menu.
 *
 * @param {object} question From readQuestion.
 * @returns {boolean} True when it does.
 */
function isFoodNamed({ food }) {
  return food.kind === 'dish' || food.kind === 'list';
}

/**
 * Answers for food the menu does not have. "Without peanut butter" is not asking for it.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerMissingFood({ text, request }, context) {
  const isAvoiding = request.isAllergy || request.avoid.length > 0;
  const answer = isAvoiding ? null : answerOffMenu(text, context);
  return answer && { answer };
}

/**
 * Answers about the dish or the part of the menu a question names.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {object|null} The answer, with the list to remember.
 */
function answerNamedFood(question, context) {
  const { food, request } = question;
  return isFoodNamed(question) ? { food, request, ...answerFood(food, request, context) } : null;
}

/**
 * Answers a question with no food in it: a follow up, or a search of the whole menu such
 * as "anything under $5".
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {object|null} The answer.
 */
function answerWithoutFood({ food, request }, context) {
  // "My nephew is allergic to eggs" has a word nobody knows and is still about eggs.
  // "Add this to my cart" names no food, only the cart.
  const isKnownOtherwise =
    isNarrowed(request) || (request.aspect === 'add' && request.isAboutEarlier);
  if (food.kind !== 'none' && !(food.kind === 'unknown' && isKnownOtherwise)) {
    return null;
  }
  const followUp = answerFollowUp(request, context);
  if (followUp || !isNarrowed(request)) {
    return followUp;
  }
  const answer = answerWithList([], request, { ...context, group: null, words: [] });
  return { answer, food: { ...food, kind: 'list' }, request, isEmpty: answer.isEmpty };
}

/**
 * Offers the nearest dishes when no dish has every word. "Who invented pie" is not
 * looking for a dish.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {object|null} The answer.
 */
function answerClosestFood({ text, food, request }, context) {
  return /^(who|why|when)\b/.test(text) ? null : answerFood(food, request, context);
}

/**
 * Answers a thank you, a joke, or a question about something else entirely.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object}|null} The answer.
 */
function answerSmallTalk({ text, request }, context) {
  const talk = context.topic.matched ? null : findFact(SMALL_TALK, text, request);
  return talk && { answer: talk.answer(context) };
}

/**
 * Answers one question.
 *
 * @param {string} raw Whatever the customer typed.
 * @param {object} live What the program holds right now: items with live stock, the
 *   cart, orders, the picked location, the screen, the item on it, and the time.
 * @param {object} [before] What was talked about before, from the last answer.
 * @returns {{answer: object|null, suggestions: object[], conversation: object,
 *   knows: object}} The answer, or null when nothing fits, topics to offer, what to
 *   remember, and what it went by: the restaurant, the dish and the page on screen, and
 *   what "the second one" meant.
 */
export function answerQuestion(raw, live, before = NEW_CONVERSATION) {
  const index = withLiveItems(MENU_INDEX, live.items);
  const { screen = null } = live;
  const shown = shownItems(screen, live);
  const here = moveTo(before, screenKey(screen));
  const { question, pointed, viewed, talk } = readOnScreen(raw, {
    index,
    live,
    screen,
    shown,
    conversation: here,
  });
  const picked = live.state.hasChosenLocation ? live.location : null;
  const whereabouts = readWhereabouts(question.words, before.whereabouts, {
    locations: LOCATIONS,
    picked,
    placeTables: PLACE_TABLES,
  });
  const conversation = { ...talk, whereabouts: whereabouts.remembered };
  const topic = findAnswer(INTENTS, question.text);
  const context = {
    ...live,
    screen,
    shown,
    viewed,
    // The restaurant to send them to, which is only a guess when neither is known.
    location: whereabouts.theirs ?? whereabouts.home ?? live.location,
    hasRestaurant: (whereabouts.theirs ?? whereabouts.home) !== null,
    picked,
    whereabouts,
    index,
    topic,
    conversation,
    earlier: dishesCalled(index, conversation.dishNames),
    before: dishesCalled(index, conversation.namesBefore),
    sections: SECTIONS,
    allergenLabels: ALLERGEN_LABELS,
    ingredientKinds: INGREDIENT_KINDS,
  };
  const knows = {
    restaurant: whereabouts.home?.name ?? null,
    dish: viewed?.name ?? null,
    screen: describeForModel(screen, shown),
    pointed,
  };
  for (const step of STEPS) {
    const reply = step(question, context);
    if (reply) {
      const { answer, suggestions = [] } = reply;
      const after = rememberList(remember(conversation, reply), answer.items);
      return { answer, suggestions, conversation: after, knows };
    }
  }
  return { answer: null, suggestions: topic.suggestions, conversation, knows };
}

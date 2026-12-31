/**
 * Reads a question typed into the report assistant: what it asks for, which figure, and
 * which restaurant, dish, order type, and dates it is about.
 */

import { dishName } from '../domain/assistant.js';
import { WEEKDAYS } from '../domain/reportPatterns.js';
import { readDates } from '../domain/reportDates.js';
import { baseForm, createSpeller, wordsOf } from '../domain/spelling.js';
import { MENU_INDEX } from './assistantReading.js';
import { FILLER_WORDS } from '../data/assistantWords.js';
import { LOCATIONS } from '../data/locations.js';
import { ALL_ITEMS, SECTIONS } from '../data/menu.js';
import {
  BOTTOM_WORDS,
  GROUP_WORDS,
  METRIC_WORDS,
  ORDER_TYPE_WORDS,
  REPORT_TOPICS,
  REPORT_VOCABULARY,
  TOP_WORDS,
} from '../data/reportWords.js';

/** Words left out when names are compared, so "mac and cheese" matches "Mac & Cheese". */
const JOINING_WORDS = new Set(['and', 'the', 'of', 'a', 'n']);

/** Everything on the menu that can be asked about, longest name first. */
const FOODS = buildFoods();

/** Puts a question's spelling right. */
const correct = createSpeller(
  ALL_ITEMS.flatMap((item) => wordsOf(item.name)).filter((word) => !/\d/.test(word)),
  [
    ...REPORT_VOCABULARY,
    ...FILLER_WORDS,
    ...LOCATIONS.flatMap(({ name }) => wordsOf(name)),
    ...FOODS.flatMap(({ name }) => wordsOf(name)),
  ]
);

/**
 * Reduces text to the words that matter when comparing names.
 *
 * @param {string} text A name or a question.
 * @returns {string[]} The words, singular and in order.
 */
function formsOf(text) {
  return wordsOf(text)
    .filter((word) => !JOINING_WORDS.has(word))
    .map(baseForm);
}

/**
 * Lists every group, category, and dish a question could name. Groups come first, so
 * "coffee" is all the coffee and not only the plain one.
 *
 * @returns {Array<{name: string, forms: string[], itemIds: Set<string>}>} The names,
 *   longest first, each with the menu items it covers.
 */
function buildFoods() {
  const food = (name, words, ids) => ({ name, forms: formsOf(words), itemIds: new Set(ids) });
  const itemIds = (categories) => categories.flatMap(({ items }) => items.map(({ id }) => id));

  const groups = MENU_INDEX.groups.flatMap((group) =>
    group.words.map((word) => food(group.many, word, group.memberIds))
  );
  // "Food" on its own means anything we sell, so that section is not offered.
  const sections = SECTIONS.filter(({ id }) => id !== 'food').map((section) =>
    food(section.name, section.id, itemIds(section.categories))
  );
  const categories = SECTIONS.flatMap((section) => section.categories).map((category) =>
    food(category.name, category.name, itemIds([category]))
  );

  const idsByDish = new Map();
  for (const item of ALL_ITEMS) {
    const name = dishName(item.name);
    idsByDish.set(name, [...(idsByDish.get(name) ?? []), item.id]);
  }
  const dishes = [...idsByDish].map(([name, ids]) => food(name, name, ids));
  return [...categories, ...groups, ...sections, ...dishes]
    .filter(({ forms }) => forms.length > 0)
    .sort((a, b) => b.forms.length - a.forms.length);
}

/** Everyday words in a question, and the words in menu names that are not among them. */
const EVERYDAY_FORMS = new Set([...REPORT_VOCABULARY, ...FILLER_WORDS].map(baseForm));
const MENU_FORMS = new Set(
  ALL_ITEMS.flatMap((item) => formsOf(item.name)).filter((form) => !EVERYDAY_FORMS.has(form))
);

/**
 * Finds the dish or part of the menu a question names. When no one name covers every
 * food word, as in "pecan pie", it is every item with all of those words in its name.
 *
 * @param {string} text The corrected question.
 * @returns {object|null} One of FOODS, or null.
 */
function findFoodIn(text) {
  const asked = ` ${formsOf(text).join(' ')} `;
  const named = FOODS.find((food) => asked.includes(` ${food.forms.join(' ')} `)) ?? null;
  const words = [...new Set(formsOf(text).filter((form) => MENU_FORMS.has(form)))];
  if (words.length > (named?.forms.length ?? 0)) {
    const matches = ALL_ITEMS.filter((item) => {
      const forms = formsOf(item.name);
      return words.every((word) => forms.includes(word));
    });
    if (matches.length > 0) {
      const names = [...new Set(matches.map((item) => dishName(item.name)))];
      const name = names.length === 1 ? names[0] : `items with “${words.join(' ')}” in the name`;
      return { name, forms: words, itemIds: new Set(matches.map(({ id }) => id)) };
    }
  }
  return named;
}

/**
 * Picks the first entry whose words are in the question.
 *
 * @param {Array<{id: string, pattern: RegExp}>} entries What to look for.
 * @param {string} text The corrected question.
 * @returns {string|null} The entry's id, or null.
 */
function firstMatch(entries, text) {
  return entries.find(({ pattern }) => pattern.test(text))?.id ?? null;
}

/**
 * Works out what kind of answer a question wants.
 *
 * @param {string} text The corrected question.
 * @param {object} named What the question names.
 * @returns {string|null} 'stock', 'why', 'moves', 'summary', 'versus', 'rank',
 *   'figure', or null when it is not about the report.
 */
function topicOf(text, { groupBy, metric, places, orderTypes, food, dates, weekday }) {
  const topic = firstMatch(REPORT_TOPICS, text);
  const isNarrow = places.length > 0 || orderTypes.length > 0 || food !== null;
  if (topic === 'moves' && !groupBy && isNarrow) {
    return 'figure';
  }
  if (topic && !(topic === 'summary' && isNarrow)) {
    return topic;
  }
  if (places.length > 1 || orderTypes.length > 1) {
    return 'versus';
  }
  const isRanked = TOP_WORDS.test(text) || BOTTOM_WORDS.test(text);
  // "How much of the pecan pie sold" has "sold" in it, but names one dish: a figure.
  const isAboutOne = food !== null && !/\b(?:best|top|most|which|what|worst|least)\b/.test(text);
  if ((isRanked && !isAboutOne) || (groupBy && /\b(?:which|what|when|by)\b/.test(text))) {
    return 'rank';
  }
  return isNarrow || metric || dates || weekday !== null ? 'figure' : null;
}

/**
 * Reads one question.
 *
 * @param {string} question Whatever was typed.
 * @param {string} today Today's date.
 * @returns {object} The topic, the measure, the grouping, the places, order types, food,
 *   dates, and weekday it names, whether it wants the low end, and whether it asks for
 *   every restaurant.
 */
export function readReportQuestion(question, today) {
  const text = correct(question).join(' ');
  const forms = ` ${formsOf(text).join(' ')} `;
  const weekday = WEEKDAYS.findIndex((day) => text.includes(`${day.toLowerCase()}s`));
  const named = {
    metric: firstMatch(METRIC_WORDS, text),
    groupBy: firstMatch(GROUP_WORDS, text),
    places: LOCATIONS.filter(({ name }) => forms.includes(` ${formsOf(name).join(' ')} `)).map(
      ({ id }) => id
    ),
    orderTypes: ORDER_TYPE_WORDS.filter(({ pattern }) => pattern.test(text)).map(({ id }) => id),
    food: findFoodIn(text),
    dates: readDates(question, today) ?? readDates(text, today),
    weekday: weekday === -1 ? null : weekday,
  };
  return {
    ...named,
    text,
    topic: topicOf(text, named),
    wantsLow: BOTTOM_WORDS.test(text),
    isEverywhere: /\b(?:overall|everywhere|all (?:the )?(?:restaurants|locations|stores))\b/.test(
      text
    ),
  };
}

/**
 * Fills in a follow up such as "what about Katy" from the question before it.
 *
 * @param {object} asked What readReportQuestion gave.
 * @param {object|null} last The question before, already filled in.
 * @returns {object} The whole question.
 */
export function withLastQuestion(asked, last) {
  const isFollowUp = /^(?:and|what about|how about|same|now|ok|but)\b/.test(asked.text);
  if (!last || !isFollowUp || (asked.topic !== 'figure' && asked.topic !== null)) {
    return asked;
  }
  const namesSomething =
    asked.places.length + asked.orderTypes.length > 0 ||
    asked.food !== null ||
    asked.dates !== null ||
    asked.metric !== null ||
    asked.groupBy !== null;
  if (!namesSomething) {
    return asked;
  }
  return {
    ...asked,
    topic: last.topic === 'versus' ? 'figure' : last.topic,
    metric: asked.metric ?? last.metric,
    groupBy: asked.groupBy ?? last.groupBy,
    places: asked.places.length > 0 ? asked.places : last.places,
    orderTypes: asked.orderTypes.length > 0 ? asked.orderTypes : last.orderTypes,
    food: asked.food ?? last.food,
    dates: asked.dates ?? last.dates,
    weekday: asked.weekday ?? last.weekday,
    wantsLow: asked.wantsLow || last.wantsLow,
  };
}

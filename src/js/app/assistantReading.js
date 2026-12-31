/**
 * Reads a question for the Pie Assistant: fixes the spelling, swaps everyday words for
 * the menu's own, and works out which words name food.
 */

import { findFood } from '../domain/dishFinder.js';
import { createMenuIndex, rewriteWords } from '../domain/menuIndex.js';
import { readRequest } from '../domain/menuQuestions.js';
import { baseForm, createSpeller, wordsOf } from '../domain/spelling.js';
import { FACTS, SMALL_TALK } from '../data/assistantFacts.js';
import { INTENTS } from '../data/assistantKnowledge.js';
import {
  ALLERGEN_ONLY_WORDS,
  AVOIDED_ALLERGENS,
  FILLER_WORDS,
  FOOD_GROUPS,
  INGREDIENT_KINDS,
  NICKNAMES,
  OFF_MENU,
  REWRITES,
  SCREEN_WORDS,
  SERVING_WORDS,
} from '../data/assistantWords.js';
import { DAY_NAMES, LOCATIONS } from '../data/locations.js';
import { ALL_ITEMS } from '../data/menu.js';
import { PLACES } from '../data/places.js';

/** Everything typed words are checked against, built once. */
const vocabulary = buildVocabulary();

/** The menu, ready to search. Built once, since only the stock ever changes. */
export const MENU_INDEX = createMenuIndex(ALL_ITEMS, {
  servingWords: SERVING_WORDS,
  rewrites: REWRITES,
  nicknames: NICKNAMES,
  groups: FOOD_GROUPS,
});

/** Base forms that never name food. */
const fillerForms = new Set([...FILLER_WORDS, ...SCREEN_WORDS].map(baseForm));

/** Restaurant names and days, which are not food either. */
const placeForms = new Set(
  [...LOCATIONS.map(({ name }) => name), ...DAY_NAMES].flatMap(wordsOf).map(baseForm)
);

/**
 * Builds the spelling check and the set of words that name food.
 *
 * @returns {{correct: Function, menuForms: Set<string>}} The speller, and the base forms
 *   of every menu word.
 */
function buildVocabulary() {
  const menuWords = ALL_ITEMS.flatMap((item) => wordsOf(`${item.name} ${item.description}`)).filter(
    (word) => !/\d/.test(word)
  );
  const phrases = [
    ...FACTS.flatMap((fact) => fact.phrases),
    ...SMALL_TALK.flatMap((entry) => [...entry.phrases, ...(entry.whole ?? [])]),
    ...INTENTS.flatMap((intent) => [...(intent.phrases ?? []), ...intent.keywords]),
    ...FOOD_GROUPS.flatMap((group) => group.words),
    ...OFF_MENU.flatMap((entry) => entry.words),
    ...REWRITES.flat(),
    ...LOCATIONS.map((location) => location.name),
    ...PLACES.map((place) => place.name),
    ...Object.keys(AVOIDED_ALLERGENS),
    ...DAY_NAMES,
  ];
  return {
    correct: createSpeller(menuWords, [
      ...FILLER_WORDS,
      ...SERVING_WORDS,
      ...SCREEN_WORDS,
      ...phrases.flatMap(wordsOf),
    ]),
    menuForms: new Set(menuWords.map(baseForm)),
  };
}

/**
 * Whether a phrase is in the question as whole words.
 *
 * @param {string} text The corrected question.
 * @param {string} phrase The phrase.
 * @returns {boolean} True when it is there.
 */
export function hasPhrase(text, phrase) {
  return ` ${text} `.includes(` ${phrase} `);
}

/**
 * Marks which words of a question name food.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {Set<string>} usedForms Words already read as something else.
 * @returns {Array<{word: string, form: string, isFood: boolean}>} One per word.
 */
function tokensOf(words, usedForms) {
  return words.map((word) => {
    const form = baseForm(word);
    const isFood = !/\d/.test(word) && !fillerForms.has(form) && !usedForms.has(form);
    return { word, form, isFood };
  });
}

/**
 * Finds the food in a few words of a question.
 *
 * @param {string} text Corrected words.
 * @param {object} index The menu index with live stock.
 * @returns {object} What domain/dishFinder.js findFood returns.
 */
export function findFoodIn(text, index) {
  return findFood(tokensOf(wordsOf(text), new Set()), index);
}

/**
 * Drops the words that never name food.
 *
 * @param {string} text Corrected words.
 * @returns {string[]} The words left.
 */
export function withoutFiller(text) {
  return text.split(' ').filter((word) => !fillerForms.has(baseForm(word)));
}

/** Words in a few dish names that otherwise mean a diet, a promo code, or catering. */
const NAME_CLASHES = /\b(sugar free|deal|catering)\b/;

/**
 * Finds a dish written out in full whose name reads as something else, such as Sugar Free
 * Apple Pie, which is a dish and not a diet for the ordinary one.
 *
 * @param {string} text The corrected question.
 * @param {object} index The menu index with live stock.
 * @returns {object|null} The dish.
 */
function namedInFull(text, index) {
  if (!NAME_CLASHES.test(text)) {
    return null;
  }
  const nameOf = (dish) => wordsOf(dish.name).join(' ');
  const [longest] = index.dishes
    .filter((dish) => NAME_CLASHES.test(nameOf(dish)) && hasPhrase(text, nameOf(dish)))
    .sort((a, b) => b.name.length - a.name.length);
  return longest ?? null;
}

/**
 * Reads a question.
 *
 * @param {string} raw Whatever the customer typed.
 * @param {object} index The menu index with live stock.
 * @returns {{raw: string, words: string[], text: string, request: object, food: object,
 *   isInFull: boolean}} The question as typed, corrected, what it asks for, the food it
 *   names, and whether that is a dish written out in full that could read as a topic.
 */
export function readQuestion(raw, index) {
  // A comma joins dishes the way "and" does: "a cheeseburger, fries and a coke".
  const words = rewriteWords(vocabulary.correct(raw.replace(/,\s+/g, ' and ')), REWRITES);
  const request = {
    ...readRequest(words, raw, {
      avoidable: AVOIDED_ALLERGENS,
      allergenOnly: ALLERGEN_ONLY_WORDS,
      menuForms: vocabulary.menuForms,
      fillerForms,
    }),
    allergenIds: AVOIDED_ALLERGENS,
    ingredientKinds: INGREDIENT_KINDS,
  };
  const inFull = namedInFull(request.text, index);
  if (inFull) {
    const diets = request.diets.filter((tag) => tag !== 'sugar-free');
    const food = { kind: 'dish', dishes: [{ ...inFull, quantity: 1 }], group: null, words: [] };
    return { raw, words, text: request.text, request: { ...request, diets }, food, isInFull: true };
  }
  // The restaurant's own name is not a pie.
  const foodWords = request.text
    .replace(/\bhouse of pies?\b/, '')
    .split(' ')
    .filter(Boolean);
  const food = findFood(tokensOf(foodWords, new Set([...request.usedForms, ...placeForms])), index);
  return { raw, words, text: request.text, request, food, isInFull: false };
}

/**
 * The menu prepared for finding dishes in it: each dish with its sizes together, the
 * words in its name and ingredients, its nicknames, and the kinds of food.
 *
 * It is built once from the catalog. Only the stock changes, and withLiveItems puts that
 * in for each question.
 */

import { dishName } from './assistant.js';
import { baseForm, wordsOf } from './spelling.js';

/** Small words left out of dish names when comparing. */
const SMALL_WORDS = new Set(['and', 'n', 'of', 'with', 'the', 'a', 'by', 'for', 'or', 'in']);

/**
 * Swaps everyday words for the menu's own, such as omelet for omelette.
 *
 * @param {string[]} words Lowercase words.
 * @param {string[][]} rewrites Pairs of everyday words and the menu's words.
 * @returns {string[]} The words after every swap.
 */
export function rewriteWords(words, rewrites) {
  const text = rewrites.reduce(
    (line, [from, to]) => line.replaceAll(` ${from} `, ` ${to} `),
    ` ${words.join(' ')} `
  );
  return text.trim().split(' ').filter(Boolean);
}

/**
 * Whether every one of some forms is in a set.
 *
 * @param {Iterable<string>} forms Base forms.
 * @param {Set<string>} set Where to look.
 * @returns {boolean} True when none is missing.
 */
export function hasAll(forms, set) {
  return [...forms].every((form) => set.has(form));
}

/**
 * Lists the ids of the items in one food group.
 *
 * @param {object} group An entry from data/assistantWords.js FOOD_GROUPS.
 * @param {object[]} items Every item.
 * @returns {Set<string>} The ids.
 */
function groupMembers(group, items) {
  const hasWord = (text, words) => wordsOf(text).some((word) => (words ?? []).includes(word));
  const isMember = (item) => {
    if (hasWord(item.name, group.notInName)) {
      return false;
    }
    if (group.mustHaveName && !hasWord(item.name, group.mustHaveName)) {
      return false;
    }
    return (
      (group.categoryIds ?? []).includes(item.categoryId) ||
      (group.sectionIds ?? []).includes(item.sectionId) ||
      (group.allergens ?? []).some((id) => item.allergens.includes(id)) ||
      hasWord(item.name, group.nameWords) ||
      hasWord(`${item.name} ${item.description}`, group.textWords)
    );
  };
  return new Set(items.filter(isMember).map((item) => item.id));
}

/**
 * Prepares the menu for finding dishes in it. The sizes of one dish become one entry.
 *
 * @param {object[]} items Every item, with live stock.
 * @param {object} words The tables in data/assistantWords.js.
 * @param {string[]} words.servingWords Words that say how a dish is served.
 * @param {string[][]} words.rewrites Everyday words and the menu's words.
 * @param {object[]} words.nicknames Short names for particular items.
 * @param {object[]} words.groups Kinds of food.
 * @returns {object} The index the other functions here take.
 */
export function createMenuIndex(items, { servingWords, rewrites, nicknames, groups }) {
  const formsOf = (text) =>
    rewriteWords(wordsOf(text), rewrites)
      .filter((word) => !/^\d+$/.test(word) && !SMALL_WORDS.has(word))
      .map(baseForm);
  const byName = new Map();
  for (const item of items) {
    const name = dishName(item.name);
    const dish = byName.get(name) ?? {
      name,
      items: [],
      words: new Set(formsOf(name)),
      text: new Set(formsOf(`${name} ${item.description}`)),
      phrase: ` ${formsOf(`${name} ${item.description}`).join(' ')} `,
      isCatering: item.sectionId === 'catering',
    };
    byName.set(name, { ...dish, items: [...dish.items, item] });
  }
  const dishes = [...byName.values()];
  const key = (forms) => [...forms].sort().join(' ');
  return {
    dishes,
    serving: new Set(servingWords.map(baseForm)),
    forms: new Set(dishes.flatMap((dish) => [...dish.text])),
    nicknames: new Map(
      nicknames.map((nickname) => [
        key(nickname.words.map(baseForm)),
        dishes.filter((dish) => dish.items.some((item) => nickname.itemIds.includes(item.id))),
      ])
    ),
    groups: groups.map((group) => ({ ...group, memberIds: groupMembers(group, items) })),
    nicknameKey: key,
  };
}

/**
 * Puts the live stock into an index built once from the catalog.
 *
 * @param {object} index From createMenuIndex.
 * @param {object[]} items Every item, with live stock.
 * @returns {object} The index with every item swapped for its live copy.
 */
export function withLiveItems(index, items) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const live = new Map(
    index.dishes.map((dish) => [
      dish.name,
      { ...dish, items: dish.items.map((item) => byId.get(item.id) ?? item) },
    ])
  );
  const nicknames = [...index.nicknames].map(([key, dishes]) => [
    key,
    dishes.map((dish) => live.get(dish.name)),
  ]);
  return { ...index, dishes: [...live.values()], nicknames: new Map(nicknames) };
}

/**
 * Finds dishes by name.
 *
 * @param {object} index The menu index.
 * @param {string[]} names Dish names.
 * @returns {object[]} The dishes.
 */
export function dishesCalled(index, names) {
  return index.dishes.filter((dish) => names.includes(dish.name));
}

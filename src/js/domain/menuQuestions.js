/**
 * Questions about something on the menu, for the Pie Assistant.
 *
 * The topic matcher in domain/assistant.js knows about hours, delivery, diets and
 * the like, but not about dishes. Asked "where is bayou goo pie" it saw the word
 * where and listed the six restaurants. This reads the question for a dish or a
 * category by name first, and works out what was asked about it: where, how much,
 * whether it is in stock, what is in it, or what it is safe for. The answers
 * themselves are worded in domain/menuAnswers.js.
 *
 * Words that appear in many item names, such as pie, count for less than words that
 * name one dish, such as bayou, so "pie" alone does not match every pie on the menu.
 */

import { isWithinOneEdit, normalize, tokenize } from './assistant.js';

/** Words in item names that say how it is served rather than what it is. */
const SERVING_WORDS = new Set(['slice', 'whole', 'by', 'the', 'with', 'of', 'and', 'a', 's']);

/** Share of a name's weight the question must cover before it counts as naming it. */
const ITEM_COVERAGE = 0.75;

/** Most items an answer shows as tiles. */
export const MAX_SHOWN = 4;

/** Shortest word checked for a one letter typo, the same floor the topic matcher uses. */
const MIN_FUZZY_LENGTH = 5;

/** What each kind of question is recognised by. Checked in this order. */
const ASPECTS = [
  { id: 'calories', words: ['calorie', 'calories', 'nutrition', 'healthy'] },
  {
    id: 'diet',
    words: [
      'vegetarian',
      'vegan',
      'gluten',
      'allergy',
      'allergic',
      'allergen',
      'allergens',
      'nut',
      'nuts',
      'dairy',
      'wheat',
      'soy',
      'sugar',
      'safe',
    ],
  },
  { id: 'price', words: ['much', 'cost', 'costs', 'price', 'priced', 'expensive', 'dollars'] },
  { id: 'stock', words: ['stock', 'available', 'left', 'sold', 'still'] },
  { id: 'contents', words: ['ingredients', 'made', 'contain', 'contains', 'inside', 'taste'] },
  { id: 'where', words: ['where', 'which', 'find', 'location', 'locations', 'restaurant'] },
];

/**
 * The words of a name that say what it is.
 *
 * @param {string} name An item or category name.
 * @returns {string[]} Its distinct meaningful words.
 */
function nameWords(name) {
  return [...new Set(normalize(name).split(' '))].filter(
    (word) => word.length > 0 && !SERVING_WORDS.has(word)
  );
}

/**
 * Whether a word from the question is the same as a word from a name, allowing a
 * plural and, for longer words, one typo.
 *
 * @param {string} asked A word from the question.
 * @param {string} named A word from a name.
 * @returns {boolean} True when they match.
 */
function wordsMatch(asked, named) {
  if (asked === named || asked === `${named}s` || named === `${asked}s`) {
    return true;
  }
  return (
    asked.length >= MIN_FUZZY_LENGTH &&
    named.length >= MIN_FUZZY_LENGTH &&
    isWithinOneEdit(asked, named)
  );
}

/**
 * Counts how many item names each word appears in.
 *
 * @param {object[]} items Catalog items.
 * @returns {Map<string, number>} Word to number of names it is in.
 */
export function countNameWords(items) {
  const counts = new Map();
  for (const item of items) {
    for (const word of nameWords(item.name)) {
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Scores how fully a question names one item.
 *
 * @param {string[]} asked The question's words.
 * @param {string[]} words The item's name words.
 * @param {Map<string, number>} counts From countNameWords.
 * @returns {{coverage: number, matched: number}} The score.
 */
function scoreName(asked, words, counts) {
  let total = 0;
  let covered = 0;
  let matched = 0;
  for (const word of words) {
    const inNames = counts.get(word) ?? 1;
    const weight = 1 / inNames;
    total += weight;
    if (asked.some((candidate) => wordsMatch(candidate, word))) {
      covered += weight;
      matched += 1;
    }
  }
  return { coverage: total === 0 ? 0 : covered / total, matched };
}

/**
 * Finds the items a question names, best match first. A slice and a whole pie of the
 * same name both come back, since the question usually means either. A question that
 * fits more dishes than an answer can show names none of them.
 *
 * @param {string} question Whatever the customer typed.
 * @param {object[]} items Catalog items.
 * @returns {object[]} The items named, or an empty list.
 */
export function findItemMentions(question, items) {
  const asked = tokenize(question);
  if (asked.length === 0) {
    return [];
  }
  const counts = countNameWords(items);
  const scored = items
    .map((item) => {
      const words = nameWords(item.name);
      return { item, size: words.length, ...scoreName(asked, words, counts) };
    })
    .filter((entry) => entry.coverage >= ITEM_COVERAGE && (entry.matched >= 2 || entry.size === 1));
  if (scored.length === 0) {
    return [];
  }
  const rank = (entry) => entry.coverage + entry.matched;
  const best = Math.max(...scored.map(rank));
  const top = scored.filter((entry) => rank(entry) >= best - 1e-9).map((entry) => entry.item);
  return top.length <= MAX_SHOWN ? top : [];
}

/**
 * Finds a category the question names. A full name wins, longest first. Failing
 * that, a whole section such as Drinks, and failing that the last word of a category
 * name when no other category ends the same way, so "burgers" finds Crafted Burgers
 * but "pies" does not pick one pie category of several.
 *
 * Only a full category name is exact. The looser matches give way to a topic the
 * assistant knows, so "order status" is not read as the Special Orders category.
 *
 * @param {string} question Whatever the customer typed.
 * @param {object[]} sections The menu sections, each with its categories.
 * @returns {{id: string, name: string, key: string, isExact: boolean}|null} The part
 *   of the menu, with the item field that places an item in it, or null.
 */
export function findCategoryMention(question, sections) {
  const asked = tokenize(question);
  const isAsked = (word) => asked.some((candidate) => wordsMatch(candidate, word));
  const significant = (name) => nameWords(name).filter((word) => !/^\d+$/.test(word));
  const categories = sections.flatMap((section) =>
    section.categories.map((category) => ({
      id: category.id,
      name: category.name,
      key: 'categoryId',
      words: significant(category.name),
    }))
  );
  const full = categories
    .filter((entry) => entry.words.length > 0 && entry.words.every(isAsked))
    .sort((a, b) => b.words.length - a.words.length);
  const section = sections.find((candidate) => significant(candidate.name).every(isAsked));
  const byLastWord = categories.filter(
    (entry) => entry.words.length > 0 && isAsked(entry.words[entry.words.length - 1])
  );
  if (full.length > 0) {
    return { id: full[0].id, name: full[0].name, key: 'categoryId', isExact: true };
  }
  if (section) {
    return { id: section.id, name: section.name, key: 'sectionId', isExact: false };
  }
  return byLastWord.length === 1
    ? { id: byLastWord[0].id, name: byLastWord[0].name, key: 'categoryId', isExact: false }
    : null;
}

/**
 * Works out what the question wants to know about the thing it names.
 *
 * @param {string} question Whatever the customer typed.
 * @returns {string} One of calories, diet, price, stock, contents, where, or general.
 */
export function questionAspect(question) {
  const words = normalize(question).split(' ');
  const aspect = ASPECTS.find((candidate) => candidate.words.some((word) => words.includes(word)));
  return aspect ? aspect.id : 'general';
}

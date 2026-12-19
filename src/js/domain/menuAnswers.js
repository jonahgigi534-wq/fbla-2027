/**
 * The Pie Assistant's answers about the menu, and the order it tries them in.
 *
 * A question that names a dish is answered about that dish. One that names a whole
 * category exactly is answered about the category. After that the assistant's own
 * topics, such as hours and delivery, get their turn, so "order status" is not read as
 * the Special Orders category. Anything left is searched for on the menu, so "anything
 * with strawberries" still finds something.
 */

import { formatUSD } from './money.js';
import { LOW_STOCK_THRESHOLD } from './inventory.js';
import { normalize, tokenize } from './assistant.js';
import {
  MAX_SHOWN,
  findCategoryMention,
  findItemMentions,
  questionAspect,
} from './menuQuestions.js';

/** Words that ask a question instead of naming food, dropped before a menu search. */
const QUESTION_WORDS = new Set([
  'where',
  'how',
  'much',
  'cost',
  'costs',
  'price',
  'sell',
  'serve',
  'find',
  'want',
  'like',
  'menu',
  'buy',
  'order',
  'which',
  'who',
  'when',
  'tell',
  'about',
  'your',
  'show',
  'need',
  'looking',
  'good',
  'try',
  'get',
  'got',
  'have',
  'any',
  'anything',
  'something',
  'some',
  'there',
  'eat',
]);

/** Words a question about the restaurants themselves uses, besides the topic's own. */
const PLACE_WORDS = new Set([
  'closest',
  'nearest',
  'nearby',
  'close',
  'located',
  'open',
  'one',
  'many',
  'store',
  'stores',
  'shop',
  'directions',
  'houston',
]);

/**
 * Writes each item's name with its price.
 *
 * @param {object[]} items The items named.
 * @returns {string} For example "Bayou Goo Pie Slice is $4.95".
 */
function priceSentence(items) {
  return items.map((item) => `${item.name} is ${formatUSD(item.priceCents)}`).join(', and ');
}

/**
 * Says how many are left.
 *
 * @param {object} item An item with live stock.
 * @returns {string} A sentence about availability.
 */
function stockSentence(item) {
  if (item.stock === 0) {
    return `${item.name} is sold out right now.`;
  }
  if (item.stock <= LOW_STOCK_THRESHOLD) {
    return `Only ${item.stock} of ${item.name} left right now, so order soon.`;
  }
  return `${item.name} is in stock right now.`;
}

/**
 * Diet questions with a yes or no answer, and how each one is decided.
 *
 * The allergy checks read the ingredient list, which can prove an allergen is there
 * but never that it is not, so they only ever give a straight no.
 */
const DIET_CHECKS = [
  {
    words: ['gluten', 'wheat'],
    label: 'gluten free',
    reason: 'wheat',
    isAllergy: true,
    isSafe: (item) => !item.allergens.includes('wheat'),
  },
  {
    words: ['nut', 'nuts', 'peanut', 'peanuts'],
    label: 'nut free',
    reason: 'nuts',
    isAllergy: true,
    isSafe: (item) => !item.allergens.some((id) => id === 'tree-nut' || id === 'peanut'),
  },
  {
    words: ['dairy', 'lactose', 'milk'],
    label: 'dairy free',
    reason: 'dairy',
    isAllergy: true,
    isSafe: (item) => !item.allergens.includes('dairy'),
  },
  {
    words: ['vegan'],
    label: 'vegan',
    reason: 'animal products',
    isSafe: (item) => item.dietaryTags.includes('vegan'),
  },
  {
    words: ['vegetarian'],
    label: 'vegetarian',
    reason: 'meat or fish',
    isSafe: (item) => item.dietaryTags.includes('vegetarian'),
  },
  {
    words: ['sugar'],
    label: 'sugar free',
    reason: 'sugar',
    isSafe: (item) => item.dietaryTags.includes('sugar-free'),
  },
];

/**
 * Says what an item is safe for and what it contains, opening with a straight yes or
 * no when the question asks about one diet in particular.
 *
 * @param {object} item An item.
 * @param {string} question Whatever the customer typed.
 * @param {object} allergenLabels Allergen id to a readable name.
 * @returns {string} A sentence or two about diet and allergens.
 */
function dietSentence(item, question, allergenLabels) {
  const words = normalize(question).split(' ');
  const check = DIET_CHECKS.find((candidate) =>
    candidate.words.some((word) => words.includes(word))
  );
  const allergens = item.allergens.map((id) => (allergenLabels[id] ?? id).toLowerCase());
  const allergenPart =
    allergens.length > 0
      ? `Going by its ingredients it contains ${allergens.join(', ')}.`
      : 'Going by its ingredients it has none of the common allergens.';
  if (check && !check.isSafe(item)) {
    return `No, ${item.name} is not ${check.label}. It has ${check.reason} in it. ${allergenPart}`;
  }
  if (check?.isAllergy) {
    return `${item.name} does not list ${check.reason} in its ingredients, but the kitchen shares its surfaces, so please tell the restaurant when you order.`;
  }
  if (check) {
    return `Yes, ${item.name} is ${check.label}. ${allergenPart}`;
  }
  const tags = item.dietaryTags.map((tag) => tag.replace('-', ' '));
  const tagPart = tags.length > 0 ? `It is ${tags.join(' and ')}.` : 'It has no dietary tags.';
  return `${item.name}: ${tagPart} ${allergenPart}`;
}

/**
 * Ends a description with exactly one full stop.
 *
 * @param {string} text An item description.
 * @returns {string} The description as a sentence.
 */
function asSentence(text) {
  return `${text.trim().replace(/\.+$/, '')}.`;
}

/**
 * Answers a question that names one or more items.
 *
 * @param {object[]} found The items named, with live stock.
 * @param {string} question Whatever the customer typed.
 * @param {object} context What the answer can read.
 * @param {object[]} context.sections The menu sections.
 * @param {object} context.allergenLabels Allergen id to a readable name.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
function answerAboutItems(found, question, { sections, allergenLabels }) {
  const aspect = questionAspect(question);
  const first = found[0];
  const section = sections.find((candidate) => candidate.id === first.sectionId);
  const category = section?.categories.find((candidate) => candidate.id === first.categoryId);
  const place = category ? `${section.name}, under ${category.name}` : 'the menu';
  const others = found.slice(1).map((item) => item.name);
  const alsoAs = others.length > 0 ? ` It also comes as ${others.join(' and ')}.` : '';
  const sentences = {
    where: `${first.name} is on the menu at all six restaurants. You will find it in ${place}.${alsoAs} ${stockSentence(first)}`,
    price: `${priceSentence(found)}.`,
    stock: found.map(stockSentence).join(' '),
    diet: dietSentence(first, question, allergenLabels),
    calories: `The menu does not list calories, so I cannot give a number for ${first.name}. Going by its ingredients: ${asSentence(first.description)}`,
    contents: `${first.name}: ${asSentence(first.description)}`,
    general: `${priceSentence(found)}. ${asSentence(first.description)} It is in ${place}.`,
  };
  const links = [{ label: `Open ${first.name}`, path: `/item/${first.id}` }];
  if (category) {
    links.push({ label: `See ${category.name}`, path: `/menu/${category.id}` });
  }
  return { text: sentences[aspect] ?? sentences.general, items: found, links };
}

/**
 * Answers a question that names part of the menu, such as "do you have burgers".
 *
 * @param {{id: string, name: string, key: string}} mention From findCategoryMention.
 * @param {object[]} items Every item, with live stock.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
function answerAboutCategory(mention, items) {
  const inCategory = items.filter((item) => item[mention.key] === mention.id);
  const prices = inCategory.map((item) => item.priceCents);
  const lowest = Math.min(...prices);
  const highest = Math.max(...prices);
  let range = '';
  if (prices.length > 0) {
    range =
      lowest === highest
        ? `, all ${formatUSD(lowest)}`
        : ` from ${formatUSD(lowest)} to ${formatUSD(highest)}`;
  }
  const inStock = inCategory.filter((item) => item.stock > 0);
  return {
    text: `Yes. ${mention.name} has ${inCategory.length} items${range}, and ${inStock.length} of them are available right now. Here are a few.`,
    items: inStock.slice(0, MAX_SHOWN),
    links: [{ label: `See all of ${mention.name}`, path: `/menu/${mention.id}` }],
  };
}

/**
 * The words of a question left once the question words are gone.
 *
 * @param {string} question Whatever the customer typed.
 * @returns {string[]} The words that might name food.
 */
function foodWordsOf(question) {
  return tokenize(question).filter((word) => !QUESTION_WORDS.has(word));
}

/**
 * Whether a topic the matcher chose really is what was asked. The restaurants topic
 * is chosen on the word where alone, so "where can i get a cinnamon roll" would list
 * the six restaurants. When the question has words that are not about places, it is
 * about food instead.
 *
 * @param {object|null} topic The topic the matcher chose, or null.
 * @param {string} question Whatever the customer typed.
 * @returns {boolean} True when the topic should answer.
 */
function isTopicAsked(topic, question) {
  if (!topic) {
    return false;
  }
  if (topic.id !== 'locations') {
    return true;
  }
  return foodWordsOf(question).every(
    (word) => PLACE_WORDS.has(word) || topic.keywords.includes(word)
  );
}

/**
 * Searches the menu with the food words of a question the assistant could not place,
 * so "anything with strawberries" still finds something.
 *
 * @param {string} question Whatever the customer typed.
 * @param {object[]} items Every item, with live stock.
 * @param {Function} search The menu search, queryMenu from domain/search.js.
 * @returns {{text: string, items: object[], links: object[]}|null} An answer, or null
 *   when nothing on the menu matches.
 */
function searchAnswer(question, items, search) {
  const foodWords = foodWordsOf(question);
  if (foodWords.length === 0) {
    return null;
  }
  const phrase = foodWords.join(' ');
  const find = (query) =>
    search(items, { query, sortId: 'relevance' }).filter((item) => item.stock > 0);
  const links = [{ label: 'Search the menu', path: '/menu' }];
  // The menu search keeps an item that has any of the words, so check each word too.
  const perWord = foodWords.map((word) => new Set(find(word).map((item) => item.id)));
  const together = find(phrase).filter((item) => perWord.every((ids) => ids.has(item.id)));
  if (together.length > 0) {
    return {
      text: `These on the menu mention ${phrase}. The menu search finds the rest.`,
      items: together.slice(0, MAX_SHOWN),
      links,
    };
  }
  // Nothing has every word, so rank items by how many of the words they have.
  const ranked = items
    .filter((item) => item.stock > 0)
    .map((item) => ({ item, count: perWord.filter((ids) => ids.has(item.id)).length }))
    .filter((entry) => entry.count > 0)
    .sort((first, second) => second.count - first.count);
  if (ranked.length === 0) {
    return null;
  }
  return {
    text: `Nothing on the menu is called ${phrase}. These come closest, going by their names and ingredients.`,
    items: ranked.slice(0, MAX_SHOWN).map((entry) => entry.item),
    links,
  };
}

/**
 * Answers a question from the menu when it is about the menu, trying a dish, then a
 * category named in full, then, only when no topic fits, a looser category match and
 * a menu search.
 *
 * @param {string} question Whatever the customer typed.
 * @param {object|null} topic The topic the matcher chose, or null when it was unsure.
 * @param {object} context What the answers read.
 * @param {object[]} context.items Every item, with live stock.
 * @param {object[]} context.sections The menu sections.
 * @param {object} context.allergenLabels Allergen id to a readable name.
 * @param {Function} context.search The menu search, queryMenu from domain/search.js.
 * @returns {{text: string, items: object[], links: object[]}|null} An answer, or null
 *   to leave the question to the topic matcher.
 */
export function answerFromMenu(question, topic, context) {
  const { items, sections, allergenLabels, search } = context;
  const isTopicMatched = isTopicAsked(topic, question);
  const found = findItemMentions(question, items);
  if (found.length > 0) {
    return answerAboutItems(found, question, { sections, allergenLabels });
  }
  const mention = findCategoryMention(question, sections);
  if (mention && (mention.isExact || !isTopicMatched)) {
    return answerAboutCategory(mention, items);
  }
  return isTopicMatched ? null : searchAnswer(question, items, search);
}

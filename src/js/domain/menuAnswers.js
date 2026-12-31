/**
 * The Pie Assistant's answers about dishes the customer named: what one costs, where it
 * is on the menu, what is in it, who can eat it, and how two of them compare.
 *
 * Every sentence is built from the menu, so it matches what the screens show.
 */

import { dishName } from './assistant.js';
import { findSubstitutes, LOW_STOCK_THRESHOLD } from './inventory.js';
import { formatUSD } from './money.js';
import { SALES_TAX_BASIS_POINTS } from './pricing.js';
import { baseForm, wordsOf } from './spelling.js';

/** Most items an answer shows as tiles. */
export const MAX_SHOWN = 4;

/** Most categories worth naming when saying where something is. */
const MAX_CATEGORIES = 3;

/** Descriptions that leave part of the dish up to the customer or the kitchen. */
const OPEN_ENDED = /\b(choice|any|assorted|variety|soup of the day|flavors?)\b/i;

/** Said whenever allergens come up. */
export const ALLERGY_NOTE =
  'That is read from the ingredient list, not tested, and the kitchen shares its surfaces, so please tell the restaurant about any allergy.';

/**
 * Joins words into a readable list: "a", "a and b", "a, b, and c".
 *
 * @param {string[]} words The words to join.
 * @param {string} [joiner] The word before the last one.
 * @returns {string} The list as one phrase.
 */
export function listOf(words, joiner = 'and') {
  if (words.length <= 2) {
    return words.join(` ${joiner} `);
  }
  return `${words.slice(0, -1).join(', ')}, ${joiner} ${words[words.length - 1]}`;
}

/**
 * Whether part of a dish is up to the customer, so its ingredient list is incomplete.
 *
 * @param {object} item A menu item.
 * @returns {boolean} True when something is left to choose.
 */
export function isOpenEnded(item) {
  return OPEN_ENDED.test(item.description);
}

/**
 * Writes a dish's price, for each size it comes in.
 *
 * @param {object} dish A dish from domain/dishFinder.js.
 * @param {string} [name] What to call it, such as 'It' when it was just named.
 * @returns {string} Such as 'Pecan Pie is $4.95 a slice and $17.95 whole'.
 */
function priceOf(dish, name = dish.name) {
  if (dish.items.length === 1) {
    return `${name === dish.name ? dish.items[0].name : name} is ${formatUSD(dish.items[0].priceCents)}`;
  }
  const sizes = dish.items.map((item) => {
    const size = item.name.slice(dish.name.length).trim().toLowerCase();
    return `${formatUSD(item.priceCents)} ${size === 'slice' ? 'a slice' : size}`;
  });
  return `${name} is ${listOf(sizes)}`;
}

/**
 * Says where a dish is on the menu.
 *
 * @param {object} dish A dish.
 * @param {object[]} sections The menu sections.
 * @returns {string} Such as 'Food, under Crafted Burgers', or only the section when it is
 *   spread over many categories.
 */
export function placeOf(dish, sections) {
  const places = dish.items.map((item) => {
    const section = sections.find((candidate) => candidate.id === item.sectionId);
    const category = section?.categories.find((candidate) => candidate.id === item.categoryId);
    return { section: section?.name ?? 'the menu', category: category?.name ?? 'its own name' };
  });
  const categories = [...new Set(places.map((place) => place.category))];
  const names = [...new Set(places.map((place) => place.section))];
  return categories.length > MAX_CATEGORIES || names.length > 1
    ? listOf(names)
    : `${names[0]}, under ${listOf(categories)}`;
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
 * Says so when a dish is sold out or nearly gone.
 *
 * @param {object} dish A dish with live stock.
 * @returns {string} A sentence starting with a space, or nothing when there is plenty.
 */
function stockWarning(dish) {
  const notes = dish.items
    .filter((item) => item.stock <= LOW_STOCK_THRESHOLD)
    .map((item) =>
      item.stock === 0
        ? `${item.name} is sold out right now.`
        : `Only ${item.stock} of ${item.name} left right now.`
    );
  return notes.length > 0 ? ` ${notes.join(' ')}` : '';
}

/**
 * Answers whether a dish is available.
 *
 * @param {object} dish A dish with live stock.
 * @returns {string} The answer, by size when the sizes differ.
 */
function stockAnswer(dish) {
  const plenty = dish.items.filter((item) => item.stock > LOW_STOCK_THRESHOLD);
  const name = plenty.length === dish.items.length ? dish.name : plenty[0]?.name;
  const available = name ? `${name} is available right now.` : '';
  return `${available}${stockWarning(dish)}`.trim();
}

/**
 * Names the allergens in a dish.
 *
 * @param {object} dish A dish.
 * @param {Object<string, string>} labels Allergen id to a readable name.
 * @returns {string} A sentence.
 */
function allergensOf(dish, labels) {
  const ids = [...new Set(dish.items.flatMap((item) => item.allergens))];
  const names = ids.map((id) => (labels[id] ?? id).toLowerCase());
  const choice = dish.items.some(isOpenEnded)
    ? ' Part of it is your choice, which can add more.'
    : '';
  return names.length > 0
    ? `Going by its ingredients it has ${listOf(names)}.${choice}`
    : `Its ingredients show none of the common allergens.${choice}`;
}

/**
 * Answers a diet or allergy question about one dish, opening with yes or no. An allergy
 * never gets a flat "safe", because an ingredient list cannot prove that.
 *
 * @param {object} dish A dish.
 * @param {object} request From domain/menuQuestions.js.
 * @param {Object<string, string>} labels Allergen id to a readable name.
 * @returns {string|null} The answer, or null when the question is not about diet.
 */
function dietAnswer(dish, request, labels) {
  const asked = [
    ...request.avoid.filter((entry) => entry.allergens.length > 0),
    ...request.containing.map((form) => ({ word: form, form, allergens: [form] })),
  ];
  const parts = request.diets.map((tag) => {
    const label = tag.replace('-', ' ');
    const isFit = dish.items.every((item) => item.dietaryTags.includes(tag));
    return isFit
      ? `Yes, ${dish.name} is ${label}.`
      : `No, ${dish.name} is not marked ${label} on this menu.`;
  });
  for (const { word, allergens } of asked) {
    const ids = request.allergenIds?.[baseForm(word)] ?? allergens;
    const found = ids.filter((id) => dish.items.some((item) => item.allergens.includes(id)));
    const isAvoiding = request.avoid.some((entry) => entry.word === word);
    const names = listOf(found.map((id) => (labels[id] ?? id).toLowerCase()));
    if (found.length > 0) {
      parts.push(
        isAvoiding
          ? `No, ${dish.name} is not ${baseForm(word)} free. It has ${names} in it.`
          : `Yes, ${dish.name} has ${names} in it.`
      );
    } else {
      const thing = baseForm(word) === 'gluten' ? 'wheat' : word;
      parts.push(
        `${dish.name} does not list ${thing} in its ingredients, but I cannot promise it is safe.`
      );
    }
  }
  if (parts.length === 0) {
    return request.isAllergy ? `${dish.name}: ${allergensOf(dish, labels)} ${ALLERGY_NOTE}` : null;
  }
  const isAllergyQuestion = asked.length > 0 || request.isAllergy;
  return `${parts.join(' ')} ${allergensOf(dish, labels)}${isAllergyQuestion ? ` ${ALLERGY_NOTE}` : ''}`;
}

/**
 * Adds up several of one dish, or one each of several.
 *
 * @param {object[]} dishes Dishes with quantities. Each counts at its first size.
 * @returns {string} The sum before and after tax.
 */
function totalOf(dishes) {
  const lines = dishes.map(({ items, quantity }) => ({
    text: `${quantity > 1 ? `${quantity} x ` : ''}${items[0].name} at ${formatUSD(items[0].priceCents)}`,
    cents: items[0].priceCents * quantity,
  }));
  const sum = lines.reduce((total, line) => total + line.cents, 0);
  const withTax = sum + Math.round((sum * SALES_TAX_BASIS_POINTS) / 10000);
  return `${listOf(lines.map((line) => line.text))}${dishes.length > 1 || dishes[0].quantity > 1 ? ` comes to ${formatUSD(sum)}, or ${formatUSD(withTax)} with tax` : ''}.`;
}

/**
 * Answers one question about one dish.
 *
 * @param {object} dish A dish with live stock.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} context What the answer reads.
 * @returns {string} The answer.
 */
function describeDish(dish, request, { sections, allergenLabels }) {
  const diet = dietAnswer(dish, request, allergenLabels);
  if (diet) {
    return `${diet}${stockWarning(dish)}`;
  }
  const description = asSentence(dish.items[0].description);
  const place = placeOf(dish, sections);
  const answers = {
    price: () =>
      `${dish.quantity > 1 ? totalOf([dish]) : `${priceOf(dish)}.`}${stockWarning(dish)}`,
    where: () =>
      `${dish.name} is on the menu at all six restaurants. You will find it in ${place}. ${priceOf(dish, 'It')}.${stockWarning(dish)}`,
    stock: () => stockAnswer(dish),
    contents: () => `${dish.name}: ${description} ${allergensOf(dish, allergenLabels)}`,
    calories: () =>
      `The menu does not list calories or nutrition, so I cannot give a number for ${dish.name}. Here is what is in it: ${description}`,
    size: () =>
      `The menu does not give a size for ${dish.name} beyond this: ${description} ${priceOf(dish, 'It')}.`,
    add: () =>
      `Press Add on ${dish.name} below and it goes in your cart. I cannot add it for you. ${dish.quantity > 1 ? totalOf([dish]) : `${priceOf(dish, 'It')}.`}${stockWarning(dish)}`,
    general: () =>
      `${dish.quantity > 1 ? totalOf([dish]) : `${priceOf(dish)}.`} ${description} It is in ${place}.${stockWarning(dish)}`,
  };
  return answers[request.aspect]();
}

/**
 * Compares two or more dishes, or adds them up when the question is about price.
 *
 * @param {object[]} dishes At least two dishes.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} context What the answer reads.
 * @returns {string} The answer.
 */
function describeSeveral(dishes, request, context) {
  const isComparing = /\b(compare|difference|better|vs|versus|or|cheaper|than|healthier)\b/.test(
    request.text
  );
  const isCounted = dishes.some((dish) => dish.quantity > 1);
  if (!isComparing && (isCounted || ['price', 'add'].includes(request.aspect))) {
    const how =
      request.aspect === 'add' ? 'Press Add on each one below. I cannot add them for you. ' : '';
    return `${how}${totalOf(dishes)}${dishes.map(stockWarning).join('')}`;
  }
  const isDietAsked = dishes.some((dish) => dietAnswer(dish, request, context.allergenLabels));
  if (isDietAsked || !['general', 'price'].includes(request.aspect)) {
    return dishes.map((dish) => describeDish(dish, request, context)).join(' ');
  }
  const parts = dishes.map(
    (dish) => `${priceOf(dish)}. ${asSentence(dish.items[0].description)}${stockWarning(dish)}`
  );
  const [first, second] = dishes;
  const gap = first.items[0].priceCents - second.items[0].priceCents;
  if (dishes.length === 2 && isComparing) {
    const cheaper = gap > 0 ? second : first;
    parts.push(
      gap === 0
        ? 'They cost the same.'
        : `${cheaper.items[0].name} is ${formatUSD(Math.abs(gap))} cheaper.`
    );
  }
  return parts.join(' ');
}

/**
 * Keeps only the size the question asks for, when the dish comes in it.
 *
 * @param {object} dish A dish.
 * @param {string|null} size 'slice', 'whole', or null for every size.
 * @returns {object} The dish with that size only, or unchanged.
 */
function inSize(dish, size) {
  const items = dish.items.filter((item) => size && item.name.toLowerCase().endsWith(size));
  return items.length > 0 ? { ...dish, items } : dish;
}

/**
 * Answers a question that names one or more dishes.
 *
 * @param {object[]} found Dishes from domain/dishFinder.js, each with a quantity.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} context What the answer reads.
 * @param {object[]} context.items Every item, with live stock.
 * @param {object[]} context.sections The menu sections.
 * @param {Object<string, string>} context.allergenLabels Allergen id to a readable name.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
export function answerAboutDishes(found, request, context) {
  const dishes = found.map((dish) => inSize(dish, request.size));
  const text =
    dishes.length === 1
      ? describeDish(dishes[0], request, context)
      : describeSeveral(dishes, request, context);
  const items = dishes.flatMap((dish) => dish.items).slice(0, MAX_SHOWN);
  const gone = items.filter((item) => item.stock === 0);
  const isAllGone = gone.length === items.length;
  const instead = isAllGone ? findSubstitutes(gone[0], context.items) : [];
  const offer = instead.length > 0 ? ' These are close to it and available.' : '';
  const first = isAllGone && instead.length > 0 ? instead[0] : items[0];
  const category = context.sections
    .flatMap((section) => section.categories)
    .find((candidate) => candidate.id === first.categoryId);
  return {
    text: `${text}${offer}`,
    items: instead.length > 0 ? instead : items,
    links: [
      { label: `Open ${items[0].name}`, path: `/item/${items[0].id}` },
      ...(category ? [{ label: `See ${category.name}`, path: `/menu/${category.id}` }] : []),
    ],
  };
}

/**
 * Answers whether a dish has an ingredient in it: "is there pork in the beans".
 *
 * @param {object} dish A dish.
 * @param {string[]} wanted The ingredient's words.
 * @param {object} context What answerAboutDishes takes.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
export function answerAboutIngredient(dish, wanted, context) {
  const item = dish.items[0];
  const inside = new Set(wordsOf(`${item.name} ${item.description}`).map(baseForm));
  // Bacon and ham are pork, though the menu never says so.
  const kind = wanted.length === 1 ? context.ingredientKinds[baseForm(wanted[0])] : undefined;
  const listed = (kind?.words ?? []).filter((word) => inside.has(word));
  const isIn = kind ? listed.length > 0 : wanted.every((word) => inside.has(baseForm(word)));
  const phrase = listed.length > 0 ? listOf(listed) : wanted.join(' ');
  const isUnclear = !isIn && (kind?.maybe ?? []).some((word) => inside.has(word));
  const doubt = isUnclear ? ' The menu does not say enough to be sure, so ask the restaurant.' : '';
  const verdict = isIn
    ? `Yes, ${dish.name} has ${phrase}.`
    : `${dish.name} does not list ${phrase}.${doubt}`;
  return {
    text: `${verdict} Here is what the menu says: ${asSentence(item.description)}`,
    items: dish.items.slice(0, MAX_SHOWN),
    links: [{ label: `Open ${item.name}`, path: `/item/${item.id}` }],
  };
}

/**
 * Finds the menu items a piece of writing names in full, for showing tiles under an
 * answer the AI wrote. Longer names win, so Bacon Cheeseburger is not also Cheeseburger.
 *
 * @param {string} text The answer.
 * @param {object[]} items Every item, with live stock.
 * @returns {object[]} The items named, in the order they appear.
 */
export function itemsNamedIn(text, items) {
  const names = items.flatMap((item) => [
    { item, words: wordsOf(item.name).join(' ') },
    { item, words: wordsOf(dishName(item.name)).join(' ') },
  ]);
  let rest = ` ${wordsOf(text).join(' ')} `;
  const found = [];
  for (const { item, words } of names.sort((a, b) => b.words.length - a.words.length)) {
    const at = rest.indexOf(` ${words} `);
    // One word names, such as Coffee and Milk, turn up in ordinary sentences too often.
    if (at >= 0 && (words.includes(' ') || words.length > 'espresso'.length)) {
      found.push({ item, at });
      rest = rest.replaceAll(` ${words} `, ` ${'#'.repeat(words.length)} `);
    }
  }
  return found.sort((a, b) => a.at - b.at).map((entry) => entry.item);
}

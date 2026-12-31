/**
 * The Pie Assistant's answers that list part of the menu: "vegan pies under $5", "the
 * cheapest burger", "breakfast without eggs".
 *
 * Every filter in the question is applied, and when nothing is left it says which part
 * could not be met and offers what comes closest.
 */

import { dishName } from './assistant.js';
import { formatUSD } from './money.js';
import { ALLERGY_NOTE, MAX_SHOWN, isOpenEnded, listOf, placeOf } from './menuAnswers.js';
import { baseForm, wordsOf } from './spelling.js';

/** Most names written out before the rest are counted. */
const MAX_NAMED = 8;

/** How an allergen reads after "with" or "without". */
const AVOIDED_NAMES = {
  nut: 'nuts',
  peanut: 'peanuts or tree nuts',
  egg: 'eggs',
  gluten: 'wheat',
  lactose: 'dairy',
  milk: 'dairy',
  spicy: 'spice',
};

/** Said before any answer about gluten. */
const GLUTEN_NOTE =
  'This menu is not marked for gluten, so I will not call anything gluten free. It does track wheat.';

/**
 * Whether an item can go in a list that leaves something out.
 *
 * With an allergen, a dish that is partly up to the customer is left out as well, since
 * nobody can say what the missing part has in it.
 *
 * @param {object} item A menu item.
 * @param {{form: string, allergens: string[]}} avoided What to leave out.
 * @param {Object<string, object>} kinds INGREDIENT_KINDS from data/assistantWords.js.
 * @returns {boolean} True when the item is without it, going by its ingredients.
 */
function isWithout(item, avoided, kinds) {
  if (avoided.allergens.length > 0) {
    return !isOpenEnded(item) && !item.allergens.some((id) => avoided.allergens.includes(id));
  }
  const inside = wordsOf(`${item.name} ${item.description}`).map(baseForm);
  const kind = kinds[avoided.form];
  const avoid = kind ? [...kind.words, ...kind.maybe] : [avoided.form];
  return !avoid.some((form) => inside.includes(form));
}

/**
 * Applies every filter in a request.
 *
 * @param {object[]} items Items to choose from.
 * @param {object} request From domain/menuQuestions.js.
 * @returns {object[]} The items that fit, in stock or not.
 */
export function applyRequest(items, request) {
  return items.filter(
    (item) =>
      (request.maxCents === null || item.priceCents <= request.maxCents / (request.people ?? 1)) &&
      (request.minCents === null || item.priceCents >= request.minCents) &&
      (request.size === null || item.name.toLowerCase().endsWith(request.size)) &&
      request.diets.every((tag) => item.dietaryTags.includes(tag)) &&
      request.avoid.every((avoided) => isWithout(item, avoided, request.ingredientKinds)) &&
      request.containing.every((form) =>
        (request.allergenIds[form] ?? []).some((id) => item.allergens.includes(id))
      )
  );
}

/**
 * Describes what was asked for, such as "vegan pies without nuts for $5.00 or less".
 *
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} food What was named.
 * @param {object|null} food.group The kind of food, if one was named.
 * @param {string[]} food.words Other food words.
 * @param {number} count How many, which picks the singular or the plural.
 * @returns {string} The description.
 */
function describeRequest(request, { group, words }, count) {
  const isOne = count === 1;
  const noun = group ? group[isOne ? 'one' : 'many'] : isOne ? 'item' : 'items';
  const diets = request.diets.map((tag) => tag.replace('-', ' '));
  const size = request.size === 'whole' ? ['whole'] : [];
  const parts = [[...diets, ...size, noun].join(' ')];
  const inside = [...words, ...request.containing.map((form) => AVOIDED_NAMES[form] ?? form)];
  if (inside.length > 0) {
    parts.push(`with ${listOf(inside)}`);
  }
  if (request.avoid.length > 0) {
    const things = request.avoid.map(({ word, form }) => AVOIDED_NAMES[form] ?? word);
    parts.push(`without ${listOf(things, 'or')}`);
  }
  if (request.minCents !== null && request.maxCents !== null) {
    parts.push(`from ${formatUSD(request.minCents)} to ${formatUSD(request.maxCents)}`);
  } else if (request.maxCents !== null) {
    const each = request.maxCents / (request.people ?? 1);
    parts.push(`for ${formatUSD(each)} or less${request.people > 1 ? ' each' : ''}`);
  } else if (request.minCents !== null) {
    parts.push(`for ${formatUSD(request.minCents)} or more`);
  }
  return parts.join(' ');
}

/**
 * Puts items in the order they are worth offering.
 *
 * @param {object[]} items Items that fit, already in the order they were found.
 * @param {object} request From domain/menuQuestions.js.
 * @returns {object[]} A new array.
 */
function inOrder(items, request) {
  if (request.sort === 'cheapest') {
    return [...items].sort((a, b) => a.priceCents - b.priceCents);
  }
  if (request.sort === 'priciest') {
    return [...items].sort((a, b) => b.priceCents - a.priceCents);
  }
  // With a price limit, the best use of the money first, so $20 is not a side of toast.
  const byPrice = (a, b) => (request.maxCents === null ? 0 : b.priceCents - a.priceCents);
  return [...items].sort((a, b) => Number(b.isPopular) - Number(a.isPopular) || byPrice(a, b));
}

/**
 * Keeps one size of each dish, the first in the list.
 *
 * @param {object[]} items Items in order.
 * @returns {object[]} A new array with one item per dish.
 */
function oneOfEach(items) {
  const byDish = new Map();
  for (const item of items) {
    const name = dishName(item.name);
    if (!byDish.has(name)) {
      byDish.set(name, item);
    }
  }
  return [...byDish.values()];
}

/**
 * Names dishes, counting the rest once there are too many.
 *
 * @param {string[]} names Dish names, which may repeat.
 * @returns {string} Such as 'Apple Pie, Cherry Pie, and 6 more'.
 */
function nameSome(names) {
  const distinct = [...new Set(names)];
  const rest = distinct.length - MAX_NAMED;
  return rest > 1
    ? `${distinct.slice(0, MAX_NAMED).join(', ')}, and ${rest} more`
    : listOf(distinct);
}

/**
 * Says which items cost the least or the most.
 *
 * @param {object[]} ordered Items in price order.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} food What was named.
 * @returns {string} The answer.
 */
function describeExtreme(ordered, request, food) {
  const top = ordered.filter((item) => item.priceCents === ordered[0].priceCents);
  const price = formatUSD(ordered[0].priceCents);
  const which = request.sort === 'cheapest' ? 'cheapest' : 'most expensive';
  const what = describeRequest(request, food, top.length);
  const next = ordered[top.length];
  const after = next ? ` Next is ${next.name} at ${formatUSD(next.priceCents)}.` : '';
  return top.length === 1
    ? `The ${which} ${what} is ${top[0].name} at ${price}.${after}`
    : `The ${which} ${what} are ${price} each: ${nameSome(top.map((item) => item.name))}.${after}`;
}

/**
 * Answers when nothing fits, offering whatever meets the most important part of it.
 *
 * @param {object[]} pool The items before the filters.
 * @param {object[]} everything The whole menu.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} food What was named.
 * @returns {{text: string, items: object[]}} The answer.
 */
function answerNothingFits(pool, everything, request, food) {
  const inStock = (items) => items.filter((item) => item.stock > 0);
  const what = describeRequest(request, food, 0);
  const isStrict = request.diets.length > 0 || request.avoid.length > 0;
  if (!isStrict) {
    const closest = inOrder(
      inStock(applyRequest(pool, { ...request, maxCents: null, minCents: null })),
      {
        ...request,
        sort: request.maxCents === null ? 'priciest' : 'cheapest',
      }
    );
    return closest.length === 0
      ? { text: `There are no ${what} right now.`, items: [] }
      : {
          text: `There are no ${what}. The closest is ${closest[0].name} at ${formatUSD(closest[0].priceCents)}.`,
          items: closest.slice(0, MAX_SHOWN),
        };
  }
  const elsewhere = inStock(applyRequest(everything, { ...request, size: null })).filter(
    (item) => item.sectionId !== 'catering'
  );
  const sections = [pool[0]?.sectionId, 'food', 'sides', 'bakery', 'drinks'];
  const offer = inOrder(elsewhere, request)
    .sort((a, b) => sections.indexOf(a.sectionId) - sections.indexOf(b.sectionId))
    .slice(0, MAX_SHOWN);
  const vegetarian = request.diets.includes('vegan')
    ? nameSome(
        inStock(applyRequest(pool, { ...request, diets: ['vegetarian'] })).map((item) =>
          dishName(item.name)
        )
      )
    : '';
  const almost = vegetarian ? ` These are vegetarian but not vegan: ${vegetarian}.` : '';
  const kept = describeRequest({ ...request, size: null }, { group: null, words: [] }, 2);
  return {
    text: `I could not find any ${what}.${almost}${offer.length > 0 ? ` Below are ${kept} from the rest of the menu.` : ''}`,
    items: offer,
  };
}

/**
 * Chooses which items a request is about, before its filters.
 *
 * @param {object[]} dishes The dishes found, or an empty array for the whole menu.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} context What answerWithList takes.
 * @returns {object[]} The items.
 */
function poolFor(dishes, request, { items, group }) {
  if (dishes.length === 0) {
    // Catering trays are not what "anything under $20" means, but they are the priciest.
    return items.filter((item) => item.sectionId !== 'catering' || request.sort === 'priciest');
  }
  const found = dishes.flatMap((dish) => dish.items);
  return group ? found.filter((item) => group.memberIds.has(item.id)) : found;
}

/**
 * Lists the part of the menu a question asks about.
 *
 * @param {object[]} dishes Dishes from domain/dishFinder.js, or an empty array when the
 *   question named no food and is about the whole menu.
 * @param {object} request From domain/menuQuestions.js.
 * @param {object} context What the answer reads.
 * @param {object[]} context.items Every item, with live stock.
 * @param {object[]} context.sections The menu sections.
 * @param {object|null} context.group The kind of food named.
 * @param {string[]} context.words Other food words in the question.
 * @returns {{text: string, items: object[], links: object[], isEmpty: (boolean|undefined)}}
 *   The answer, marked empty when nothing fits.
 */
export function answerWithList(dishes, request, context) {
  const pool = poolFor(dishes, request, context);
  const fitting = applyRequest(pool, request);
  const links = [
    context.group
      ? { label: `See ${context.group.many}`, path: context.group.path }
      : { label: 'Open the menu', path: '/menu' },
  ];
  const isGluten = [...request.avoid.map(({ form }) => form), ...request.containing].includes(
    'gluten'
  );
  const isAllergy =
    request.containing.length > 0 || request.avoid.some(({ allergens }) => allergens.length > 0);
  const before = isGluten ? `${GLUTEN_NOTE} ` : '';
  const after = isAllergy ? ` ${ALLERGY_NOTE}` : '';
  const finish = (text, items) => ({ text: `${before}${text}${after}`, items, links });

  if (request.isSoldOutAsked) {
    const gone = fitting.filter((item) => item.stock === 0);
    const what = describeRequest(request, context, gone.length);
    return finish(
      gone.length === 0
        ? `None of the ${describeRequest(request, context, 0)} are sold out right now.`
        : `${gone.length} ${what} ${gone.length === 1 ? 'is' : 'are'} sold out right now: ${listOf(gone.map((item) => item.name))}.`,
      gone.slice(0, MAX_SHOWN)
    );
  }
  const available = fitting.filter((item) => item.stock > 0);
  if (available.length === 0) {
    const { text, items } = answerNothingFits(pool, context.items, request, context);
    return { ...finish(text, items), isEmpty: true };
  }
  const ordered = inOrder(available, request);
  const shown = oneOfEach(ordered).slice(0, MAX_SHOWN);
  if (request.sort) {
    return finish(describeExtreme(ordered, request, context), shown);
  }
  const prices = available.map((item) => item.priceCents);
  const [low, high] = [Math.min(...prices), Math.max(...prices)];
  const range =
    low === high ? `at ${formatUSD(low)}` : `from ${formatUSD(low)} to ${formatUSD(high)}`;
  const names = oneOfEach(ordered).map((item) => dishName(item.name));
  const what = describeRequest(request, context, names.length);
  const featured = ordered.filter((item) => item.isPopular).map((item) => dishName(item.name));
  const start =
    request.wantsBest && featured.length > 0
      ? `House of Pies features ${listOf(featured.slice(0, 3))}. `
      : '';
  const where =
    request.aspect === 'where'
      ? `Look in ${placeOf({ items: available }, context.sections)}. `
      : '';
  return finish(
    `${where}${start}${names.length} ${what} ${names.length === 1 ? 'is' : 'are'} available, ${range}: ${nameSome(names)}.`,
    shown
  );
}

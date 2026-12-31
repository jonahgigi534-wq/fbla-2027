/**
 * Reads what a menu question asks for, besides the food itself: a price limit, a diet,
 * something to leave out, the cheapest or the priciest, a size, and whether it wants a
 * price, a place on the menu, or what is in it.
 *
 * domain/dishFinder.js finds the food. The answers are worded in domain/menuAnswers.js
 * and domain/menuLists.js.
 */

import { baseForm } from './spelling.js';

/** A price as people type it: $5, 5 dollars, 4.99. */
const AMOUNT = String.raw`\$?\s*(\d+(?:\.\d{1,2})?)(?![\d:])(?!\s*(?:cal|kcal|people|person|min|mile|gram|g\b|am\b|pm\b|slice))`;

/** Ways of saying a price limit. Checked in order. */
const PRICE_PATTERNS = [
  {
    regex: new RegExp(`between ${AMOUNT}\\s*(?:dollars|bucks)?\\s*(?:and|to|-)\\s*${AMOUNT}`),
    ends: 2,
  },
  {
    regex: new RegExp(
      `(?:under|below|less than|cheaper than|up to|at most|no more than|within|max(?:imum)?(?: of)?)\\s*${AMOUNT}`
    ),
    ends: 1,
  },
  {
    regex: new RegExp(
      `${AMOUNT}\\s*(?:dollars|bucks)?\\s*(?:or less|or under|max|and under|budget)`
    ),
    ends: 1,
  },
  { regex: new RegExp(`(?:over|above|more than|at least)\\s*${AMOUNT}`), ends: -1 },
  { regex: /\$\s*(\d+(?:\.\d{1,2})?)/, ends: 1 },
  { regex: /(\d+(?:\.\d{1,2})?)\s*(?:dollars|bucks)/, ends: 1 },
];

/** Words that ask for a diet, and the menu tag each one means. */
const DIETS = [
  { phrase: 'vegan', tag: 'vegan' },
  { phrase: 'vegetarian', tag: 'vegetarian' },
  { phrase: 'sugar free', tag: 'sugar-free' },
  { phrase: 'seasonal', tag: 'seasonal' },
];

/** Ways of saying what to leave out. The word itself is the first group. */
const AVOID_PATTERNS = [
  /\b(\w+) free\b/g,
  /\b(\w+) (?:allergy|allergies|allergic|intolerant|intolerance)\b/g,
  /\b(?:without|no|not|avoid|hate|minus|allergic to|allergy to|intolerant to|sensitive to|free of|free from|dont (?:like|want|eat)|cant (?:have|eat)) (?:any |the |to )*(\w+)(?: (?:and|or) (\w+))?/g,
];

/** What each kind of question is recognized by. Checked in this order. */
const ASPECTS = [
  { id: 'calories', test: /\b(calories?|cals?|nutrition|healthy|protein|carbs?)\b/ },
  {
    id: 'add',
    test: /\b(add|put) .*\b(cart|order|bag|basket)\b|^(add|order|get me|gimme|give me)\b/,
  },
  { id: 'price', test: /\b(how much|cost|costs|prices?|priced|expensive|total)\b/ },
  { id: 'stock', test: /\b(stock|available|left|sold out|still have|unavailable)\b/ },
  { id: 'where', test: /\b(where|wheres|find|which (section|category|part)|located|location)\b/ },
  {
    id: 'contents',
    test: /\b(ingredients?|made (of|with|from)|contains?|inside|whats in|what is in|what are in|comes? (with|on)|in it|on it|taste)\b/,
  },
  { id: 'size', test: /\b(how (big|large|many)|size|serves|serving)\b/ },
];

/**
 * Reads a price limit.
 *
 * @param {string} raw The question as typed, in lowercase.
 * @returns {{minCents: number|null, maxCents: number|null}} The limits, null for none.
 */
export function readPrice(raw) {
  for (const { regex, ends } of PRICE_PATTERNS) {
    const match = raw.match(regex);
    if (match) {
      const cents = match.slice(1, 3).map((value) => Math.round(Number(value) * 100));
      if (ends === 2) {
        return { minCents: Math.min(...cents), maxCents: Math.max(...cents) };
      }
      return ends === 1
        ? { minCents: null, maxCents: cents[0] }
        : { minCents: cents[0], maxCents: null };
    }
  }
  return { minCents: null, maxCents: null };
}

/**
 * Reads what to leave out, such as nuts or mushrooms.
 *
 * @param {string} text The corrected question.
 * @param {object} tables What counts as something to leave out.
 * @param {Object<string, string[]>} tables.avoidable Words mapped to allergen ids.
 * @param {Set<string>} tables.menuForms Base forms of every word on the menu.
 * @param {Set<string>} tables.fillerForms Base forms that never name food.
 * @returns {Array<{word: string, form: string, allergens: string[]}>} What to avoid. The
 *   allergens are empty for an ordinary ingredient.
 */
function readAvoided(text, { avoidable, menuForms, fillerForms }) {
  const found = new Map();
  for (const pattern of AVOID_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      for (const word of match.slice(1).filter(Boolean)) {
        const form = baseForm(word);
        const allergens = avoidable[form] ?? [];
        const isFood = allergens.length > 0 || (menuForms.has(form) && !fillerForms.has(form));
        if (isFood && word !== 'sugar') {
          found.set(form, { word, form, allergens });
        }
      }
    }
  }
  return [...found.values()];
}

/**
 * Reads whether the cheapest or the priciest is wanted.
 *
 * @param {string} text The corrected question.
 * @returns {string|null} 'cheapest', 'priciest', or null.
 */
function readSort(text) {
  if (/\b(most expensive|priciest|costliest|highest price)\b/.test(text)) {
    return 'priciest';
  }
  return /\b(cheapest|cheaper|cheap|least expensive|lowest price|less expensive)\b/.test(text)
    ? 'cheapest'
    : null;
}

/**
 * Reads everything a menu question asks for besides the food.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {string} raw The question exactly as typed.
 * @param {object} tables What readAvoided takes, and more.
 * @param {string[]} tables.allergenOnly Allergen words that never name a dish.
 * @returns {object} The request: text, minCents, maxCents, diets, avoid, containing,
 *   isAllergy, sort, size, isSoldOutAsked, wantsBest, people, aspect, isAboutEarlier, and
 *   usedForms, the words that are not food because they were read here.
 */
export function readRequest(words, raw, tables) {
  const text = words.join(' ');
  const has = (regex) => regex.test(text);
  const diets = DIETS.filter(({ phrase }) => ` ${text} `.includes(` ${phrase} `));
  const avoid = readAvoided(text, tables);
  const avoidedForms = avoid.map((entry) => entry.form);
  const containing = words
    .map(baseForm)
    .filter((form) => tables.allergenOnly.includes(form) && !avoidedForms.includes(form));
  const people = text.match(/\b(\d+) (?:people|person|guests|kids|friends|of us)\b/);
  const [isWhole, isSlice] = [has(/\bwhole\b/), has(/\bslices?\b/)];
  const size = isWhole ? 'whole' : 'slice';

  return {
    text,
    ...readPrice(raw.toLowerCase()),
    diets: diets.map((diet) => diet.tag),
    avoid,
    containing: [...new Set(containing)],
    isAllergy: has(/\b(allerg\w*|intoleran\w*|sensitive)\b/),
    sort: readSort(text),
    // "A slice or a whole pie" asks about both.
    size: isWhole === isSlice ? null : size,
    isSoldOutAsked: has(/\b(sold out|out of stock|unavailable|ran out|run out)\b/),
    wantsBest: has(
      /\b(best|popular|favorites?|recommend\w*|famous|good|should i|suggest\w*|bestsellers?)\b/
    ),
    people: people ? Number(people[1]) : null,
    aspect: ASPECTS.find((aspect) => aspect.test.test(text))?.id ?? 'general',
    isAboutEarlier: has(/\b(it|its|that|this|them|those|these|they|one|ones)\b/),
    usedForms: new Set([
      ...diets.flatMap((diet) => diet.phrase.split(' ')),
      ...avoidedForms,
      ...containing,
      ...(isWhole || isSlice ? ['slice', 'whole'] : []),
    ]),
  };
}

/**
 * Whether a request narrows the menu, by price, diet, or anything else.
 *
 * @param {object} request From readRequest.
 * @returns {boolean} True when there is something to filter or sort by.
 */
export function isNarrowed(request) {
  return (
    request.minCents !== null ||
    request.maxCents !== null ||
    request.sort !== null ||
    request.diets.length > 0 ||
    request.avoid.length > 0 ||
    request.containing.length > 0
  );
}

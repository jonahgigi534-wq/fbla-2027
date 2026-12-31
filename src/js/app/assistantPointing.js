/**
 * Works out which dish "the second one", "the last burger", or "number 3" points at, so
 * the rest of the assistant can answer as if the dish had been named.
 *
 * The list is the one the assistant just gave, or the page behind the chat when it has
 * not given one, or when the question says "on this page".
 */

import { listOf } from '../domain/menuAnswers.js';
import { dishesCalled } from '../domain/menuIndex.js';
import { nthShown, screenKey } from '../domain/onScreen.js';
import { dishOnScreen, lookAt, rememberDishes } from './assistantMemory.js';
import { readQuestion } from './assistantReading.js';

/** Words for a place in a list. -1 is the last. */
const PLACES = {
  first: 0,
  '1st': 0,
  top: 0,
  second: 1,
  '2nd': 1,
  third: 2,
  '3rd': 2,
  fourth: 3,
  '4th': 3,
  fifth: 4,
  '5th': 4,
  sixth: 5,
  '6th': 5,
  seventh: 6,
  '7th': 6,
  eighth: 7,
  '8th': 7,
  last: -1,
  bottom: -1,
};

/** What a place in the list can be a place of. "My first order" is not one. */
const THINGS =
  'one|item|dish|option|thing|choice|tile|picture|photo|burger|pie|slice|cake|sandwich|salad|drink|side|shake|coffee|omelette|plate|soup';

/** The same for the list of restaurants. */
const RESTAURANT_THINGS = 'restaurant|location|place|store';

/** Any one place word. */
const PLACE = Object.keys(PLACES).join('|');

/** "This pie", said about the one dish on screen. */
const THIS_DISH = new RegExp(`\\bthis (?:${THINGS})\\b`);

/** "The second one", and "the first and third one". */
const BY_PLACE = new RegExp(
  `\\b(?:the )?(${PLACE})(?: (?:and|or|vs|versus|to) (?:the )?(${PLACE}))? (${THINGS}|${RESTAURANT_THINGS})s?\\b`
);

/** "Compare the first two", up to four. */
const FIRST_FEW = /\b(?:the )?(?:first|top) (two|three|four|2|3|4)(?: (?:ones|items|dishes))?\b/;

/** "Number 2" and "option 2", but not "order number 2202". */
const BY_NUMBER = /(?<!order )\b(?:number|option|item) ([1-9])\b/;

/** How many each word in FIRST_FEW is. */
const FEW = { two: 2, 2: 2, three: 3, 3: 3, four: 4, 4: 4 };

/** Says outright that the question is about the page. */
export const PAGE_WORDS =
  /\b((on|in|from) (this|the|my) (page|screen|list)|on screen|im (looking at|seeing)|i am (looking at|seeing)|i (can )?see|in front of me|(shown|showing|listed|displayed) here)\b/;

/**
 * Whether the assistant's own last list is still what is being talked about.
 *
 * @param {object} conversation The conversation so far.
 * @param {object|null|undefined} screen The screen.
 * @returns {boolean} True when it listed something since this page was opened.
 */
export function hasOwnList({ listIds, screenKey: key }, screen) {
  return listIds.length > 1 && key === screenKey(screen);
}

/**
 * Finds which places in a list a question names.
 *
 * @param {string} text The corrected question.
 * @returns {{phrase: string, places: number[], thing: string}|null} The words that
 *   point, the places, and what they are places of.
 */
function readPlaces(text) {
  const few = text.match(FIRST_FEW);
  if (few) {
    return { phrase: few[0], places: [...Array(FEW[few[1]]).keys()], thing: 'one' };
  }
  const named = text.match(BY_PLACE);
  if (named) {
    const places = [named[1], named[2]].filter(Boolean).map((word) => PLACES[word]);
    return { phrase: named[0], places, thing: named[3] };
  }
  const numbered = text.match(BY_NUMBER);
  return numbered ? { phrase: numbered[0], places: [Number(numbered[1]) - 1], thing: 'one' } : null;
}

/**
 * Chooses the list a question counts in.
 *
 * @param {string} text The corrected question.
 * @param {string} thing What is being counted, such as 'one' or 'restaurant'.
 * @param {object} context What is on screen and what was said.
 * @returns {{list: Array<{id: string, name: string}>, inViewIds: string[]}} The list.
 */
function listFor(text, thing, { screen, shown, items, conversation }) {
  const isRestaurant = RESTAURANT_THINGS.split('|').includes(thing);
  if (isRestaurant || (shown.length === 0 && screen.restaurants.length > 0 && thing === 'one')) {
    return { list: screen.restaurants.map((name) => ({ id: name, name })), inViewIds: [] };
  }
  if (hasOwnList(conversation, screen) && !PAGE_WORDS.test(text)) {
    const listed = conversation.listIds.map((id) => items.find((item) => item.id === id));
    return { list: listed.filter(Boolean), inViewIds: [] };
  }
  return { list: shown, inViewIds: screen.inViewIds };
}

/**
 * Finds what a question points at. The words that pointed become "it" for a dish, and the
 * restaurant's name for a restaurant.
 *
 * @param {string} text The corrected question.
 * @param {object} context What to look in.
 * @param {object|null|undefined} context.screen The screen.
 * @param {object[]} context.shown The dishes on it, in order.
 * @param {object[]} context.items Every item, with live stock.
 * @param {object} context.conversation The conversation so far.
 * @returns {{question: string, phrase: string, names: string[], itemIds: string[]}|null}
 *   The question without the pointing, what it meant, and the items when it meant dishes.
 *   Null when nothing is pointed at or the list is too short.
 */
function namePointed(text, context) {
  const pointed = context.screen ? readPlaces(text) : null;
  if (!pointed) {
    return null;
  }
  const { phrase, places, thing } = pointed;
  const { list, inViewIds } = listFor(text, thing, context);
  const found = places.map((place) => nthShown(list, place, inViewIds));
  if (found.includes(null)) {
    return null;
  }
  const names = found.map(({ name }) => name);
  const itemIds = found.filter(({ priceCents }) => priceCents !== undefined).map(({ id }) => id);
  const meant = itemIds.length > 0 ? 'it' : listOf(names);
  const question = text.replace(phrase, meant).replace(PAGE_WORDS, '').trim();
  return { question, phrase, names, itemIds };
}

/**
 * Reads a question that pointed at something. The dish comes from the list itself, in the
 * size shown there, and never from reading its name again.
 *
 * @param {object} pointed From namePointed.
 * @param {object} index The menu index with live stock.
 * @returns {object} What readQuestion gives, with the dishes as the food it names.
 */
function readPointed({ question, itemIds }, index) {
  const read = readQuestion(question, index);
  if (itemIds.length === 0) {
    return read;
  }
  const dishes = itemIds.map((id) => {
    const dish = dishOnScreen(index, id);
    return { ...dish, items: dish.items.filter((item) => item.id === id), quantity: 1 };
  });
  return { ...read, food: { kind: 'dish', dishes, group: null, words: [] } };
}

/**
 * Reads "how much is this pie" as "how much is this" when a dish is on screen, so it is
 * not taken for every pie on the menu.
 *
 * @param {object} asked From readQuestion.
 * @param {object} index The menu index with live stock.
 * @param {object|null} dish The dish on screen, if any.
 * @returns {object} What readQuestion gives.
 */
function readThis(asked, index, dish) {
  const plain = asked.text.replace(THIS_DISH, 'this');
  return dish && plain !== asked.text ? readQuestion(plain, index) : asked;
}

/**
 * Reads a question together with the page behind the chat.
 *
 * @param {string} raw Whatever the customer typed.
 * @param {object} context What to read it with.
 * @param {object} context.index The menu index with live stock.
 * @param {object} context.live What the program holds right now.
 * @param {object|null} context.screen The screen.
 * @param {object[]} context.shown The dishes on it, in order.
 * @param {object} context.conversation The conversation so far.
 * @returns {{question: object, pointed: object|null, viewed: object|null, talk: object}}
 *   The question, what it pointed at, the dish whose page is open, and the conversation
 *   with that dish as its subject when the question is about it.
 */
export function readOnScreen(raw, { index, live, screen, shown, conversation }) {
  const asked = readQuestion(raw, index);
  const pointed = namePointed(asked.text, { screen, shown, items: live.items, conversation });
  const viewed = dishOnScreen(index, live.viewedItemId);
  // On the home page "this pie" is the one the wheel points at.
  const [onWheel] = /\bthis\b/.test(asked.text) ? dishesCalled(index, [screen?.featured]) : [];
  const dish = viewed ?? onWheel ?? null;
  const question = pointed ? readPointed(pointed, index) : readThis(asked, index, dish);
  const itemId = live.viewedItemId ?? onWheel?.items[0].id ?? null;
  const talk = lookAt(conversation, dish, itemId, question.text);
  // "Does the second one have nuts" is now "does it have nuts", so that dish is "it".
  const isDish = pointed !== null && pointed.itemIds.length > 0;
  const names = question.food.dishes?.map(({ name }) => name);
  return { question, pointed, viewed, talk: isDish ? rememberDishes(talk, names) : talk };
}

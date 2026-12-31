/**
 * What the Pie Assistant remembers between questions: the last dishes or list talked
 * about, the dish on screen, and where the customer is. listIds are the tiles in its last
 * list, and screenKey the page they were given on, for "the second one". It lasts until the page reloads
 * and is never saved.
 */

import { NOWHERE } from '../domain/whereabouts.js';

/** A conversation that has not started. */
export const NEW_CONVERSATION = {
  dishNames: [],
  namesBefore: [],
  food: null,
  request: null,
  viewedItemId: null,
  whereabouts: NOWHERE,
  listIds: [],
  screenKey: null,
};

/**
 * Finds the dish whose page is open.
 *
 * @param {object} index The menu index with live stock.
 * @param {string|null} [itemId] The item on screen, if any.
 * @returns {object|null} The dish, or null on every other page.
 */
export function dishOnScreen(index, itemId) {
  return index.dishes.find((dish) => dish.items.some((item) => item.id === itemId)) ?? null;
}

/**
 * Makes the dish on screen the one being talked about, when its page was just opened or
 * the question says "this".
 *
 * @param {object} before The conversation so far.
 * @param {object|null} viewed The dish on screen, if any.
 * @param {string|null} viewedItemId The item on screen, if any.
 * @param {string} text The corrected question.
 * @returns {object} The conversation to read the question against.
 */
export function lookAt(before, viewed, viewedItemId, text) {
  const isMeant = viewedItemId !== before.viewedItemId || /\bthis\b/.test(text);
  const talk = viewed && isMeant ? rememberDishes(before, [viewed.name]) : before;
  return { ...talk, viewedItemId };
}

/**
 * Starts a new subject, keeping where the customer is.
 *
 * @param {object} before The conversation so far.
 * @returns {object} The conversation with no dish or list in it.
 */
function changeSubject({ viewedItemId, whereabouts, listIds, screenKey }) {
  return { ...NEW_CONVERSATION, viewedItemId, whereabouts, listIds, screenKey };
}

/**
 * Remembers the tiles an answer showed, in order. One dish is not a list, so "and the
 * third one" still means the list before it.
 *
 * @param {object} before The conversation so far.
 * @param {object[]} items The items shown.
 * @returns {object} The conversation now.
 */
export function rememberList(before, items) {
  return items.length > 1 ? { ...before, listIds: items.map(({ id }) => id) } : before;
}

/**
 * Notes which page the customer is on. A new page ends the list from the last one.
 *
 * @param {object} before The conversation so far.
 * @param {string|null} key From domain/onScreen.js screenKey.
 * @returns {object} The conversation now.
 */
export function moveTo(before, key) {
  return key === before.screenKey ? before : { ...before, listIds: [], screenKey: key };
}

/**
 * Works out what to remember after an answer. An answer about something else, such as
 * parking, leaves the last dish in place.
 *
 * @param {object} before The conversation so far.
 * @param {object} latest What the step that answered gave.
 * @returns {object} The conversation now.
 */
export function remember(before, { dishes = [], food, request, isEmpty }) {
  if (dishes.length > 0) {
    return rememberDishes(
      before,
      dishes.map((dish) => dish.name)
    );
  }
  // A search that found nothing is not worth narrowing further.
  return food?.kind === 'list' && !isEmpty ? { ...changeSubject(before), food, request } : before;
}

/**
 * Makes some dishes the ones being talked about.
 *
 * @param {object} before The conversation so far.
 * @param {string[]} dishNames Their names.
 * @returns {object} The conversation now.
 */
export function rememberDishes(before, dishNames) {
  const isSame = dishNames.join() === before.dishNames.join();
  return {
    ...changeSubject(before),
    dishNames,
    namesBefore: isSame ? before.namesBefore : before.dishNames,
  };
}

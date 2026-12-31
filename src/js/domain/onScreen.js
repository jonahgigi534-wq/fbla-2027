/**
 * What the Pie Assistant knows about the customer's screen: the page, the dishes on it in
 * order, the filters, the buttons that are switched off, and any error.
 *
 * ui/screenReader.js fills it in from the page. It holds labels and what the site wrote,
 * and never anything the customer typed.
 */

import { listOf } from './menuAnswers.js';
import { countOf } from './words.js';

/** Most dishes named when saying what is on the page. */
const MAX_NAMED = 6;

/** Pages whose list is the customer's own order instead of tiles. */
const CART_PAGES = new Set(['cart', 'checkout']);

/** The checkout is the one form where every box has to be filled in. */
const FORM_PAGE = 'checkout';

/** Messages that repeat what was typed, and how each reads without it. */
const REPEATS_TYPING = [
  [/^.+ is not a code we recognize\.$/, 'That promo code is not one we recognize.'],
  [/ does not deliver to .+?\. Switch /, ' does not deliver to that ZIP code. Switch '],
  [/ expired in .+?\. Please /, ' has expired. Please '],
];

/**
 * An empty screen, for the reader to fill in.
 *
 * @param {string} name Which page, such as 'menu', 'search', 'cart', or 'staff'.
 * @returns {object} The page: title, itemIds and inViewIds in the order shown, filters,
 *   sort, restaurants, featured (the pie on the wheel), offButtons, fields as
 *   {label, isFilled, error}, notices as {text, isProblem}, recentError, orderNumber, and
 *   isAskingFirst, set when a restaurant has to be picked before the page asked for.
 */
export function blankScreen(name) {
  return {
    name,
    title: '',
    itemIds: [],
    inViewIds: [],
    filters: [],
    sort: null,
    restaurants: [],
    featured: null,
    offButtons: [],
    fields: [],
    notices: [],
    recentError: null,
    orderNumber: null,
    isAskingFirst: false,
  };
}

/**
 * Takes what the customer typed back out of an error message.
 *
 * @param {string} message A message the site showed.
 * @returns {string} The same message without it.
 */
export function withoutTyped(message) {
  return REPEATS_TYPING.reduce((text, [pattern, plain]) => text.replace(pattern, plain), message);
}

/**
 * Names one screen, so a list from another page is not mistaken for this one.
 *
 * @param {object|null|undefined} screen The screen.
 * @returns {string|null} A key, or null when there is no screen.
 */
export function screenKey(screen) {
  return screen ? `${screen.name} ${screen.title}` : null;
}

/**
 * Finds the order whose page is open.
 *
 * @param {object|null|undefined} screen The screen.
 * @param {object[]} orders The orders on this device.
 * @returns {object|null} The order, or null on every other page.
 */
export function orderOnScreen(screen, orders) {
  return orders.find((order) => order.orderNumber === screen?.orderNumber) ?? null;
}

/**
 * Lists the dishes on the page, in the order they are shown.
 *
 * @param {object|null|undefined} screen The screen.
 * @param {{items: object[], cart: object[], orders: object[]}} live What the program holds.
 * @returns {object[]} Items with live stock.
 */
export function shownItems(screen, { items, cart, orders }) {
  if (!screen) {
    return [];
  }
  const lines = CART_PAGES.has(screen.name) ? cart : orderOnScreen(screen, orders)?.lines;
  const ids = lines ? lines.map((line) => line.itemId) : screen.itemIds;
  return ids.map((id) => items.find((item) => item.id === id)).filter(Boolean);
}

/**
 * Finds one thing by its place in a list, counting from the first that is in view, since
 * that is the first one a customer who has scrolled down can see.
 *
 * @param {Array<{id: string}>} list What is listed.
 * @param {number} place 0 for the first, or -1 for the last.
 * @param {string[]} [inViewIds] The ids in view now.
 * @returns {object|null} The one meant, or null when the list is not that long.
 */
export function nthShown(list, place, inViewIds = []) {
  const inView = list.filter(({ id }) => inViewIds.includes(id));
  if (place < 0) {
    return inView.at(-1) ?? list.at(-1) ?? null;
  }
  const start = inView.length > 0 ? list.indexOf(inView[0]) : 0;
  return list[start + place] ?? null;
}

/**
 * Lists everything the page says is wrong.
 *
 * @param {object} screen The screen.
 * @returns {string[]} One sentence each, naming the box when there is one.
 */
export function problemsOn({ fields, notices, recentError }) {
  const inFields = fields
    .filter(({ error }) => error)
    .map(({ label, error }) => `${label}: ${error}`);
  const said = notices.filter(({ isProblem }) => isProblem).map(({ text }) => text);
  // The pop up under a form only repeats what the box already says.
  const popUp = recentError && inFields.length === 0 ? [recentError] : [];
  return [...inFields, ...said, ...popUp];
}

/**
 * Lists the boxes still empty on a form that needs them all.
 *
 * @param {object} screen The screen.
 * @returns {string[]} Their labels.
 */
export function blanksOn({ name, fields }) {
  return name === FORM_PAGE
    ? fields.filter(({ isFilled }) => !isFilled).map(({ label }) => label)
    : [];
}

/**
 * Names the filters that are on.
 *
 * @param {string[]} filters Their labels.
 * @returns {string} Such as 'The Vegan filter is on.'
 */
export function describeFilters(filters) {
  return filters.length === 1
    ? `The ${filters[0]} filter is on.`
    : `The ${listOf(filters)} filters are on.`;
}

/**
 * Says how many dishes are listed, and names the first few.
 *
 * @param {object[]} shown Items on the page.
 * @returns {string} Such as '3 items are listed: Coffee, Hot Tea, and Milk.'
 */
export function describeShown(shown) {
  const names = shown.map((item) => item.name);
  const rest = names.length - MAX_NAMED;
  const named =
    rest > 1 ? `${names.slice(0, MAX_NAMED).join(', ')}, and ${rest} more` : listOf(names);
  return `${countOf(names.length, 'item')} ${names.length === 1 ? 'is' : 'are'} listed: ${named}.`;
}

/**
 * Describes the screen for the AI model, a line for each thing on it.
 *
 * @param {object|null|undefined} screen The screen.
 * @param {object[]} shown Items on the page, from shownItems.
 * @returns {string|null} The lines, or null when there is no screen.
 */
export function describeForModel(screen, shown) {
  if (!screen) {
    return null;
  }
  const { title, filters, sort, featured, offButtons, notices, inViewIds } = screen;
  const inView = shown.filter(({ id }) => inViewIds.includes(id)).map(({ name }) => name);
  const blanks = blanksOn(screen);
  return [
    `Page: ${screen.name}. Its heading: ${title}.`,
    screen.isAskingFirst &&
      'They asked for another page, and have to choose a restaurant before it opens.',
    shown.length > 0 &&
      `Listed, in this order: ${shown.map(({ name }, index) => `${index + 1}. ${name}`).join('; ')}.`,
    inView.length > 0 && inView.length < shown.length && `In view now: ${inView.join('; ')}.`,
    featured && `The pie wheel points at ${featured}.`,
    filters.length > 0 && `${describeFilters(filters)} Items that do not match are hidden.`,
    sort && `Sorted by: ${sort}.`,
    offButtons.length > 0 && `Buttons that cannot be pressed: ${offButtons.join('; ')}.`,
    blanks.length > 0 && `Boxes still empty: ${blanks.join(', ')}.`,
    ...notices.filter(({ isProblem }) => !isProblem).map(({ text }) => `Notice: ${text}`),
    ...problemsOn(screen).map((problem) => `Problem shown: ${problem}`),
  ]
    .filter(Boolean)
    .join('\n');
}

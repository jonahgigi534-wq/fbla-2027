/**
 * Reads what is on the customer's screen, for the Pie Assistant.
 *
 * It reads the page as drawn, so the answer matches what the customer sees even when a
 * filter, a search, or a missing restaurant changed it. It takes labels, dish ids, and
 * messages the site wrote. For a box it takes only the label and whether it is filled in,
 * never what is typed there, and in the staff area it takes only the heading.
 */

import { blankScreen, withoutTyped } from '../domain/onScreen.js';
import { currentPath, matchPath } from '../app/router.js';
import { lastError } from './components/toast.js';

/** The names main.js draws screens under that the assistant calls something else. */
const PAGE_NAMES = {
  gate: 'locations',
  'menu-category': 'menu',
  'order-detail': 'order',
  'manager-queue': 'staff',
  'manager-inventory': 'staff',
  'manager-reports': 'staff',
};

/** How an Add button is keyed in itemCard.js, before the item's id. */
const ADD_KEY = 'add-';

/**
 * Reads the text of every match inside the page.
 *
 * @param {HTMLElement} page The main element.
 * @param {string} selector What to look for.
 * @returns {string[]} The texts, without the empty ones.
 */
function textsOf(page, selector) {
  return [...page.querySelectorAll(selector)]
    .map((node) => node.textContent.trim())
    .filter(Boolean);
}

/**
 * Whether the middle of an element is inside the window and below the header.
 *
 * @param {Element} node The element.
 * @returns {boolean} True when the customer can see it.
 */
function isInView(node) {
  const { top, height } = node.getBoundingClientRect();
  const headerEnd = document.querySelector('.app-header')?.getBoundingClientRect().bottom ?? 0;
  const middle = top + height / 2;
  return middle > Math.max(0, headerEnd) && middle < window.innerHeight;
}

/**
 * Reads the dish tiles.
 *
 * @param {HTMLElement} page The main element.
 * @returns {{itemIds: string[], inViewIds: string[]}} The item ids, in order.
 */
function readTiles(page) {
  const tiles = [...page.querySelectorAll('.item-card')].map((tile) => ({
    id: tile.querySelector('.item-card__add').dataset.focusKey.slice(ADD_KEY.length),
    isSeen: isInView(tile),
  }));
  return {
    itemIds: tiles.map(({ id }) => id),
    inViewIds: tiles.filter(({ isSeen }) => isSeen).map(({ id }) => id),
  };
}

/**
 * Reads the boxes on a form: the label, whether it is filled in, and its error.
 *
 * @param {HTMLElement} page The main element.
 * @returns {Array<{label: string, isFilled: boolean, error: string|null}>} The boxes.
 */
function readFields(page) {
  return [...page.querySelectorAll('.field')]
    .filter((field) => field.querySelector('.field__control'))
    .map((field) => {
      const error = field.querySelector('.field__error')?.textContent.trim();
      return {
        label: field.querySelector('.field__label, .visually-hidden')?.textContent.trim() ?? '',
        isFilled: field.querySelector('.field__control').value.trim() !== '',
        error: error ? withoutTyped(error) : null,
      };
    });
}

/**
 * Reads the colored messages on the page.
 *
 * @param {HTMLElement} page The main element.
 * @returns {Array<{text: string, isProblem: boolean}>} The messages.
 */
function readNotices(page) {
  return [...page.querySelectorAll('.banner')].map((node) => {
    const title = node.querySelector('.banner__title')?.textContent.trim() ?? '';
    const body = node.querySelector('.banner__title + div')?.textContent.trim() ?? '';
    return {
      text: `${title.replace(/\.$/, '')}. ${body}`,
      // A yellow banner is only a heads up, apart from a checkout with no times left.
      isProblem: node.matches('.banner--danger, .checkout-form .banner--warning'),
    };
  });
}

/**
 * Reads the pie the wheel on the home page points at, once it is in view.
 *
 * @param {HTMLElement} page The main element.
 * @returns {string|null} The pie's name.
 */
function readWheel(page) {
  const name = page.querySelector('.pie-wheel__name');
  return name && isInView(name) ? name.textContent.trim() : null;
}

/**
 * Works out which page is drawn.
 *
 * @param {HTMLElement} page The main element.
 * @returns {string} A key of data/screenGuide.js.
 */
function pageName(page) {
  const drawn = page.dataset.screen ?? 'home';
  if (page.querySelector('.menu-search')) {
    return 'search';
  }
  if (drawn === 'cart' && !page.querySelector('.cart-row')) {
    return 'empty-cart';
  }
  return PAGE_NAMES[drawn] ?? drawn;
}

/**
 * Reads the page as it is right now.
 *
 * @returns {object} What domain/onScreen.js blankScreen describes.
 */
export function readScreen() {
  const page = document.querySelector('#main');
  const name = pageName(page);
  const screen = {
    ...blankScreen(name),
    title: textsOf(page, 'h1, .empty-state__title')[0] ?? '',
  };
  if (name === 'staff') {
    return screen;
  }
  const error = lastError();
  return {
    ...screen,
    ...readTiles(page),
    filters: textsOf(page, '.menu-filters__toggle[aria-pressed="true"]'),
    sort: page.querySelector('#menu-sort')?.selectedOptions[0]?.textContent ?? null,
    restaurants: textsOf(page, '.restaurant-card__name'),
    featured: readWheel(page),
    offButtons: [...page.querySelectorAll('button:disabled')].map(
      (button) => button.getAttribute('aria-label') ?? button.textContent.trim()
    ),
    fields: readFields(page),
    notices: readNotices(page),
    recentError: error ? withoutTyped(error) : null,
    orderNumber: Number(matchPath(currentPath())?.params.orderNumber) || null,
    isAskingFirst: page.dataset.screen === 'gate',
  };
}

/**
 * The menu's search panel, opened from the magnifying glass at the start of the
 * category strip.
 *
 * Before anything is typed it offers a few suggested searches and every category,
 * grouped by part of the menu. Once something is typed it shows the matching items
 * instead, updating with each key. Only the part under the box is drawn again, so
 * the box keeps its caret.
 */

import { el, emptyState, render } from '../dom.js';
import { SECTIONS } from '../../data/menu.js';
import { itemCard } from './itemCard.js';
import { searchIcon } from './menuBar.js';

/** Searches offered before anything is typed. Each one finds several items. */
export const SUGGESTED_SEARCHES = [
  'Pecan',
  'Key lime',
  'Cheesecake',
  'Omelette',
  'Pancakes',
  'Burger',
];

/**
 * Builds the suggestions and the list of categories shown under an empty box.
 *
 * @param {Function} onSuggest Called with a suggested search when one is pressed.
 * @param {Function} onClose Called when a category is picked, so the panel closes.
 * @returns {HTMLElement[]} The two blocks.
 */
function startingPoints(onSuggest, onClose) {
  return [
    el('h2', { class: 'menu-search__heading', text: 'Suggested searches' }),
    el(
      'div',
      { class: 'menu-search__suggestions' },
      SUGGESTED_SEARCHES.map((term) =>
        el(
          'button',
          { class: 'menu-search__suggestion', type: 'button', onClick: () => onSuggest(term) },
          term
        )
      )
    ),
    el('h2', { class: 'menu-search__heading', text: 'Menu categories' }),
    el(
      'div',
      { class: 'menu-search__categories' },
      SECTIONS.map((section) =>
        el('div', { class: 'menu-search__group' }, [
          el('h3', { class: 'menu-search__group-name', text: section.name }),
          el(
            'ul',
            {},
            section.categories.map((category) =>
              el('li', {}, [
                el('a', {
                  class: 'menu-search__category',
                  href: `#/menu/${category.id}`,
                  text: category.name,
                  onClick: onClose,
                }),
              ])
            )
          ),
        ])
      )
    ),
  ];
}

/**
 * Builds what a search found.
 *
 * @param {string} query What was typed.
 * @param {object[]} results The matching items.
 * @param {Function} onOpenItem Called with an item when its tile is pressed.
 * @returns {HTMLElement[]} The count line and the grid, or a note that nothing matched.
 */
function searchResults(query, results, onOpenItem) {
  if (results.length === 0) {
    return [
      emptyState({
        icon: '\u{1F50E}',
        title: `Nothing on the menu matches "${query.trim()}"`,
        body: 'Try a shorter word, like pie or eggs. Clearing the box brings back every category.',
      }),
    ];
  }
  const noun = results.length === 1 ? 'item' : 'items';
  return [
    el('p', {
      class: 'menu-search__count',
      text: `${results.length} ${noun} matching "${query.trim()}"`,
    }),
    el(
      'div',
      { class: 'menu-grid' },
      results.map((item) => itemCard(item, onOpenItem))
    ),
  ];
}

/**
 * Builds the panel.
 *
 * @param {object} options What the panel shows and does.
 * @param {string} options.query The search kept from last time, if any.
 * @param {Function} options.onQuery Called with the text each time it changes.
 * @param {Function} options.resultsFor Returns the items matching some text.
 * @param {Function} options.onOpenItem Called with an item when its tile is pressed.
 * @param {Function} options.onClose Called to close the panel.
 * @param {boolean} [options.isFocused] Put the caret in the box, which is wanted when the
 *   panel opens but not when the screen is only drawn again after an item is added.
 * @returns {HTMLElement} The panel.
 */
export function menuSearch({ query, onQuery, resultsFor, onOpenItem, onClose, isFocused }) {
  const body = el('div', { class: 'menu-search__body', 'aria-live': 'polite' });
  const input = el('input', {
    class: 'menu-search__input',
    id: 'menu-search',
    type: 'search',
    placeholder: 'Search the menu',
    autocomplete: 'off',
    value: query,
  });

  /**
   * Draws what goes under the box for the text in it now.
   *
   * @returns {void}
   */
  function drawBody() {
    const text = input.value;
    onQuery(text);
    render(
      body,
      text.trim() === ''
        ? startingPoints(suggest, onClose)
        : searchResults(text, resultsFor(text), onOpenItem)
    );
  }

  /**
   * Puts a suggested search in the box and runs it.
   *
   * @param {string} term The suggestion.
   * @returns {void}
   */
  function suggest(term) {
    input.value = term;
    input.focus();
    drawBody();
  }

  input.addEventListener('input', drawBody);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  });
  drawBody();
  if (isFocused) {
    window.requestAnimationFrame(() => input.focus({ preventScroll: true }));
  }

  return el('section', { class: 'menu-search', 'aria-label': 'Search the menu' }, [
    el('div', { class: 'menu-search__bar' }, [
      el('label', { class: 'menu-search__field', for: 'menu-search' }, [
        searchIcon('menu-search__icon'),
        el('span', { class: 'visually-hidden', text: 'Search the menu' }),
        input,
      ]),
      el('button', { class: 'menu-search__close', type: 'button', onClick: onClose }, 'Close'),
    ]),
    body,
  ]);
}

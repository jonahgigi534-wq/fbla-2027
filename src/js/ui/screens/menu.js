/**
 * The menu screen: the category strip, then one part of the menu at a time, or the
 * search panel when the magnifying glass is pressed.
 *
 * Each category has its own address, /menu/burgers for example, so the strip is made
 * of plain links and Back works the way it should. /menu on its own opens on the
 * house favorites, and a whole section such as /menu/bakery shows each of its
 * categories under its own heading.
 *
 * The diet filters, the Available now switch, and the sort order sit in one row
 * above the items and carry over from one category to the next.
 */

import { el, emptyState, render } from '../dom.js';
import { itemCard } from '../components/itemCard.js';
import { FAVORITES_ID, menuBar } from '../components/menuBar.js';
import { menuSearch } from '../components/menuSearch.js';
import { ALL_ITEMS, SECTIONS, findCategory } from '../../data/menu.js';
import { DIETARY_TAGS } from '../../data/dietaryRules.js';
import { SORT_OPTIONS, queryMenu } from '../../domain/search.js';
import { withLiveStock } from '../../domain/inventory.js';
import { getState } from '../../app/store.js';
import { navigate } from '../../app/router.js';

/**
 * What the customer has asked for, kept between redraws and between visits.
 */
const view = {
  query: '',
  isSearchOpen: false,
  shouldFocusSearch: false,
  routeKey: null,
  dietaryTags: [],
  inStockOnly: false,
  sortId: 'relevance',
};

/** Draws the screen again in place after a control changes. */
let rerender = () => {};

/**
 * Works out what a menu address shows: its title, the strip entry to underline, and
 * the groups of items under it.
 *
 * @param {string} [menuId] A section or category id from the address, or nothing.
 * @returns {{activeId: string|null, title: string, lede: string, groups: Array<{id: string,
 *   name: string|null, items: object[]}>}|null} The page, or null for an unknown id.
 */
export function menuPageFor(menuId) {
  if (!menuId) {
    return {
      activeId: FAVORITES_ID,
      title: 'House favorites',
      lede: 'The plates and pies people order most. Every other part of the menu is in the strip above.',
      groups: [{ id: FAVORITES_ID, name: null, items: ALL_ITEMS.filter((item) => item.isPopular) }],
    };
  }
  const section = SECTIONS.find((candidate) => candidate.id === menuId);
  if (section) {
    return {
      activeId: null,
      title: section.name,
      lede: section.blurb,
      groups: section.categories.map((category) => ({
        id: category.id,
        name: category.name,
        items: category.items,
      })),
    };
  }
  const category = findCategory(menuId);
  if (!category) {
    return null;
  }
  const parent = SECTIONS.find((candidate) => candidate.id === category.sectionId);
  return {
    activeId: category.id,
    title: category.name,
    lede: parent ? `Part of the ${parent.name.toLowerCase()} menu.` : '',
    groups: [{ id: category.id, name: null, items: category.items }],
  };
}

/**
 * Applies the live stock, the filters, and the sort order to some items.
 *
 * @param {object[]} items Catalog items.
 * @param {string} [query] Search text, or nothing to keep every item.
 * @returns {object[]} The items to show, in order.
 */
function shownItems(items, query = '') {
  return queryMenu(withLiveStock(items, getState().stockOverrides), {
    query,
    sortId: view.sortId,
    filters: { dietaryTags: view.dietaryTags, inStockOnly: view.inStockOnly },
  });
}

/**
 * Opens an item's own page.
 *
 * @param {object} item The item.
 * @returns {void}
 */
function openItem(item) {
  navigate(`/item/${item.id}`);
}

/**
 * Builds one filter button.
 *
 * @param {string} label What it says.
 * @param {boolean} isOn Whether it is switched on.
 * @param {Function} onToggle Called when it is pressed.
 * @returns {HTMLElement} The button.
 */
function filterButton(label, isOn, onToggle) {
  return el(
    'button',
    {
      class: 'menu-filters__toggle',
      type: 'button',
      'aria-pressed': String(isOn),
      onClick: () => {
        onToggle();
        rerender();
      },
    },
    label
  );
}

/**
 * Builds the row of diet filters, the Available now switch, and the sort order.
 *
 * @returns {HTMLElement} The row.
 */
function filterRow() {
  return el('div', { class: 'menu-filters' }, [
    el('div', { class: 'menu-filters__toggles', role: 'group', 'aria-label': 'Filters' }, [
      ...DIETARY_TAGS.map((tag) =>
        filterButton(tag.label, view.dietaryTags.includes(tag.id), () => {
          view.dietaryTags = view.dietaryTags.includes(tag.id)
            ? view.dietaryTags.filter((id) => id !== tag.id)
            : [...view.dietaryTags, tag.id];
        })
      ),
      filterButton('Available now', view.inStockOnly, () => {
        view.inStockOnly = !view.inStockOnly;
      }),
    ]),
    el('label', { class: 'menu-filters__sort', for: 'menu-sort' }, [
      el('span', { text: 'Sort by' }),
      el(
        'select',
        {
          id: 'menu-sort',
          onChange: (event) => {
            view.sortId = event.target.value;
            rerender();
          },
        },
        SORT_OPTIONS.map((option) =>
          el('option', { value: option.id, selected: option.id === view.sortId }, option.label)
        )
      ),
    ]),
  ]);
}

/**
 * Switches off every filter.
 *
 * @returns {void}
 */
function clearFilters() {
  view.dietaryTags = [];
  view.inStockOnly = false;
  rerender();
}

/**
 * Builds the items for one page: a grid per group, each under its own heading when
 * there is more than one.
 *
 * @param {object} page A page from menuPageFor.
 * @returns {HTMLElement[]} The count line and the grids, or a note that nothing matched.
 */
function pageItems(page) {
  const groups = page.groups
    .map((group) => ({ ...group, items: shownItems(group.items) }))
    .filter((group) => group.items.length > 0);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  if (total === 0) {
    return [
      emptyState({
        icon: '\u{1F967}',
        title: `Nothing in ${page.title} matches those filters`,
        body: 'Switching the filters off brings every item back.',
        action: { label: 'Clear the filters', onClick: clearFilters },
      }),
    ];
  }
  return [
    el('p', {
      class: 'menu-page__count',
      role: 'status',
      text: `${total} ${total === 1 ? 'item' : 'items'}`,
    }),
    ...groups.flatMap((group) => [
      group.name ? el('h2', { class: 'menu-page__group', text: group.name }) : null,
      el(
        'div',
        { class: 'menu-grid' },
        group.items.map((item) => itemCard(item, openItem))
      ),
    ]),
  ];
}

/**
 * Builds the search panel, wired to this screen's state.
 *
 * @returns {HTMLElement} The panel.
 */
function searchPanel() {
  const isFocused = view.shouldFocusSearch;
  view.shouldFocusSearch = false;
  return menuSearch({
    query: view.query,
    isFocused,
    onQuery: (text) => {
      view.query = text;
    },
    resultsFor: (text) => shownItems(ALL_ITEMS, text),
    onOpenItem: openItem,
    onClose: () => {
      view.isSearchOpen = false;
      rerender();
      document.querySelector('.menu-bar__search')?.focus({ preventScroll: true });
    },
  });
}

/**
 * Builds the note shown for an address that names no part of the menu.
 *
 * @returns {HTMLElement} The empty state.
 */
function unknownPage() {
  // The same answer an unknown item gets, rather than quietly showing something else
  // and leaving the customer to wonder where the category went.
  return emptyState({
    icon: '\u{1F50E}',
    title: 'We could not find that part of the menu',
    body: 'It may have been renamed. Every category is in the strip above.',
    action: { label: 'Back to the menu', onClick: () => navigate('/menu') },
  });
}

/**
 * Renders the menu screen.
 *
 * @param {HTMLElement} container The main element to render into.
 * @param {object} [params] Route parameters.
 * @param {string} [params.categoryId] A section or category id from the address.
 * @returns {void}
 */
export function renderMenu(container, params = {}) {
  // Going to another part of the menu closes the search. Drawing the same part again,
  // which happens after every item added, leaves it as it was.
  const routeKey = params.categoryId ?? '';
  if (routeKey !== view.routeKey) {
    view.isSearchOpen = false;
    view.routeKey = routeKey;
  }
  const page = menuPageFor(params.categoryId);

  /**
   * Draws the strip and whatever goes under it.
   *
   * @returns {void}
   */
  function draw() {
    const head = page
      ? [
          el('h1', { class: 'menu-page__title', text: page.title }),
          page.lede ? el('p', { class: 'menu-page__lede', text: page.lede }) : null,
          filterRow(),
          ...pageItems(page),
        ]
      : [unknownPage()];
    render(container, [
      el('div', { class: 'menu-screen' }, [
        menuBar({
          activeId: page ? page.activeId : null,
          isSearchOpen: view.isSearchOpen,
          onSearch: () => {
            view.isSearchOpen = !view.isSearchOpen;
            view.shouldFocusSearch = view.isSearchOpen;
            rerender();
          },
        }),
        el(
          'div',
          { class: 'menu-page' },
          view.isSearchOpen
            ? [el('h1', { class: 'visually-hidden', text: 'Search the menu' }), searchPanel()]
            : head
        ),
      ]),
    ]);
  }

  rerender = draw;
  draw();
}

/**
 * The strip across the top of the menu: a search button, then every category in
 * menu order, with the one being shown underlined.
 *
 * There are more categories than fit across a screen, so the strip scrolls sideways
 * and has arrow buttons at each end for anyone without a trackpad. The current one
 * is scrolled into view each time it is drawn.
 */

import { el } from '../dom.js';
import { SECTIONS } from '../../data/menu.js';

/** The SVG namespace, for the magnifying glass. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** How far one press of an arrow moves the strip, as a share of its width. */
const ARROW_SCROLL_SHARE = 0.7;

/** The id of the page the menu opens on, which holds the restaurant's best sellers. */
export const FAVORITES_ID = 'favorites';

/**
 * Every entry on the strip, in order: the favorites first, then each category.
 *
 * @returns {Array<{id: string, name: string, href: string}>} The entries.
 */
export function barEntries() {
  return [
    { id: FAVORITES_ID, name: 'House favorites', href: '#/menu' },
    ...SECTIONS.flatMap((section) =>
      section.categories.map((category) => ({
        id: category.id,
        name: category.name,
        href: `#/menu/${category.id}`,
      }))
    ),
  ];
}

/**
 * Draws a magnifying glass.
 *
 * @param {string} className The class to give the icon.
 * @returns {SVGSVGElement} The icon.
 */
export function searchIcon(className) {
  const icon = document.createElementNS(SVG_NS, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('class', className);
  icon.setAttribute('aria-hidden', 'true');
  for (const d of ['M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z', 'M15.5 15.5 20 20']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    icon.append(path);
  }
  return icon;
}

/**
 * Builds one arrow at the end of the strip.
 *
 * @param {HTMLElement} track The scrolling list.
 * @param {number} direction -1 for left, 1 for right.
 * @returns {HTMLElement} The button.
 */
function arrowButton(track, direction) {
  return el(
    'button',
    {
      class: `menu-bar__arrow menu-bar__arrow--${direction < 0 ? 'back' : 'forward'}`,
      type: 'button',
      'aria-label': direction < 0 ? 'Earlier categories' : 'More categories',
      onClick: () =>
        track.scrollBy({
          left: direction * track.clientWidth * ARROW_SCROLL_SHARE,
          behavior: 'smooth',
        }),
    },
    direction < 0 ? '←' : '→'
  );
}

/**
 * Shows or hides each arrow depending on whether there is anything further that way.
 *
 * @param {HTMLElement} bar The whole strip.
 * @param {HTMLElement} track The scrolling list.
 * @returns {void}
 */
function updateArrows(bar, track) {
  const isAtStart = track.scrollLeft <= 1;
  const isAtEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
  bar.classList.toggle('menu-bar--at-start', isAtStart);
  bar.classList.toggle('menu-bar--at-end', isAtEnd);
}

/**
 * Scrolls the strip, and only the strip, so the current entry sits in the middle.
 *
 * @param {HTMLElement} track The scrolling list.
 * @returns {void}
 */
function centreCurrent(track) {
  const current = track.querySelector('[aria-current="page"]');
  if (current) {
    // Measured on screen, because each link sits in a positioned list item and its
    // offsetLeft would only ever be 0.
    const trackBox = track.getBoundingClientRect();
    const linkBox = current.getBoundingClientRect();
    track.scrollLeft += linkBox.left - trackBox.left - (trackBox.width - linkBox.width) / 2;
  }
}

/**
 * Builds the strip.
 *
 * @param {object} options What it shows.
 * @param {string|null} options.activeId The entry being shown, or null for none.
 * @param {boolean} options.isSearchOpen Whether the search panel is showing.
 * @param {Function} options.onSearch Called when the search button is pressed.
 * @returns {HTMLElement} The strip.
 */
export function menuBar({ activeId, isSearchOpen, onSearch }) {
  const track = el(
    'ul',
    { class: 'menu-bar__track' },
    barEntries().map((entry) =>
      el('li', {}, [
        el('a', {
          class: 'menu-bar__link',
          href: entry.href,
          text: entry.name,
          'aria-current': !isSearchOpen && entry.id === activeId ? 'page' : null,
        }),
      ])
    )
  );
  const bar = el('nav', { class: 'menu-bar', 'aria-label': 'Menu categories' }, [
    el('div', { class: 'menu-bar__inner' }, [
      el(
        'button',
        {
          class: 'menu-bar__search',
          type: 'button',
          'aria-label': 'Search the menu',
          'aria-pressed': String(isSearchOpen),
          onClick: onSearch,
        },
        [searchIcon('menu-bar__search-icon')]
      ),
      arrowButton(track, -1),
      track,
      arrowButton(track, 1),
    ]),
  ]);
  track.addEventListener('scroll', () => updateArrows(bar, track), { passive: true });
  window.requestAnimationFrame(() => {
    centreCurrent(track);
    updateArrows(bar, track);
  });
  return bar;
}

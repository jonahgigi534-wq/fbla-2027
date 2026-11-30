/**
 * The Menu highlights grid on the home screen: big photo tiles, each opening the menu
 * at one part of it.
 *
 * Each tile is a single link, so the whole photo can be clicked and a screen reader
 * hears one name for it. The Order now pill inside is part of that link, there to
 * show it can be clicked rather than to be a second control.
 */

import { el } from '../dom.js';
import { MENU_HIGHLIGHTS } from '../../data/menuHighlights.js';

/**
 * Builds one tile.
 *
 * @param {{title: string, menuId: string, photo: string}} highlight The tile's content.
 * @returns {HTMLElement} The tile.
 */
function highlightTile(highlight) {
  return el('a', { class: 'menu-highlight', href: `#/menu/${highlight.menuId}` }, [
    el('img', { class: 'menu-highlight__photo', src: highlight.photo, alt: '', loading: 'lazy' }),
    el('span', { class: 'menu-highlight__label' }, [
      el('span', { class: 'menu-highlight__title', text: highlight.title }),
      el('span', { class: 'menu-highlight__pill', text: 'Order now' }),
    ]),
  ]);
}

/**
 * Builds the section.
 *
 * @returns {HTMLElement} The section, with its heading and grid.
 */
export function menuHighlights() {
  return el(
    'section',
    { class: 'section menu-highlights', 'aria-labelledby': 'highlights-title' },
    [
      el('h2', {
        class: 'menu-highlights__title',
        id: 'highlights-title',
        text: 'Menu highlights',
      }),
      el('div', { class: 'menu-highlights__grid' }, MENU_HIGHLIGHTS.map(highlightTile)),
    ]
  );
}

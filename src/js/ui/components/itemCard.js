/**
 * The tile one menu item is shown as: the photo, the name, the price with a short
 * note beside it, and an Add button.
 *
 * Used by the menu grid, the search results, the suggestions under an item, and the
 * assistant's answers, so an item looks and behaves the same everywhere a customer
 * meets it.
 *
 * The name is the button that opens the item, stretched over the whole tile so the
 * photo opens it too. Add sits on top of that and puts one straight in the order,
 * which is what most people want from a grid. The item page is still there for a
 * note or a bigger quantity.
 */

import { el } from '../dom.js';
import { formatUSD } from '../../domain/money.js';
import { LOW_STOCK_THRESHOLD } from '../../domain/inventory.js';
import { addItemToCart } from '../../app/actions.js';
import { foodPlaceholder } from './foodPlaceholder.js';
import { showResult } from './toast.js';

/** Most notes shown beside the price, so the line stays on one row. */
const MAX_NOTES = 2;

/**
 * The short notes shown beside the price: stock first, then notice, then diet.
 *
 * @param {object} item A finished catalog item from data/menu.js.
 * @returns {Array<{text: string, tone: string}>} At most two notes.
 */
export function cardNotes(item) {
  const notes = [];
  if (item.stock === 0) {
    notes.push({ text: 'Sold out', tone: 'danger' });
  } else if (item.stock <= LOW_STOCK_THRESHOLD) {
    notes.push({ text: `Only ${item.stock} left`, tone: 'warning' });
  }
  if (item.leadTimeHours > 0) {
    notes.push({ text: `${item.leadTimeHours}h notice`, tone: 'plain' });
  }
  for (const tag of item.dietaryTags) {
    const text = tag.replace('-', ' ');
    notes.push({ text: text.charAt(0).toUpperCase() + text.slice(1), tone: 'plain' });
  }
  return notes.slice(0, MAX_NOTES);
}

/**
 * Builds the Add button.
 *
 * @param {object} item The item it adds.
 * @returns {HTMLElement} The button.
 */
function addButton(item) {
  const isSoldOut = item.stock === 0;
  return el(
    'button',
    {
      class: 'item-card__add',
      type: 'button',
      disabled: isSoldOut,
      'aria-label': isSoldOut ? `${item.name} is sold out` : `Add one ${item.name} to your order`,
      // Lets main.js put focus back here after the order changes and the screen is
      // drawn again, so a keyboard user can keep adding from the same spot.
      'data-focus-key': `add-${item.id}`,
      onClick: () => showResult(addItemToCart(item, 1)),
    },
    isSoldOut ? 'Sold out' : 'Add'
  );
}

/**
 * Builds one menu item tile.
 *
 * @param {object} item A finished catalog item from data/menu.js.
 * @param {Function} onOpen Called with the item when the tile is activated.
 * @returns {HTMLElement} The tile.
 */
export function itemCard(item, onOpen) {
  const isSoldOut = item.stock === 0;
  // Every tile gets a picture area so the grid keeps one rhythm. An item with no
  // photograph gets a drawn tile rather than an empty box.
  const media = el('div', { class: 'item-card__media' }, [
    item.photo
      ? el('img', { src: item.photo.src, alt: '', loading: 'lazy' })
      : foodPlaceholder(item.name),
  ]);

  return el('article', { class: `item-card${isSoldOut ? ' item-card--sold-out' : ''}` }, [
    media,
    el('div', { class: 'item-card__body' }, [
      el('h3', { class: 'item-card__name' }, [
        el(
          'button',
          {
            class: 'item-card__open',
            type: 'button',
            onClick: () => onOpen(item),
          },
          item.name
        ),
      ]),
      el('p', { class: 'item-card__meta' }, [
        el('span', { class: 'price', text: formatUSD(item.priceCents) }),
        ...cardNotes(item).map((note) =>
          el('span', { class: `item-card__note item-card__note--${note.tone}`, text: note.text })
        ),
      ]),
      addButton(item),
    ]),
  ]);
}

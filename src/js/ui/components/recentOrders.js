/**
 * The customer's past orders, listed at the bottom of the cart.
 *
 * The cart shows this whether or not anything is in it, so someone who has only come
 * to check on an order finds it in the same place every time.
 */

import { el } from '../dom.js';
import { getState } from '../../app/store.js';
import { navigate } from '../../app/router.js';
import { findLocation } from '../../data/locations.js';
import { CANCELED, customerOrders } from '../../domain/orders.js';
import { formatUSD } from '../../domain/money.js';

/** How many orders to list before the customer asks for the rest. */
const SHOWN_AT_FIRST = 3;

/** Badge color for each status. */
const STATUS_TONE = {
  Received: 'info',
  Baking: 'warning',
  Ready: 'success',
  Complete: '',
  [CANCELED]: 'danger',
};

/** Whether the whole list is open, kept here so changing the cart does not close it. */
const view = { isShowingAll: false };

/**
 * Builds one row in the order list.
 *
 * @param {object} order An order.
 * @returns {HTMLElement} The row, which opens the order.
 */
function orderRow(order) {
  const location = findLocation(order.locationId);
  const tone = STATUS_TONE[order.status] ?? '';
  return el(
    'button',
    {
      class: 'card card--interactive order-row',
      type: 'button',
      onClick: () => navigate(`/order/${order.orderNumber}`),
    },
    [
      el('div', { class: 'card__body order-row__body' }, [
        el('div', {}, [
          el('p', { class: 'order-row__number', text: `Order ${order.orderNumber}` }),
          el('p', { class: 'muted', text: `${location.name}, ${order.slotLabel}` }),
          el('p', {
            class: 'muted',
            text: order.lines.map((line) => `${line.quantity} x ${line.name}`).join(', '),
          }),
        ]),
        el('div', { class: 'order-row__right' }, [
          el('span', { class: `badge ${tone ? `badge--${tone}` : ''}`, text: order.status }),
          el('p', { class: 'price', text: formatUSD(order.totals.total) }),
        ]),
      ]),
    ]
  );
}

/**
 * Builds the button that opens and closes the rest of the list.
 *
 * @param {HTMLElement} list The element holding the rows.
 * @param {object[]} orders Every order of this customer's, newest first.
 * @returns {HTMLElement} The button.
 */
function showAllButton(list, orders) {
  const button = el('button', { class: 'button button--secondary', type: 'button' });

  /**
   * Draws the rows and the button's words for the current choice.
   *
   * @returns {void}
   */
  function draw() {
    const shown = view.isShowingAll ? orders : orders.slice(0, SHOWN_AT_FIRST);
    list.replaceChildren(...shown.map(orderRow));
    button.textContent = view.isShowingAll ? 'Show fewer' : `Show all ${orders.length} orders`;
    button.setAttribute('aria-expanded', String(view.isShowingAll));
  }

  button.addEventListener('click', () => {
    view.isShowingAll = !view.isShowingAll;
    draw();
  });
  button.hidden = orders.length <= SHOWN_AT_FIRST;
  draw();
  return button;
}

/**
 * Builds the recent orders section.
 *
 * @returns {HTMLElement|null} The section, or null when there are no orders yet.
 */
export function recentOrders() {
  const orders = customerOrders(getState().orders);
  if (orders.length === 0) {
    return null;
  }
  const list = el('div', { class: 'stack' });
  return el('section', { class: 'section', 'aria-labelledby': 'recent-orders-title' }, [
    el('div', { class: 'section__head' }, [
      el('h2', { id: 'recent-orders-title', text: 'Recent orders' }),
      el('p', {
        class: 'section__lede',
        text: 'Open one to follow it, change it, print the receipt, or order it again. The older ones are sample history.',
      }),
    ]),
    list,
    el('div', { class: 'recent-orders__actions' }, [
      showAllButton(list, orders),
      el(
        'button',
        {
          class: 'button button--secondary',
          type: 'button',
          onClick: () => navigate('/spending'),
        },
        'See your spending'
      ),
    ]),
  ]);
}

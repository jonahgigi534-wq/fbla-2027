/**
 * The live order queue: what the kitchen is working on, newest first.
 *
 * Generated past orders are hidden, so the queue shows only live ones.
 */

import { el, emptyState, render } from '../../dom.js';
import { showResult } from '../../components/toast.js';
import { managerTabs, withManagerAccess } from './shell.js';
import { getState, orderTypeLabel } from '../../../app/store.js';
import { advanceOrder, cancelOrder } from '../../../app/orderActions.js';
import { navigate } from '../../../app/router.js';
import { findLocation } from '../../../data/locations.js';
import { canCancel, nextStatus } from '../../../domain/orders.js';
import { formatUSD } from '../../../domain/money.js';
import { statusBadge } from '../../components/statusBadge.js';

/**
 * Cancels an order once the staff member confirms it, since a cancel cannot be undone.
 *
 * @param {number} orderNumber The order to cancel.
 * @returns {void}
 */
function confirmCancel(orderNumber) {
  if (window.confirm(`Cancel order ${orderNumber}? This cannot be undone.`)) {
    showResult(cancelOrder(orderNumber));
  }
}

/**
 * Builds one ticket in the queue.
 *
 * @param {object} order The order.
 * @returns {HTMLElement} The ticket.
 */
function ticket(order) {
  const location = findLocation(order.locationId);
  const next = nextStatus(order.status);
  const placed = new Date(order.placedAt);

  return el('article', { class: 'ticket card' }, [
    el('div', { class: 'card__body' }, [
      el('div', { class: 'ticket__head' }, [
        el('div', {}, [
          el('h3', { text: `Order ${order.orderNumber}` }),
          el('p', {
            class: 'muted',
            text: `${location.name} · ${orderTypeLabel(order.orderTypeId)} · ${order.slotLabel}`,
          }),
          el('p', {
            class: 'muted',
            text: `Placed ${placed.toLocaleTimeString()} for ${order.customer.name}`,
          }),
        ]),
        el('div', { class: 'ticket__right' }, [
          statusBadge(order.status),
          el('p', { class: 'price', text: formatUSD(order.totals.total) }),
        ]),
      ]),
      el(
        'ul',
        { class: 'ticket__lines' },
        order.lines.map((line) =>
          el('li', {}, [
            el('span', { text: `${line.quantity} x ${line.name}` }),
            line.note ? el('em', { class: 'receipt__note', text: ` (${line.note})` }) : null,
          ])
        )
      ),
      el('div', { class: 'ticket__actions' }, [
        next
          ? el(
              'button',
              {
                class: 'button button--small',
                type: 'button',
                onClick: () => showResult(advanceOrder(order.orderNumber)),
              },
              `Move to ${next}`
            )
          : null,
        canCancel(order)
          ? el(
              'button',
              {
                class: 'button button--secondary button--small',
                type: 'button',
                onClick: () => confirmCancel(order.orderNumber),
              },
              'Cancel'
            )
          : null,
        el(
          'button',
          {
            class: 'button button--quiet button--small',
            type: 'button',
            onClick: () => navigate(`/order/${order.orderNumber}`),
          },
          'View receipt'
        ),
      ]),
    ]),
  ]);
}

/**
 * Renders the order queue.
 *
 * @param {HTMLElement} container The main element to render into.
 * @returns {void}
 */
export function renderManagerQueue(container) {
  withManagerAccess(container, '/manager/queue', () => {
    const live = getState().orders.filter((order) => !order.isSeeded);

    render(container, [
      managerTabs('/manager/queue'),
      el('div', { class: 'page-head' }, [
        el('h1', { text: 'Order queue' }),
        el('p', {
          class: 'page-head__lede',
          text: 'Orders placed on this device. Ninety days of past orders are in Reports.',
        }),
      ]),
      live.length === 0
        ? emptyState({
            title: 'Nothing in the queue',
            body: 'Orders placed on the customer side show up here the moment they are submitted.',
            action: { label: 'Go and place one', onClick: () => navigate('/menu') },
          })
        : el('div', { class: 'stack' }, live.map(ticket)),
    ]);
  });
}

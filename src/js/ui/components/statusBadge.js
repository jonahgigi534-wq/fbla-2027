/**
 * The colored label that shows where an order is, used by the order list and the queue.
 */

import { el } from '../dom.js';
import { CANCELED } from '../../domain/orders.js';

/** Badge color for each status. A finished order gets the plain badge. */
const STATUS_TONE = {
  Received: 'info',
  Baking: 'warning',
  Ready: 'success',
  [CANCELED]: 'danger',
};

/**
 * Builds the badge for an order's status.
 *
 * @param {string} status One of the statuses in domain/orders.js.
 * @returns {HTMLElement} The badge.
 */
export function statusBadge(status) {
  const tone = STATUS_TONE[status];
  return el('span', { class: tone ? `badge badge--${tone}` : 'badge', text: status });
}

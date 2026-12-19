/**
 * The life of an order after it is placed.
 *
 * Kept in one place so the customer view, the staff queue, and the reports agree on
 * what state an order is in.
 */

/** The stages an order passes through, in order. */
export const ORDER_STATUSES = Object.freeze(['Received', 'Baking', 'Ready', 'Complete']);

/** An order the customer or the restaurant called off. */
export const CANCELED = 'Canceled';

/**
 * Picks out the orders that belong to this customer.
 *
 * The saved list also holds ninety days of generated history for the reports. Only
 * the orders placed here, plus the slice marked as this customer's, are theirs.
 *
 * @param {object[]} orders Every saved order, newest first.
 * @returns {object[]} This customer's orders, in the same order.
 */
export function customerOrders(orders) {
  return orders.filter((order) => !order.isSeeded || order.isDemoCustomer);
}

/**
 * Finds the next stage after the current one.
 *
 * @param {string} status The current status.
 * @returns {string|null} The next status, or null when there is nowhere further to go.
 */
export function nextStatus(status) {
  const index = ORDER_STATUSES.indexOf(status);
  if (index === -1 || index === ORDER_STATUSES.length - 1) {
    return null;
  }
  return ORDER_STATUSES[index + 1];
}

/**
 * Reports whether an order can still be canceled.
 *
 * Only while it is Received. Once the kitchen starts, the food exists.
 *
 * @param {object} order An order.
 * @returns {boolean} True when canceling is still allowed.
 */
export function canCancel(order) {
  return order.status === ORDER_STATUSES[0];
}

/**
 * Reports whether an order can still be changed.
 *
 * @param {object} order An order.
 * @returns {boolean} True when the lines can still be edited.
 */
export function canModify(order) {
  return order.status === ORDER_STATUSES[0];
}

/** What a finished order says, by how it reached the customer. */
const FINISHED_MESSAGES = {
  pickup: 'Picked up. Thanks for ordering.',
  delivery: 'Delivered. Thanks for ordering.',
  'dine-in': 'Served. Thanks for coming in.',
};

/**
 * Describes what is happening to an order, for the tracker on the order screen.
 *
 * @param {object} order An order.
 * @returns {string} A sentence a customer can read.
 */
export function describeOrderStatus(order) {
  const isDelivery = order.orderTypeId === 'delivery';
  const messages = {
    Received: 'We have your order and the kitchen is about to start.',
    Baking: 'Your order is being made right now.',
    Ready: isDelivery ? 'Packed and waiting for the driver.' : 'Ready and waiting at the counter.',
    Complete: FINISHED_MESSAGES[order.orderTypeId] ?? 'Finished. Thanks for ordering.',
    [CANCELED]: 'This order was canceled and nothing was charged.',
  };
  return messages[order.status] ?? 'Status unknown.';
}

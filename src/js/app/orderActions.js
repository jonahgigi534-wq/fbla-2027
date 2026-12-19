/**
 * Turning a cart into an order, and what happens to it afterwards.
 *
 * Placing an order records it, takes the stock, empties the cart, and moves the order
 * number on in one update, so no screen sees it half done.
 */

import { getState, update } from './store.js';
import { ORDER_STATUSES, CANCELED, canCancel, canModify, nextStatus } from '../domain/orders.js';
import { checkAvailability, stockFor } from '../domain/inventory.js';
import { addToCart } from '../domain/cart.js';
import { findItem } from '../data/menu.js';
import { DELIVERY_MINIMUM_CENTS, calculateOrderTotals } from '../domain/pricing.js';
import { checkDeliveryMinimum } from '../domain/orderRules.js';
import { formatUSD } from '../domain/money.js';
import { countOf } from '../domain/words.js';
import { findPromo } from '../data/promos.js';

/**
 * Places the order currently in the cart.
 *
 * @param {object} details What checkout collected.
 * @param {object} details.customer Name, phone, email, and delivery address if any.
 * @param {string} details.cardLastFour The last four digits, which is all that is kept.
 * @param {object} details.slot The chosen time slot.
 * @param {object} details.totals The price breakdown from calculateOrderTotals.
 * @returns {object} The order that was created.
 */
export function placeOrder({ customer, cardLastFour, slot, totals }) {
  const state = getState();

  const order = {
    orderNumber: state.nextOrderNumber,
    placedAt: new Date().toISOString(),
    locationId: state.locationId,
    orderTypeId: state.orderTypeId,
    status: ORDER_STATUSES[0],
    lines: state.cart.map((line) => ({ ...line })),
    customer,
    cardLastFour,
    slotKey: slot.key,
    slotLabel: slot.label,
    promoCode: state.promoCode,
    totals,
  };

  // Take the sold stock off the shelf so the next customer sees what is really left.
  const stockOverrides = { ...state.stockOverrides };
  for (const line of state.cart) {
    const item = findItem(line.itemId);
    if (item) {
      stockOverrides[line.itemId] = Math.max(stockFor(item, stockOverrides) - line.quantity, 0);
    }
  }

  update((current) => ({
    orders: [order, ...current.orders],
    stockOverrides,
    cart: [],
    promoCode: null,
    budgetCapCents: null,
    nextOrderNumber: current.nextOrderNumber + 1,
  }));

  return order;
}

/**
 * Cancels an order and puts its stock back on the shelf.
 *
 * The stock goes back on the shelf, since food that was never made should not show as
 * sold.
 *
 * @param {number} orderNumber The order to cancel.
 * @returns {{ok: boolean, message: string}} Whether it was canceled, and why not.
 */
export function cancelOrder(orderNumber) {
  const state = getState();
  const order = state.orders.find((candidate) => candidate.orderNumber === orderNumber);

  if (!order) {
    return { ok: false, message: 'We could not find that order.' };
  }
  if (!canCancel(order)) {
    return {
      ok: false,
      message: `Order ${orderNumber} is already ${order.status.toLowerCase()}, so it is too late to cancel.`,
    };
  }

  const stockOverrides = { ...state.stockOverrides };
  for (const line of order.lines) {
    const item = findItem(line.itemId);
    if (item) {
      stockOverrides[line.itemId] = stockFor(item, stockOverrides) + line.quantity;
    }
  }

  update((current) => ({
    orders: current.orders.map((candidate) =>
      candidate.orderNumber === orderNumber ? { ...candidate, status: CANCELED } : candidate
    ),
    stockOverrides,
  }));

  return { ok: true, message: `Order ${orderNumber} canceled. Nothing was charged.` };
}

/**
 * Moves an order to its next stage, used by the manager queue.
 *
 * @param {number} orderNumber The order to advance.
 * @returns {{ok: boolean, message: string}} Whether it moved, and why not.
 */
export function advanceOrder(orderNumber) {
  const state = getState();
  const order = state.orders.find((candidate) => candidate.orderNumber === orderNumber);

  if (!order) {
    return { ok: false, message: 'We could not find that order.' };
  }
  const next = nextStatus(order.status);
  if (next === null) {
    return { ok: false, message: `Order ${orderNumber} is already ${order.status.toLowerCase()}.` };
  }

  update((current) => ({
    orders: current.orders.map((candidate) =>
      candidate.orderNumber === orderNumber ? { ...candidate, status: next } : candidate
    ),
  }));
  return { ok: true, message: `Order ${orderNumber} is now ${next}.` };
}

/**
 * Says what ordering again put in the cart, and what it could not.
 *
 * @param {number} orderNumber The order repeated.
 * @param {number} skipped How many of its lines could not be added at all.
 * @param {Array<{name: string, added: number, wanted: number}>} shortLines Lines added
 *   with fewer than last time, because that is all there was.
 * @returns {string} The message.
 */
function reorderMessage(orderNumber, skipped, shortLines) {
  const lead = skipped > 0 ? 'Added the rest.' : `Order ${orderNumber} is back in your cart.`;
  const notes = shortLines.map(
    ({ name, added, wanted }) => `${name} is running low, so ${added} went in, not ${wanted}.`
  );
  if (skipped > 0) {
    const missing = countOf(skipped, 'item from that order is', 'items from that order are');
    notes.unshift(`${missing} sold out or off the menu.`);
  }
  return [lead, ...notes].join(' ');
}

/**
 * Adds a past order's items to the cart, checked the same way as pressing Add.
 *
 * Each item goes in at today's price. Anything sold out or no longer on the menu is
 * left out, an item with fewer left than last time goes in with what there is, and
 * the customer is told about both.
 *
 * @param {number} orderNumber The order to repeat.
 * @returns {{ok: boolean, message: string}} What ended up in the cart.
 */
export function reorder(orderNumber) {
  const state = getState();
  const order = state.orders.find((candidate) => candidate.orderNumber === orderNumber);

  if (!order) {
    return { ok: false, message: 'We could not find that order.' };
  }

  let cart = state.cart;
  let skipped = 0;
  const shortLines = [];
  for (const line of order.lines) {
    const item = findItem(line.itemId);
    const verdict = item
      ? checkAvailability(item, line.quantity, cart, state.stockOverrides)
      : null;
    const quantity = verdict?.allowed
      ? line.quantity
      : Math.min(verdict?.remaining ?? 0, line.quantity);
    if (quantity <= 0) {
      skipped += 1;
      continue;
    }
    if (quantity < line.quantity) {
      shortLines.push({ name: item.name, added: quantity, wanted: line.quantity });
    }
    cart = addToCart(cart, item, quantity, line.note);
  }

  if (skipped === order.lines.length) {
    return {
      ok: false,
      message: `Everything on order ${orderNumber} is sold out or off the menu.`,
    };
  }
  update(() => ({ cart }));
  return { ok: true, message: reorderMessage(orderNumber, skipped, shortLines) };
}

/**
 * Changes the quantity of one line on an order that has not started cooking.
 *
 * Stock moves by the difference, and the totals are rebuilt from the new lines.
 *
 * @param {number} orderNumber The order to change.
 * @param {string} lineId The line to change.
 * @param {number} newQuantity The new quantity. Zero removes the line.
 * @returns {{ok: boolean, message: string}} What happened.
 */
export function changeOrderLine(orderNumber, lineId, newQuantity) {
  const state = getState();
  const order = state.orders.find((candidate) => candidate.orderNumber === orderNumber);

  if (!order) {
    return { ok: false, message: 'We could not find that order.' };
  }
  if (!canModify(order)) {
    return {
      ok: false,
      message: `The kitchen has started order ${orderNumber}, so it can no longer be changed.`,
    };
  }

  const line = order.lines.find((candidate) => candidate.lineId === lineId);
  if (!line) {
    return { ok: false, message: 'We could not find that item on the order.' };
  }

  const quantity = Math.max(0, Math.floor(newQuantity));
  const difference = quantity - line.quantity;

  // Adding back means taking more off the shelf; removing puts stock back.
  const stockOverrides = { ...state.stockOverrides };
  const item = findItem(line.itemId);
  if (item) {
    const available = stockFor(item, stockOverrides);
    if (difference > available) {
      return {
        ok: false,
        message: `Only ${available} more available, so the most this line can be is ${line.quantity + available}.`,
      };
    }
    stockOverrides[line.itemId] = Math.max(available - difference, 0);
  }

  const newLines =
    quantity === 0
      ? order.lines.filter((candidate) => candidate.lineId !== lineId)
      : order.lines.map((candidate) =>
          candidate.lineId === lineId ? { ...candidate, quantity } : candidate
        );

  if (newLines.length === 0) {
    return { ok: false, message: 'An order needs at least one item. Cancel it instead.' };
  }

  const totals = calculateOrderTotals(newLines, {
    orderTypeId: order.orderTypeId,
    promo: order.promoCode ? findPromo(order.promoCode) : null,
    // The tip was settled at checkout, so changing the food leaves it as it was.
    tipCents: order.totals.tip,
  });
  if (!checkDeliveryMinimum(totals.goods, order.orderTypeId).valid) {
    const minimum = formatUSD(DELIVERY_MINIMUM_CENTS);
    return {
      ok: false,
      message: `That change would take order ${orderNumber} under the ${minimum} delivery minimum.`,
    };
  }

  update((current) => ({
    orders: current.orders.map((candidate) =>
      candidate.orderNumber === orderNumber ? { ...candidate, lines: newLines, totals } : candidate
    ),
    stockOverrides,
  }));

  return {
    ok: true,
    message:
      quantity === 0
        ? `${line.name} removed from order ${orderNumber}.`
        : `Order ${orderNumber} updated.`,
  };
}

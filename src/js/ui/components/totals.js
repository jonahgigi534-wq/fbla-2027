/**
 * The price breakdown, laid out the same way in the cart, at checkout, and on a receipt.
 *
 * The amounts come from domain/pricing.js. This only writes them out, so the three
 * screens can never list the same order differently.
 */

import { el } from '../dom.js';
import { formatUSD } from '../../domain/money.js';
import { FREE_DELIVERY_THRESHOLD_CENTS, SALES_TAX_LABEL } from '../../domain/pricing.js';

/**
 * Builds one labeled money row.
 *
 * @param {string} label What the row is.
 * @param {number} cents The amount, in whole cents.
 * @param {boolean} [isGrand] Whether this is the final total, which is styled larger.
 * @returns {HTMLElement} The row.
 */
function totalRow(label, cents, isGrand = false) {
  return el('div', { class: `total-row${isGrand ? ' total-row--grand' : ''}` }, [
    el('span', { text: label }),
    el('span', { class: 'price', text: formatUSD(cents) }),
  ]);
}

/**
 * Names the delivery row, or leaves it out of an order that is not delivered.
 *
 * A free delivery still gets a row, so a customer who chose delivery can see it was
 * counted and why it costs nothing.
 *
 * @param {object} totals Totals from calculateOrderTotals.
 * @param {string|null} promoCode The code on a placed order, if any.
 * @param {string} orderTypeId 'pickup', 'delivery', or 'dine-in'.
 * @returns {HTMLElement|null} The row.
 */
function deliveryRow(totals, promoCode, orderTypeId) {
  if (totals.deliveryFee > 0) {
    return totalRow('Delivery', totals.deliveryFee);
  }
  if (totals.deliveryFeeCovered > 0) {
    return totalRow(`Delivery, covered by ${promoCode ?? 'your code'}`, 0);
  }
  if (orderTypeId === 'delivery') {
    return totalRow(`Delivery, free over ${formatUSD(FREE_DELIVERY_THRESHOLD_CENTS)}`, 0);
  }
  return null;
}

/**
 * Builds the rows of a price breakdown, in the order the money moves through them.
 *
 * A row that would read zero is left out, apart from tax, the total, and a free
 * delivery. The tip is hidden at zero but never dropped otherwise: a receipt whose
 * lines do not add up to the total it charges is the one thing a customer will query.
 *
 * @param {object} totals Totals from calculateOrderTotals.
 * @param {object} [order] What the totals are for.
 * @param {string|null} [order.promoCode] The code on a placed order, which its receipt names.
 * @param {string} [order.orderTypeId] 'pickup', 'delivery', or 'dine-in'.
 * @returns {HTMLElement[]} The rows.
 */
export function totalRows(totals, { promoCode = null, orderTypeId = 'pickup' } = {}) {
  return [
    totalRow('Subtotal', totals.subtotal),
    totals.discount > 0
      ? totalRow(promoCode ? `Discount (${promoCode})` : 'Discount', -totals.discount)
      : null,
    deliveryRow(totals, promoCode, orderTypeId),
    totalRow(SALES_TAX_LABEL, totals.tax),
    totals.tip > 0 ? totalRow('Tip', totals.tip) : null,
    totalRow('Total', totals.total, true),
  ].filter(Boolean);
}

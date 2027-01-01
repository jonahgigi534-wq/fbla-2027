/**
 * What happens when someone presses Place order.
 *
 * Field shapes are checked before whole order rules, so a mistyped ZIP is never
 * reported as outside the delivery area.
 *
 * Used by ui/screens/checkout.js.
 */

import { showToast } from '../components/toast.js';
import { placeOrder } from '../../app/orderActions.js';
import { navigate } from '../../app/router.js';
import { findItem } from '../../data/menu.js';
import {
  checkCardExpiration,
  checkCartStock,
  checkDeliveryMinimum,
  checkDeliveryZip,
  checkSlot,
  checkSpendingLimit,
} from '../../domain/orderRules.js';

/** Everything but the last four digits of a card is thrown away before saving. */
const LAST_FOUR = -4;

/**
 * Checks every field shape and finds the first one that failed.
 *
 * @param {object} fields The fields from buildCheckoutFields.
 * @returns {object|undefined} The first field with a problem, or undefined when every
 *   field is happy with what it holds.
 */
function firstInvalidField(fields) {
  // Every field is checked before one is picked, rather than stopping at the first,
  // so every field that is wrong shows its own message instead of only the first one.
  const list = Object.values(fields);
  const results = list.map((field) => field.check());
  return list[results.indexOf(false)];
}

/**
 * Puts the cursor in a field with a problem, so a keyboard or screen reader user lands
 * on the message instead of having to hunt for it.
 *
 * @param {object|null|undefined} field A field from buildCheckoutFields.
 * @returns {void}
 */
function focusField(field) {
  field?.input.focus();
}

/**
 * Runs the rules that need the whole order rather than one field.
 *
 * @param {object} options Everything the rules read.
 * @param {object} options.fields The fields from buildCheckoutFields.
 * @param {boolean} options.isDelivery Whether this order is being delivered.
 * @param {object} options.location The restaurant being ordered from.
 * @param {object} options.totals Totals from domain/pricing.js.
 * @param {string} options.orderTypeId Which kind of order this is.
 * @param {object} options.slot The chosen pickup slot, or undefined.
 * @param {Date} options.now The moment the order is being placed.
 * @param {number} options.leadTimeHours Notice the slowest item in the cart needs.
 * @param {object[]} options.orders Orders already placed, for slot capacity.
 * @param {object[]} options.cart The cart lines being ordered.
 * @param {Object<string, number>} options.stockOverrides Manager edits, keyed by item id.
 * @param {number|null} options.budgetCapCents The spending limit, or null when none is set.
 * @returns {{valid: boolean, message: string, field: object|null, isSlot: boolean}} The
 *   first failure and where its message belongs, or a passing verdict.
 */
function checkOrderRules({
  fields,
  isDelivery,
  location,
  totals,
  orderTypeId,
  slot,
  now,
  leadTimeHours,
  orders,
  cart,
  stockOverrides,
  budgetCapCents,
}) {
  // These two belong to the whole order, so they only reach the toast.
  const stock = checkCartStock(cart, findItem, stockOverrides);
  if (!stock.valid) {
    return { ...stock, field: null, isSlot: false };
  }
  const limit = checkSpendingLimit(totals.total, budgetCapCents);
  if (!limit.valid) {
    return { ...limit, field: null, isSlot: false };
  }

  if (isDelivery) {
    const inArea = checkDeliveryZip(fields.zip.value(), location);
    if (!inArea.valid) {
      return { ...inArea, field: fields.zip, isSlot: false };
    }
    // A cart under the delivery minimum is not any one field's fault, so this one
    // only reaches the toast.
    const minimum = checkDeliveryMinimum(totals.goods, orderTypeId);
    if (!minimum.valid) {
      return { ...minimum, field: null, isSlot: false };
    }
  }

  const cardDate = checkCardExpiration(fields.expiry.value(), now);
  if (!cardDate.valid) {
    return { ...cardDate, field: fields.expiry, isSlot: false };
  }

  const slotVerdict = checkSlot({ slot, location, now, leadTimeHours, orders });
  if (!slotVerdict.valid) {
    return { ...slotVerdict, field: null, isSlot: true };
  }

  return { valid: true, message: '', field: null, isSlot: false };
}

/**
 * Validates the whole checkout and places the order when everything passes.
 *
 * @param {object} options Everything the checkout screen is holding.
 * @param {object} options.fields The fields from buildCheckoutFields.
 * @param {boolean} options.isDelivery Whether this order is being delivered.
 * @param {object} options.location The restaurant being ordered from.
 * @param {object} options.totals Totals from domain/pricing.js.
 * @param {string} options.orderTypeId Which kind of order this is.
 * @param {object} options.slot The chosen pickup slot, or undefined.
 * @param {Date} options.now The moment the order is being placed.
 * @param {number} options.leadTimeHours Notice the slowest item in the cart needs.
 * @param {object[]} options.orders Orders already placed, for slot capacity.
 * @param {object[]} options.cart The cart lines being ordered.
 * @param {Object<string, number>} options.stockOverrides Manager edits, keyed by item id.
 * @param {number|null} options.budgetCapCents The spending limit, or null when none is set.
 * @param {HTMLElement} options.slotError Where a problem with the chosen time is written.
 * @returns {void}
 */
export function submitCheckout(options) {
  const { fields, isDelivery, slotError } = options;
  slotError.textContent = '';

  const invalidField = firstInvalidField(fields);
  if (invalidField) {
    showToast('Some details need fixing. The fields in red explain what.', 'error');
    focusField(invalidField);
    return;
  }

  const verdict = checkOrderRules(options);
  if (!verdict.valid) {
    if (verdict.field) {
      verdict.field.showError(verdict.message);
      focusField(verdict.field);
    }
    if (verdict.isSlot) {
      slotError.textContent = verdict.message;
    }
    showToast(verdict.message, 'error');
    return;
  }

  const order = placeOrder({
    customer: {
      name: fields.name.value().trim(),
      phone: fields.phone.value().trim(),
      email: fields.email.value().trim(),
      street: isDelivery ? fields.street.value().trim() : null,
      zip: isDelivery ? fields.zip.value().trim() : null,
    },
    cardLastFour: fields.card.value().replace(/\D/g, '').slice(LAST_FOUR),
    slot: options.slot,
    totals: options.totals,
  });
  navigate(`/order/${order.orderNumber}`);
}

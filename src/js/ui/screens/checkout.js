/**
 * Checkout: the details the restaurant needs, and every rule they have to satisfy.
 *
 * A pickup order is never asked for a delivery address.
 */

import { el, banner, render } from '../dom.js';
import { buildCheckoutFields } from './checkoutFields.js';
import { submitCheckout } from './checkoutSubmit.js';
import { checkoutSummary } from './checkoutSummary.js';
import { getState, orderTypeLabel } from '../../app/store.js';
import { navigate } from '../../app/router.js';
import { findLocation } from '../../data/locations.js';
import { findPromo } from '../../data/promos.js';
import { calculateOrderTotals } from '../../domain/pricing.js';
import { longestLeadTimeHours } from '../../domain/cart.js';
import { buildSlots } from '../../domain/slots.js';
import { checkSpendingLimit } from '../../domain/orderRules.js';

/**
 * Builds the choices in the pickup time picker.
 *
 * @param {object[]} slots Slots from domain/slots.js.
 * @returns {HTMLElement[]} One option for each time.
 */
function slotOptions(slots) {
  return slots.map((slot) =>
    el(
      'option',
      { value: slot.key, disabled: slot.isFull },
      slot.isFull ? `${slot.label} (full)` : `${slot.label} (${slot.remaining} left)`
    )
  );
}

/**
 * Builds the pickup time picker and the error line that belongs to it.
 *
 * @param {object[]} slots Slots from domain/slots.js.
 * @returns {{select: HTMLElement, error: HTMLElement}} The control and its error line.
 */
function buildSlotPicker(slots) {
  const select = el('select', { class: 'field__control', id: 'co-slot' }, slotOptions(slots));
  return { select, error: el('span', { class: 'field__error', role: 'alert' }) };
}

/**
 * Builds the section that asks when the customer wants the order.
 *
 * @param {object} options What the section shows.
 * @param {object[]} options.slots Slots from domain/slots.js.
 * @param {object} options.location The restaurant being ordered from.
 * @param {number} options.leadTimeHours Notice the slowest item in the cart needs.
 * @param {object} options.picker The slot picker from buildSlotPicker.
 * @returns {HTMLElement} The section.
 */
function timingSection({ slots, location, leadTimeHours, picker }) {
  return el('section', { class: 'card' }, [
    el('div', { class: 'card__body' }, [
      el('h2', { text: 'When you want it' }),
      leadTimeHours > 0
        ? banner(
            'info',
            `Your order needs ${leadTimeHours} hours' notice`,
            'One of the catering items is made to order, so the earliest times below reflect that.'
          )
        : null,
      slots.length === 0
        ? banner(
            'warning',
            'No times available',
            `${location.name} has no open slots. ${location.hoursLabel}.`
          )
        : el('label', { class: 'field', for: 'co-slot' }, [
            el('span', { class: 'field__label', text: 'Choose a time' }),
            picker.select,
            el('span', {
              class: 'field__hint',
              text: 'Each slot holds four orders so the counter does not back up.',
            }),
            picker.error,
          ]),
    ]),
  ]);
}

/**
 * Builds one titled card on the checkout form.
 *
 * @param {string} title The card heading.
 * @param {HTMLElement[]} children The fields inside it.
 * @returns {HTMLElement} The card.
 */
function formCard(title, children) {
  return el('section', { class: 'card' }, [
    el('div', { class: 'card__body' }, [el('h2', { text: title }), ...children]),
  ]);
}

/**
 * Builds the checkout form: details, address when delivering, time, and payment.
 *
 * @param {object} options What the form holds.
 * @param {object} options.fields The fields from buildCheckoutFields.
 * @param {boolean} options.isDelivery Whether this order is being delivered.
 * @param {object} options.timing Everything timingSection needs.
 * @returns {HTMLElement} The form.
 */
function checkoutForm({ fields, isDelivery, timing }) {
  return el('form', { class: 'checkout-form stack', onSubmit: (event) => event.preventDefault() }, [
    formCard('Your details', [fields.name.node, fields.phone.node, fields.email.node]),
    isDelivery ? formCard('Where we are delivering', [fields.street.node, fields.zip.node]) : null,
    timingSection(timing),
    formCard('Payment', [
      fields.card.node,
      el('div', { class: 'checkout-form__pair' }, [fields.expiry.node, fields.security.node]),
    ]),
  ]);
}

/**
 * Renders the checkout screen.
 *
 * @param {HTMLElement} container The main element to render into.
 * @returns {void}
 */
export function renderCheckout(container) {
  const state = getState();

  if (state.cart.length === 0) {
    navigate('/cart');
    return;
  }

  const location = findLocation(state.locationId);
  const promo = state.promoCode ? findPromo(state.promoCode) : null;
  const leadTimeHours = longestLeadTimeHours(state.cart);
  const slots = buildSlots({ location, now: new Date(), leadTimeHours, orders: state.orders });
  const isDelivery = state.orderTypeId === 'delivery';

  const fields = buildCheckoutFields({ location, isDelivery });
  const picker = buildSlotPicker(slots);

  /**
   * Works out the totals for one tip choice.
   *
   * @param {number} tipBasisPoints Tip rate, where 10000 is 100 percent.
   * @returns {object} Totals from domain/pricing.js.
   */
  function totalsFor(tipBasisPoints) {
    return calculateOrderTotals(state.cart, {
      orderTypeId: state.orderTypeId,
      promo,
      tipBasisPoints,
    });
  }

  /**
   * Hands the whole checkout to the rules and places the order if they pass.
   *
   * The page may have been open a while, so the times are worked out again first.
   *
   * @param {number} tipBasisPoints The tip the customer settled on.
   * @returns {void}
   */
  function place(tipBasisPoints) {
    const now = new Date();
    const openSlots = buildSlots({ location, now, leadTimeHours, orders: state.orders });
    const slot = openSlots.find((candidate) => candidate.key === picker.select.value);
    if (!slot) {
      render(picker.select, slotOptions(openSlots));
    }

    submitCheckout({
      fields,
      isDelivery,
      location,
      totals: totalsFor(tipBasisPoints),
      orderTypeId: state.orderTypeId,
      slot,
      now,
      leadTimeHours,
      orders: state.orders,
      cart: state.cart,
      stockOverrides: getState().stockOverrides,
      budgetCapCents: state.budgetCapCents,
      slotError: picker.error,
    });
  }

  render(container, [
    el('div', { class: 'page-head' }, [
      el('h1', { text: 'Checkout' }),
      el('p', {
        class: 'page-head__lede',
        text: `${orderTypeLabel(state.orderTypeId)} from ${location.name}, ${location.street}.`,
      }),
    ]),

    el('div', { class: 'checkout-layout' }, [
      checkoutForm({
        fields,
        isDelivery,
        timing: { slots, location, leadTimeHours, picker },
      }),

      checkoutSummary({
        cart: state.cart,
        orderTypeId: state.orderTypeId,
        totalsFor,
        limitFor: (totalCents) => checkSpendingLimit(totalCents, state.budgetCapCents),
        onPlace: place,
        onBack: () => navigate('/cart'),
      }),
    ]),
  ]);
}

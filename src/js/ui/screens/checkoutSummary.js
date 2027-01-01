/**
 * The order summary that sits beside the checkout form.
 *
 * Totals always come from domain/pricing.js, so the screen and the saved order never
 * disagree.
 *
 * Used by ui/screens/checkout.js.
 */

import { el, render } from '../dom.js';
import { formatUSD } from '../../domain/money.js';
import { TIP_PRESETS_BASIS_POINTS } from '../../domain/pricing.js';
import { totalRows } from '../components/totals.js';

/**
 * Names one tip rate the way a customer would say it.
 *
 * @param {number} basisPoints A rate where 10000 is 100 percent.
 * @returns {string} 'No tip' or a percentage.
 */
function tipLabel(basisPoints) {
  return basisPoints === 0 ? 'No tip' : `${basisPoints / 100}%`;
}

/**
 * Builds the row of tip buttons, marking the one in force.
 *
 * @param {number} selected The rate currently chosen.
 * @param {Function} onChoose Called with the rate the customer picked.
 * @returns {HTMLElement[]} The buttons.
 */
function tipChips(selected, onChoose) {
  return TIP_PRESETS_BASIS_POINTS.map((basisPoints) =>
    el(
      'button',
      {
        class: 'chip',
        type: 'button',
        'aria-pressed': basisPoints === selected ? 'true' : 'false',
        onClick: () => onChoose(basisPoints),
      },
      tipLabel(basisPoints)
    )
  );
}

/**
 * Builds the summary panel.
 *
 * @param {object} options What to show and what the buttons do.
 * @param {object[]} options.cart The cart lines.
 * @param {string} options.orderTypeId 'pickup', 'delivery', or 'dine-in'.
 * @param {Function} options.totalsFor Given a tip rate, returns the totals for it.
 * @param {Function} options.limitFor Given a total, says whether it fits the spending limit.
 * @param {Function} options.onPlace Called with the chosen tip rate when Place order
 *   is pressed.
 * @param {Function} options.onBack Called when the customer wants the cart again.
 * @returns {HTMLElement} The summary aside.
 */
export function checkoutSummary({ cart, orderTypeId, totalsFor, limitFor, onPlace, onBack }) {
  let tipBasisPoints = 0;
  const totalsBox = el('div', { class: 'totals' });
  const tipBox = el('div', { class: 'tip-choices' });
  const limitError = el('p', { class: 'field__error', role: 'alert' });
  const placeButton = el(
    'button',
    { class: 'button button--block', type: 'button', onClick: () => onPlace(tipBasisPoints) },
    'Place order'
  );

  /**
   * Redraws the tip buttons, the totals, and the limit warning under the current choice.
   *
   * @returns {void}
   */
  function draw() {
    const totals = totalsFor(tipBasisPoints);
    const limit = limitFor(totals.total);
    limitError.textContent = limit.message ?? '';
    placeButton.disabled = !limit.valid;
    render(totalsBox, totalRows(totals, { orderTypeId }));
    render(
      tipBox,
      tipChips(tipBasisPoints, (chosen) => {
        tipBasisPoints = chosen;
        draw();
      })
    );
  }

  draw();

  return el('aside', { class: 'checkout-summary' }, [
    el('section', { class: 'card' }, [
      el('div', { class: 'card__body stack' }, [
        el('h2', { text: 'Order summary' }),
        el(
          'div',
          { class: 'checkout-summary__lines' },
          cart.map((line) =>
            el('div', { class: 'checkout-summary__line' }, [
              el('span', { text: `${line.quantity} x ${line.name}` }),
              el('span', { class: 'price', text: formatUSD(line.priceCents * line.quantity) }),
            ])
          )
        ),
        el('div', { class: 'tip-picker' }, [
          el('p', { class: 'tip-picker__label', text: 'Add a tip for the kitchen' }),
          tipBox,
        ]),
        totalsBox,
        limitError,
        placeButton,
        el(
          'button',
          { class: 'button button--secondary button--block', type: 'button', onClick: onBack },
          'Back to your order'
        ),
      ]),
    ]),
  ]);
}

/**
 * The spending cap a customer can set on their own order.
 *
 * Going over names what to take off, not just that the order is over. The limit is
 * checked against the total with tax, the figure that leaves the customer's account.
 */

/** Warn once the order reaches this share of the cap, in basis points. */
const WARNING_THRESHOLD_BASIS_POINTS = 8500;

/** Basis points in 100 percent. */
const BASIS_POINTS_PER_WHOLE = 10000;

/** The three states an order can be in relative to its cap. */
export const BUDGET_STATUS = Object.freeze({
  under: 'under',
  close: 'close',
  over: 'over',
});

/**
 * Reports where an order stands against the customer's cap.
 *
 * @param {number} totalCents The order total, including tax and any fees.
 * @param {number|null} capCents The cap, or null when the customer has not set one.
 * @returns {{status: string, capCents: number|null, remainingCents: number,
 *   overByCents: number, usedBasisPoints: number}} Where the order stands.
 */
export function evaluateBudget(totalCents, capCents) {
  if (capCents === null || capCents === undefined) {
    return {
      status: BUDGET_STATUS.under,
      capCents: null,
      remainingCents: 0,
      overByCents: 0,
      usedBasisPoints: 0,
    };
  }

  const usedBasisPoints = Math.round((totalCents / capCents) * BASIS_POINTS_PER_WHOLE);
  let status = BUDGET_STATUS.under;
  if (totalCents > capCents) {
    status = BUDGET_STATUS.over;
  } else if (usedBasisPoints >= WARNING_THRESHOLD_BASIS_POINTS) {
    status = BUDGET_STATUS.close;
  }

  return {
    status,
    capCents,
    remainingCents: Math.max(capCents - totalCents, 0),
    overByCents: Math.max(totalCents - capCents, 0),
    usedBasisPoints,
  };
}

/**
 * Works out which lines to drop to bring an order back under its cap.
 *
 * Prefers the cheapest single line that closes the gap, so two dollars over never
 * suggests removing the steak. Every removal is priced again in full, because taking
 * a line out can lose a promo its minimum spend or bring back the delivery fee, and
 * advice that leaves the order still over is worse than none. It never suggests
 * emptying the cart.
 *
 * @param {object[]} lines Current cart lines.
 * @param {number|null} capCents The cap, or null when the customer has not set one.
 * @param {(lines: object[]) => number} totalFor What a set of lines would cost in
 *   total, with the same promo, fees, and tax as the order on screen.
 * @returns {object[]} Lines to remove, or none when no removal is enough.
 */
export function suggestRemovals(lines, capCents, totalFor) {
  if (capCents === null || totalFor(lines) <= capCents) {
    return [];
  }

  const fitsWithout = (removed) =>
    removed.length < lines.length &&
    totalFor(lines.filter((line) => !removed.includes(line))) <= capCents;

  const lineValue = (line) => line.priceCents * line.quantity;
  const cheapestFirst = [...lines].sort((a, b) => lineValue(a) - lineValue(b));

  const singleLine = cheapestFirst.find((line) => fitsWithout([line]));
  if (singleLine) {
    return [singleLine];
  }

  const removed = [];
  for (const line of [...cheapestFirst].reverse()) {
    removed.push(line);
    if (fitsWithout(removed)) {
      return removed;
    }
  }
  return [];
}

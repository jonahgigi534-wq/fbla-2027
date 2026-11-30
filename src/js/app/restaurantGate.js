/**
 * Decides when a customer has to pick a restaurant before going on.
 *
 * Each restaurant keeps its own hours, stock, and delivery area, so the menu, an item,
 * the cart, and checkout all depend on which one is chosen. The first time a customer
 * opens any of them they are shown the Find a restaurant screen instead, and once they
 * pick, the screen they asked for appears. The choice is saved with the rest of their
 * state, so they are asked once, and can change it from the header at any time.
 */

/** Screens whose prices or stock depend on the restaurant. */
const SCREENS_NEEDING_A_RESTAURANT = new Set(['menu', 'menu-category', 'item', 'cart', 'checkout']);

/**
 * Whether a screen has to wait for the customer to pick a restaurant.
 *
 * @param {string} screenName A screen name from the route table in main.js.
 * @param {{hasChosenLocation: boolean}} state The current state.
 * @returns {boolean} True when the Find a restaurant screen should be shown instead.
 */
export function needsRestaurantFirst(screenName, state) {
  return SCREENS_NEEDING_A_RESTAURANT.has(screenName) && state.hasChosenLocation !== true;
}

/**
 * Program entry point: registers the routes, wires the header, and draws whichever
 * screen the address bar is asking for.
 */

import { addRoute, currentPath, navigate, start } from './app/router.js';
import { getState, subscribe } from './app/store.js';
import { isUsingTemporaryStorage } from './app/storage.js';
import { needsRestaurantFirst } from './app/restaurantGate.js';
import { el } from './ui/dom.js';
import { clearToasts } from './ui/components/toast.js';
import { mountAssistant } from './ui/components/assistant.js';
import { mountHeader, renderHeader } from './ui/components/siteHeader.js';
import { renderHome } from './ui/screens/home.js';
import { renderMenu } from './ui/screens/menu.js';
import { renderLocations } from './ui/screens/locations.js';
import { renderItem } from './ui/screens/item.js';
import { renderNotFound } from './ui/screens/notFound.js';
import { renderCart } from './ui/screens/cart.js';
import { renderCheckout } from './ui/screens/checkout.js';
import { renderOrderDetail } from './ui/screens/orderDetail.js';
import { renderMyOrders } from './ui/screens/myOrders.js';
import { renderSpending } from './ui/screens/spending.js';
import { renderHelp } from './ui/screens/help.js';
import { renderManagerQueue } from './ui/screens/manager/queue.js';
import { renderManagerInventory } from './ui/screens/manager/inventory.js';
import { renderManagerReports } from './ui/screens/manager/reports.js';

/** Screen name to the function that renders it. */
const SCREENS = {
  home: renderHome,
  menu: renderMenu,
  locations: renderLocations,
  'menu-category': renderMenu,
  item: renderItem,
  cart: renderCart,
  checkout: renderCheckout,
  'order-detail': renderOrderDetail,
  orders: renderMyOrders,
  spending: renderSpending,
  help: renderHelp,
  'manager-queue': renderManagerQueue,
  'manager-inventory': renderManagerInventory,
  'manager-reports': renderManagerReports,
  'not-found': renderNotFound,
};

addRoute('/home', 'home');
addRoute('/menu', 'menu');
addRoute('/locations', 'locations');
addRoute('/menu/:categoryId', 'menu-category');
addRoute('/item/:itemId', 'item');
addRoute('/cart', 'cart');
addRoute('/checkout', 'checkout');
addRoute('/orders', 'orders');
addRoute('/spending', 'spending');
addRoute('/help', 'help');
addRoute('/order/:orderNumber', 'order-detail');
addRoute('/manager', 'manager-queue');
addRoute('/manager/queue', 'manager-queue');
addRoute('/manager/inventory', 'manager-inventory');
addRoute('/manager/reports', 'manager-reports');

const main = document.querySelector('#main');
const header = document.querySelector('.app-header');
const headerSlots = {
  nav: document.querySelector('#app-nav'),
  tools: document.querySelector('#app-header-tools'),
};

/** The screen currently on display, so a state change can redraw it in place. */
let activeScreen = { name: 'home', params: {} };

/**
 * Draws one screen into the main element and moves focus to it.
 *
 * Focus moves to the new content, so a keyboard user does not have to tab through the
 * header again.
 *
 * @param {string} name Screen name from the route table.
 * @param {object} params Route parameters.
 * @returns {void}
 */
function showScreen(name, params) {
  activeScreen = { name, params };
  clearToasts();
  if (needsRestaurantFirst(name, getState())) {
    // The address stays where the customer was going. Picking a restaurant changes the
    // state, the screen is drawn again, and this time it is the one they asked for.
    renderLocations(main, { isAskingFirst: true });
  } else {
    (SCREENS[name] ?? renderNotFound)(main, params);
  }
  renderHeader(headerSlots, currentPath());
  main.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/**
 * Warns once, in the page, when the browser refused to save anything.
 *
 * So the customer knows before closing the tab that nothing will be kept.
 *
 * @returns {void}
 */
function warnAboutTemporaryStorage() {
  if (!isUsingTemporaryStorage()) {
    return;
  }
  header.after(
    el('div', { class: 'app-notice', role: 'status' }, [
      el('div', { class: 'app-notice__inner' }, [
        'This browser will not let the page save data, so your order history will be ',
        'cleared when you close the tab. Everything else works normally.',
      ]),
    ])
  );
}

/*
 * The skip link moves focus rather than following its own address.
 *
 * It points at #main, which is how a skip link is written everywhere, and in a program
 * routed by the fragment that is also a request for the screen called 'main'. There is
 * no such screen, so the first thing a keyboard user did on every page was land on Not
 * Found. The href stays, because it is what makes the link announce itself correctly,
 * and the navigation is simply not allowed to happen.
 */
document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
  main.scrollIntoView({ block: 'start', behavior: 'auto' });
});

subscribe(() => {
  showScreen(activeScreen.name, activeScreen.params);
});

start((name, params, path) => {
  showScreen(name, name === 'not-found' ? { ...params, path } : params);
});

mountHeader(header);
warnAboutTemporaryStorage();
mountAssistant();

// A bare address should land somewhere real rather than an empty screen.
if (window.location.hash === '') {
  navigate('/home');
}

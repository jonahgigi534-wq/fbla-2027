/**
 * The header across the top of every screen: the main links, the restaurant being
 * ordered from, the Sign in menu, and the bag that holds the order.
 *
 * Customers do not have accounts, so Sign in is really the way into the staff side,
 * kept out of the main links where it used to sit as a Staff button. The menu says
 * plainly that a customer needs no account, so nobody goes looking for one.
 *
 * main.js calls renderHeader whenever the screen or the state changes. The Sign in
 * menu remembers whether it is open between those redraws, and closes when the
 * screen changes.
 */

import { el, render } from '../dom.js';
import { getState, update } from '../../app/store.js';
import { navigate } from '../../app/router.js';
import { findLocation } from '../../data/locations.js';
import { countItems } from '../../domain/cart.js';

/** The SVG namespace, for the bag icon. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The main links, in order. A link counts as current on any screen whose address
 * starts with one of its prefixes, so an item page still marks Menu.
 */
export const NAV_LINKS = [
  { path: '/menu', label: 'Menu', prefixes: ['/menu', '/item'] },
  { path: '/locations', label: 'Order now', prefixes: ['/locations'] },
  { path: '/orders', label: 'My orders', prefixes: ['/orders', '/order/', '/spending'] },
  { path: '/help', label: 'Help', prefixes: ['/help'] },
];

/** Whether the Sign in menu is open, and the screen it was opened on. */
const menu = { isOpen: false, path: '' };

/**
 * Whether a header link stands for the screen at this address.
 *
 * @param {{prefixes: string[]}} link One of NAV_LINKS.
 * @param {string} path The current address, such as '/item/apple-pie'.
 * @returns {boolean} True when the link should be marked as the current page.
 */
export function isCurrentLink(link, path) {
  return link.prefixes.some((prefix) => path.startsWith(prefix));
}

/**
 * What the header says about the restaurant, worked out from the state alone.
 *
 * @param {{locationId: string, hasChosenLocation: boolean}} state The store's state.
 * @returns {{name: string, phone: string}|null} The chosen restaurant, or null when the
 *   customer has not picked one yet.
 */
export function headerRestaurant(state) {
  const location = state.hasChosenLocation ? findLocation(state.locationId) : null;
  return location ? { name: location.name, phone: location.phone } : null;
}

/**
 * Builds the shopping bag drawing.
 *
 * @returns {SVGSVGElement} The icon.
 */
function bagIcon() {
  const icon = document.createElementNS(SVG_NS, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('class', 'header-bag__icon');
  icon.setAttribute('aria-hidden', 'true');
  for (const d of ['M4.5 8h15l-1.2 13H5.7L4.5 8Z', 'M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    icon.append(path);
  }
  return icon;
}

/**
 * Builds the main links.
 *
 * @param {string} path The current address.
 * @returns {HTMLElement[]} One link per entry in NAV_LINKS.
 */
function navLinks(path) {
  return NAV_LINKS.map((link) =>
    el('a', {
      class: 'app-nav__link',
      href: `#${link.path}`,
      text: link.label,
      'aria-current': isCurrentLink(link, path) ? 'page' : null,
    })
  );
}

/**
 * Builds the block that names the restaurant, with its phone number and a way to
 * change it, or a prompt to choose one.
 *
 * @returns {HTMLElement} The block.
 */
function restaurantBlock() {
  const restaurant = headerRestaurant(getState());
  if (!restaurant) {
    return el('div', { class: 'header-restaurant' }, [
      el('span', { class: 'header-restaurant__none', text: 'No restaurant chosen' }),
      el('a', {
        class: 'header-restaurant__change',
        href: '#/locations',
        text: 'Choose a restaurant',
      }),
    ]);
  }
  return el('div', { class: 'header-restaurant' }, [
    el('a', {
      class: 'header-restaurant__name',
      href: '#/locations',
      text: `Ordering from ${restaurant.name}`,
    }),
    el('a', {
      class: 'header-restaurant__phone',
      href: `tel:${restaurant.phone.replace(/\D/g, '')}`,
      text: restaurant.phone,
    }),
    el('a', {
      class: 'header-restaurant__change',
      href: '#/locations',
      text: 'Change restaurant',
    }),
  ]);
}

/**
 * Opens or closes the Sign in menu without drawing the header again, so the button
 * keeps its focus.
 *
 * @param {boolean} isOpen Whether the menu should be open.
 * @returns {void}
 */
function setMenuOpen(isOpen) {
  menu.isOpen = isOpen;
  const trigger = document.querySelector('.header-account__trigger');
  const panel = document.querySelector('.header-account__panel');
  if (trigger && panel) {
    trigger.setAttribute('aria-expanded', String(isOpen));
    panel.hidden = !isOpen;
  }
}

/**
 * Leaves the staff side and closes the menu.
 *
 * @returns {void}
 */
function signOutOfStaff() {
  setMenuOpen(false);
  update(() => ({ isManagerUnlocked: false }));
  navigate('/home');
}

/**
 * Builds the staff part of the Sign in menu, which changes once staff have signed in.
 *
 * @param {boolean} isStaff Whether the staff side is unlocked.
 * @returns {HTMLElement[]} The heading, a line of text, and the controls.
 */
function staffSection(isStaff) {
  const heading = el('p', { class: 'header-account__heading', text: 'Restaurant staff' });
  if (!isStaff) {
    return [
      heading,
      el('p', { text: 'The order queue, stock levels, and sales reports. Needs the staff PIN.' }),
      el('a', {
        class: 'button button--small button--secondary header-account__action',
        href: '#/manager',
        text: 'Staff sign in',
      }),
    ];
  }
  return [
    heading,
    el('p', { text: 'You are signed in to the staff side on this device.' }),
    el('a', {
      class: 'button button--small header-account__action',
      href: '#/manager',
      text: 'Open the staff area',
    }),
    el(
      'button',
      {
        class: 'button button--small button--quiet header-account__action',
        type: 'button',
        onClick: signOutOfStaff,
      },
      'Sign out'
    ),
  ];
}

/**
 * Builds the Sign in button and the menu it opens. Customers come first, with the
 * staff sign in under them as the second choice.
 *
 * @returns {HTMLElement} The button and its menu.
 */
function accountMenu() {
  const isStaff = getState().isManagerUnlocked === true;
  return el('div', { class: 'header-account' }, [
    el(
      'button',
      {
        class: 'header-account__trigger',
        type: 'button',
        'aria-expanded': String(menu.isOpen),
        'aria-controls': 'header-account-panel',
        onClick: () => setMenuOpen(!menu.isOpen),
      },
      isStaff ? 'Staff' : 'Sign in'
    ),
    el(
      'div',
      {
        class: 'header-account__panel',
        id: 'header-account-panel',
        hidden: !menu.isOpen,
      },
      [
        el('p', { class: 'header-account__heading', text: 'Customers' }),
        el('p', {
          text: 'No account needed. Orders you place are kept on this device under My orders.',
        }),
        el('hr', { class: 'header-account__rule' }),
        ...staffSection(isStaff),
      ]
    ),
  ]);
}

/**
 * Says what is in the bag, for a screen reader.
 *
 * @param {number} count Items in the order.
 * @returns {string} For example "Your order, 3 items".
 */
export function bagLabel(count) {
  if (count === 0) {
    return 'Your order is empty';
  }
  return `Your order, ${count} ${count === 1 ? 'item' : 'items'}`;
}

/**
 * Builds the bag that opens the order, with the number of items in it.
 *
 * @param {string} path The current address.
 * @returns {HTMLElement} The link.
 */
function bagLink(path) {
  const count = countItems(getState().cart);
  return el(
    'a',
    {
      class: 'header-bag',
      href: '#/cart',
      'aria-label': bagLabel(count),
      'aria-current': path.startsWith('/cart') || path.startsWith('/checkout') ? 'page' : null,
    },
    [bagIcon(), count > 0 ? el('span', { class: 'header-bag__count', text: String(count) }) : null]
  );
}

/**
 * Closes the Sign in menu on a click outside it or on Escape. Installed once.
 *
 * @returns {void}
 */
function closeMenuFromOutside() {
  document.addEventListener('click', (event) => {
    if (menu.isOpen && !event.target.closest('.header-account')) {
      setMenuOpen(false);
    }
  });
  document.addEventListener('keydown', (event) => {
    if (menu.isOpen && event.key === 'Escape') {
      setMenuOpen(false);
      document.querySelector('.header-account__trigger')?.focus();
    }
  });
}

/**
 * Keeps --header-height equal to the header's real height, which changes when it
 * wraps onto more rows on a narrow screen. The Find a restaurant map fills the window
 * below it using that number.
 *
 * @param {HTMLElement} header The header element.
 * @returns {void}
 */
function trackHeight(header) {
  if (!('ResizeObserver' in window)) {
    return;
  }
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--header-height', `${header.offsetHeight}px`);
  }).observe(header);
}

/**
 * Sets the header up once, when the page loads.
 *
 * @param {HTMLElement} header The header element.
 * @returns {void}
 */
export function mountHeader(header) {
  closeMenuFromOutside();
  trackHeight(header);
}

/**
 * Draws the header's links and tools for the screen at this address.
 *
 * @param {{nav: HTMLElement, tools: HTMLElement}} slots Where the links and the tools go.
 * @param {string} path The current address.
 * @returns {void}
 */
export function renderHeader({ nav, tools }, path) {
  if (menu.path !== path) {
    menu.isOpen = false;
    menu.path = path;
  }
  render(nav, navLinks(path));
  render(tools, [restaurantBlock(), accountMenu(), bagLink(path)]);
}

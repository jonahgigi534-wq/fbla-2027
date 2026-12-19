/**
 * The manager side: a simple gate, and the tabs behind it.
 *
 * The PIN keeps the staff side apart from the customer side. It is not security, which
 * would need a server.
 */

import { el, render } from '../../dom.js';
import { getState, resetToDefaults, update } from '../../../app/store.js';
import { navigate } from '../../../app/router.js';
import { countOf } from '../../../domain/words.js';

/** The demo PIN, shown on the gate so nobody is locked out of the demonstration. */
const STAFF_PIN = '1967';

/** Wrong attempts before the gate pauses, so it behaves like a real one would. */
const MAX_ATTEMPTS = 5;

/** Attempts so far this session. Not saved, because a reload should clear it. */
let failedAttempts = 0;

/** The tabs across the top of the manager area. */
const TABS = [
  { path: '/manager/queue', label: 'Order queue' },
  { path: '/manager/inventory', label: 'Inventory' },
  { path: '/manager/reports', label: 'Reports' },
];

/**
 * Draws the PIN gate.
 *
 * @param {HTMLElement} container The main element to render into.
 * @param {string} returnPath Where to go once the PIN is accepted.
 * @returns {void}
 */
function renderGate(container, returnPath) {
  const pinField = el('input', {
    class: 'field__control',
    id: 'manager-pin',
    type: 'text',
    inputmode: 'numeric',
    maxlength: '4',
    autocomplete: 'off',
  });
  const error = el('span', { class: 'field__error', role: 'alert' });

  /**
   * Checks the entered PIN.
   *
   * @returns {void}
   */
  function submit() {
    if (failedAttempts >= MAX_ATTEMPTS) {
      error.textContent = 'Too many attempts. Reload the page to try again.';
      return;
    }
    if (pinField.value.trim() !== STAFF_PIN) {
      failedAttempts += 1;
      const left = MAX_ATTEMPTS - failedAttempts;
      error.textContent = `That is not the PIN. ${countOf(left, 'attempt')} left. It is printed above.`;
      return;
    }
    failedAttempts = 0;
    update(() => ({ isManagerUnlocked: true }));
    navigate(returnPath);
  }

  render(container, [
    el('div', { class: 'page-head' }, [
      el('h1', { text: 'Staff sign in' }),
      el('p', {
        class: 'page-head__lede',
        text: 'The order queue, stock levels, and sales reports.',
      }),
    ]),
    // A form, so Enter in the PIN box signs in the way it does on any sign in page.
    el(
      'form',
      {
        class: 'gate',
        onSubmit: (event) => {
          event.preventDefault();
          submit();
        },
      },
      [
        el('label', { class: 'field', for: 'manager-pin' }, [
          el('span', { class: 'field__label', text: 'Enter the four digit PIN' }),
          pinField,
          el('span', { class: 'field__hint', text: `Staff PIN: ${STAFF_PIN}` }),
          error,
        ]),
        el('button', { class: 'button button--block', type: 'submit' }, 'Sign in'),
        el(
          'button',
          {
            class: 'button button--quiet button--block',
            type: 'button',
            onClick: () => navigate('/menu'),
          },
          'Back to the menu'
        ),
      ]
    ),
  ]);
  pinField.focus();
}

/**
 * Draws the manager tab strip.
 *
 * @param {string} activePath The route currently being shown.
 * @returns {HTMLElement} The tabs.
 */
export function managerTabs(activePath) {
  return el('nav', { class: 'manager-tabs', 'aria-label': 'Staff area' }, [
    ...TABS.map((tab) =>
      el('a', {
        class: 'manager-tabs__tab',
        href: `#${tab.path}`,
        text: tab.label,
        'aria-current': activePath === tab.path ? 'page' : null,
      })
    ),
    el('div', { class: 'manager-tabs__actions' }, [
      el(
        'button',
        {
          class: 'button button--quiet button--small',
          type: 'button',
          onClick: () => {
            update(() => ({ isManagerUnlocked: false }));
            navigate('/menu');
          },
        },
        'Sign out'
      ),
      // Between judging rounds the program has to look the way it did at the start of
      // the previous one. Clicking through a cart to empty it by hand is not something
      // to do on the clock.
      el(
        'button',
        {
          class: 'button button--quiet button--small',
          type: 'button',
          onClick: () => {
            const confirmed = window.confirm(
              'Reset everything? This clears the cart, every order placed on this device, and any stock changes, and restores the starting order history.'
            );
            if (confirmed) {
              resetToDefaults();
              navigate('/home');
            }
          },
        },
        'Reset all data'
      ),
    ]),
  ]);
}

/**
 * Runs a manager screen, showing the gate first when the area is still locked.
 *
 * @param {HTMLElement} container The main element to render into.
 * @param {string} path The route being shown, used by the tabs.
 * @param {Function} draw Called with the container once the area is unlocked.
 * @returns {void}
 */
export function withManagerAccess(container, path, draw) {
  if (!getState().isManagerUnlocked) {
    renderGate(container, path);
    return;
  }
  draw(container);
}

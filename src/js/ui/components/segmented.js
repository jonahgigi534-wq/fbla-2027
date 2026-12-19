/**
 * A row of buttons where exactly one is chosen, such as 7 days, 30 days, 90 days.
 *
 * Each button says whether it is pressed, so a screen reader hears "30 days, pressed"
 * and does not have to work it out from the color.
 */

import { el } from '../dom.js';

/**
 * Builds a segmented control.
 *
 * @param {object} options What to show.
 * @param {string} options.label What the choice is about, read out for the whole group.
 * @param {Array<{id: string, label: string}>} options.choices The buttons.
 * @param {string|null} options.value The chosen id, or null when none matches.
 * @param {Function} options.onSelect Called with the id of the button pressed.
 * @param {string} options.focusKey Prefix used to put focus back after a redraw.
 * @param {string} [options.className] Extra class for the group.
 * @returns {HTMLElement} The group.
 */
export function segmented({ label, choices, value, onSelect, focusKey, className = '' }) {
  return el(
    'div',
    { class: `segmented ${className}`.trim(), role: 'group', 'aria-label': label },
    choices.map((choice) =>
      el(
        'button',
        {
          class: 'segmented__option',
          type: 'button',
          'aria-pressed': String(choice.id === value),
          'data-focus-key': `${focusKey}-${choice.id}`,
          // Read from the button, not from when it was built, since a screen can mark a
          // different choice later without rebuilding the row.
          onClick: (event) => {
            if (event.currentTarget.getAttribute('aria-pressed') !== 'true') {
              onSelect(choice.id);
            }
          },
        },
        choice.label
      )
    )
  );
}

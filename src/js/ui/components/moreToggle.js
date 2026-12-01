/**
 * A More and Less button for text cut off after a few lines, used on the review cards
 * and the pie wheel's card.
 *
 * The cut is made in the stylesheet with line-clamp, so the button only shows when
 * the text really is longer than the space, measured once it is on screen and again
 * whenever its width changes.
 */

import { el } from '../dom.js';

/** The class that lifts the line limit. */
const EXPANDED_CLASS = 'is-expanded';

/**
 * Builds the button for one block of text.
 *
 * @param {HTMLElement} text The clamped text.
 * @param {string} label What the text is, for screen readers, such as "review".
 * @returns {{button: HTMLElement, refresh: Function}} The button, and a function to
 *   call after the text changes, which closes it and checks the length again.
 */
export function moreToggle(text, label) {
  const button = el('button', {
    class: 'more-toggle',
    type: 'button',
    'aria-expanded': 'false',
  });

  const setOpen = (isOpen) => {
    text.classList.toggle(EXPANDED_CLASS, isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
    // The visible word comes first, so a voice command of "click More" still finds it.
    button.replaceChildren(
      isOpen ? 'Less' : 'More',
      el('span', { class: 'visually-hidden', text: ` of the ${label}` })
    );
  };

  const measure = () => {
    if (!text.classList.contains(EXPANDED_CLASS)) {
      button.hidden = text.scrollHeight <= text.clientHeight + 1;
    }
  };

  const refresh = () => {
    setOpen(false);
    window.requestAnimationFrame(measure);
  };

  button.addEventListener('click', () => setOpen(!text.classList.contains(EXPANDED_CLASS)));
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(measure).observe(text);
  }
  refresh();
  return { button, refresh };
}

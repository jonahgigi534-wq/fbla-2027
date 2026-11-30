/**
 * The opening panel of the home screen: the restaurant's own footage playing behind
 * the headline and the two ways in.
 *
 * It is built once and kept. The home screen redraws itself after every change to the
 * store, and a new video element would start the film over from the top each time
 * someone picked a restaurant. Moving the same element keeps it playing.
 *
 * The film has no sound and is only decoration, so it is hidden from screen readers.
 * It can always be paused, it waits on the first frame for anyone who has asked their
 * computer for less motion, and it stops while it is scrolled out of sight.
 */

import { el } from '../dom.js';

/** The film, compressed for the web with its sound taken out. */
const VIDEO_SRC = 'assets/video/hero.mp4';

/** A still from the film, shown before it loads and whenever it is not playing. */
const POSTER_SRC = 'assets/img/hero-poster.webp';

/** The panel, once built. */
let hero = null;

/** The line under the buttons that says how many restaurants are open. */
let statusLine = null;

/**
 * Whether the visitor has asked their computer for less motion.
 *
 * @returns {boolean} True when the film should not start by itself.
 */
function prefersStill() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Builds the muted, looping film.
 *
 * @returns {HTMLVideoElement} The video element.
 */
function buildFilm() {
  const film = el('video', {
    class: 'hero-video__film',
    src: VIDEO_SRC,
    poster: POSTER_SRC,
    muted: true,
    loop: true,
    playsinline: true,
    preload: prefersStill() ? 'metadata' : 'auto',
    'aria-hidden': 'true',
  });
  // The attribute alone does not count as muted in every browser, and only a muted
  // film is allowed to start without a click.
  film.muted = true;
  film.autoplay = !prefersStill();
  return film;
}

/**
 * Starts the film. A browser may still refuse, in which case it stays on its still
 * and the button offers to play it.
 *
 * @param {HTMLVideoElement} film The video element.
 * @returns {void}
 */
function play(film) {
  film.play()?.catch(() => {
    film.pause();
  });
}

/**
 * Builds the button that pauses and plays the film, and keeps the film paused while
 * the panel is off screen.
 *
 * @param {HTMLVideoElement} film The video element.
 * @returns {HTMLButtonElement} The button.
 */
function buildPauseButton(film) {
  let isHeldByVisitor = prefersStill();
  const button = el('button', {
    class: 'hero-video__toggle',
    type: 'button',
    onClick: () => {
      isHeldByVisitor = !film.paused;
      if (isHeldByVisitor) {
        film.pause();
      } else {
        play(film);
      }
    },
  });
  const showState = () => {
    button.classList.toggle('hero-video__toggle--paused', film.paused);
    button.setAttribute('aria-label', film.paused ? 'Play the video' : 'Pause the video');
  };
  film.addEventListener('play', showState);
  film.addEventListener('pause', showState);
  showState();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        film.pause();
      } else if (!isHeldByVisitor) {
        play(film);
      }
    }).observe(film);
  }
  return button;
}

/**
 * Builds the panel the first time.
 *
 * @param {object} actions Where the two buttons go.
 * @param {Function} actions.onSeeMenu Called by See menu.
 * @param {Function} actions.onOrder Called by Order online.
 * @returns {HTMLElement} The panel.
 */
function buildHero({ onSeeMenu, onOrder }) {
  const film = buildFilm();
  statusLine = el('p', { class: 'hero-video__status' });
  return el('section', { class: 'hero-video', 'aria-labelledby': 'hero-title' }, [
    film,
    el('div', { class: 'hero-video__shade', 'aria-hidden': 'true' }),
    el('div', { class: 'hero-video__content' }, [
      el('p', { class: 'hero-video__eyebrow', text: 'A Houston tradition since 1967' }),
      el('h1', { class: 'hero-video__title', id: 'hero-title' }, [
        'Order House of Pies, ',
        el('span', { class: 'hero-video__title-line', text: 'however you like it' }),
      ]),
      el('div', { class: 'hero-video__actions' }, [
        el(
          'button',
          { class: 'button hero-video__button', type: 'button', onClick: onSeeMenu },
          'See menu'
        ),
        el(
          'button',
          { class: 'button hero-video__button', type: 'button', onClick: onOrder },
          'Order online'
        ),
      ]),
      statusLine,
    ]),
    buildPauseButton(film),
  ]);
}

/**
 * The panel, with the open count brought up to date.
 *
 * @param {object} options What it shows and does.
 * @param {string} options.status How many restaurants are open, in a sentence.
 * @param {Function} options.onSeeMenu Called by See menu.
 * @param {Function} options.onOrder Called by Order online.
 * @returns {HTMLElement} The panel, the same element every time.
 */
export function heroVideo({ status, onSeeMenu, onOrder }) {
  if (hero === null) {
    hero = buildHero({ onSeeMenu, onOrder });
  }
  statusLine.textContent = status;
  return hero;
}

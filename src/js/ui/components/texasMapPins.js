/**
 * The restaurant pins on the map, numbered to match the list beside it, and the
 * bubbles that stand in for pins too close together to tell apart.
 *
 * A pin is a button whose point sits on the restaurant. Pressing a bubble is handled by
 * ui/components/texasMap.js, which zooms in until the pins inside it come apart.
 */

import { el, placeAt, svgEl } from '../dom.js';
import { clusterPoints, project, toScreen } from '../../domain/geo.js';

/** Pins closer than this on screen, in pixels, merge into one bubble. */
const CLUSTER_RADIUS_PX = 34;

/** A pin's size in pixels. The point at the bottom marks the restaurant. */
export const PIN_SIZE = { width: 30, height: 40 };

/** How much bigger the selected pin is drawn. Matches the scale in findRestaurant.css. */
const SELECTED_GROWTH = 1.25;

/** A bubble's width and height in pixels. */
const BUBBLE_SIZE = 38;

/** A pin's outline: round at the top, narrowing to a point at the bottom. */
const PIN_OUTLINE =
  'M15 1C7.3 1 1 7.1 1 14.7c0 9.6 11.9 22 13.1 23.3a1.2 1.2 0 0 0 1.8 0C17.1 36.7 29 24.3 29 14.7 29 7.1 22.7 1 15 1Z';

/**
 * Builds a pin for every restaurant, and as many bubbles as could ever be needed.
 *
 * @param {object[]} locations The restaurants, each with id, name, street, lon, and lat.
 * @param {Function} onSelect Called with a restaurant's id when its pin is pressed.
 * @returns {{pins: object[], bubbles: HTMLButtonElement[]}} The pins, each with its id,
 *   map point, and element, and the bubbles, hidden until they are needed.
 */
export function buildPins(locations, onSelect) {
  const pins = locations.map((location, index) => {
    const number = el('span', { class: 'texas-map__pin-number', text: String(index + 1) });
    const node = el(
      'button',
      {
        class: 'texas-map__pin',
        type: 'button',
        'aria-label': `${location.name}, ${location.street}`,
        onClick: () => onSelect(location.id),
      },
      [
        el('span', { class: 'texas-map__pin-body' }, [
          svgEl(
            'svg',
            { class: 'texas-map__pin-shape', viewBox: '0 0 30 40', 'aria-hidden': 'true' },
            [svgEl('path', { d: PIN_OUTLINE })]
          ),
          number,
        ]),
      ]
    );
    return {
      id: location.id,
      point: project(location.lon, location.lat),
      node,
      number,
      isSelected: false,
    };
  });
  const bubbles = locations.map(() =>
    el('button', { class: 'texas-map__cluster', type: 'button', hidden: true })
  );
  return { pins, bubbles };
}

/**
 * Numbers the pins in the order the list shows the restaurants.
 *
 * @param {object[]} pins The pins.
 * @param {string[]} orderedIds Restaurant ids, first to last.
 * @returns {void}
 */
export function numberPins(pins, orderedIds) {
  for (const pin of pins) {
    pin.number.textContent = String(orderedIds.indexOf(pin.id) + 1);
  }
}

/**
 * Marks one pin as the restaurant being looked at: drawn bigger, darker, and on top.
 *
 * @param {object[]} pins The pins.
 * @param {string|null} id The restaurant's id, or null for none.
 * @returns {void}
 */
export function selectPin(pins, id) {
  for (const pin of pins) {
    pin.isSelected = pin.id === id;
    pin.node.classList.toggle('texas-map__pin--selected', pin.isSelected);
  }
}

/**
 * Places the pins for a view, merging any that crowd together into a numbered bubble.
 *
 * @param {object[]} pins The pins.
 * @param {HTMLButtonElement[]} bubbles The bubbles.
 * @param {{cx: number, cy: number, scale: number}} view The current view.
 * @param {{width: number, height: number}} size The map's size in pixels.
 * @returns {Array<{x: number, y: number, width: number, height: number}>} The room the
 *   pins and bubbles take up, by their middles, so names on the map can keep clear.
 */
export function layoutPins(pins, bubbles, view, size) {
  const spots = pins.map((pin) => ({ id: pin.id, ...toScreen(view, pin.point, size) }));
  const crowded = clusterPoints(spots, CLUSTER_RADIUS_PX).filter((group) => group.ids.length > 1);
  const hiddenIds = new Set(crowded.flatMap((group) => group.ids));
  const taken = [];
  pins.forEach((pin, index) => {
    const spot = spots[index];
    pin.node.hidden = hiddenIds.has(pin.id);
    placeAt(pin.node, spot);
    if (!pin.node.hidden) {
      const growth = pin.isSelected ? SELECTED_GROWTH : 1;
      const height = PIN_SIZE.height * growth;
      taken.push({ x: spot.x, y: spot.y - height / 2, width: PIN_SIZE.width * growth, height });
    }
  });
  bubbles.forEach((bubble, index) => {
    const group = crowded[index];
    bubble.hidden = !group;
    if (group) {
      bubble.textContent = String(group.ids.length);
      bubble.dataset.ids = group.ids.join(' ');
      bubble.setAttribute(
        'aria-label',
        `${group.ids.length} restaurants here. Zoom in to see them.`
      );
      placeAt(bubble, group);
      taken.push({ x: group.x, y: group.y, width: BUBBLE_SIZE, height: BUBBLE_SIZE });
    }
  });
  return taken;
}

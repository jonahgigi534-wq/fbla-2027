/**
 * The Texas map on the Find a restaurant screen, with a pin for every restaurant.
 *
 * It opens on the whole state. At that distance the six restaurants, all around
 * Houston, would sit on top of each other, so pins that crowd together become one
 * numbered bubble, and pressing it zooms in until they come apart. The map can be
 * dragged, zoomed with the wheel or the plus and minus buttons, and moved with the
 * arrow keys once it has focus.
 *
 * Every pin is a button named for its restaurant, so the map is usable without seeing
 * it. The list beside it on the screen offers the same choices.
 */

import { el } from '../dom.js';
import {
  boundsOf,
  clusterPoints,
  fitView,
  project,
  toScreen,
  zoomAround,
} from '../../domain/geo.js';
import { TEXAS_OUTLINE } from '../../data/texasMap.js';
import { drawLabels, drawShapes } from './texasMapDrawing.js';
import { attachGestures, buildZoomButtons } from './texasMapControls.js';

/** Pins closer than this on screen, in pixels, merge into one bubble. */
const CLUSTER_RADIUS_PX = 34;

/** Room kept around whatever the map fits to, in pixels. */
const EDGE_PADDING_PX = 56;

/** How far out and in the map can go, as multiples of the whole state view. */
const ZOOM_RANGE = { out: 0.7, in: 48 };

/** How close a single restaurant is shown, as a multiple of the whole state view. */
const STREET_ZOOM = 16;

/** Zoom levels at which more names appear, as multiples of the whole state view. */
const DETAIL_ZOOM = { region: 2.4, street: 7 };

/** How long a flight from one view to another takes. */
const FLY_MS = 750;

/**
 * Whether the visitor has asked their computer for less motion.
 *
 * @returns {boolean} True when the map should jump rather than fly.
 */
function prefersStill() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/**
 * Smooth start and smooth stop.
 *
 * @param {number} t Progress from 0 to 1.
 * @returns {number} Eased progress.
 */
function easeInOut(t) {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * Moves an overlay element to a spot on the map.
 *
 * @param {HTMLElement} node The element.
 * @param {{x: number, y: number}} spot Pixels from the map's top left corner.
 * @returns {void}
 */
function placeAt(node, spot) {
  node.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
}

/**
 * Builds one restaurant's pin.
 *
 * @param {object} location A restaurant from data/locations.js.
 * @param {Function} onSelect Called when the pin is pressed.
 * @returns {HTMLButtonElement} The pin.
 */
function buildPin(location, onSelect) {
  return el(
    'button',
    {
      class: 'texas-map__pin',
      type: 'button',
      'aria-label': `${location.name}, ${location.street}`,
      onClick: onSelect,
    },
    [
      el('span', { class: 'texas-map__pin-head', 'aria-hidden': 'true' }),
      el('span', { class: 'texas-map__pin-name', text: location.name, 'aria-hidden': 'true' }),
    ]
  );
}

/**
 * Draws everything for the current view: the shapes, the names, the pins, and the
 * bubbles that stand in for crowded pins.
 *
 * @param {object} map The map's parts and state.
 * @returns {void}
 */
function renderMap(map) {
  const { view, size, home } = map;
  if (!view) {
    return;
  }
  const width = size.width / view.scale;
  const height = size.height / view.scale;
  map.shapes.setAttribute(
    'viewBox',
    `${view.cx - width / 2} ${view.cy - height / 2} ${width} ${height}`
  );
  const zoom = view.scale / home.scale;
  map.root.dataset.detail =
    zoom >= DETAIL_ZOOM.street ? 'street' : zoom >= DETAIL_ZOOM.region ? 'region' : 'state';
  for (const label of map.labels) {
    placeAt(label.node, toScreen(view, label.point, size));
  }
  if (map.place) {
    placeAt(map.placeMarker, toScreen(view, map.place.point, size));
  }
  layoutPins(map);
}

/**
 * Places the pins, merging any that crowd together into a numbered bubble.
 *
 * @param {object} map The map's parts and state.
 * @returns {void}
 */
function layoutPins(map) {
  const spots = map.pins.map((pin) => ({ id: pin.id, ...toScreen(map.view, pin.point, map.size) }));
  const groups = clusterPoints(spots, CLUSTER_RADIUS_PX);
  const crowded = groups.filter((group) => group.ids.length > 1);
  const hiddenIds = new Set(crowded.flatMap((group) => group.ids));
  map.pins.forEach((pin, index) => {
    pin.node.hidden = hiddenIds.has(pin.id);
    placeAt(pin.node, spots[index]);
  });
  map.bubbles.forEach((bubble, index) => {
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
    }
  });
}

/**
 * Moves the map to a view at once, stopping any flight under way.
 *
 * @param {object} map The map's parts and state.
 * @param {{cx: number, cy: number, scale: number}} view Where to go.
 * @returns {void}
 */
function jumpTo(map, view) {
  window.cancelAnimationFrame(map.frame);
  map.frame = null;
  map.view = view;
  renderMap(map);
}

/**
 * Flies the map to a view, zooming on a log scale so the speed feels even.
 *
 * @param {object} map The map's parts and state.
 * @param {{cx: number, cy: number, scale: number}} target Where to go.
 * @returns {void}
 */
function flyTo(map, target) {
  if (!map.view || prefersStill()) {
    jumpTo(map, target);
    return;
  }
  window.cancelAnimationFrame(map.frame);
  const from = map.view;
  const started = performance.now();
  const step = (now) => {
    const t = easeInOut(Math.min(1, (now - started) / FLY_MS));
    map.view = {
      cx: from.cx + (target.cx - from.cx) * t,
      cy: from.cy + (target.cy - from.cy) * t,
      scale: from.scale * (target.scale / from.scale) ** t,
    };
    renderMap(map);
    map.frame = t < 1 ? window.requestAnimationFrame(step) : null;
  };
  map.frame = window.requestAnimationFrame(step);
}

/**
 * The view that fits a set of map points, never closer than street level.
 *
 * @param {object} map The map's parts and state.
 * @param {Array<{x: number, y: number}>} points Map units.
 * @returns {{cx: number, cy: number, scale: number}} The view.
 */
function viewFitting(map, points) {
  return fitView(boundsOf(points), map.size, EDGE_PADDING_PX, map.home.scale * STREET_ZOOM);
}

/**
 * Zooms by a factor around a spot, or around the middle when none is given.
 *
 * @param {object} map The map's parts and state.
 * @param {number} factor More than 1 zooms in.
 * @param {{x: number, y: number}} [anchor] Pixels from the middle of the map.
 * @param {boolean} [isSmooth] Fly rather than jump.
 * @returns {void}
 */
function zoomBy(map, factor, anchor = { x: 0, y: 0 }, isSmooth = false) {
  if (!map.view) {
    return;
  }
  const limits = { min: map.home.scale * ZOOM_RANGE.out, max: map.home.scale * ZOOM_RANGE.in };
  const target = zoomAround(map.view, factor, anchor, limits);
  if (isSmooth) {
    flyTo(map, target);
  } else {
    jumpTo(map, target);
  }
}

/**
 * Keeps the map's idea of its own size current, and opens on the whole state the
 * first time it has one.
 *
 * @param {object} map The map's parts and state.
 * @returns {void}
 */
function watchSize(map) {
  const measure = () => {
    const box = map.root.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      return;
    }
    map.size = { width: box.width, height: box.height };
    map.home = fitView(map.texasBounds, map.size, EDGE_PADDING_PX / 2, Infinity);
    if (!map.view) {
      map.view = map.home;
    }
    renderMap(map);
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(measure).observe(map.root);
  } else {
    window.addEventListener('resize', measure);
  }
}

/**
 * Builds the map.
 *
 * @param {object} options What it shows and does.
 * @param {object[]} options.locations The restaurants, each with id, lon, and lat.
 * @param {Function} options.onSelect Called with a restaurant's id when its pin is pressed.
 * @returns {object} The element, and what the screen can ask of it: select, show a
 *   restaurant, show a searched place, or show every restaurant.
 */
export function createTexasMap({ locations, onSelect }) {
  const { layer, labels } = drawLabels();
  const map = {
    shapes: drawShapes(),
    labels,
    pins: locations.map((location) => ({
      id: location.id,
      point: project(location.lon, location.lat),
      node: buildPin(location, () => onSelect(location.id)),
    })),
    bubbles: locations.map(() =>
      el('button', { class: 'texas-map__cluster', type: 'button', hidden: true })
    ),
    placeMarker: el('div', { class: 'texas-map__place', hidden: true, 'aria-hidden': 'true' }),
    texasBounds: boundsOf(TEXAS_OUTLINE.map(([lon, lat]) => project(lon, lat))),
    size: { width: 0, height: 0 },
    view: null,
    home: null,
    place: null,
    frame: null,
  };
  const pointsFor = (ids) => map.pins.filter((pin) => ids.includes(pin.id)).map((pin) => pin.point);
  for (const bubble of map.bubbles) {
    bubble.addEventListener('click', () =>
      flyTo(map, viewFitting(map, pointsFor(bubble.dataset.ids.split(' '))))
    );
  }
  map.root = el(
    'div',
    {
      class: 'texas-map',
      role: 'region',
      tabindex: '0',
      'aria-label': 'Map of Texas with every House of Pies. Use the arrow keys to move it.',
    },
    [
      map.shapes,
      layer,
      el('div', { class: 'texas-map__pins' }, [
        map.placeMarker,
        ...map.pins.map((pin) => pin.node),
        ...map.bubbles,
      ]),
      buildZoomButtons((factor) => zoomBy(map, factor, undefined, true)),
    ]
  );
  watchSize(map);
  attachGestures(map.root, {
    view: () => map.view,
    move: (view, isSmooth) => (isSmooth ? flyTo(map, view) : jumpTo(map, view)),
    zoom: (factor, anchor, isSmooth) => zoomBy(map, factor, anchor, isSmooth),
  });

  return {
    element: map.root,
    select(id) {
      for (const pin of map.pins) {
        pin.node.classList.toggle('texas-map__pin--selected', pin.id === id);
      }
    },
    showLocation(id) {
      if (map.view) {
        flyTo(map, viewFitting(map, pointsFor([id])));
      }
    },
    showPlace(place, nearestId) {
      map.place = place ? { ...place, point: project(place.lon, place.lat) } : null;
      map.placeMarker.hidden = !place;
      map.placeMarker.textContent = place ? place.label : '';
      for (const label of map.labels) {
        const isCovered = place !== null && label.node.textContent === place.label;
        label.node.classList.toggle('texas-map__label--covered', isCovered);
      }
      if (place && map.view) {
        flyTo(map, viewFitting(map, [map.place.point, ...pointsFor([nearestId])]));
      }
    },
    showAll() {
      if (map.view) {
        flyTo(
          map,
          viewFitting(
            map,
            map.pins.map((pin) => pin.point)
          )
        );
      }
    },
  };
}

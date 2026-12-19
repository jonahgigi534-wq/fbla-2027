/**
 * The map on the Find a restaurant screen, with a numbered pin for every restaurant.
 *
 * It opens on Houston, where all six restaurants are, drawn in detail from
 * OpenStreetMap: highways, streets, bayous, lakes, parks, and the airports. Zoomed out
 * past the city it gives way to a hand drawn map of Texas, and pins that crowd together
 * become one numbered bubble, which zooms in until they come apart when pressed. The
 * map can be dragged, zoomed with the wheel or the plus and minus buttons, and moved
 * with the arrow keys once it has focus.
 *
 * Every pin is a button named for its restaurant, so the map is usable without seeing
 * it. The list beside it on the screen offers the same choices, under the same numbers.
 */

import { el, placeAt } from '../dom.js';
import { boundsOf, fitView, project, toScreen, zoomAround } from '../../domain/geo.js';
import { TEXAS_OUTLINE } from '../../data/texasMap.js';
import { drawShapes } from './texasMapDrawing.js';
import { buildCanvas, showView } from './texasMapCanvas.js';
import { drawLabels, measureLabels, placeLabels } from './texasMapLabels.js';
import { PIN_SIZE, buildPins, layoutPins, numberPins, selectPin } from './texasMapPins.js';
import { attachGestures, buildZoomButtons } from './texasMapControls.js';

/**
 * Room kept around whatever the map fits to, in pixels: more on the right, where the
 * zoom buttons and the pie assistant's button sit over the map.
 */
const FIT_PADDING = { top: 56, right: 96, bottom: 56, left: 56 };

/** Room kept around Texas when working out how far out the map may go, in pixels. */
const HOME_PADDING_PX = 28;

/** Each fit is worked out this many times over, closing in on room for every mark. */
const FIT_PASSES = 3;

/** How far out the map can go, as a share of the view that fits all of Texas. */
const FARTHEST_ZOOM = 0.7;

/**
 * Zoom levels in pixels per map unit, where a map unit is about a kilometer: the
 * closest the map goes, and how close one restaurant is shown.
 */
const SCALES = { closest: 64, restaurant: 26 };

/** Half the width of the dot marking a searched place, in pixels. */
const PLACE_DOT_RADIUS_PX = 7;

/** How long a flight from one view to another takes. */
const FLY_MS = 750;

/**
 * Whether the visitor has asked their computer for less motion.
 *
 * @returns {boolean} True when the map should jump, not fly.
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
 * Shows the current view: the map itself, the pins, the searched place, and the names
 * that fit around them. While the map moves, the drawing slides instead of being drawn
 * again (see texasMapCanvas.js).
 *
 * @param {object} map The map's parts and state.
 * @param {boolean} [isMoving] True for a frame of a drag, a zoom, or a flight.
 * @returns {void}
 */
function renderMap(map, isMoving = false) {
  const { view, size } = map;
  if (!view) {
    return;
  }
  const layers = showView(map, isMoving, () => renderMap(map));
  const keepClear = [...map.controlBoxes, ...layoutPins(map.pins, map.bubbles, view, size)];
  if (map.place) {
    const spot = toScreen(view, map.place.point, size);
    placeAt(map.placeMarker, spot);
    const { width: markerWidth, height: markerHeight } = map.place;
    const middle = spot.x - PLACE_DOT_RADIUS_PX + markerWidth / 2;
    keepClear.push({ x: middle, y: spot.y, width: markerWidth, height: markerHeight });
  }
  placeLabels(map.labels, {
    view,
    size,
    keepClear,
    isHoustonShown: layers.includes('houston'),
    coveredName: map.place?.label ?? null,
  });
}

/**
 * Moves the map to a view at once, stopping any flight under way.
 *
 * @param {object} map The map's parts and state.
 * @param {{cx: number, cy: number, scale: number}} view Where to go.
 * @param {boolean} [isMoving] True when more moves are likely to follow, as in a drag.
 * @returns {void}
 */
function jumpTo(map, view, isMoving = false) {
  window.cancelAnimationFrame(map.frame);
  map.frame = null;
  map.view = view;
  renderMap(map, isMoving);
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
    renderMap(map, t < 1);
    map.frame = t < 1 ? window.requestAnimationFrame(step) : null;
  };
  map.frame = window.requestAnimationFrame(step);
}

/**
 * The view that fits a set of spots, never closer than one restaurant is shown. A spot
 * can say how far what marks it reaches above it or to its right, in pixels, such as a
 * pin standing up from its restaurant or a searched place's name, and the whole mark
 * is kept in view. How far that is in map units depends on the zoom being worked out,
 * so the fit is worked out a few times, each from the zoom before.
 *
 * @param {object} map The map's parts and state.
 * @param {Array<{x: number, y: number, above?: number, right?: number}>} spots Map
 *   units, and pixels for above and right.
 * @returns {{cx: number, cy: number, scale: number}} The view.
 */
function viewFitting(map, spots) {
  const withMarks = (scale) =>
    boundsOf(
      spots.flatMap((spot) => [
        spot,
        { x: spot.x + (spot.right ?? 0) / scale, y: spot.y - (spot.above ?? 0) / scale },
      ])
    );
  let view = { scale: Infinity };
  for (let pass = 0; pass < FIT_PASSES; pass += 1) {
    view = fitView(withMarks(view.scale), map.size, FIT_PADDING, SCALES.restaurant);
  }
  return view;
}

/**
 * Shows a set of map points, and keeps them in view if the map changes size, until the
 * customer moves the map themselves.
 *
 * @param {object} map The map's parts and state.
 * @param {Array<{x: number, y: number}>} points Map units.
 * @returns {void}
 */
function fitTo(map, points) {
  map.fitTarget = points;
  if (map.view) {
    flyTo(map, viewFitting(map, points));
  }
}

/**
 * Zooms by a factor around a spot, or around the middle when none is given.
 *
 * @param {object} map The map's parts and state.
 * @param {number} factor More than 1 zooms in.
 * @param {{x: number, y: number}} [anchor] Pixels from the middle of the map.
 * @param {boolean} [isSmooth] Fly instead of jumping.
 * @returns {void}
 */
function zoomBy(map, factor, anchor = { x: 0, y: 0 }, isSmooth = false) {
  if (!map.view) {
    return;
  }
  const limits = { min: map.home.scale * FARTHEST_ZOOM, max: SCALES.closest };
  const target = zoomAround(map.view, factor, anchor, limits);
  if (isSmooth) {
    flyTo(map, target);
  } else {
    jumpTo(map, target, true);
  }
}

/**
 * Keeps the map's idea of its own size current. The first time it has one, it notes
 * how big every name is. Until the customer moves the map, a change of size fits the
 * map again to whatever it was asked to show, all the restaurants at first.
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
    map.home = fitView(map.texasBounds, map.size, HOME_PADDING_PX, Infinity);
    map.controlBoxes = map.controls.map((node) => {
      const room = node.getBoundingClientRect();
      return {
        x: room.left - box.left + room.width / 2,
        y: room.top - box.top + room.height / 2,
        width: room.width,
        height: room.height,
      };
    });
    if (!map.view) {
      measureLabels(map.labels);
      map.fitTarget ??= map.pinSpots;
    }
    if (map.fitTarget) {
      jumpTo(map, viewFitting(map, map.fitTarget));
    } else {
      renderMap(map);
    }
  };
  if ('ResizeObserver' in window) {
    new ResizeObserver(measure).observe(map.root);
  } else {
    window.addEventListener('resize', measure);
  }
  document.fonts?.ready.then(() => {
    measureLabels(map.labels);
    renderMap(map);
  });
}

/**
 * Builds the map.
 *
 * @param {object} options What it shows and does.
 * @param {object[]} options.locations The restaurants, each with id, name, street, lon,
 *   and lat.
 * @param {Function} options.onSelect Called with a restaurant's id when its pin is pressed.
 * @returns {object} The element, and what the screen can ask of it: number the pins,
 *   select one, show a restaurant, show a searched place, or show every restaurant.
 */
export function createTexasMap({ locations, onSelect }) {
  const { layer, labels } = drawLabels();
  const { pins, bubbles } = buildPins(locations, onSelect);
  const map = {
    shapes: drawShapes(),
    labels,
    pins,
    bubbles,
    placeMarker: el('div', { class: 'texas-map__place', hidden: true, 'aria-hidden': 'true' }),
    texasBounds: boundsOf(TEXAS_OUTLINE.map(([lon, lat]) => project(lon, lat))),
    size: { width: 0, height: 0 },
    view: null,
    home: null,
    place: null,
    frame: null,
    pinSpots: pins.map((pin) => ({ ...pin.point, above: PIN_SIZE.height })),
    fitTarget: null,
    controls: [],
    controlBoxes: [],
    lineScale: null,
    drawnView: null,
    drawnLayers: [],
    settleTimer: null,
  };
  map.canvas = buildCanvas(map.shapes);
  const spotsFor = (ids) => map.pinSpots.filter((_, index) => ids.includes(pins[index].id));
  map.fitTarget = map.pinSpots;
  for (const bubble of bubbles) {
    bubble.addEventListener('click', () => fitTo(map, spotsFor(bubble.dataset.ids.split(' '))));
  }
  // A move the customer makes stops the map fitting itself to anything.
  const byHand =
    (move) =>
    (...args) => {
      map.fitTarget = null;
      move(...args);
    };
  // The zoom buttons and the credit sit over the map, so no name is written under them.
  map.controls = [
    buildZoomButtons(byHand((factor) => zoomBy(map, factor, undefined, true))),
    el('p', { class: 'texas-map__credit', text: '© OpenStreetMap contributors' }),
  ];
  map.root = el(
    'div',
    {
      class: 'texas-map',
      role: 'region',
      tabindex: '0',
      'aria-label': 'Map of every House of Pies. Use the arrow keys to move it.',
    },
    [
      map.canvas,
      layer,
      el('div', { class: 'texas-map__pins' }, [
        map.placeMarker,
        ...pins.map((pin) => pin.node),
        ...bubbles,
      ]),
      ...map.controls,
    ]
  );
  watchSize(map);
  attachGestures(map.root, {
    view: () => map.view,
    move: byHand((view, isSmooth) => (isSmooth ? flyTo(map, view) : jumpTo(map, view, true))),
    zoom: byHand((factor, anchor, isSmooth) => zoomBy(map, factor, anchor, isSmooth)),
  });

  return {
    element: map.root,
    setOrder(ids) {
      numberPins(pins, ids);
    },
    select(id) {
      selectPin(pins, id);
      renderMap(map, map.frame !== null);
    },
    showLocation(id) {
      const [point] = spotsFor([id]);
      if (!map.view) {
        map.fitTarget = [point];
        return;
      }
      map.fitTarget = null;
      const scale = Math.min(SCALES.closest, Math.max(map.view.scale, SCALES.restaurant));
      flyTo(map, { cx: point.x, cy: point.y - PIN_SIZE.height / 2 / scale, scale });
    },
    showPlace(place, nearestId) {
      map.placeMarker.hidden = !place;
      map.placeMarker.textContent = place ? place.label : '';
      map.place = place
        ? {
            label: place.label,
            point: project(place.lon, place.lat),
            width: map.placeMarker.offsetWidth,
            height: map.placeMarker.offsetHeight,
          }
        : null;
      if (place) {
        const placeSpot = { ...map.place.point, right: map.place.width - PLACE_DOT_RADIUS_PX };
        fitTo(map, [placeSpot, ...spotsFor([nearestId])]);
      }
    },
    showAll() {
      fitTo(map, map.pinSpots);
    },
  };
}

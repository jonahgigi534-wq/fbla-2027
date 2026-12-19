/**
 * Keeps the map quick to move. Drawing the detailed map of Houston is slow, so it is
 * not drawn again for every frame of a drag, a zoom, or a flight. Instead the drawing,
 * made a little bigger than the map on every side, slides and stretches as a single
 * picture the graphics card can move for free, and is drawn again, sharp, once the map
 * comes to rest. While it moves it is never drawn again, since that is what makes a
 * map stutter; if a long drag goes past the edge of the drawing, the gap shows as
 * plain land for the moment until the map stops.
 *
 * ui/components/texasMap.js calls showView for every view. findRestaurant.css sizes
 * the canvas to match OVERSCAN.
 */

import { el } from '../dom.js';
import { setLineScale } from './texasMapDrawing.js';
import { layersFor } from './texasMapLayers.js';

/**
 * How far the drawing reaches past each edge of the map, as a share of the map's size,
 * so a drag shows map and not empty space. The inset of .texas-map__canvas matches it.
 */
export const OVERSCAN = 0.35;

/** How long the map must be still before it is drawn again, sharp. */
const SETTLE_MS = 140;

/**
 * How far the picture may be stretched or shrunk before it is drawn again mid move,
 * which only a long run of wheel turns in one direction reaches.
 */
const MOST_STRETCH = 4;

/**
 * The box the drawing sits in, which moves as one piece.
 *
 * @param {SVGSVGElement} shapes The drawing from drawShapes.
 * @returns {HTMLElement} The canvas.
 */
export function buildCanvas(shapes) {
  return el('div', { class: 'texas-map__canvas' }, [shapes]);
}

/**
 * Draws the map for a view: sets what part of the drawing shows, the width of its
 * lines, and its layers of detail.
 *
 * @param {object} map The map's parts and state.
 * @param {{cx: number, cy: number, scale: number}} [view] The view, the current one
 *   unless another is given.
 * @returns {void}
 */
function drawNow(map, view = map.view) {
  const { size } = map;
  const drawn = {
    width: size.width * (1 + 2 * OVERSCAN),
    height: size.height * (1 + 2 * OVERSCAN),
  };
  const width = drawn.width / view.scale;
  const height = drawn.height / view.scale;
  map.shapes.setAttribute(
    'viewBox',
    `${view.cx - width / 2} ${view.cy - height / 2} ${width} ${height}`
  );
  if (map.lineScale !== view.scale) {
    setLineScale(map.shapes, view.scale);
    map.lineScale = view.scale;
  }
  map.drawnLayers = layersFor(view, drawn);
  const shown = map.drawnLayers.join(' ');
  if (map.root.dataset.show !== shown) {
    map.root.dataset.show = shown;
  }
  map.canvas.style.transform = '';
  map.drawnView = view;
}

/**
 * Moves the last drawing to stand for the current view without drawing it again.
 *
 * @param {object} map The map's parts and state.
 * @returns {boolean} False when the drawing would be stretched too far to stand in.
 */
function slideDrawing(map) {
  const { view, drawnView } = map;
  const stretch = view.scale / drawnView.scale;
  if (stretch > MOST_STRETCH || stretch < 1 / MOST_STRETCH) {
    return false;
  }
  const shift = {
    x: (drawnView.cx - view.cx) * view.scale,
    y: (drawnView.cy - view.cy) * view.scale,
  };
  map.canvas.style.transform = `translate(${shift.x.toFixed(1)}px, ${shift.y.toFixed(1)}px) scale(${stretch.toFixed(4)})`;
  return true;
}

/**
 * Shows the current view. While the map is moving the last drawing slides into place,
 * and the map is drawn again once it has been still for a moment.
 *
 * @param {object} map The map's parts and state.
 * @param {boolean} isMoving True for a frame of a drag, a zoom, or a flight.
 * @param {Function} onSettle Called once the map is drawn again after coming to rest.
 * @returns {string[]} The layers of detail drawn, such as ['houston', 'mid'].
 */
export function showView(map, isMoving, onSettle) {
  window.clearTimeout(map.settleTimer);
  if (!isMoving || !map.drawnView || !slideDrawing(map)) {
    drawNow(map);
  }
  if (isMoving) {
    map.settleTimer = window.setTimeout(() => {
      drawNow(map);
      onSettle();
    }, SETTLE_MS);
  }
  return map.drawnLayers;
}

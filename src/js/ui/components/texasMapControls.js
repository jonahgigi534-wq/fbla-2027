/**
 * The ways to move the Texas map: dragging, the mouse wheel, the arrow and plus and
 * minus keys, and the zoom buttons in the corner.
 *
 * None of this knows how the map is drawn. ui/components/texasMap.js hands over the
 * current view and three moves, and these handlers only decide which move to make.
 */

import { el } from '../dom.js';

/** How far one press of plus or minus zooms. */
const ZOOM_STEP = 2;

/** How far one arrow key press moves the map, in pixels. */
const PAN_STEP_PX = 90;

/** How strongly one notch of the wheel zooms. */
const WHEEL_ZOOM_RATE = 0.0018;

/**
 * Lets the map be dragged with a mouse or finger.
 *
 * @param {HTMLElement} root The map element.
 * @param {object} moves What the map can do.
 * @returns {void}
 */
function attachDrag(root, moves) {
  let drag = null;
  root.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button') || !moves.view()) {
      return;
    }
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    root.setPointerCapture(event.pointerId);
    root.classList.add('texas-map--dragging');
  });
  root.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }
    const view = moves.view();
    const moved = { x: event.clientX - drag.x, y: event.clientY - drag.y };
    drag = { ...drag, x: event.clientX, y: event.clientY };
    moves.move(
      { ...view, cx: view.cx - moved.x / view.scale, cy: view.cy - moved.y / view.scale },
      false
    );
  });
  const endDrag = () => {
    drag = null;
    root.classList.remove('texas-map--dragging');
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
}

/**
 * Lets the map be dragged, zoomed with the wheel, and moved with the keyboard.
 *
 * @param {HTMLElement} root The map element.
 * @param {object} moves What the map can do.
 * @param {Function} moves.view Returns the current view, or null before the map has a size.
 * @param {Function} moves.move Called with a view and whether to fly there.
 * @param {Function} moves.zoom Called with a factor, a spot to keep still, and whether to fly.
 * @returns {void}
 */
export function attachGestures(root, moves) {
  attachDrag(root, moves);

  root.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const box = root.getBoundingClientRect();
      const anchor = {
        x: event.clientX - box.left - box.width / 2,
        y: event.clientY - box.top - box.height / 2,
      };
      moves.zoom(Math.exp(-event.deltaY * WHEEL_ZOOM_RATE), anchor, false);
    },
    { passive: false }
  );

  root.addEventListener('keydown', (event) => {
    const view = moves.view();
    if (event.target !== root || !view) {
      return;
    }
    const pans = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (pans[event.key]) {
      event.preventDefault();
      const [dx, dy] = pans[event.key];
      const distance = PAN_STEP_PX / view.scale;
      moves.move({ ...view, cx: view.cx + dx * distance, cy: view.cy + dy * distance }, true);
    } else if (event.key === '+' || event.key === '=' || event.key === '-') {
      event.preventDefault();
      moves.zoom(event.key === '-' ? 1 / ZOOM_STEP : ZOOM_STEP, undefined, true);
    }
  });
}

/**
 * Builds the plus and minus buttons.
 *
 * @param {Function} zoom Called with the factor to zoom by.
 * @returns {HTMLElement} The two buttons.
 */
export function buildZoomButtons(zoom) {
  const button = (label, sign, factor) =>
    el(
      'button',
      {
        class: 'texas-map__zoom-button',
        type: 'button',
        'aria-label': label,
        onClick: () => zoom(factor),
      },
      sign
    );
  return el('div', { class: 'texas-map__zoom' }, [
    button('Zoom in', '+', ZOOM_STEP),
    button('Zoom out', '−', 1 / ZOOM_STEP),
  ]);
}

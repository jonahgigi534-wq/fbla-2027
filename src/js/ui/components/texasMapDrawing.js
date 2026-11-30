/**
 * Draws the Texas map: the land, the Gulf, the highways, and the names written on it.
 *
 * Shapes are SVG in map units, so zooming is only a change of viewBox and the lines
 * keep their width. Names are ordinary text laid over the top, because text drawn
 * inside the SVG would grow and shrink with the zoom. ui/components/texasMap.js
 * places them each frame.
 */

import { el } from '../dom.js';
import { project } from '../../domain/geo.js';
import { PLACES } from '../../data/places.js';
import {
  GALVESTON_BAY,
  GULF,
  HIGHWAYS,
  HOUSTON_LOOPS,
  NEIGHBOR_BORDERS,
  REGION_LABELS,
  TEXAS_OUTLINE,
} from '../../data/texasMap.js';

/** The SVG namespace, which createElement does not use. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Far enough past Texas on every side that no view ever reaches the edge. */
const BACKDROP = { x: -4000, y: -4000, size: 8000 };

/**
 * Builds an SVG element.
 *
 * @param {string} tag SVG tag name.
 * @param {object} attributes Attributes to set.
 * @returns {SVGElement} The element.
 */
function svg(tag, attributes) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, String(value));
  }
  return node;
}

/**
 * Turns longitude and latitude pairs into SVG path data in map units.
 *
 * @param {number[][]} points Longitude and latitude pairs.
 * @param {boolean} isClosed Whether to join the last point back to the first.
 * @returns {string} Path data.
 */
function pathData(points, isClosed) {
  const steps = points.map(([lon, lat], index) => {
    const { x, y } = project(lon, lat);
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `${steps.join(' ')}${isClosed ? ' Z' : ''}`;
}

/**
 * A road, drawn twice: a pale casing underneath and the road itself on top.
 *
 * @param {number[][]} points The road's course.
 * @param {string} modifier Extra class, so the city ring roads can hide when far out.
 * @returns {SVGElement[]} The casing and the road.
 */
function road(points, modifier) {
  const d = pathData(points, false);
  return [
    svg('path', { d, class: `texas-map__road-casing ${modifier}` }),
    svg('path', { d, class: `texas-map__road ${modifier}` }),
  ];
}

/**
 * Builds the SVG with every shape in it.
 *
 * @returns {SVGSVGElement} The drawing. Its viewBox is set by the caller.
 */
export function drawShapes() {
  const drawing = svg('svg', {
    class: 'texas-map__shapes',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  drawing.append(
    svg('rect', {
      x: BACKDROP.x,
      y: BACKDROP.y,
      width: BACKDROP.size,
      height: BACKDROP.size,
      class: 'texas-map__land',
    }),
    svg('path', { d: pathData(GULF, true), class: 'texas-map__water' }),
    svg('path', { d: pathData(TEXAS_OUTLINE, true), class: 'texas-map__texas' }),
    svg('path', { d: pathData(GALVESTON_BAY, true), class: 'texas-map__water' }),
    ...NEIGHBOR_BORDERS.map((line) =>
      svg('path', { d: pathData(line, false), class: 'texas-map__border' })
    ),
    ...HIGHWAYS.flatMap((line) => road(line, 'texas-map__road--highway')),
    ...HOUSTON_LOOPS.flatMap((line) => road(line, 'texas-map__road--local'))
  );
  return drawing;
}

/**
 * Builds the names written on the map, each with the map point it belongs to.
 *
 * @returns {{layer: HTMLElement, labels: Array<{node: HTMLElement, point: {x: number, y: number}}>}}
 *   The layer to put over the drawing, and every name in it.
 */
export function drawLabels() {
  const named = [
    ...REGION_LABELS,
    ...PLACES.filter((place) => place.tier !== null).map((place) => ({
      ...place,
      kind: place.tier,
    })),
  ];
  const labels = named.map((place) => ({
    node: el('span', {
      class: `texas-map__label texas-map__label--${place.kind}`,
      text: place.name,
    }),
    point: project(place.lon, place.lat),
  }));
  return {
    layer: el(
      'div',
      { class: 'texas-map__labels', 'aria-hidden': 'true' },
      labels.map((label) => label.node)
    ),
    labels,
  };
}

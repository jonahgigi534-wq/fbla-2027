/**
 * Draws the map: the hand drawn state of Texas for the view from far out, and the
 * detailed map of Houston from OpenStreetMap for the view up close.
 *
 * Shapes are SVG in map units, so zooming is only a change of viewBox, and setLineScale
 * keeps lines the same width in pixels at every zoom. Each layer of detail shows once
 * the map is close enough for it, going by the data-show attribute
 * ui/components/texasMap.js keeps up to date, and findRestaurant.css decides what each
 * layer looks like.
 */

import { svgEl } from '../dom.js';
import { project } from '../../domain/geo.js';
import {
  GALVESTON_BAY,
  GULF,
  HIGHWAYS,
  NEIGHBOR_BORDERS,
  TEXAS_OUTLINE,
} from '../../data/texasMap.js';
import {
  HOUSTON_ORIGIN,
  HOUSTON_PARKS,
  HOUSTON_ROADS,
  HOUSTON_RUNWAYS,
  HOUSTON_STREAMS,
  HOUSTON_WATER,
} from '../../data/houstonMap.js';
import { HOUSTON_BOX } from './texasMapLayers.js';

/** Far enough past Texas on every side that no view ever reaches the edge. */
const BACKDROP = { x: -4000, y: -4000, size: 8000 };

/** The Houston path data counts in hundredths of a map unit. */
const HOUSTON_PATH_SCALE = 0.01;

/** How wide the soft border of the detailed map is, in map units: about 15 kilometers. */
const FADE_WIDTH = 14;

/** The id of the mask that fades the detailed map's border. findRestaurant.css uses it. */
const FADE_ID = 'texas-map-houston-fade';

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
 * A highway on the state map, drawn twice: a pale casing underneath and the road on top.
 *
 * @param {number[][]} points The highway's course.
 * @returns {SVGElement[]} The casing and the road.
 */
function stateHighway(points) {
  const d = pathData(points, false);
  return [
    svgEl('path', { d, class: 'texas-map__road-casing texas-map__road--state-map' }),
    svgEl('path', { d, class: 'texas-map__road texas-map__road--state-map' }),
  ];
}

/**
 * A gradient that is clear across the middle and fades out over the last stretch at
 * either end, for one direction of the fade.
 *
 * @param {string} id The gradient's id.
 * @param {boolean} isAcross True to run left to right, false to run top to bottom.
 * @param {number} length How long the box is that way, in map units.
 * @returns {SVGElement} The gradient.
 */
function fadeGradient(id, isAcross, length) {
  const edge = FADE_WIDTH / length;
  const stops = [
    [0, 'black'],
    [edge, 'white'],
    [1 - edge, 'white'],
    [1, 'black'],
  ];
  return svgEl(
    'linearGradient',
    { id, x1: 0, y1: 0, x2: isAcross ? 1 : 0, y2: isAcross ? 0 : 1 },
    stops.map(([offset, color]) => svgEl('stop', { offset, 'stop-color': color }))
  );
}

/**
 * The mask that fades the detailed map's border into the state map underneath, used
 * when the screen reaches past it. It is the product of two fades, one across and one
 * down, so every side and corner fades the same way.
 *
 * @param {{x: number, y: number, width: number, height: number}} box The area covered.
 * @returns {SVGElement} The definitions to put in the drawing.
 */
function drawFade(box) {
  const area = { ...box, maskUnits: 'userSpaceOnUse' };
  return svgEl('defs', {}, [
    fadeGradient(`${FADE_ID}-across`, true, box.width),
    fadeGradient(`${FADE_ID}-down`, false, box.height),
    svgEl('mask', { ...area, id: `${FADE_ID}-down-mask` }, [
      svgEl('rect', { ...box, fill: `url(#${FADE_ID}-down)` }),
    ]),
    svgEl('mask', { ...area, id: FADE_ID }, [
      svgEl('rect', {
        ...box,
        fill: `url(#${FADE_ID}-across)`,
        mask: `url(#${FADE_ID}-down-mask)`,
      }),
    ]),
  ]);
}

/**
 * The detailed map of Houston. A plain patch of land goes down first, so the hand drawn
 * coast and highways underneath do not show through it.
 *
 * @returns {SVGElement[]} The mask for its border, and the group itself, hidden until
 *   the map is close enough.
 */
function drawHouston() {
  const box = {
    x: HOUSTON_BOX.left,
    y: HOUSTON_BOX.top,
    width: HOUSTON_BOX.right - HOUSTON_BOX.left,
    height: HOUSTON_BOX.bottom - HOUSTON_BOX.top,
  };
  const shape = (d, className) => svgEl('path', { d, class: className });
  const roads = Object.entries(HOUSTON_ROADS);
  const { x, y } = HOUSTON_ORIGIN;
  const group = svgEl('g', { class: 'texas-map__houston' }, [
    svgEl('rect', { ...box, class: 'texas-map__houston-land' }),
    svgEl('g', { transform: `translate(${x} ${y}) scale(${HOUSTON_PATH_SCALE})` }, [
      shape(HOUSTON_PARKS, 'texas-map__park'),
      shape(HOUSTON_WATER, 'texas-map__water'),
      ...HOUSTON_STREAMS.map((tile) => shape(tile, 'texas-map__stream')),
      shape(HOUSTON_RUNWAYS, 'texas-map__runway'),
      // Every casing before any road, so where two roads meet neither is cut by the
      // other's edge. Each kind comes in tiles, so the browser skips those out of view.
      ...roads.flatMap(([kind, tiles]) =>
        tiles.map((tile) => shape(tile, `texas-map__road-casing texas-map__road--${kind}`))
      ),
      ...roads.flatMap(([kind, tiles]) =>
        tiles.map((tile) => shape(tile, `texas-map__road texas-map__road--${kind}`))
      ),
    ]),
  ]);
  return [drawFade(box), group];
}

/**
 * Keeps lines the same width in pixels at every zoom. findRestaurant.css gives each
 * width in pixels, times the size of one pixel in the drawing's units: --px on the
 * state map, and --px-fine in the detailed map, whose data counts in hundredths.
 * Scaling the widths this way, rather than asking the browser to keep strokes from
 * scaling, lets it draw the map several times faster.
 *
 * @param {SVGSVGElement} drawing The drawing from drawShapes.
 * @param {number} scale Pixels per map unit.
 * @returns {void}
 */
export function setLineScale(drawing, scale) {
  drawing.style.setProperty('--px', String(1 / scale));
  drawing.style.setProperty('--px-fine', String(1 / HOUSTON_PATH_SCALE / scale));
}

/**
 * Builds the SVG with every shape in it.
 *
 * @returns {SVGSVGElement} The drawing. Its viewBox is set by the caller.
 */
export function drawShapes() {
  const drawing = svgEl('svg', {
    class: 'texas-map__shapes',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  drawing.append(
    svgEl('rect', {
      x: BACKDROP.x,
      y: BACKDROP.y,
      width: BACKDROP.size,
      height: BACKDROP.size,
      class: 'texas-map__land',
    }),
    svgEl('path', { d: pathData(GULF, true), class: 'texas-map__water' }),
    svgEl('path', { d: pathData(TEXAS_OUTLINE, true), class: 'texas-map__texas' }),
    svgEl('path', { d: pathData(GALVESTON_BAY, true), class: 'texas-map__water' }),
    ...NEIGHBOR_BORDERS.map((line) =>
      svgEl('path', { d: pathData(line, false), class: 'texas-map__border' })
    ),
    ...HIGHWAYS.flatMap(stateHighway),
    ...drawHouston()
  );
  return drawing;
}

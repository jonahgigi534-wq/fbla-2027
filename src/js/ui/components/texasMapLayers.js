/**
 * Which layers of detail the map draws for a view.
 *
 * The detailed map of Houston covers a large box around the city, and its smaller
 * roads stop sooner, at the edges of smaller boxes. Each layer is drawn only once the
 * map is close enough for it and only where its data does not run out in plain view.
 * findRestaurant.css draws each layer named in the data-show attribute that
 * ui/components/texasMap.js writes from layersFor.
 */

import { project } from '../../domain/geo.js';
import { HOUSTON_AREA, HOUSTON_ROAD_AREAS } from '../../data/houstonMap.js';

/**
 * Turns an area given by longitude and latitude edges into a box in map units.
 *
 * @param {{west: number, south: number, east: number, north: number}} area The area.
 * @returns {{left: number, top: number, right: number, bottom: number}} The box.
 */
function boxOf(area) {
  const topLeft = project(area.west, area.north);
  const bottomRight = project(area.east, area.south);
  return { left: topLeft.x, top: topLeft.y, right: bottomRight.x, bottom: bottomRight.y };
}

/** The boxes the detailed map's data covers, in map units. */
const BOXES = {
  houston: boxOf(HOUSTON_AREA),
  secondary: boxOf(HOUSTON_ROAD_AREAS.secondary),
  tertiary: boxOf(HOUSTON_ROAD_AREAS.tertiary),
};

/**
 * Whether one box lies wholly inside another.
 *
 * @param {{left: number, top: number, right: number, bottom: number}} inner The box.
 * @param {{left: number, top: number, right: number, bottom: number}} outer The other.
 * @returns {boolean} True when nothing of inner is outside outer.
 */
function isInside(inner, outer) {
  return (
    inner.left >= outer.left &&
    inner.right <= outer.right &&
    inner.top >= outer.top &&
    inner.bottom <= outer.bottom
  );
}

/**
 * The layers of detail, each with the zoom it appears at, in pixels per map unit, and
 * whether it belongs on a screen showing a given box of the map.
 *
 * The detailed map of Houston shows while the middle of the screen is over it. Once
 * the screen reaches past it, edge is added too, which fades its border into the state
 * map so it never ends in a hard line. The smaller roads simply wait until the whole
 * screen is inside their box. Mid and near only widen the roads and bring in the
 * creeks as the map comes closer.
 */
const LAYERS = [
  {
    name: 'houston',
    from: 2,
    belongs: (seen) =>
      isInside({ left: seen.cx, right: seen.cx, top: seen.cy, bottom: seen.cy }, BOXES.houston),
  },
  { name: 'edge', from: 2, belongs: (seen) => !isInside(seen, BOXES.houston) },
  { name: 'mid', from: 8, belongs: () => true },
  { name: 'secondary', from: 8, belongs: (seen) => isInside(seen, BOXES.secondary) },
  { name: 'tertiary', from: 16, belongs: (seen) => isInside(seen, BOXES.tertiary) },
  { name: 'near', from: 28, belongs: () => true },
];

/**
 * The layers of detail to draw for a view.
 *
 * @param {{cx: number, cy: number, scale: number}} view The current view.
 * @param {{width: number, height: number}} size The map's size in pixels.
 * @returns {string[]} Layer names, such as ['houston', 'secondary'].
 */
export function layersFor(view, size) {
  const halfWidth = size.width / 2 / view.scale;
  const halfHeight = size.height / 2 / view.scale;
  const seen = {
    cx: view.cx,
    cy: view.cy,
    left: view.cx - halfWidth,
    right: view.cx + halfWidth,
    top: view.cy - halfHeight,
    bottom: view.cy + halfHeight,
  };
  return LAYERS.filter((layer) => view.scale >= layer.from && layer.belongs(seen)).map(
    (layer) => layer.name
  );
}

/** The box the detailed map of Houston covers, in map units. */
export const HOUSTON_BOX = BOXES.houston;

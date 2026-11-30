/**
 * The arithmetic behind the Find a restaurant map: turning longitude and latitude into
 * flat map units, measuring distances, reading a search, and working out what the map
 * shows at a given zoom.
 *
 * The map is flat. Longitude is squeezed by the cosine of a latitude through the middle
 * of Texas, which keeps the state the right shape without any real projection maths.
 * Distances do not use the flat map; they are measured on the globe.
 */

/** Map units per degree of latitude. */
const UNITS_PER_DEGREE = 100;

/** The point the map is measured from, near the middle of Texas. */
const ORIGIN = { lon: -99.5, lat: 31 };

/** How much narrower a degree of longitude is than one of latitude at that point. */
const LONGITUDE_SQUEEZE = Math.cos((ORIGIN.lat * Math.PI) / 180);

/** The Earth's mean radius, in miles. */
const EARTH_RADIUS_MILES = 3958.8;

/**
 * Turns a longitude and latitude into flat map units. North is up and y grows down,
 * the way the screen counts.
 *
 * @param {number} lon Degrees east, negative in the Americas.
 * @param {number} lat Degrees north.
 * @returns {{x: number, y: number}} Map units.
 */
export function project(lon, lat) {
  return {
    x: (lon - ORIGIN.lon) * UNITS_PER_DEGREE * LONGITUDE_SQUEEZE,
    y: (ORIGIN.lat - lat) * UNITS_PER_DEGREE,
  };
}

/**
 * The distance between two places along the ground.
 *
 * @param {{lon: number, lat: number}} from One place.
 * @param {{lon: number, lat: number}} to The other.
 * @returns {number} Miles.
 */
export function milesBetween(from, to) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const northSouth = radians(to.lat - from.lat);
  const eastWest = radians(to.lon - from.lon);
  const half =
    Math.sin(northSouth / 2) ** 2 +
    Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(eastWest / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(half));
}

/**
 * Reads what the customer typed into the search box: a ZIP code, or a town with or
 * without "TX" after it.
 *
 * @param {string} query What was typed.
 * @param {object} tables Where to look.
 * @param {object[]} tables.places Named places, each with name, lon, and lat.
 * @param {Object<string, number[]>} tables.zipPoints Exact ZIP codes.
 * @param {Object<string, number[]>} tables.zipAreas The first three digits of a ZIP.
 * @returns {{label: string, lon: number, lat: number, isApproximate: boolean}|null}
 *   The place, or null when nothing matches.
 */
export function findPlace(query, { places, zipPoints, zipAreas }) {
  const text = query.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
  if (text === '') {
    return null;
  }
  if (/^\d{5}$/.test(text)) {
    const exact = zipPoints[text];
    const area = zipAreas[text.slice(0, 3)];
    const point = exact ?? area;
    return point ? { label: text, lon: point[0], lat: point[1], isApproximate: !exact } : null;
  }
  const town = text.replace(/\s+(tx|texas)$/, '');
  if (town.length < 2) {
    return null;
  }
  const named =
    places.find((place) => place.name.toLowerCase() === town) ??
    places.find((place) => place.name.toLowerCase().startsWith(town));
  return named ? { label: named.name, lon: named.lon, lat: named.lat, isApproximate: false } : null;
}

/**
 * Puts the restaurants in order of distance from a place.
 *
 * @param {object[]} locations Restaurants, each with lon and lat.
 * @param {{lon: number, lat: number}} place Where to measure from.
 * @returns {Array<{location: object, miles: number}>} Nearest first. A new array.
 */
export function nearestFirst(locations, place) {
  return locations
    .map((location) => ({ location, miles: milesBetween(place, location) }))
    .sort((a, b) => a.miles - b.miles);
}

/**
 * Groups points that would sit on top of each other on screen.
 *
 * Each point joins the first group whose middle is within the radius, so the result
 * depends only on the order given, never on chance.
 *
 * @param {Array<{id: string, x: number, y: number}>} points Screen positions.
 * @param {number} radius How close, in pixels, two points can be before they merge.
 * @returns {Array<{ids: string[], x: number, y: number}>} The groups, each at the
 *   average of its members.
 */
export function clusterPoints(points, radius) {
  const groups = [];
  for (const point of points) {
    const near = groups.find((group) => Math.hypot(group.x - point.x, group.y - point.y) < radius);
    if (near) {
      const members = [...near.members, point];
      const index = groups.indexOf(near);
      groups[index] = {
        members,
        x: members.reduce((sum, member) => sum + member.x, 0) / members.length,
        y: members.reduce((sum, member) => sum + member.y, 0) / members.length,
      };
    } else {
      groups.push({ members: [point], x: point.x, y: point.y });
    }
  }
  return groups.map((group) => ({
    ids: group.members.map((member) => member.id),
    x: group.x,
    y: group.y,
  }));
}

/**
 * The smallest box that holds every point.
 *
 * @param {Array<{x: number, y: number}>} points Map units.
 * @returns {{minX: number, minY: number, maxX: number, maxY: number}} The box.
 */
export function boundsOf(points) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/**
 * The view that fits a box on a screen of a given size, centered, with room to spare.
 *
 * @param {{minX: number, minY: number, maxX: number, maxY: number}} bounds Map units.
 * @param {{width: number, height: number}} size The map's size in pixels.
 * @param {number} padding Pixels to keep clear on every side.
 * @param {number} maxScale The closest the map may zoom, in pixels per map unit.
 * @returns {{cx: number, cy: number, scale: number}} Center in map units, and pixels
 *   per map unit.
 */
export function fitView(bounds, size, padding, maxScale) {
  const spanX = Math.max(bounds.maxX - bounds.minX, 1e-6);
  const spanY = Math.max(bounds.maxY - bounds.minY, 1e-6);
  const usableWidth = Math.max(size.width - padding * 2, 1);
  const usableHeight = Math.max(size.height - padding * 2, 1);
  return {
    cx: (bounds.minX + bounds.maxX) / 2,
    cy: (bounds.minY + bounds.maxY) / 2,
    scale: Math.min(usableWidth / spanX, usableHeight / spanY, maxScale),
  };
}

/**
 * Zooms by a factor while keeping one spot on screen still, the way a map zooms
 * toward the cursor.
 *
 * @param {{cx: number, cy: number, scale: number}} view The current view.
 * @param {number} factor More than 1 zooms in, less than 1 zooms out.
 * @param {{x: number, y: number}} anchor The spot to keep still, in pixels from the
 *   middle of the map.
 * @param {{min: number, max: number}} limits The farthest and closest allowed scales.
 * @returns {{cx: number, cy: number, scale: number}} The new view.
 */
export function zoomAround(view, factor, anchor, limits) {
  const scale = Math.min(limits.max, Math.max(limits.min, view.scale * factor));
  const shift = 1 / view.scale - 1 / scale;
  return { cx: view.cx + anchor.x * shift, cy: view.cy + anchor.y * shift, scale };
}

/**
 * Where a point in map units lands on screen.
 *
 * @param {{cx: number, cy: number, scale: number}} view The current view.
 * @param {{x: number, y: number}} point Map units.
 * @param {{width: number, height: number}} size The map's size in pixels.
 * @returns {{x: number, y: number}} Pixels from the map's top left corner.
 */
export function toScreen(view, point, size) {
  return {
    x: (point.x - view.cx) * view.scale + size.width / 2,
    y: (point.y - view.cy) * view.scale + size.height / 2,
  };
}

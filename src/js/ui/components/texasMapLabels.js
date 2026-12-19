/**
 * The names written on the map: cities and towns, lakes, bays, parks, the two airports,
 * and highway numbers.
 *
 * Each kind of name has a zoom it appears at, so the map gains detail as it comes
 * closer. Where two names would overlap, the more important one is written and the
 * other left off, and no name covers a pin, so the map never shows text on top of text.
 *
 * Names are ordinary text laid over the drawing, not part of it, so they stay the same
 * size at every zoom. ui/components/texasMap.js asks for them to be placed each frame.
 */

import { el, placeAt, svgEl } from '../dom.js';
import { pickLabels, project, toScreen } from '../../domain/geo.js';
import { HOUSTON_LABELS } from '../../data/houstonMap.js';
import { PLACES } from '../../data/places.js';
import { REGION_LABELS } from '../../data/texasMap.js';

/**
 * Every kind of name, most important first, with the zoom it appears at and the zoom it
 * is gone by, in pixels per map unit. A map unit is about a kilometer, so at 10 the
 * screen shows a city about 80 kilometers across.
 */
const KINDS = [
  ['major', 0, Infinity],
  ['state', 0, 1.6],
  ['minor', 1.6, Infinity],
  ['local', 4, Infinity],
  ['airport', 4, Infinity],
  ['bay', 3, Infinity],
  ['water', 0, Infinity],
  ['suburb', 9, Infinity],
  ['interstate', 6, Infinity],
  ['us-route', 6, Infinity],
  ['lake', 8, Infinity],
  ['state-route', 10, Infinity],
  ['tollway', 10, Infinity],
  ['park', 14, Infinity],
  ['neighbor', 0, 1.6],
];

/** How thick the walls are that keep names from running off the edges of the map. */
const EDGE_WALL_PX = 1000;

/**
 * How far a moved name keeps from its town on the second try, in pixels: enough to
 * clear a bubble of restaurants sitting on the town.
 */
const MARK_CLEARANCE_PX = 24;

/** Kinds of name that may move off their spot to fit: towns and airports. */
const MOVABLE = new Set(['major', 'minor', 'local', 'suburb', 'airport']);

/** Pixels kept between two names. */
const LABEL_GAP = 6;

/**
 * The same name is not written twice closer together than this, in pixels. A highway
 * has a number sign every few miles, and from farther out most of them are clutter.
 */
const REPEAT_GAP_PX = 220;

/** A plane seen from above, nose up, written before an airport's code. */
const PLANE =
  'M12 2c.8 0 1.3.7 1.3 1.6V9l7.7 4.6v2l-7.7-2.3v4.6l2.2 1.6v1.6L12 20.2l-3.5.9v-1.6l2.2-1.6v-4.6L3 15.6v-2L10.7 9V3.6C10.7 2.7 11.2 2 12 2Z';

/**
 * The small plane written before an airport's code.
 *
 * @returns {SVGSVGElement} The icon.
 */
function planeIcon() {
  return svgEl(
    'svg',
    { viewBox: '0 0 24 24', class: 'texas-map__label-icon', 'aria-hidden': 'true' },
    [svgEl('path', { d: PLANE })]
  );
}

/**
 * Builds the element for one name.
 *
 * @param {{name: string, kind: string}} place The name and its kind.
 * @returns {HTMLElement} The name, hidden until placeLabels shows it.
 */
function labelNode(place) {
  return el(
    'span',
    { class: `texas-map__label texas-map__label--${place.kind} texas-map__label--hidden` },
    place.kind === 'airport' ? [planeIcon(), place.name] : [place.name]
  );
}

/**
 * Builds every name, each with where it goes and when it shows.
 *
 * @returns {{layer: HTMLElement, labels: object[]}} The layer to lay over the drawing,
 *   and the names in it, most important first.
 */
export function drawLabels() {
  const rules = new Map(KINDS.map(([kind, from, to], rank) => [kind, { rank, from, to }]));
  const named = [
    ...REGION_LABELS.map((label) => ({ ...label, isHouston: false })),
    ...PLACES.filter((place) => place.tier !== null).map((place) => ({
      ...place,
      kind: place.tier,
      isHouston: false,
    })),
    ...HOUSTON_LABELS.map((label) => ({ ...label, isHouston: true })),
  ];
  const labels = named
    .map((place) => ({
      node: labelNode(place),
      name: place.name,
      kind: place.kind,
      point: project(place.lon, place.lat),
      isHouston: place.isHouston,
      ...rules.get(place.kind),
      width: 0,
      height: 0,
    }))
    .sort((a, b) => a.rank - b.rank);
  return {
    layer: el(
      'div',
      { class: 'texas-map__labels', 'aria-hidden': 'true' },
      labels.map((label) => label.node)
    ),
    labels,
  };
}

/**
 * Notes how much room each name takes, which is how overlaps are found. Called once
 * the map is on the page, and again when the fonts arrive, since they change the sizes.
 *
 * @param {object[]} labels The names from drawLabels.
 * @returns {void}
 */
export function measureLabels(labels) {
  for (const label of labels) {
    label.width = label.node.offsetWidth;
    label.height = label.node.offsetHeight;
  }
}

/**
 * The other spots the name of a town or airport may take when its own is crowded: just
 * above, just below, then to either side, and then the same again a little farther
 * out, clear of a pin or a bubble sitting on the town. Other names stay put, since a
 * highway number belongs on its highway and a lake's name on its lake.
 *
 * @param {object} label A name from drawLabels.
 * @returns {Array<{x: number, y: number}>} Moves in pixels, in the order to try them.
 */
function shiftsFor(label) {
  if (!MOVABLE.has(label.kind)) {
    return [];
  }
  return [label.height / 2, MARK_CLEARANCE_PX].flatMap((clearance) => {
    const down = label.height / 2 + clearance;
    const aside = label.width / 2 + clearance;
    return [
      { x: 0, y: -down },
      { x: 0, y: down },
      { x: aside, y: 0 },
      { x: -aside, y: 0 },
    ];
  });
}

/**
 * Moves every name to its spot for a view, and shows the ones that belong at this zoom
 * and fit without covering anything.
 *
 * @param {object[]} labels The names, most important first.
 * @param {object} frame What is on screen.
 * @param {{cx: number, cy: number, scale: number}} frame.view The current view.
 * @param {{width: number, height: number}} frame.size The map's size in pixels.
 * @param {Array<{x: number, y: number, width: number, height: number}>} frame.keepClear
 *   The pins and anything else no name may cover.
 * @param {boolean} frame.isHoustonShown Whether the detailed Houston map is drawn, which
 *   the names of its lakes, parks, and highways belong to.
 * @param {string|null} frame.coveredName A name the searched place's marker already
 *   writes, so it is not written twice.
 * @returns {void}
 */
export function placeLabels(labels, { view, size, keepClear, isHoustonShown, coveredName }) {
  const spots = new Map();
  const candidates = [];
  const spotsByName = new Map();
  const isRepeat = (name, spot) =>
    (spotsByName.get(name) ?? []).some(
      (other) => Math.hypot(other.x - spot.x, other.y - spot.y) < REPEAT_GAP_PX
    );
  for (const label of labels) {
    const spot = toScreen(view, label.point, size);
    spots.set(label, spot);
    const isInZoom =
      view.scale >= label.from && view.scale < label.to && (isHoustonShown || !label.isHouston);
    const isOnScreen =
      spot.x > -label.width &&
      spot.x < size.width + label.width &&
      spot.y > -label.height &&
      spot.y < size.height + label.height;
    if (isInZoom && isOnScreen && label.name !== coveredName && !isRepeat(label.name, spot)) {
      const box = { width: label.width, height: label.height, shifts: shiftsFor(label) };
      candidates.push({ id: label, ...spot, ...box });
      spotsByName.set(label.name, [...(spotsByName.get(label.name) ?? []), spot]);
    }
  }
  // Walls just past each edge, so no name is cut off by the side of the map.
  const { width, height } = size;
  const walls = [
    { x: -EDGE_WALL_PX / 2, y: height / 2, width: EDGE_WALL_PX, height: height * 3 },
    { x: width + EDGE_WALL_PX / 2, y: height / 2, width: EDGE_WALL_PX, height: height * 3 },
    { x: width / 2, y: -EDGE_WALL_PX / 2, width: width * 3, height: EDGE_WALL_PX },
    { x: width / 2, y: height + EDGE_WALL_PX / 2, width: width * 3, height: EDGE_WALL_PX },
  ];
  const shown = pickLabels(candidates, [...walls, ...keepClear], LABEL_GAP);
  for (const label of labels) {
    placeAt(label.node, shown.get(label) ?? spots.get(label));
    label.node.classList.toggle('texas-map__label--hidden', !shown.has(label));
  }
}

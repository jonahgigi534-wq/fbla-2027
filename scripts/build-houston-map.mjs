/**
 * Builds src/js/data/houstonMap.js: the streets, water, parks, and airports the Find a
 * restaurant map draws once it is close to Houston.
 *
 *   node scripts/build-houston-map.mjs <folder>
 *
 * The folder holds the answers to the OpenStreetMap queries in QUERIES, one JSON file
 * each, as the Overpass API at overpass-api.de returns them. Together they run past a
 * hundred megabytes, nearly all of it detail too fine to see, so they are not kept in
 * the project. This keeps what shows, thins it, and writes it as SVG path data.
 *
 * The data is © OpenStreetMap contributors and available under the Open Database
 * License. The file this writes says so at the top, docs/CREDITS.md credits it, and the
 * map shows the notice in its corner.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';
import { project } from '../src/js/domain/geo.js';
import {
  assembleRings,
  clipLine,
  clipRing,
  coastlineToWater,
  encodePath,
  tileLines,
  joinLines,
  labelPoint,
  lineLength,
  ringArea,
  simplify,
  simplifyRing,
} from './map-geometry.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUTPUT = join(ROOT, 'src', 'js', 'data', 'houstonMap.js');

/**
 * The areas the queries cover, as south, west, north, and east edges, the order Overpass
 * takes them in. Highways and the coast reach farthest, so their edge is seldom in view;
 * smaller streets stop sooner, about where the suburbs give way to fields.
 */
const AREAS = {
  region: [28.9, -96.5, 30.65, -94.35],
  metro: [29.2, -96.25, 30.45, -94.6],
  city: [29.38, -96.05, 30.38, -94.95],
};

/** What to ask Overpass for, by the file each answer is saved as, and the area asked about. */
const QUERIES = {
  'road-motorway.json': ['region', 'way["highway"="motorway"]({area});out skel geom;'],
  'road-trunk.json': ['region', 'way["highway"="trunk"]({area});out skel geom;'],
  'road-primary.json': ['region', 'way["highway"="primary"]({area});out skel geom;'],
  'road-secondary.json': ['metro', 'way["highway"="secondary"]({area});out skel geom;'],
  'road-tertiary.json': ['city', 'way["highway"="tertiary"]({area});out skel geom;'],
  'coastline.json': ['region', 'way["natural"="coastline"]({area});out skel geom;'],
  'water.json': [
    'region',
    '(way["natural"="water"]({area});relation["natural"="water"]({area});' +
      'way["waterway"="riverbank"]({area});relation["waterway"="riverbank"]({area});' +
      'way["landuse"="reservoir"]({area});relation["landuse"="reservoir"]({area}););out geom;',
  ],
  'waterways.json': [
    'region',
    'way["waterway"~"^(river|stream|canal)$"]["name"]({area});out geom;',
  ],
  'parks.json': [
    'region',
    '(way["leisure"~"^(park|nature_reserve|golf_course)$"]({area});' +
      'relation["leisure"~"^(park|nature_reserve|golf_course)$"]({area}););out geom;',
  ],
  'airports.json': [
    'city',
    '(way["aeroway"="aerodrome"]["iata"~"^(IAH|HOU)$"]({area});' +
      'relation["aeroway"="aerodrome"]["iata"~"^(IAH|HOU)$"]({area}););out center tags;' +
      'way["aeroway"="runway"]({area});out geom;',
  ],
  'bays.json': [
    'region',
    'node["natural"="bay"]["name"~"^(Galveston|Trinity|East|West) Bay$"]({area});out;',
  ],
  'shields.json': ['metro', 'way["highway"~"^(motorway|trunk)$"]["ref"]({area});out geom;'],
};

/** How far a thinned road may stray from the real one, in map units: about 20 meters. */
const TOLERANCE = 0.018;

/** Shorelines, park edges, and creeks are thinned a little harder, since nobody follows them. */
const AREA_TOLERANCE = 0.03;

/**
 * Water and parks smaller than this are left out, in square map units: a pond the size
 * of three or four city blocks.
 */
const SMALLEST_AREA = { water: 0.03, parks: 0.03 };

/**
 * Out past the city, where nobody looks closely, a pond or park has to be this many
 * times bigger to be kept.
 */
const OUTSKIRTS_FACTOR = 5;

/** Lakes and parks at least this big, in square map units, have their name written. */
const NAMED_AREA = { water: 1.5, parks: 2 };

/** At most this many lakes, and this many parks, are named: the biggest. */
const MOST_NAMED = 14;

/**
 * A bayou or creek is drawn when this much of it, in map units, runs through the city.
 * A river that stays out past the city needs OUTSKIRTS_FACTOR times as much.
 */
const SHORTEST_STREAM = 12;

/** Runways shorter than this, in map units (about 1.3 kilometers), belong to airstrips. */
const SHORTEST_RUNWAY = 1.2;

/**
 * Roads and streams are split into square tiles this many map units across, about nine
 * kilometers, so the browser only redraws the lines near the part of the screen that
 * changed and skips the tiles out of view.
 */
const TILE_SIZE = 8;

/** Runway surfaces drawn: grass and dirt strips are left off. */
const PAVED = new Set(['asphalt', 'concrete', 'paved']);

/** How far apart a highway's number signs are, along the road, in map units. */
const SHIELD_SPACING = 16;

/** Two signs for the same highway closer than this are one too many. */
const SHIELD_CLEARANCE = 8;

/** The kind of sign each highway network gets, by the letters its numbers start with. */
const NETWORKS = {
  I: 'interstate',
  US: 'us-route',
  TX: 'state-route',
  SH: 'state-route',
  BW: 'tollway',
};

/** Highways tagged by name rather than number. SHT is the Sam Houston Tollway, Beltway 8. */
const HIGHWAY_ALIASES = { SHT: 'BW 8' };

/**
 * The full text of one query, ready to send.
 *
 * @param {string} file The file its answer is saved as.
 * @returns {string} Overpass QL.
 */
function queryFor(file) {
  const [area, body] = QUERIES[file];
  return `[out:json][timeout:300];${body.replaceAll('{area}', AREAS[area].join(','))}`;
}

/**
 * Reads one saved answer.
 *
 * @param {string} folder Where the answers are.
 * @param {string} file Which one.
 * @returns {Promise<object>} The parsed answer.
 */
async function readAnswer(folder, file) {
  let text;
  try {
    text = await readFile(join(folder, file), 'utf8');
  } catch {
    throw new Error(
      `${file} is missing. Save the answer to this query as ${file}:\n${queryFor(file)}`
    );
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${file} is not JSON. Overpass may have sent an error page; ask again.`);
  }
}

/**
 * Turns Overpass longitude and latitude points into map units.
 *
 * @param {Array<{lon: number, lat: number}>} geometry Points from Overpass.
 * @returns {number[][]} [x, y] pairs.
 */
function toPoints(geometry) {
  return geometry.map(({ lon, lat }) => {
    const { x, y } = project(lon, lat);
    return [x, y];
  });
}

/**
 * Turns a map point back into longitude and latitude, rounded to about a hundred meters.
 *
 * @param {number[]} point An [x, y] pair in map units.
 * @returns {{lon: number, lat: number}} Where it is.
 */
function toLonLat([x, y]) {
  const origin = project(0, 0);
  const oneDegree = project(1, 1);
  const round = (value) => Math.round(value * 1000) / 1000;
  return {
    lon: round((x - origin.x) / (oneDegree.x - origin.x)),
    lat: round((y - origin.y) / (oneDegree.y - origin.y)),
  };
}

/**
 * One of the areas as a box in map units.
 *
 * @param {string} area A key of AREAS.
 * @returns {{left: number, top: number, right: number, bottom: number}} The box.
 */
function boxOf(area) {
  const [south, west, north, east] = AREAS[area];
  const topLeft = project(west, north);
  const bottomRight = project(east, south);
  return { left: topLeft.x, top: topLeft.y, right: bottomRight.x, bottom: bottomRight.y };
}

/**
 * The ways in an answer, as lines in map units.
 *
 * @param {object} answer An Overpass answer.
 * @returns {Array<{tags: object, points: number[][]}>} Each way's tags and course.
 */
function waysOf(answer) {
  return answer.elements
    .filter((element) => element.type === 'way' && element.geometry?.length > 1)
    .map((way) => ({ tags: way.tags ?? {}, points: toPoints(way.geometry) }));
}

/**
 * One class of road: joined into whole roads, cut to its area, and thinned.
 *
 * @param {object} answer The Overpass answer for that class.
 * @param {string} area The area it was asked for.
 * @returns {number[][][]} The roads.
 */
function roads(answer, area) {
  const box = boxOf(area);
  return joinLines(waysOf(answer).map((way) => way.points))
    .flatMap((line) => clipLine(line, box))
    .map((line) => simplify(line, TOLERANCE));
}

/**
 * Turns a ring the other way round when it does not already run the way wanted.
 *
 * @param {number[][]} ring The outline.
 * @param {boolean} isClockwise Which way it should run.
 * @returns {number[][]} The outline, running that way.
 */
function facing(ring, isClockwise) {
  return ringArea(ring) > 0 === isClockwise ? ring : [...ring].reverse();
}

/**
 * The outlines of a closed way, or of a relation's outer and inner members.
 *
 * @param {object} element A way or relation from Overpass.
 * @returns {{outer: number[][][], inner: number[][][]}} Rings without a repeated last point.
 */
function ringsOf(element) {
  if (element.type === 'way') {
    const points = toPoints(element.geometry ?? []);
    const isClosed = points.length > 3 && String(points[0]) === String(points.at(-1));
    return { outer: isClosed ? [points.slice(0, -1)] : [], inner: [] };
  }
  const members = (role) =>
    (element.members ?? [])
      .filter((member) => member.type === 'way' && member.geometry && member.role === role)
      .map((member) => toPoints(member.geometry));
  return {
    outer: assembleRings([...members('outer'), ...members('')]),
    inner: assembleRings(members('inner')),
  };
}

/**
 * Whether a ring is big enough to keep: in the city, at least the smallest size given;
 * out past it, several times that.
 *
 * @param {number[][]} ring The outline.
 * @param {number} smallest The smallest size kept in the city, in square map units.
 * @returns {boolean} True when it should be drawn.
 */
function isBigEnough(ring, smallest) {
  const city = boxOf('city');
  const [x, y] = ring[0];
  const isInCity = x >= city.left && x <= city.right && y >= city.top && y <= city.bottom;
  return Math.abs(ringArea(ring)) >= (isInCity ? smallest : smallest * OUTSKIRTS_FACTOR);
}

/**
 * Filled shapes such as lakes or parks: cut to an area, thinned, and turned so that holes
 * run against the shapes around them and stay empty when filled.
 *
 * @param {object} answer An Overpass answer.
 * @param {string} area The area it was asked for.
 * @param {number} smallest Shapes in the city smaller than this, in square map units,
 *   are left out.
 * @param {Function} isWanted Given a shape's tags, whether to keep it.
 * @returns {Array<{tags: object, size: number, rings: number[][][]}>} The shapes.
 */
function areas(answer, area, smallest, isWanted) {
  const box = boxOf(area);
  const tidy = (rings, isClockwise) =>
    rings
      .map((ring) => clipRing(ring, box))
      .filter((ring) => ring.length > 2)
      .map((ring) => simplifyRing(ring, AREA_TOLERANCE))
      .filter((ring) => ring.length > 2 && isBigEnough(ring, smallest))
      .map((ring) => facing(ring, isClockwise));
  const shapes = [];
  for (const element of answer.elements) {
    const tags = element.tags ?? {};
    if (element.type === 'node' || !isWanted(tags)) {
      continue;
    }
    const { outer, inner } = ringsOf(element);
    const outerRings = tidy(outer, true);
    if (outerRings.length > 0) {
      const size = outerRings.reduce((sum, ring) => sum + ringArea(ring), 0);
      shapes.push({ tags, size, rings: [...outerRings, ...tidy(inner, false)] });
    }
  }
  return shapes;
}

/**
 * The sea, from the coastline, and the lakes and rivers, without basins that are dry
 * most of the year: Addicks and Barker reservoirs are flood control land, mostly woods.
 *
 * @param {object} coastline The coastline answer.
 * @param {object} water The water answer.
 * @returns {{rings: number[][][], named: object[]}} Every ring to fill, and the lakes big
 *   enough to name.
 */
function waterShapes(coastline, water) {
  const box = boxOf(QUERIES['coastline.json'][0]);
  const sea = coastlineToWater(
    waysOf(coastline).map((way) => way.points),
    box
  )
    .map((ring) => simplifyRing(ring, AREA_TOLERANCE))
    .filter((ring) => isBigEnough(ring, SMALLEST_AREA.water));
  const lakes = areas(
    water,
    QUERIES['water.json'][0],
    SMALLEST_AREA.water,
    (tags) => tags.intermittent !== 'yes' && tags.seasonal !== 'yes'
  );
  return {
    rings: [...sea, ...lakes.flatMap((lake) => lake.rings)],
    named: lakes.filter((lake) => lake.tags.name && lake.size >= NAMED_AREA.water),
  };
}

/**
 * The named bayous, creeks, and rivers long enough to matter at this scale. One that
 * runs through the city is kept whole, so it does not stop short at the city's edge.
 * Out past the city, only rivers long enough to see from farther out are kept.
 *
 * @param {object} answer The waterways answer.
 * @returns {number[][][]} Their courses.
 */
function streams(answer) {
  const region = boxOf(QUERIES['waterways.json'][0]);
  const city = boxOf('city');
  const byName = new Map();
  for (const way of waysOf(answer)) {
    if (way.tags.waterway === 'canal') {
      continue;
    }
    const pieces = byName.get(way.tags.name) ?? [];
    pieces.push(...clipLine(way.points, region));
    byName.set(way.tags.name, pieces);
  }
  const lengthIn = (pieces, box) =>
    pieces
      .flatMap((piece) => clipLine(piece, box))
      .reduce((sum, piece) => sum + lineLength(piece), 0);
  const isLongEnough = (pieces) =>
    lengthIn(pieces, city) >= SHORTEST_STREAM ||
    lengthIn(pieces, region) >= SHORTEST_STREAM * OUTSKIRTS_FACTOR;
  return [...byName.values()]
    .filter(isLongEnough)
    .flatMap((pieces) => joinLines(pieces))
    .map((line) => simplify(line, AREA_TOLERANCE));
}

/**
 * The paved runways of the airports and bigger airfields.
 *
 * @param {object} answer The airports answer.
 * @returns {number[][][]} Each runway's center line.
 */
function runways(answer) {
  return waysOf(answer)
    .filter((way) => way.tags.aeroway === 'runway' && PAVED.has(way.tags.surface))
    .map((way) => way.points)
    .filter((line) => lineLength(line) >= SHORTEST_RUNWAY);
}

/**
 * Names for the biggest lakes and parks, the two airports, and the bays.
 *
 * @param {object[]} lakes Lakes big enough to name.
 * @param {object[]} parks Parks big enough to name.
 * @param {object} airports The airports answer.
 * @param {object} bays The bays answer.
 * @returns {Array<{name: string, lon: number, lat: number, kind: string}>} The names.
 */
function areaLabels(lakes, parks, airports, bays) {
  const metro = boxOf('metro');
  const isInMetro = ([x, y]) =>
    x >= metro.left && x <= metro.right && y >= metro.top && y <= metro.bottom;
  // One name per place, biggest first: a refuge mapped in several pieces, or named
  // again for one of its units, is still one refuge. A name with a dash names one part
  // of somewhere, and is too long to write. A park "and" something else is written as
  // the park alone.
  const named = (shapes, kind) => {
    const seen = [];
    const isPartOfSeen = (name) =>
      seen.some((other) => name.startsWith(other) || other.startsWith(name));
    return shapes
      .sort((a, b) => b.size - a.size)
      .map((shape) => ({
        name: shape.tags.name.split(' and ')[0],
        spot: labelPoint(shape.rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a))),
      }))
      .filter(({ name, spot }) => {
        const isNew = !isPartOfSeen(name) && !name.includes(' - ') && isInMetro(spot);
        seen.push(name);
        return isNew;
      })
      .slice(0, MOST_NAMED)
      .map(({ name, spot }) => ({ name, ...toLonLat(spot), kind }));
  };
  const places = (answer, kind, nameOf) =>
    answer.elements
      .filter((element) => (element.center ?? element.lat) !== undefined)
      .map((element) => {
        const { lon, lat } = element.center ?? element;
        return { name: nameOf(element.tags), ...toLonLat(toPoints([{ lon, lat }])[0]), kind };
      });
  return [
    ...named(
      lakes.filter((lake) => lake.tags.water !== 'river'),
      'lake'
    ),
    ...named(
      parks.filter((park) => park.tags.leisure !== 'golf_course'),
      'park'
    ),
    ...places(bays, 'bay', (tags) => tags.name),
    ...places(
      { elements: airports.elements.filter((element) => element.tags?.aeroway === 'aerodrome') },
      'airport',
      (tags) => tags.iata
    ),
  ];
}

/**
 * Splits a highway's ref tag into the signs it carries: "US 59;I 69" is two highways,
 * and "TX 99 Toll", the tolled Grand Parkway, is still TX 99. Lanes tagged HOV or
 * express belong to the highway beside them, which has its own signs.
 *
 * @param {string} ref The ref tag.
 * @returns {Array<{network: string, number: string}>} Each highway's network and number.
 */
export function highwaysOf(ref) {
  return ref
    .split(';')
    .map((part) => HIGHWAY_ALIASES[part.trim()] ?? part.trim())
    .map((part) => part.replace(/ Toll$/, '').match(/^([A-Z]+)[\s-]+(\d+)$/))
    .filter((match) => match && NETWORKS[match[1]])
    .map((match) => ({ network: NETWORKS[match[1]], number: match[2] }));
}

/**
 * Number signs along each highway, spaced out along the road like the ones beside it.
 * A divided highway is two parallel roads in the data, so a sign too near another for
 * the same highway is dropped.
 *
 * @param {object} answer The shields answer.
 * @returns {Array<{name: string, lon: number, lat: number, kind: string}>} The signs.
 */
function shieldLabels(answer) {
  const byHighway = new Map();
  for (const way of waysOf(answer)) {
    for (const { network, number } of highwaysOf(way.tags.ref ?? '')) {
      const key = `${network} ${number}`;
      byHighway.set(key, [...(byHighway.get(key) ?? []), way.points]);
    }
  }
  const signs = [];
  for (const [key, pieces] of byHighway) {
    const [network, number] = key.split(' ');
    const placed = [];
    for (const line of joinLines(pieces)) {
      let travelled = SHIELD_SPACING / 2;
      for (let index = 1; index < line.length; index += 1) {
        const [x, y] = line[index];
        const [previousX, previousY] = line[index - 1];
        travelled += Math.hypot(x - previousX, y - previousY);
        const isClear = placed.every(([px, py]) => Math.hypot(px - x, py - y) >= SHIELD_CLEARANCE);
        if (travelled >= SHIELD_SPACING && isClear) {
          placed.push([x, y]);
          travelled = 0;
        }
      }
    }
    signs.push(...placed.map((point) => ({ name: number, ...toLonLat(point), kind: network })));
  }
  return signs;
}

/**
 * Quotes text for a JavaScript source file.
 *
 * @param {string} text The text.
 * @returns {string} It, in single quotes.
 */
function quote(text) {
  return `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

/**
 * A list of texts as JavaScript source, one quoted text to a line.
 *
 * @param {string[]} texts The texts.
 * @returns {string} An array literal.
 */
function quoteAll(texts) {
  return `[\n${texts.map((text) => `    ${quote(text)},`).join('\n')}\n  ]`;
}

/**
 * Lines as path data, one path for each tile of the map they cross.
 *
 * @param {number[][][]} lines Lines in map units.
 * @param {{x: number, y: number}} origin The map point the path data is measured from.
 * @returns {string[]} The path data of each tile.
 */
function encodeTiles(lines, origin) {
  return tileLines(lines, TILE_SIZE)
    .map((tile) => encodePath(tile, origin, false))
    .filter((data) => data !== '');
}

/**
 * The source of src/js/data/houstonMap.js.
 *
 * @param {object} map Everything to write.
 * @returns {string} The file, before formatting.
 */
function moduleSource(map) {
  const [south, west, north, east] = AREAS.region;
  const roadAreasSource = ['secondary', 'tertiary']
    .map((kind) => {
      const [areaSouth, areaWest, areaNorth, areaEast] = AREAS[QUERIES[`road-${kind}.json`][0]];
      return `  ${kind}: { west: ${areaWest}, south: ${areaSouth}, east: ${areaEast}, north: ${areaNorth} },`;
    })
    .join('\n');
  const roadsSource = Object.entries(map.roads)
    .map(([name, tiles]) => `  ${name}: ${quoteAll(tiles)},`)
    .join('\n');
  const labelsSource = map.labels
    .map(
      (label) =>
        `  { name: ${quote(label.name)}, lon: ${label.lon}, lat: ${label.lat}, kind: ${quote(label.kind)} },`
    )
    .join('\n');
  return `/**
 * Streets, water, parks, and airports around Houston, drawn on the Find a restaurant map
 * once it is close enough to show them.
 *
 * Made by scripts/build-houston-map.mjs from OpenStreetMap data saved on ${map.savedOn}.
 * To change anything here, change the script and run it again.
 *
 * Map data © OpenStreetMap contributors, available under the Open Database License.
 *
 * Each shape is SVG path data in hundredths of a map unit (see domain/geo.js), measured
 * from HOUSTON_ORIGIN, so one number is about eleven meters.
 */

/** Where the path data is measured from, in map units. */
export const HOUSTON_ORIGIN = { x: ${map.origin.x}, y: ${map.origin.y} };

/** The area this covers. Past its edges, only the hand drawn state map shows. */
export const HOUSTON_AREA = { west: ${west}, south: ${south}, east: ${east}, north: ${north} };

/**
 * The smaller roads stop closer in than the rest, at the edges of these areas. The map
 * only draws them while the whole screen is inside, so their edge is never in view.
 */
export const HOUSTON_ROAD_AREAS = {
${roadAreasSource}
};

/** The sea, the bays, the lakes, and the wider rivers, to fill. */
export const HOUSTON_WATER = ${quote(map.water)};

/** Parks, nature reserves, and golf courses, to fill. */
export const HOUSTON_PARKS = ${quote(map.parks)};

/** The bayous, creeks, and rivers, as lines, one path for each tile of the map. */
export const HOUSTON_STREAMS = ${quoteAll(map.streams)};

/** Airport runways, as lines. */
export const HOUSTON_RUNWAYS = ${quote(map.runways)};

/** The roads, as lines, from the smallest kind drawn to the biggest, one path for each tile. */
export const HOUSTON_ROADS = {
${roadsSource}
};

/**
 * Names written on the map: lakes, parks, bays, the two airports by their codes, and the
 * highway numbers.
 */
export const HOUSTON_LABELS = [
${labelsSource}
];
`;
}

/**
 * Reads every answer, builds the map, and writes the file.
 *
 * @returns {Promise<void>} Resolves once the file is written.
 */
async function build() {
  const folder = process.argv[2];
  if (!folder) {
    throw new Error('Name the folder the Overpass answers are saved in.');
  }
  const answers = {};
  for (const file of Object.keys(QUERIES)) {
    answers[file.replace('.json', '')] = await readAnswer(folder, file);
  }
  const box = boxOf('region');
  const origin = { x: Math.floor(box.left), y: Math.floor(box.top) };
  const water = waterShapes(answers.coastline, answers.water);
  const parks = areas(answers.parks, QUERIES['parks.json'][0], SMALLEST_AREA.parks, () => true);
  const classes = ['tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
  const map = {
    savedOn: new Date(answers['road-motorway'].osm3s.timestamp_osm_base).toLocaleDateString(
      'en-US',
      { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }
    ),
    origin,
    water: encodePath(water.rings, origin, true),
    parks: encodePath(
      parks.flatMap((park) => park.rings),
      origin,
      true
    ),
    streams: encodeTiles(streams(answers.waterways), origin),
    runways: encodePath(runways(answers.airports), origin, false),
    roads: Object.fromEntries(
      classes.map((name) => {
        const file = `road-${name}.json`;
        return [name, encodeTiles(roads(answers[`road-${name}`], QUERIES[file][0]), origin)];
      })
    ),
    labels: [
      ...areaLabels(
        water.named,
        parks.filter((park) => park.tags.name && park.size >= NAMED_AREA.parks),
        answers.airports,
        answers.bays
      ),
      ...shieldLabels(answers.shields),
    ],
  };
  const config = await prettier.resolveConfig(OUTPUT);
  const source = await prettier.format(moduleSource(map), { ...config, filepath: OUTPUT });
  await writeFile(OUTPUT, source);
  const sizes = Object.entries({
    ...map.roads,
    water: map.water,
    parks: map.parks,
    streams: map.streams,
    runways: map.runways,
  })
    .map(([name, data]) => `${name} ${Math.round([data].flat().join('').length / 1024)} KB`)
    .join(', ');
  console.log(
    `Wrote ${OUTPUT}: ${Math.round(source.length / 1024)} KB (${sizes}), ${map.labels.length} names.`
  );
}

// Only when run as a script, so a test can import highwaysOf without starting a build.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

/**
 * Tests for the arithmetic behind the Find a restaurant map: the flat projection,
 * distances, reading a search, and working out the view.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clusterPoints,
  findPlace,
  fitView,
  milesBetween,
  nearestFirst,
  project,
  toScreen,
  zoomAround,
} from '../src/js/domain/geo.js';
import { PLACES, ZIP_AREAS, ZIP_POINTS } from '../src/js/data/places.js';
import { LOCATIONS } from '../src/js/data/locations.js';

const TABLES = { places: PLACES, zipPoints: ZIP_POINTS, zipAreas: ZIP_AREAS };

test('the middle of Texas is the origin and north is up', () => {
  assert.deepEqual(project(-99.5, 31), { x: 0, y: 0 });
  assert.ok(project(-99.5, 32).y < 0);
  assert.ok(project(-98.5, 31).x > 0);
});

test('Houston to Dallas is about 225 miles', () => {
  const miles = milesBetween({ lon: -95.37, lat: 29.76 }, { lon: -96.8, lat: 32.78 });
  assert.ok(miles > 215 && miles < 235, String(miles));
});

test('a town is found with or without the state after it', () => {
  for (const query of ['Katy', 'katy tx', 'Katy, TX', '  KATY texas ']) {
    const place = findPlace(query, TABLES);
    assert.equal(place?.label, 'Katy', query);
    assert.equal(place.isApproximate, false);
  }
});

test('the start of a town name is enough', () => {
  assert.equal(findPlace('san an', TABLES)?.label, 'San Antonio');
});

test('a ZIP the restaurants serve is placed exactly', () => {
  const place = findPlace('77057', TABLES);
  assert.deepEqual(place, { label: '77057', lon: -95.49, lat: 29.74, isApproximate: false });
});

test('any other Texas ZIP is placed by its first three digits', () => {
  const place = findPlace('78701', TABLES);
  assert.equal(place?.isApproximate, true);
  assert.equal(place.lon, -97.74);
});

test('nothing is found for gibberish, a blank box, or a ZIP outside Texas', () => {
  for (const query of ['zzqx', '', '   ', 'a', '10001']) {
    assert.equal(findPlace(query, TABLES), null, JSON.stringify(query));
  }
});

test('restaurants come back nearest first without changing the list given', () => {
  const before = LOCATIONS.map((location) => location.id);
  const ranked = nearestFirst(LOCATIONS, findPlace('77494', TABLES));
  assert.equal(ranked[0].location.id, 'katy');
  for (let index = 1; index < ranked.length; index += 1) {
    assert.ok(ranked[index].miles >= ranked[index - 1].miles);
  }
  assert.deepEqual(
    LOCATIONS.map((location) => location.id),
    before
  );
});

test('points close together merge into one group at their middle', () => {
  const groups = clusterPoints(
    [
      { id: 'a', x: 0, y: 0 },
      { id: 'b', x: 10, y: 0 },
      { id: 'c', x: 200, y: 200 },
    ],
    34
  );
  assert.deepEqual(groups, [
    { ids: ['a', 'b'], x: 5, y: 0 },
    { ids: ['c'], x: 200, y: 200 },
  ]);
});

test('a box is fitted in the middle with the padding kept clear', () => {
  const view = fitView(
    { minX: 0, minY: 0, maxX: 100, maxY: 50 },
    { width: 520, height: 520 },
    10,
    99
  );
  assert.deepEqual(view, { cx: 50, cy: 25, scale: 5 });
});

test('fitting never zooms closer than allowed', () => {
  const view = fitView({ minX: 3, minY: 4, maxX: 3, maxY: 4 }, { width: 500, height: 500 }, 10, 8);
  assert.deepEqual(view, { cx: 3, cy: 4, scale: 8 });
});

test('zooming keeps the spot under the cursor still', () => {
  const size = { width: 400, height: 300 };
  const view = { cx: 10, cy: 20, scale: 2 };
  const anchor = { x: 80, y: -40 };
  const mapPoint = { x: view.cx + anchor.x / view.scale, y: view.cy + anchor.y / view.scale };
  const zoomed = zoomAround(view, 3, anchor, { min: 1, max: 100 });
  assert.equal(zoomed.scale, 6);
  const before = toScreen(view, mapPoint, size);
  const after = toScreen(zoomed, mapPoint, size);
  assert.ok(Math.abs(before.x - after.x) < 1e-9 && Math.abs(before.y - after.y) < 1e-9);
});

test('zooming stops at the limits', () => {
  const view = { cx: 0, cy: 0, scale: 2 };
  assert.equal(zoomAround(view, 100, { x: 0, y: 0 }, { min: 1, max: 10 }).scale, 10);
  assert.equal(zoomAround(view, 0.01, { x: 0, y: 0 }, { min: 1, max: 10 }).scale, 1);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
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
} from '../scripts/map-geometry.mjs';
import { highwaysOf } from '../scripts/build-houston-map.mjs';

const BOX = { left: 0, top: 0, right: 10, bottom: 10 };

test('a line inside the box comes back whole', () => {
  const line = [
    [1, 1],
    [4, 2],
    [8, 8],
  ];
  assert.deepEqual(clipLine(line, BOX), [line]);
});

test('a line crossing the box is cut exactly at the edge', () => {
  const [piece] = clipLine(
    [
      [-5, 5],
      [15, 5],
    ],
    BOX
  );
  assert.deepEqual(piece, [
    [0, 5],
    [10, 5],
  ]);
});

test('a line that leaves the box and comes back becomes two pieces', () => {
  const pieces = clipLine(
    [
      [2, 2],
      [2, 20],
      [6, 20],
      [6, 2],
    ],
    BOX
  );
  assert.deepEqual(pieces, [
    [
      [2, 2],
      [2, 10],
    ],
    [
      [6, 10],
      [6, 2],
    ],
  ]);
});

test('a line wholly outside the box leaves nothing', () => {
  const line = [
    [20, 20],
    [30, 25],
  ];
  assert.deepEqual(clipLine(line, BOX), []);
});

test('a shape half outside the box is cut down to the half inside', () => {
  const square = [
    [5, 2],
    [15, 2],
    [15, 8],
    [5, 8],
  ];
  const clipped = clipRing(square, BOX);
  assert.equal(Math.abs(ringArea(clipped)), 30);
  assert.ok(clipped.every(([x]) => x <= 10));
});

test('a shape wholly outside the box leaves nothing', () => {
  const triangle = [
    [20, 20],
    [30, 20],
    [30, 30],
  ];
  assert.deepEqual(clipRing(triangle, BOX), []);
});

test('simplifying drops points that sit on the line and keeps a real bend', () => {
  const line = [
    [0, 0],
    [1, 0.001],
    [2, 0],
    [3, 2],
  ];
  assert.deepEqual(simplify(line, 0.01), [
    [0, 0],
    [2, 0],
    [3, 2],
  ]);
});

test('simplifying keeps both ends of a line, however straight', () => {
  const line = [
    [0, 0],
    [1, 0],
    [2, 0],
  ];
  assert.deepEqual(simplify(line, 0.5), [
    [0, 0],
    [2, 0],
  ]);
});

test('simplifying a shape keeps its corners', () => {
  const square = [
    [0, 0],
    [5, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  assert.deepEqual(simplifyRing(square, 0.1), [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ]);
});

test('a shape running clockwise as drawn has a positive area', () => {
  const clockwise = [
    [0, 0],
    [4, 0],
    [4, 3],
    [0, 3],
  ];
  assert.equal(ringArea(clockwise), 12);
  assert.equal(ringArea([...clockwise].reverse()), -12);
});

test('a line is as long as its steps added up', () => {
  const line = [
    [0, 0],
    [3, 4],
    [3, 10],
  ];
  assert.equal(lineLength(line), 11);
});

test('road pieces that meet end to end join into one road, in either direction', () => {
  const pieces = [
    [
      [2, 0],
      [3, 0],
    ],
    [
      [0, 0],
      [1, 0],
    ],
    [
      [2, 0],
      [1, 0],
    ],
  ];
  const [road, ...rest] = joinLines(pieces);
  assert.equal(rest.length, 0);
  assert.equal(road.length, 4);
  assert.equal(lineLength(road), 3);
});

test('coastline is never turned around to make a join', () => {
  const pieces = [
    [
      [0, 0],
      [1, 0],
    ],
    [
      [2, 0],
      [1, 0],
    ],
  ];
  assert.equal(joinLines(pieces, false).length, 2);
});

test('the pieces of an outline close into a ring, and an open one is left out', () => {
  const pieces = [
    [
      [0, 0],
      [4, 0],
      [4, 4],
    ],
    [
      [4, 4],
      [0, 4],
      [0, 0],
    ],
    [
      [8, 8],
      [9, 9],
      [8, 9],
    ],
  ];
  const rings = assembleRings(pieces);
  assert.equal(rings.length, 1);
  assert.equal(Math.abs(ringArea(rings[0])), 16);
});

test('coastline running east puts the sea on its south side', () => {
  // Land on the left of the way it runs, water on the right: walking east, that is south.
  const coast = [
    [
      [-5, 4],
      [15, 4],
    ],
  ];
  const [sea, ...rest] = coastlineToWater(coast, BOX);
  assert.equal(rest.length, 0);
  assert.equal(ringArea(sea), 60);
  assert.ok(sea.every(([, y]) => y >= 4));
});

test('coastline running south puts the sea on its west side, corners and all', () => {
  const coast = [
    [
      [3, -5],
      [3, 15],
    ],
  ];
  const [sea] = coastlineToWater(coast, BOX);
  assert.equal(ringArea(sea), 30);
  assert.ok(sea.every(([x]) => x <= 3));
});

test('an island inside the box stays as it is and runs the other way round', () => {
  const island = [
    [
      [4, 4],
      [4, 6],
      [6, 6],
      [6, 4],
      [4, 4],
    ],
  ];
  const [ring] = coastlineToWater(island, BOX);
  assert.equal(ringArea(ring), -4);
});

test('path data moves relative to the last point, in hundredths', () => {
  const lines = [
    [
      [1, 2],
      [1.5, 2],
      [1.5, 1.25],
    ],
  ];
  assert.equal(encodePath(lines, { x: 0, y: 0 }, false), 'm100 200 50 0 0-75');
});

test('a closed shape ends with z, and the next one starts from where it began', () => {
  const squares = [
    [
      [1, 1],
      [2, 1],
      [2, 2],
    ],
    [
      [3, 1],
      [4, 1],
      [4, 2],
    ],
  ];
  assert.equal(encodePath(squares, { x: 1, y: 1 }, true), 'm0 0 100 0 0 100zm200 0 100 0 0 100z');
});

test('points that round to the same spot are written once, and a dot is left out', () => {
  const lines = [
    [
      [0, 0],
      [0.001, 0],
      [1, 0],
    ],
    [
      [5, 5],
      [5.001, 5.001],
    ],
  ];
  assert.equal(encodePath(lines, { x: 0, y: 0 }, false), 'm0 0 100 0');
});

test('a name goes near the middle of a plain square', () => {
  const square = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  const [x, y] = labelPoint(square);
  assert.ok(Math.abs(x - 5) < 0.5 && Math.abs(y - 5) < 0.5);
});

test('a name stays inside a shape whose middle is outside it', () => {
  // An L: the middle of its bounding box, (5, 5), is outside the shape.
  const ell = [
    [0, 0],
    [3, 0],
    [3, 7],
    [10, 7],
    [10, 10],
    [0, 10],
  ];
  const [x, y] = labelPoint(ell);
  const isInLeftArm = x < 3 && y > 0 && y < 10;
  const isInBottomArm = y > 7 && y < 10 && x < 10;
  assert.ok(isInLeftArm || isInBottomArm);
});

test('a highway sign is read from the way Houston highways are tagged', () => {
  assert.deepEqual(highwaysOf('US 59;I 69'), [
    { network: 'us-route', number: '59' },
    { network: 'interstate', number: '69' },
  ]);
  assert.deepEqual(highwaysOf('TX 99 Toll'), [{ network: 'state-route', number: '99' }]);
  assert.deepEqual(highwaysOf('SHT'), [{ network: 'tollway', number: '8' }]);
  assert.deepEqual(highwaysOf('I-69;US 59').length, 2);
});

test('lanes and roads with no number of their own get no sign', () => {
  assert.deepEqual(highwaysOf('US 290 HOV'), []);
  assert.deepEqual(highwaysOf('WPT'), []);
  assert.deepEqual(highwaysOf('FM 1764'), []);
});

test('a line inside one tile stays whole', () => {
  const line = [
    [1, 1],
    [2, 3],
    [4, 2],
  ];
  assert.deepEqual(tileLines([line], 8), [[line]]);
});

test('a line crossing into the next tile is cut where it crosses, and the pieces meet', () => {
  const tiles = tileLines(
    [
      [
        [1, 1],
        [6, 1],
        [10, 1],
        [12, 2],
      ],
    ],
    8
  );
  assert.deepEqual(tiles, [
    [
      [
        [1, 1],
        [6, 1],
        [10, 1],
      ],
    ],
    [
      [
        [10, 1],
        [12, 2],
      ],
    ],
  ]);
});

test('lines in the same tile share it, and no lines make no tiles', () => {
  const near = [
    [
      [1, 1],
      [2, 2],
    ],
    [
      [3, 3],
      [4, 4],
    ],
  ];
  assert.equal(tileLines(near, 8).length, 1);
  assert.equal(tileLines(near, 8)[0].length, 2);
  assert.deepEqual(tileLines([], 8), []);
});

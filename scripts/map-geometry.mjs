/**
 * The geometry behind scripts/build-houston-map.mjs: joining road pieces into whole
 * roads, cutting shapes to the map's box, thinning out points too close together to
 * see, and writing the result as compact SVG path data.
 *
 * Every point is [x, y] in the map units of src/js/domain/geo.js, where y grows
 * downward, so north is up. Nothing here touches the network or the disk.
 */

/** Path data is written in hundredths of a map unit, about 11 meters. */
const GRID_PER_UNIT = 100;

/**
 * Whether two points are the same point.
 *
 * @param {number[]} a One point.
 * @param {number[]} b The other.
 * @returns {boolean} True when both coordinates match exactly.
 */
function samePoint(a, b) {
  return a[0] === b[0] && a[1] === b[1];
}

/**
 * Cuts one straight segment down to the part inside a box (Liang and Barsky's method).
 * An end inside the box comes back as the same point, not a recomputed copy, so
 * pieces that met before the cut still meet after it. An end where the segment
 * crosses the box sits exactly on the edge it crossed, with no rounding error.
 *
 * @param {number[]} from Where the segment starts.
 * @param {number[]} to Where it ends.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number[][]|null} The part inside, or null when none of it is.
 */
function clipSegment(from, to, box) {
  const [x0, y0] = from;
  const dx = to[0] - x0;
  const dy = to[1] - y0;
  const sides = [
    { direction: -dx, room: x0 - box.left, onSide: (y) => [box.left, y] },
    { direction: dx, room: box.right - x0, onSide: (y) => [box.right, y] },
    { direction: -dy, room: y0 - box.top, onSide: (_, x) => [x, box.top] },
    { direction: dy, room: box.bottom - y0, onSide: (_, x) => [x, box.bottom] },
  ];
  let enter = { at: 0, side: null };
  let leave = { at: 1, side: null };
  for (const side of sides) {
    if (side.direction === 0) {
      if (side.room < 0) {
        return null;
      }
      continue;
    }
    const crossing = side.room / side.direction;
    if (side.direction < 0 && crossing > enter.at) {
      enter = { at: crossing, side };
    } else if (side.direction > 0 && crossing < leave.at) {
      leave = { at: crossing, side };
    }
    if (enter.at > leave.at) {
      return null;
    }
  }
  const pointAt = ({ at, side }, end) =>
    side === null ? end : side.onSide(y0 + at * dy, x0 + at * dx);
  return [pointAt(enter, from), pointAt(leave, to)];
}

/**
 * Cuts a line down to the parts inside a box. A road that leaves the box and comes
 * back becomes two pieces.
 *
 * @param {number[][]} points The line.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number[][][]} The pieces inside, each with at least two points.
 */
export function clipLine(points, box) {
  const pieces = [];
  let current = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const inside = clipSegment(points[index], points[index + 1], box);
    const isContinuing = inside !== null && current.length > 0 && current.at(-1) === inside[0];
    if (!isContinuing) {
      if (current.length > 1) {
        pieces.push(current);
      }
      current = inside === null ? [] : [inside[0]];
    }
    if (inside !== null) {
      current.push(inside[1]);
    }
  }
  if (current.length > 1) {
    pieces.push(current);
  }
  return pieces;
}

/**
 * The point where a segment crosses a vertical line.
 *
 * @param {number[]} a One end.
 * @param {number[]} b The other end.
 * @param {number} x Where the line is.
 * @returns {number[]} The crossing.
 */
function atX(a, b, x) {
  return [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
}

/**
 * The point where a segment crosses a horizontal line.
 *
 * @param {number[]} a One end.
 * @param {number[]} b The other end.
 * @param {number} y Where the line is.
 * @returns {number[]} The crossing.
 */
function atY(a, b, y) {
  return [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
}

/**
 * Cuts a closed shape down to the part inside a box (Sutherland and Hodgman's method):
 * trim it against one side of the box at a time.
 *
 * @param {number[][]} ring The outline, without repeating its first point at the end.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number[][]} The outline of the part inside, empty when none of it is.
 */
export function clipRing(ring, box) {
  const sides = [
    { isInside: (point) => point[0] >= box.left, cross: (a, b) => atX(a, b, box.left) },
    { isInside: (point) => point[0] <= box.right, cross: (a, b) => atX(a, b, box.right) },
    { isInside: (point) => point[1] >= box.top, cross: (a, b) => atY(a, b, box.top) },
    { isInside: (point) => point[1] <= box.bottom, cross: (a, b) => atY(a, b, box.bottom) },
  ];
  let output = ring;
  for (const { isInside, cross } of sides) {
    const input = output;
    output = [];
    input.forEach((current, index) => {
      const previous = input[(index + input.length - 1) % input.length];
      if (isInside(current) !== isInside(previous)) {
        output.push(cross(previous, current));
      }
      if (isInside(current)) {
        output.push(current);
      }
    });
  }
  return output;
}

/**
 * How far a point is from a segment, squared, which is all a comparison needs.
 *
 * @param {number[]} point The point.
 * @param {number[]} start One end of the segment.
 * @param {number[]} end The other end.
 * @returns {number} The squared distance.
 */
function distanceToSegmentSquared([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return (px - (ax + along * dx)) ** 2 + (py - (ay + along * dy)) ** 2;
}

/**
 * Drops the points of a line that sit within a tolerance of the line drawn without
 * them (Douglas and Peucker's method). The two ends are always kept.
 *
 * @param {number[][]} points The line.
 * @param {number} tolerance How far a point may stray and still be dropped, in map units.
 * @returns {number[][]} The line with fewer points.
 */
export function simplify(points, tolerance) {
  if (points.length < 3) {
    return points;
  }
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const limit = tolerance * tolerance;
  // A list of spans to look at, not recursion: a long coastline would run out of stack.
  const spans = [[0, points.length - 1]];
  while (spans.length > 0) {
    const [first, last] = spans.pop();
    let farthest = -1;
    let farthestDistance = limit;
    for (let index = first + 1; index < last; index += 1) {
      const distance = distanceToSegmentSquared(points[index], points[first], points[last]);
      if (distance > farthestDistance) {
        farthest = index;
        farthestDistance = distance;
      }
    }
    if (farthest !== -1) {
      keep[farthest] = 1;
      spans.push([first, farthest], [farthest, last]);
    }
  }
  return points.filter((_, index) => keep[index] === 1);
}

/**
 * Simplifies a closed shape the same way, as a line that ends where it began.
 *
 * @param {number[][]} ring The outline, without repeating its first point.
 * @param {number} tolerance How far a point may stray and still be dropped.
 * @returns {number[][]} The outline with fewer points.
 */
export function simplifyRing(ring, tolerance) {
  return simplify([...ring, ring[0]], tolerance).slice(0, -1);
}

/**
 * The area of a closed shape. Positive when it runs clockwise as drawn, north up.
 *
 * @param {number[][]} ring The outline.
 * @returns {number} The signed area, in square map units.
 */
export function ringArea(ring) {
  let twice = 0;
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length];
    twice += x * nextY - nextX * y;
  });
  return twice / 2;
}

/** How many points across and down labelPoint tries. */
const LABEL_GRID = 24;

/**
 * Whether a point is inside a closed shape (the even and odd rule: a ray from the point
 * crosses the edge an odd number of times only when the point is inside).
 *
 * @param {number[]} point The point.
 * @param {number[][]} ring The outline.
 * @returns {boolean} True when the point is inside.
 */
function isInsideRing([px, py], ring) {
  let isInside = false;
  ring.forEach(([x, y], index) => {
    const [previousX, previousY] = ring[(index + ring.length - 1) % ring.length];
    const crosses =
      y > py !== previousY > py && px < ((previousX - x) * (py - y)) / (previousY - y) + x;
    if (crosses) {
      isInside = !isInside;
    }
  });
  return isInside;
}

/**
 * A good spot for a name inside a shape: of a grid of points laid across it, the one
 * inside that is farthest from the edge. A crescent shaped lake has its middle out on
 * the land, so the plain center will not do.
 *
 * @param {number[][]} ring The outline.
 * @returns {number[]} The spot, in the same units as the outline.
 */
export function labelPoint(ring) {
  const xs = ring.map(([x]) => x);
  const ys = ring.map(([, y]) => y);
  const left = xs.reduce((a, b) => Math.min(a, b));
  const top = ys.reduce((a, b) => Math.min(a, b));
  const width = xs.reduce((a, b) => Math.max(a, b)) - left;
  const height = ys.reduce((a, b) => Math.max(a, b)) - top;
  let best = ring[0];
  let bestDistance = -1;
  for (let column = 0; column < LABEL_GRID; column += 1) {
    for (let row = 0; row < LABEL_GRID; row += 1) {
      const point = [
        left + ((column + 0.5) * width) / LABEL_GRID,
        top + ((row + 0.5) * height) / LABEL_GRID,
      ];
      if (!isInsideRing(point, ring)) {
        continue;
      }
      const distance = ring.reduce(
        (nearest, corner, index) =>
          Math.min(
            nearest,
            distanceToSegmentSquared(point, corner, ring[(index + 1) % ring.length])
          ),
        Infinity
      );
      if (distance > bestDistance) {
        best = point;
        bestDistance = distance;
      }
    }
  }
  return best;
}

/**
 * How long a line is.
 *
 * @param {number[][]} points The line.
 * @returns {number} Its length, in map units.
 */
export function lineLength(points) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const [x, y] = points[index];
    const [previousX, previousY] = points[index - 1];
    total += Math.hypot(x - previousX, y - previousY);
  }
  return total;
}

/**
 * Joins lines that meet end to end into longer lines.
 *
 * OpenStreetMap splits a road wherever anything about it changes, so a highway
 * arrives as hundreds of short pieces. Joined, it simplifies better and is drawn
 * with one stroke instead of a row of short ones.
 *
 * @param {number[][][]} lines The pieces.
 * @param {boolean} [mayReverse] Whether a piece may be turned around to fit. Not for
 *   coastline, whose direction says which side the water is on.
 * @returns {number[][][]} The joined lines.
 */
export function joinLines(lines, mayReverse = true) {
  const key = (point) => `${point[0]},${point[1]}`;
  const ends = new Map();
  lines.forEach((line, index) => {
    for (const [point, isStart] of [
      [line[0], true],
      [line.at(-1), false],
    ]) {
      const list = ends.get(key(point)) ?? [];
      list.push({ index, isStart });
      ends.set(key(point), list);
    }
  });
  const used = new Uint8Array(lines.length);
  // An unused piece with the wanted end at this point, turned around if it must be.
  const take = (point, wantsStart) => {
    const match = (ends.get(key(point)) ?? []).find(
      (end) => used[end.index] === 0 && (end.isStart === wantsStart || mayReverse)
    );
    if (!match) {
      return null;
    }
    used[match.index] = 1;
    const piece = lines[match.index];
    return match.isStart === wantsStart ? piece : [...piece].reverse();
  };

  const joined = [];
  lines.forEach((line, index) => {
    if (used[index] === 1) {
      return;
    }
    used[index] = 1;
    let chain = [...line];
    for (let next = take(chain.at(-1), true); next; next = take(chain.at(-1), true)) {
      for (let point = 1; point < next.length; point += 1) {
        chain.push(next[point]);
      }
    }
    for (let before = take(chain[0], false); before; before = take(chain[0], false)) {
      chain = before.slice(0, -1).concat(chain);
    }
    joined.push(chain);
  });
  return joined;
}

/**
 * Joins the pieces of an outline into closed rings. Pieces that never close are left
 * out, because a shape with a gap in its edge cannot be filled.
 *
 * @param {number[][][]} pieces The pieces, in any order and direction.
 * @returns {number[][][]} The closed rings, each without repeating its first point.
 */
export function assembleRings(pieces) {
  return joinLines(pieces)
    .filter((chain) => chain.length > 3 && samePoint(chain[0], chain.at(-1)))
    .map((chain) => chain.slice(0, -1));
}

/**
 * How far around a box's edge a point on it is, walking clockwise from the top left
 * corner.
 *
 * @param {number[]} point A point on the edge.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number} The distance walked.
 */
function aroundEdge([x, y], box) {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  if (y === box.top) {
    return x - box.left;
  }
  if (x === box.right) {
    return width + (y - box.top);
  }
  if (y === box.bottom) {
    return width + height + (box.right - x);
  }
  return 2 * width + height + (box.bottom - y);
}

/**
 * The corners passed walking clockwise along a box's edge from one point to another.
 *
 * @param {number} from Where the walk starts, as a distance around the edge.
 * @param {number} to Where it stops.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number[][]} The corners, in the order they are passed.
 */
function cornersBetween(from, to, box) {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const perimeter = 2 * (width + height);
  const corners = [
    { at: width, point: [box.right, box.top] },
    { at: width + height, point: [box.right, box.bottom] },
    { at: 2 * width + height, point: [box.left, box.bottom] },
    { at: perimeter, point: [box.left, box.top] },
  ];
  const walk = (to - from + perimeter) % perimeter;
  return corners
    .flatMap((corner) => [corner.at - from, corner.at + perimeter - from].map((d) => [d, corner]))
    .filter(([distance]) => distance > 0 && distance < walk)
    .sort((a, b) => a[0] - b[0])
    .map(([, corner]) => corner.point);
}

/**
 * Turns coastline into the shapes of the sea inside a box.
 *
 * OpenStreetMap draws coastline with the land on its left and the water on its right.
 * Each piece that crosses the box is followed to where it leaves; from there the box's
 * edge is walked clockwise, which keeps the water on the right, to where the next
 * piece comes in. Coastline that never leaves the box is an island and stays as it is:
 * it runs the other way round, so it cuts a hole in the water.
 *
 * @param {number[][][]} coastline Coastline pieces, each in its own direction.
 * @param {{left: number, top: number, right: number, bottom: number}} box The box.
 * @returns {number[][][]} Rings of water, clockwise, and of islands, counterclockwise.
 */
export function coastlineToWater(coastline, box) {
  const rings = [];
  const crossings = [];
  for (const line of joinLines(coastline, false)) {
    if (line.length > 3 && samePoint(line[0], line.at(-1))) {
      const clipped = clipRing(line.slice(0, -1), box);
      if (clipped.length > 2) {
        rings.push(clipped);
      }
    } else {
      crossings.push(...clipLine(line, box));
    }
  }
  const isOnEdge = ([x, y]) =>
    x === box.left || x === box.right || y === box.top || y === box.bottom;
  const pieces = crossings.filter((piece) => isOnEdge(piece[0]) && isOnEdge(piece.at(-1)));
  const perimeter = 2 * (box.right - box.left + (box.bottom - box.top));
  // The piece that comes in next, walking clockwise from where the last one left.
  const nextEntry = (exit) => {
    const distances = pieces.map(
      (piece) => (aroundEdge(piece[0], box) - exit + perimeter) % perimeter
    );
    return distances.indexOf(Math.min(...distances));
  };

  const used = new Uint8Array(pieces.length);
  pieces.forEach((_, first) => {
    const ring = [];
    for (let index = first; used[index] === 0;) {
      used[index] = 1;
      // One point at a time: spreading a long shoreline into push would overflow the stack.
      pieces[index].forEach((point) => ring.push(point));
      const exit = aroundEdge(pieces[index].at(-1), box);
      index = nextEntry(exit);
      ring.push(...cornersBetween(exit, aroundEdge(pieces[index][0], box), box));
    }
    if (ring.length > 2) {
      rings.push(ring);
    }
  });
  return rings;
}

/**
 * Sorts lines into square tiles of the map, so the browser can skip every tile off
 * screen and redraw a small part of the screen from only the lines near it. A line is
 * cut where it crosses into the next tile, and the point where it crosses is kept by
 * both pieces, so they still meet.
 *
 * @param {number[][][]} lines Lines in map units.
 * @param {number} size How wide a tile is, in map units.
 * @returns {number[][][][]} The lines of each tile that has any.
 */
export function tileLines(lines, size) {
  const tiles = new Map();
  const tileOf = ([x, y]) => `${Math.floor(x / size)} ${Math.floor(y / size)}`;
  const keep = (tile, piece) => {
    if (piece.length < 2) {
      return;
    }
    if (!tiles.has(tile)) {
      tiles.set(tile, []);
    }
    tiles.get(tile).push(piece);
  };
  for (const line of lines) {
    let tile = tileOf(line[0]);
    let piece = [line[0]];
    for (const point of line.slice(1)) {
      piece.push(point);
      const next = tileOf(point);
      if (next !== tile) {
        keep(tile, piece);
        tile = next;
        piece = [point];
      }
    }
    keep(tile, piece);
  }
  return [...tiles.values()];
}

/**
 * Writes shapes as SVG path data in whole hundredths of a map unit, each move relative
 * to the last so the numbers stay short.
 *
 * @param {number[][][]} shapes Lines or rings, in map units.
 * @param {{x: number, y: number}} origin The map point the path data is measured from.
 * @param {boolean} isClosed Whether each shape is a ring to close.
 * @returns {string} The path data, ready for a d attribute.
 */
export function encodePath(shapes, origin, isClosed) {
  const fewestPoints = isClosed ? 3 : 2;
  let pen = [0, 0];
  let data = '';
  for (const shape of shapes) {
    const grid = [];
    for (const [x, y] of shape) {
      const point = [
        Math.round((x - origin.x) * GRID_PER_UNIT),
        Math.round((y - origin.y) * GRID_PER_UNIT),
      ];
      if (grid.length === 0 || !samePoint(grid.at(-1), point)) {
        grid.push(point);
      }
    }
    if (grid.length < fewestPoints) {
      continue;
    }
    let previous = pen;
    const numbers = [];
    for (const point of grid) {
      numbers.push(point[0] - previous[0], point[1] - previous[1]);
      previous = point;
    }
    // A minus sign already separates two numbers, so only a positive one needs a space.
    const text = numbers.map((value, index) => (index > 0 && value >= 0 ? ` ${value}` : value));
    data += `m${text.join('')}${isClosed ? 'z' : ''}`;
    // After z the pen goes back to where the shape began.
    pen = isClosed ? grid[0] : grid.at(-1);
  }
  return data;
}

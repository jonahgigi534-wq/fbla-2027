/**
 * The shapes the Texas map on the Find a restaurant screen is drawn from, as longitude
 * and latitude pairs.
 *
 * Drawn by hand from public outlines and simplified, so it carries no license and needs
 * no map service. It is accurate to a few miles, which is plenty for telling Katy from
 * Kirby, and nothing here is used to work out a distance.
 */

/** The Gulf coast from Sabine Pass down to the mouth of the Rio Grande. */
const TEXAS_COAST = [
  [-93.84, 29.71],
  [-94.4, 29.56],
  [-94.75, 29.36],
  [-95.0, 29.17],
  [-95.3, 28.95],
  [-95.65, 28.75],
  [-96.1, 28.58],
  [-96.4, 28.4],
  [-96.8, 28.15],
  [-97.05, 27.9],
  [-97.25, 27.62],
  [-97.38, 27.25],
  [-97.42, 26.8],
  [-97.35, 26.4],
  [-97.2, 26.05],
  [-97.15, 25.96],
];

/** The whole state, clockwise from the northwest corner of the Panhandle. */
export const TEXAS_OUTLINE = [
  [-103.04, 36.5],
  [-100.0, 36.5],
  [-100.0, 34.56],
  // The Red River
  [-99.7, 34.38],
  [-99.4, 34.37],
  [-99.2, 34.21],
  [-98.95, 34.21],
  [-98.6, 34.16],
  [-98.4, 34.06],
  [-98.1, 34.13],
  [-97.95, 33.88],
  [-97.65, 33.99],
  [-97.45, 33.83],
  [-97.17, 33.75],
  [-96.95, 33.95],
  [-96.6, 33.85],
  [-96.35, 33.69],
  [-96.0, 33.85],
  [-95.75, 33.9],
  [-95.45, 33.87],
  [-95.2, 33.95],
  [-94.9, 33.8],
  [-94.6, 33.68],
  [-94.4, 33.56],
  [-94.04, 33.55],
  // The Louisiana line and the Sabine River
  [-94.04, 33.02],
  [-94.04, 31.99],
  [-93.85, 31.8],
  [-93.75, 31.55],
  [-93.55, 31.2],
  [-93.58, 30.9],
  [-93.72, 30.55],
  [-93.7, 30.3],
  [-93.76, 30.0],
  ...TEXAS_COAST,
  // The Rio Grande
  [-97.45, 25.88],
  [-97.7, 26.02],
  [-98.05, 26.06],
  [-98.35, 26.18],
  [-98.65, 26.25],
  [-99.0, 26.4],
  [-99.15, 26.55],
  [-99.25, 26.85],
  [-99.45, 27.05],
  [-99.5, 27.5],
  [-99.75, 27.73],
  [-100.0, 28.1],
  [-100.3, 28.4],
  [-100.5, 28.7],
  [-100.65, 29.1],
  [-101.0, 29.4],
  [-101.4, 29.77],
  [-101.75, 29.78],
  [-102.1, 29.8],
  [-102.4, 29.76],
  [-102.65, 29.73],
  [-102.8, 29.4],
  [-102.95, 29.18],
  [-103.15, 28.98],
  [-103.4, 29.04],
  [-103.7, 29.18],
  [-104.0, 29.32],
  [-104.3, 29.52],
  [-104.55, 29.75],
  [-104.7, 30.1],
  [-104.85, 30.4],
  [-105.0, 30.68],
  [-105.4, 30.85],
  [-105.75, 31.18],
  [-106.1, 31.42],
  [-106.38, 31.73],
  [-106.53, 31.78],
  [-106.62, 32.0],
  // The New Mexico line
  [-103.04, 32.0],
];

/** The Gulf of Mexico, closed off well past the edges of any view. */
export const GULF = [
  [-93.84, 29.71],
  [-93.3, 29.77],
  [-92.6, 29.58],
  [-92.0, 29.58],
  [-91.4, 29.45],
  [-90.9, 29.1],
  [-90.2, 29.08],
  [-89.4, 29.2],
  [-89.4, 30.1],
  [-88.6, 30.36],
  [-86.0, 30.3],
  [-80.0, 30.3],
  [-80.0, 18.0],
  [-98.0, 18.0],
  [-97.8, 23.5],
  [-97.7, 24.5],
  [-97.55, 25.3],
  ...[...TEXAS_COAST].reverse(),
];

/** Galveston Bay, which the Houston restaurants sit around. */
export const GALVESTON_BAY = [
  [-94.88, 29.35],
  [-94.97, 29.47],
  [-95.02, 29.56],
  [-95.01, 29.68],
  [-94.95, 29.76],
  [-94.8, 29.78],
  [-94.68, 29.74],
  [-94.7, 29.6],
  [-94.78, 29.5],
  [-94.75, 29.4],
];

/** Borders between the neighboring states, so Texas does not float on its own. */
export const NEIGHBOR_BORDERS = [
  [
    [-103.04, 36.5],
    [-103.0, 37.2],
  ],
  [
    [-103.0, 37.0],
    [-94.62, 37.0],
  ],
  [
    [-94.43, 33.64],
    [-94.62, 36.5],
    [-94.62, 37.2],
  ],
  [
    [-94.04, 33.02],
    [-91.15, 33.02],
  ],
  [
    [-106.53, 31.78],
    [-108.21, 31.78],
    [-108.21, 31.33],
    [-111.07, 31.33],
  ],
];

/**
 * A ring road, drawn as an ellipse because at this scale that is what it looks like.
 *
 * @param {number[]} centre Longitude and latitude of the middle.
 * @param {number} radiusEast Degrees of longitude out to the east and west sides.
 * @param {number} radiusNorth Degrees of latitude out to the north and south sides.
 * @returns {number[][]} The ring, closed.
 */
function ring([lon, lat], radiusEast, radiusNorth) {
  const steps = 36;
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (step / steps) * 2 * Math.PI;
    return [lon + radiusEast * Math.cos(angle), lat + radiusNorth * Math.sin(angle)];
  });
}

/** The interstates and the big highways, each a line through the cities it joins. */
export const HIGHWAYS = [
  // I-10, El Paso to San Antonio to Houston to Beaumont
  [
    [-106.44, 31.76],
    [-105.3, 31.15],
    [-104.83, 31.04],
    [-103.3, 30.9],
    [-102.88, 30.89],
    [-101.9, 30.82],
    [-100.5, 30.55],
    [-99.77, 30.49],
    [-99.14, 30.05],
    [-98.7, 29.7],
    [-98.49, 29.42],
    [-97.96, 29.57],
    [-96.54, 29.71],
    [-95.82, 29.78],
    [-95.37, 29.77],
    [-94.98, 29.8],
    [-94.6, 29.92],
    [-94.1, 30.08],
    [-93.72, 30.12],
  ],
  // I-45, Galveston to Houston to Dallas
  [
    [-94.8, 29.3],
    [-95.09, 29.5],
    [-95.2, 29.6],
    [-95.37, 29.76],
    [-95.42, 29.95],
    [-95.46, 30.16],
    [-95.46, 30.31],
    [-95.55, 30.72],
    [-96.15, 31.6],
    [-96.47, 32.1],
    [-96.8, 32.78],
  ],
  // I-35, Laredo to San Antonio to Austin to Dallas and Fort Worth
  [
    [-99.51, 27.53],
    [-98.7, 28.95],
    [-98.49, 29.42],
    [-98.12, 29.7],
    [-97.74, 30.27],
    [-97.68, 30.63],
    [-97.34, 31.1],
    [-97.15, 31.55],
    [-97.13, 32.01],
    [-97.13, 32.75],
    [-97.13, 33.21],
    [-97.17, 33.85],
  ],
  // I-20, through Midland, Abilene, Fort Worth, Dallas, and Longview
  [
    [-103.9, 31.1],
    [-103.49, 31.42],
    [-102.37, 31.85],
    [-102.08, 31.99],
    [-101.48, 32.25],
    [-99.73, 32.45],
    [-97.8, 32.76],
    [-97.33, 32.7],
    [-96.8, 32.7],
    [-95.3, 32.45],
    [-94.74, 32.48],
    [-94.04, 32.47],
  ],
  // US 290, Houston out past Cypress to Austin
  [
    [-95.45, 29.8],
    [-95.6, 29.92],
    [-95.7, 29.99],
    [-96.08, 30.1],
    [-96.4, 30.17],
    [-96.95, 30.18],
    [-97.74, 30.27],
  ],
  // I-69, Corpus Christi to Houston to Texarkana
  [
    [-97.4, 27.8],
    [-97.35, 28.4],
    [-97.0, 28.8],
    [-96.62, 29.05],
    [-96.1, 29.28],
    [-95.62, 29.62],
    [-95.37, 29.76],
    [-95.2, 30.0],
    [-95.1, 30.3],
    [-94.73, 31.34],
    [-94.4, 32.0],
    [-94.05, 33.43],
  ],
  // I-27 and I-40 in the Panhandle
  [
    [-101.85, 33.58],
    [-101.83, 35.22],
  ],
  [
    [-103.04, 35.18],
    [-101.83, 35.22],
    [-100.0, 35.23],
  ],
  // US 287, Amarillo to Wichita Falls to Fort Worth
  [
    [-101.83, 35.22],
    [-100.2, 34.43],
    [-99.3, 34.15],
    [-98.49, 33.91],
    [-98.0, 33.4],
    [-97.33, 32.75],
  ],
];

/** The two Houston ring roads, Loop 610 and Beltway 8, shown once the map is close. */
export const HOUSTON_LOOPS = [
  ring([-95.405, 29.765], 0.085, 0.07),
  ring([-95.43, 29.76], 0.22, 0.18),
];

/** Names written across the map: the neighbors, the Gulf, and Texas itself. */
export const REGION_LABELS = [
  { name: 'Texas', lon: -99.6, lat: 31.6, kind: 'state' },
  { name: 'Oklahoma', lon: -97.6, lat: 35.4, kind: 'neighbor' },
  { name: 'New Mexico', lon: -105.4, lat: 34.2, kind: 'neighbor' },
  { name: 'Arkansas', lon: -92.6, lat: 34.6, kind: 'neighbor' },
  { name: 'Louisiana', lon: -92.4, lat: 31.0, kind: 'neighbor' },
  { name: 'Mexico', lon: -102.6, lat: 27.6, kind: 'neighbor' },
  { name: 'Gulf of Mexico', lon: -94.3, lat: 27.4, kind: 'water' },
];

/**
 * Places in Texas the restaurant search understands, so it works with no internet.
 *
 * Cities also label the map. A label tier says how close the map has to be before the
 * name shows: major cities always, smaller cities once zoomed in a little, the bigger
 * Houston suburbs once the map is around Houston, and the smaller suburbs closer still.
 * A place with no tier can be searched for but is not written on the map.
 *
 * Positions are town centers to two decimal places, about half a mile.
 */

/**
 * @type {Array<{name: string, lon: number, lat: number, tier: (string|null)}>}
 */
export const PLACES = [
  // Always labeled
  { name: 'Houston', lon: -95.37, lat: 29.76, tier: 'major' },
  { name: 'Dallas', lon: -96.8, lat: 32.78, tier: 'major' },
  { name: 'San Antonio', lon: -98.49, lat: 29.42, tier: 'major' },
  { name: 'Austin', lon: -97.74, lat: 30.27, tier: 'major' },
  { name: 'El Paso', lon: -106.44, lat: 31.76, tier: 'major' },
  { name: 'Amarillo', lon: -101.83, lat: 35.22, tier: 'major' },
  { name: 'Lubbock', lon: -101.85, lat: 33.58, tier: 'major' },
  { name: 'Corpus Christi', lon: -97.4, lat: 27.8, tier: 'major' },

  // Labeled once the map is a little closer
  // Fort Worth is here because at the whole-state view its name runs into Dallas.
  { name: 'Fort Worth', lon: -97.33, lat: 32.75, tier: 'minor' },
  { name: 'Midland', lon: -102.08, lat: 32.0, tier: 'minor' },
  { name: 'Odessa', lon: -102.37, lat: 31.85, tier: null },
  { name: 'Abilene', lon: -99.73, lat: 32.45, tier: 'minor' },
  { name: 'Waco', lon: -97.15, lat: 31.55, tier: 'minor' },
  { name: 'Tyler', lon: -95.3, lat: 32.35, tier: 'minor' },
  { name: 'Beaumont', lon: -94.1, lat: 30.08, tier: 'minor' },
  { name: 'Laredo', lon: -99.51, lat: 27.53, tier: 'minor' },
  { name: 'Brownsville', lon: -97.5, lat: 25.9, tier: 'minor' },
  { name: 'McAllen', lon: -98.23, lat: 26.2, tier: 'minor' },
  { name: 'San Angelo', lon: -100.44, lat: 31.46, tier: 'minor' },
  { name: 'Wichita Falls', lon: -98.49, lat: 33.91, tier: 'minor' },
  { name: 'Bryan', lon: -96.37, lat: 30.67, tier: 'minor' },
  { name: 'Victoria', lon: -97.0, lat: 28.81, tier: 'minor' },
  { name: 'Killeen', lon: -97.73, lat: 31.12, tier: 'minor' },
  { name: 'Longview', lon: -94.74, lat: 32.5, tier: 'minor' },
  { name: 'Lufkin', lon: -94.73, lat: 31.34, tier: 'minor' },
  { name: 'Texarkana', lon: -94.05, lat: 33.43, tier: 'minor' },
  { name: 'Del Rio', lon: -100.9, lat: 29.36, tier: 'minor' },
  { name: 'Fort Stockton', lon: -102.88, lat: 30.89, tier: 'minor' },
  { name: 'Huntsville', lon: -95.55, lat: 30.72, tier: 'minor' },
  { name: 'Galveston', lon: -94.8, lat: 29.3, tier: 'minor' },

  // Searchable, not labeled
  { name: 'College Station', lon: -96.33, lat: 30.63, tier: null },
  { name: 'Denton', lon: -97.13, lat: 33.21, tier: null },
  { name: 'Plano', lon: -96.7, lat: 33.02, tier: null },
  { name: 'Arlington', lon: -97.11, lat: 32.74, tier: null },
  { name: 'Irving', lon: -96.95, lat: 32.81, tier: null },
  { name: 'Garland', lon: -96.64, lat: 32.91, tier: null },
  { name: 'Frisco', lon: -96.82, lat: 33.15, tier: null },
  { name: 'McKinney', lon: -96.62, lat: 33.2, tier: null },
  { name: 'Round Rock', lon: -97.68, lat: 30.51, tier: null },
  { name: 'San Marcos', lon: -97.94, lat: 29.88, tier: null },
  { name: 'New Braunfels', lon: -98.12, lat: 29.7, tier: null },
  { name: 'Georgetown', lon: -97.68, lat: 30.63, tier: null },
  { name: 'Temple', lon: -97.34, lat: 31.1, tier: null },
  { name: 'Harlingen', lon: -97.7, lat: 26.19, tier: null },
  { name: 'Kerrville', lon: -99.14, lat: 30.05, tier: null },
  { name: 'Nacogdoches', lon: -94.66, lat: 31.6, tier: null },
  { name: 'Port Arthur', lon: -93.94, lat: 29.9, tier: null },
  { name: 'Sherman', lon: -96.61, lat: 33.64, tier: null },
  { name: 'Big Spring', lon: -101.48, lat: 32.25, tier: null },
  { name: 'Pecos', lon: -103.49, lat: 31.42, tier: null },

  // Around Houston, labeled once the map is close to the restaurants
  { name: 'Katy', lon: -95.82, lat: 29.79, tier: 'local' },
  { name: 'Cypress', lon: -95.7, lat: 29.97, tier: 'local' },
  { name: 'The Woodlands', lon: -95.49, lat: 30.17, tier: 'local' },
  { name: 'Spring', lon: -95.42, lat: 30.08, tier: 'local' },
  { name: 'Tomball', lon: -95.62, lat: 30.1, tier: 'local' },
  { name: 'Humble', lon: -95.26, lat: 29.99, tier: 'local' },
  { name: 'Kingwood', lon: -95.2, lat: 30.05, tier: 'local' },
  { name: 'Sugar Land', lon: -95.63, lat: 29.62, tier: 'local' },
  { name: 'Pearland', lon: -95.29, lat: 29.56, tier: 'local' },
  { name: 'Pasadena', lon: -95.21, lat: 29.69, tier: 'local' },
  { name: 'Baytown', lon: -94.98, lat: 29.74, tier: 'local' },
  { name: 'League City', lon: -95.09, lat: 29.51, tier: 'local' },
  { name: 'Friendswood', lon: -95.2, lat: 29.53, tier: 'suburb' },
  { name: 'Missouri City', lon: -95.54, lat: 29.62, tier: 'suburb' },
  { name: 'Bellaire', lon: -95.46, lat: 29.71, tier: 'suburb' },
  { name: 'Conroe', lon: -95.46, lat: 30.31, tier: 'local' },
  { name: 'Richmond', lon: -95.76, lat: 29.58, tier: 'suburb' },
  { name: 'Rosenberg', lon: -95.81, lat: 29.56, tier: 'suburb' },
  { name: 'Webster', lon: -95.12, lat: 29.54, tier: 'suburb' },
  { name: 'Clear Lake', lon: -95.1, lat: 29.56, tier: 'suburb' },
  { name: 'Jersey Village', lon: -95.56, lat: 29.89, tier: 'suburb' },
  { name: 'Stafford', lon: -95.56, lat: 29.62, tier: 'suburb' },
  { name: 'Seabrook', lon: -95.03, lat: 29.56, tier: 'suburb' },
  { name: 'Texas City', lon: -94.9, lat: 29.38, tier: 'suburb' },
  { name: 'La Porte', lon: -95.02, lat: 29.67, tier: 'suburb' },

  // Parts of the Houston area people name as where they are. Searched for, never labeled.
  { name: 'Downtown', lon: -95.37, lat: 29.76, tier: null },
  { name: 'Midtown', lon: -95.38, lat: 29.74, tier: null },
  { name: 'Montrose', lon: -95.39, lat: 29.74, tier: null },
  { name: 'The Heights', lon: -95.4, lat: 29.8, tier: null },
  { name: 'River Oaks', lon: -95.43, lat: 29.75, tier: null },
  { name: 'The Galleria', lon: -95.46, lat: 29.74, tier: null },
  { name: 'Medical Center', lon: -95.4, lat: 29.71, tier: null },
  { name: 'Alief', lon: -95.6, lat: 29.71, tier: null },
  { name: 'Energy Corridor', lon: -95.63, lat: 29.78, tier: null },
  { name: 'Cinco Ranch', lon: -95.76, lat: 29.74, tier: null },
  { name: 'Cy Fair', lon: -95.62, lat: 29.92, tier: null },
  { name: 'Fairfield', lon: -95.74, lat: 29.99, tier: null },
  { name: 'Bridgeland', lon: -95.74, lat: 29.95, tier: null },
  { name: 'Klein', lon: -95.53, lat: 30.03, tier: null },
  { name: 'Atascocita', lon: -95.18, lat: 29.99, tier: null },
];

/**
 * The middle of each ZIP code the restaurants serve, so a customer who types their own
 * ZIP gets distances from their part of town, not from downtown.
 *
 * @type {Object<string, number[]>} ZIP code to longitude and latitude.
 */
export const ZIP_POINTS = {
  77002: [-95.37, 29.76],
  77005: [-95.42, 29.72],
  77006: [-95.39, 29.74],
  77019: [-95.41, 29.75],
  77027: [-95.45, 29.74],
  77030: [-95.4, 29.71],
  77046: [-95.43, 29.73],
  77098: [-95.41, 29.735],
  77042: [-95.56, 29.74],
  77056: [-95.47, 29.75],
  77057: [-95.49, 29.74],
  77063: [-95.52, 29.73],
  77074: [-95.51, 29.69],
  77034: [-95.22, 29.62],
  77047: [-95.38, 29.62],
  77048: [-95.33, 29.62],
  77075: [-95.27, 29.62],
  77089: [-95.22, 29.59],
  77380: [-95.47, 30.14],
  77381: [-95.5, 30.17],
  77382: [-95.55, 30.21],
  77384: [-95.49, 30.23],
  77385: [-95.43, 30.19],
  77386: [-95.38, 30.13],
  77065: [-95.61, 29.93],
  77070: [-95.58, 29.98],
  77095: [-95.65, 29.9],
  77429: [-95.66, 29.98],
  77433: [-95.74, 29.94],
  77084: [-95.66, 29.83],
  77449: [-95.73, 29.84],
  77450: [-95.75, 29.75],
  77493: [-95.82, 29.81],
  77494: [-95.82, 29.74],
};

/**
 * Every other Texas ZIP code, placed by its first three digits at the city that area
 * is named for. Close enough to say which restaurant is nearest and roughly how far.
 *
 * @type {Object<string, number[]>} ZIP prefix to longitude and latitude.
 */
export const ZIP_AREAS = {
  750: [-96.7, 33.0],
  751: [-96.8, 32.78],
  752: [-96.8, 32.78],
  753: [-96.8, 32.78],
  754: [-96.11, 33.14],
  755: [-94.05, 33.43],
  756: [-94.74, 32.5],
  757: [-95.3, 32.35],
  758: [-95.63, 31.76],
  759: [-94.73, 31.34],
  760: [-97.11, 32.74],
  761: [-97.33, 32.75],
  762: [-97.13, 33.21],
  763: [-98.49, 33.91],
  764: [-98.2, 32.22],
  765: [-97.34, 31.1],
  766: [-97.15, 31.55],
  767: [-97.15, 31.55],
  768: [-98.99, 31.71],
  769: [-100.44, 31.46],
  770: [-95.37, 29.76],
  772: [-95.37, 29.76],
  773: [-95.46, 30.2],
  774: [-95.77, 29.6],
  775: [-95.1, 29.6],
  776: [-94.1, 30.08],
  777: [-94.1, 30.08],
  778: [-96.37, 30.67],
  779: [-97.0, 28.81],
  780: [-98.49, 29.42],
  781: [-98.49, 29.42],
  782: [-98.49, 29.42],
  783: [-97.4, 27.8],
  784: [-97.4, 27.8],
  785: [-98.23, 26.2],
  786: [-97.74, 30.27],
  787: [-97.74, 30.27],
  788: [-99.79, 29.21],
  789: [-96.94, 30.18],
  790: [-101.83, 35.22],
  791: [-101.83, 35.22],
  792: [-100.2, 34.43],
  793: [-101.85, 33.58],
  794: [-101.85, 33.58],
  795: [-99.73, 32.45],
  796: [-99.73, 32.45],
  797: [-102.08, 32.0],
  798: [-106.44, 31.76],
  799: [-106.44, 31.76],
  885: [-106.44, 31.76],
};

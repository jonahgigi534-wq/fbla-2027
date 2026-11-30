/**
 * The tiles in the home screen's Menu highlights grid, in reading order: the top band
 * left to right, then the bottom band. css/screens.css places each one by its position,
 * so the first, second, fifth, and eighth are the tall tiles.
 *
 * Each one opens the menu at a whole section or at one category. The photos were
 * picked for how much of the frame the food fills, since a tile crops hard.
 */

/** Where the item photos live. */
const MENU_PHOTOS = 'assets/img/menu/';

/**
 * @type {Array<{title: string, menuId: string, photo: string}>}
 *   menuId is a section id or a category id from data/menu.js.
 */
export const MENU_HIGHLIGHTS = [
  { title: 'Crafted Burgers', menuId: 'burgers', photo: 'assets/img/bayou-city-burger.webp' },
  {
    title: 'From the Griddle',
    menuId: 'from-the-griddle',
    photo: `${MENU_PHOTOS}strawberry-cream-waffle.webp`,
  },
  { title: 'Appetizers', menuId: 'appetizers', photo: `${MENU_PHOTOS}pick-3-sampler.webp` },
  { title: 'Soups & Salads', menuId: 'soups-salads', photo: `${MENU_PHOTOS}taco-salad.webp` },
  { title: 'Pies & Bakery', menuId: 'bakery', photo: 'assets/img/bayou-goo-pie.webp' },
  { title: 'Catering', menuId: 'catering', photo: 'assets/img/cake-1.webp' },
  {
    title: 'Lunch & Dinner',
    menuId: 'lunch-dinner',
    photo: `${MENU_PHOTOS}chicken-fried-steak.webp`,
  },
  { title: 'Shakes & Drinks', menuId: 'drinks', photo: `${MENU_PHOTOS}milk-shake.webp` },
];

/**
 * Where everything is: the route to each task, step by step, as the screens name it.
 *
 * The Pie Assistant gives these when asked how to do something, so a customer gets
 * "the bag icon at the top right > Spending limit > type the amount > Set limit"
 * instead of a paragraph. A step written as { ui } is a label exactly as it appears on
 * screen, and test/sitePaths.test.js fails if one stops matching. A plain string is a
 * direction, such as "type the amount".
 *
 * Phrases and keywords let the built in answers find a route without the AI. A route
 * with none is already answered by a topic of its own, such as delivery or promo codes.
 */

/**
 * @typedef {string | {ui: string}} Step A direction, or a label as written on screen.
 */

/** The bag icon is drawn, not written, so its step says where it is. */
const BAG = 'the bag icon at the top right';

/** Past orders live in the cart, so every route to one starts the same way. */
const AN_ORDER = [BAG, { ui: 'Recent orders' }, 'open the order'];

/** Once signed in, the header's Sign in becomes Staff, which opens the staff area. */
const STAFF = [{ ui: 'Staff' }, { ui: 'Open the staff area' }];

/** Every route, customer tasks first. */
export const SITE_PATHS = [
  {
    task: 'Choose the restaurant',
    phrases: ['choose a restaurant', 'pick a restaurant', 'select a restaurant'],
    keywords: [],
    steps: [
      { ui: 'Order now' },
      'search a city or ZIP, or pick a pin on the map',
      { ui: 'Order now' },
      'on the restaurant you want',
    ],
  },
  {
    task: 'Switch restaurant from any page',
    phrases: ['change restaurant', 'switch restaurant', 'different restaurant'],
    keywords: ['switch'],
    steps: ['under the restaurant name at the top right', { ui: 'Change restaurant' }],
  },
  {
    task: 'Search the menu',
    phrases: ['search the menu', 'find a dish', 'look for'],
    keywords: ['search', 'magnifying'],
    steps: [
      { ui: 'Menu' },
      'the magnifying glass at the start of the category strip',
      'type a dish or an ingredient',
    ],
  },
  {
    task: 'Show only vegetarian, vegan, sugar free, or seasonal items',
    phrases: ['filter the menu', 'only show'],
    keywords: ['filter', 'filters'],
    steps: [{ ui: 'Menu' }, 'the filter buttons above the items', 'press one or more'],
  },
  {
    task: 'Hide sold out items',
    phrases: ['hide sold out', 'only what is available'],
    keywords: ['hide'],
    steps: [{ ui: 'Menu' }, { ui: 'Available now' }],
  },
  {
    task: 'Sort the menu by price or name',
    phrases: ['sort by', 'low to high', 'high to low'],
    keywords: ['sort', 'sorting', 'alphabetical'],
    steps: [{ ui: 'Menu' }, { ui: 'Sort by' }, 'choose an order'],
  },
  {
    task: 'Add one of something quickly',
    phrases: ['add to my order', 'add something', 'add an item'],
    keywords: [],
    steps: [{ ui: 'Menu' }, { ui: 'Add' }, "on the item's tile"],
  },
  {
    task: 'Add several, or leave a note for the kitchen',
    phrases: ['leave a note', 'special instructions', 'more than one'],
    keywords: ['note', 'instructions', 'quantity', 'several'],
    steps: [
      { ui: 'Menu' },
      'open the item',
      { ui: 'Special instructions, optional' },
      'set the quantity with - and +',
      { ui: 'Add to order' },
    ],
  },
  {
    task: 'Change a quantity or remove something before ordering',
    phrases: ['take something out', 'remove an item', 'remove something'],
    keywords: ['remove', 'delete'],
    steps: [BAG, 'press - or + beside the item, or', { ui: 'Remove' }],
  },
  {
    task: 'Choose pickup, delivery, or dine in',
    steps: [BAG, { ui: 'How would you like it' }, { ui: 'Pickup' }, 'or Delivery, or Dine in'],
  },
  {
    task: 'Use a promo code',
    steps: [BAG, { ui: 'Promo code' }, 'type the code', { ui: 'Apply' }],
  },
  {
    task: 'Set a spending limit',
    steps: [BAG, { ui: 'Spending limit' }, 'type the amount', { ui: 'Set limit' }],
  },
  {
    task: 'Check out',
    steps: [
      BAG,
      { ui: 'Go to checkout' },
      'fill in your details and choose a time',
      { ui: 'Place order' },
    ],
  },
  {
    task: 'Add a tip',
    phrases: ['add a tip', 'leave a tip'],
    keywords: ['tip', 'tipping', 'gratuity'],
    steps: [
      BAG,
      { ui: 'Go to checkout' },
      { ui: 'Add a tip for the kitchen' },
      'in the order summary, pick a percentage or No tip',
    ],
  },
  {
    task: 'Check on an order',
    steps: [...AN_ORDER, 'the tracker at the top shows Received, Baking, Ready, Complete'],
  },
  {
    task: 'Change an order already placed',
    phrases: ['change my order', 'edit my order', 'change an order', 'change the order'],
    keywords: ['change', 'modify', 'edit'],
    steps: [...AN_ORDER, 'press - or + beside an item, while it is still Received'],
  },
  {
    task: 'Cancel an order',
    phrases: ['cancel my order', 'cancel an order', 'cancel the order'],
    keywords: ['cancel', 'canceling', 'cancelling', 'refund'],
    steps: [...AN_ORDER, { ui: 'Cancel this order' }, 'while it is still Received'],
  },
  {
    task: 'Order the same thing again',
    phrases: ['order again', 'same thing again', 'same again', 'same order'],
    keywords: ['reorder', 'again'],
    steps: [...AN_ORDER, { ui: 'Order this again' }],
  },
  {
    task: 'Print a receipt',
    phrases: ['print a receipt', 'print my receipt'],
    keywords: ['receipt', 'receipts', 'print', 'invoice'],
    steps: [...AN_ORDER, { ui: 'Print receipt' }],
  },
  {
    task: 'See how much you have spent',
    phrases: ['how much have i spent', 'my spending', 'spent so far'],
    keywords: ['spent'],
    steps: [BAG, { ui: 'Recent orders' }, { ui: 'See your spending' }],
  },
  {
    task: 'Read the how-to guides',
    phrases: ['help center', 'how to guides', 'user guide'],
    keywords: ['guide', 'guides', 'tutorial'],
    steps: [{ ui: 'Help' }, { ui: 'Search the guides' }, 'type what you want to do'],
  },
  {
    task: 'Turn on AI answers for the assistant',
    phrases: ['api key', 'ai settings', 'turn on ai'],
    keywords: ['llama', 'openrouter'],
    steps: ['the round chat button at the bottom right', { ui: 'AI settings' }, 'paste a key'],
  },
  {
    task: 'Sign in as staff',
    phrases: ['sign in', 'log in', 'staff area'],
    keywords: ['staff', 'manager', 'pin', 'login', 'admin'],
    steps: [
      { ui: 'Sign in' },
      { ui: 'Staff sign in' },
      'enter the PIN shown under the field',
      { ui: 'Sign in' },
    ],
  },
  {
    task: 'Move an order along the kitchen queue',
    phrases: ['order queue', 'kitchen queue', 'mark ready'],
    keywords: ['queue'],
    steps: [...STAFF, { ui: 'Order queue' }, 'Move to Baking, Ready, or Complete on the order'],
  },
  {
    task: 'Change stock or mark something sold out',
    phrases: ['mark sold out', 'change stock', 'update stock'],
    keywords: ['inventory'],
    steps: [
      ...STAFF,
      { ui: 'Inventory' },
      'type a number and press Save, or',
      { ui: 'Mark sold out' },
    ],
  },
  {
    task: 'Run a sales report',
    phrases: ['sales report', 'run a report'],
    keywords: ['report', 'reports', 'analytics', 'sales'],
    steps: [
      ...STAFF,
      { ui: 'Reports' },
      'pick 7, 30, or 90 days, or set From and To',
      'choose a Restaurant and Order type',
      'or type a question under Ask about this report',
    ],
  },
  {
    task: 'Break a report down by item, restaurant, or time',
    phrases: ['break down', 'group by'],
    keywords: ['breakdown', 'grouping'],
    steps: [...STAFF, { ui: 'Reports' }, { ui: 'Breakdown' }, 'press a grouping'],
  },
  {
    task: 'Download or print a report',
    phrases: ['export the report', 'download the report', 'print the report'],
    keywords: ['export', 'csv', 'download'],
    steps: [...STAFF, { ui: 'Reports' }, { ui: 'Export CSV' }, 'or Print'],
  },
];

/**
 * Writes a route's steps joined by arrows.
 *
 * @param {{steps: Step[]}} path One entry from SITE_PATHS.
 * @returns {string} Such as 'the bag icon at the top right > Spending limit > type the
 *   amount > Set limit'.
 */
export function routeSteps(path) {
  return path.steps.map((step) => (typeof step === 'string' ? step : step.ui)).join(' > ');
}

/**
 * Writes one route as a line: the task, then its steps.
 *
 * @param {{task: string, steps: Step[]}} path One entry from SITE_PATHS.
 * @returns {string} Such as 'Set a spending limit: the bag icon at the top right >
 *   Spending limit > type the amount > Set limit'.
 */
export function describeRoute(path) {
  return `${path.task}: ${routeSteps(path)}`;
}

/**
 * Finds a route by its task.
 *
 * @param {string} task The task exactly as written in SITE_PATHS.
 * @returns {string} Its steps, ready to follow "Go to".
 * @throws {Error} When no route has that task, so a renamed task fails loudly.
 */
export function routeTo(task) {
  const path = SITE_PATHS.find((entry) => entry.task === task);
  if (!path) {
    throw new Error(`No route for "${task}"`);
  }
  return routeSteps(path);
}

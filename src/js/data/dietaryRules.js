/**
 * Keyword tables used to read allergens and dietary tags out of an item's
 * ingredient description.
 *
 * Allergens follow the ingredient text, so they stay right when a description changes.
 * It is not a substitute for asking the restaurant.
 *
 * Read by domain/dietary.js, which does the matching. They live here as data rather
 * than inside that module so the rules can be reviewed and corrected by anyone
 * without touching logic, and so the matching function stays small enough to test.
 */

/**
 * Allergen name mapped to the ingredient words that imply it. An entry of two or more
 * words has to appear side by side.
 *
 * Many descriptions leave out the obvious: a fruit pie says "Double Crusted", and corn
 * dogs only say "Mini Corn Dogs". So a dish that is normally made with an allergen
 * counts as having it. Warning someone about a dish they could have had is a much
 * smaller mistake than staying quiet about one they could not.
 */
export const ALLERGEN_KEYWORDS = {
  egg: [
    'egg',
    'eggs',
    'omelette',
    'meringue',
    'custard',
    'mayo',
    'mayonnaise',
    'hollandaise',
    'benedict',
    'eggsadillas',
    'battered',
    'breaded',
    'meatloaf',
    'cheesecake',
    'cake',
    'cookie',
    'cookies',
    'brownie',
    'brownies',
    'muffin',
    'muffins',
    'macaroon',
    'pancake',
    'pancakes',
    'waffle',
    'puff',
    'puffs',
    'french toast',
    'tuna salad',
    'chicken salad',
    'corn dogs',
  ],
  dairy: [
    'milk',
    'cheese',
    'cheddar',
    'swiss',
    'jack',
    'american',
    'mozzarella',
    'parmesan',
    'butter',
    'buttermilk',
    'cream',
    'creamy',
    'yogurt',
    'sherbet',
    'gravy',
    'custard',
    'cheesecake',
    'latte',
    'cappuccino',
    'mocha',
    'curds',
    'mac',
    'macaroni',
    'quesadilla',
    'cake',
    'cookie',
    'cookies',
    'brownie',
    'brownies',
    'muffin',
    'muffins',
    'pancake',
    'pancakes',
    'waffle',
    'biscuit',
    'biscuits',
    'puff',
    'puffs',
    'shake',
    'corn dogs',
    'french toast',
  ],
  wheat: [
    'bread',
    'toast',
    'bun',
    'buns',
    'biscuit',
    'biscuits',
    'pancake',
    'pancakes',
    'waffle',
    'tortilla',
    'tortillas',
    'taco',
    'tacos',
    'quesadilla',
    'crust',
    'crusted',
    'pie',
    'pies',
    'cheesecake',
    'batter',
    'battered',
    'breaded',
    'flour',
    'gravy',
    'meatloaf',
    'spaghetti',
    'mac',
    'macaroni',
    'muffin',
    'muffins',
    'bagel',
    'roll',
    'rolls',
    'hoagie',
    'sandwich',
    'sandwiches',
    'burger',
    'cookie',
    'cookies',
    'brownie',
    'brownies',
    'cake',
    'pastry',
    'puff',
    'puffs',
    'graham',
    'panko',
    'streusel',
    'oats',
    'oatmeal',
    'tender',
    'tenders',
    'curds',
    'corn dogs',
    'egg rolls',
    'chicken fried',
    'fried chicken',
    'fried fish',
    'fried wings',
    'fried or grilled',
    'grilled or fried',
    'any three appetizers',
  ],
  soy: ['soy', 'tofu', 'teriyaki'],
  fish: ['fish', 'catfish', 'tuna', 'fillet', 'anchovy', 'tartar'],
  shellfish: ['shrimp', 'crab', 'lobster', 'oyster'],
  'tree-nut': [
    'pecan',
    'pecans',
    'walnut',
    'walnuts',
    'almond',
    'almonds',
    'coconut',
    'praline',
    'cashew',
    'macaroon',
  ],
  peanut: ['peanut', 'peanuts'],
};

/**
 * Words that mean an item contains meat or seafood.
 */
export const MEAT_KEYWORDS = [
  'bacon',
  'sausage',
  'ham',
  'steak',
  'beef',
  'chicken',
  'turkey',
  'pork',
  'chops',
  'meat',
  'meatloaf',
  'brisket',
  'shrimp',
  'fish',
  'catfish',
  'tuna',
  'corned',
  'hash',
  'chili',
  'gravy',
  'fajita',
  'fajitas',
  'philly',
  'ribeye',
  'patty',
  'patties',
  'wings',
  'tenders',
  'tender',
  'jus',
  'deli',
  'roast',
  'taco',
  'tacos',
];

/**
 * Meat words that also name a meatless dish: cauliflower wings, hash browns. On an item
 * tagged vegetarian by hand, these alone do not take the tag away.
 */
export const MEAT_WORDS_WITH_MEATLESS_USES = ['wings', 'hash'];

/**
 * Every dietary tag the filter bar can show, with the label a customer reads.
 */
export const DIETARY_TAGS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'sugar-free', label: 'Sugar free' },
  { id: 'seasonal', label: 'Seasonal' },
];

/** Labels shown next to each allergen in the item detail panel. */
export const ALLERGEN_LABELS = {
  egg: 'Egg',
  dairy: 'Dairy',
  wheat: 'Wheat',
  soy: 'Soy',
  fish: 'Fish',
  shellfish: 'Shellfish',
  'tree-nut': 'Tree nuts',
  peanut: 'Peanuts',
};

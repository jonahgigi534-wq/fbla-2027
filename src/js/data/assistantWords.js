/**
 * The words the Pie Assistant knows, besides the ones on the menu itself.
 *
 * The menu gives it every dish and ingredient. This adds the words people use around
 * them: the parts of a question that never name food, everyday names for menu items,
 * and kinds of food such as "breakfast" that cover several categories.
 */

/**
 * Splits a block of words, so a long list stays readable.
 *
 * @param {string} text Words with spaces or line breaks between them.
 * @returns {string[]} The words.
 */
const list = (text) => text.trim().split(/\s+/);

/**
 * Words that never name food. They are skipped when looking for a dish, and never
 * corrected into one, so "cash" does not become hash and "friend" does not become fried.
 */
export const FILLER_WORDS = list(`
  a able about actually add added adding after again ago all also always am an and another any
  anybody anyone anything are arent around as ask asking at available avoid away back bad be
  because been before being best better between big bigger bitter both bring bucks but buy by
  called came can cannot cant card cards carry cash change charge cheap cheaper cheapest check
  choose clean clear close closed closes come comes compare consider contain containing contains
  cool cost costliest costs could couldnt craving customer daily day days deal deals decide
  delicious describe did didnt difference different dish dishes do does doesnt doing dollar
  dollars dont down each eat eating either else enjoy enough even ever every everything exactly
  expensive explain famous fancy fast favor favorite favorites feel feeling few fill filling find
  first food foods for found free friend friends from full gave get getting gimme give go going
  gonna good got gotta grab great group guess had has hate have havent having he hello help her
  here hey hi him his home hour hours house how hungry hurry i id if ill im in include included
  includes including ingredient ingredients inside instead into is isnt it item items its ive
  just kind kinds know known last late lately later least left less let lets like list little
  located location locations long longer look looking lot love low lower lowest made make makes
  many max maybe me mean menu might mine minute minutes money month more most mother much must my
  name need never new next nice night no non none not nothing now number of off offer offers
  often ok okay old older on once one ones only open opened opens option options or other others
  our out over own page pay people per person phone pick picks place places please popular
  possible pretty price priced prices pricey pricier priciest probably purchase put question
  quick quickly rather ready real really recommend recommendation recommendations restaurant
  restaurants right safe same say seats section see selection sell selling sells send serve
  served serves serving share she should show similar small smell so sold some somebody someone
  something somewhere soon sorry sort sorts space special spend spending start stay still stock
  stop store stores stuff such suggest suggested suggestion suggestions super sure table tables
  take takes taste tastes tasty tell than thank thanks that thats the their them then there theres
  these they thing things think this those through time times to today together told tomorrow
  tonight too top total totally tried try trying type types unavailable under until up us use
  using usually value versus very vs wanna want wanted wants was way we week weekend well went
  were what whats when where wheres which while who whos whole whose why will winner with within
  without wont work works worth would wrong year yes yesterday yet you your youre yours yummy
  bestseller bestsellers allergic allergy allergies allergen allergens intolerant intolerance
  sensitive morning afternoon evening mood meal meals bite cals calorie calories light lighter
  healthy size sizes two three four five six ten u ur da wuts wut tho plz pls student students son daughter baby juicy romantic fancy famous friendly invented meant mean shall closest nearest nearby near directions address contact parking birthday christmas thanksgiving easter holiday summer winter spring
`);

/**
 * Words about the page itself. They are spelled right as they are, so "button" is not
 * mutton, and "screen" is never read as a dish.
 */
export const SCREEN_WORDS = list(`
  screen page button buttons error errors warning message red grey gray greyed grayed
  disabled faded unclickable blank missing filter filters sorted sort seeing shown showing listed
  displayed disappeared results press click tap checkout continue finish finished filled forget
  forgetting working letting isnt wont through these those which first second third fourth fifth
  sixth seventh eighth bottom number tile tiles picture explain steps next broken stuck
`);

/**
 * Words that say how a dish is served rather than what it is. A dish is still found when
 * these are missing from the question or the name.
 */
export const SERVING_WORDS = list(`
  slice whole half by with of the and side tray medium large small homemade hot cold warm iced
  fresh regular classic original plain simple basic huge juicy crispy traditional plate platter
  bowl cup xl n single individual group set pound deal a la carte piece style
`);

/**
 * Everyday words for things the menu calls something else. Read on whole words, in order.
 */
export const REWRITES = [
  ['macaroni', 'mac'],
  ['root beer float', 'float'],
  ['kid friendly', 'kids menu'],
  ['omelet', 'omelette'],
  ['omelets', 'omelettes'],
  ['oj', 'orange juice'],
  ['coca cola', 'coke'],
  ['doctor pepper', 'dr pepper'],
  ['hashbrown', 'hash brown'],
  ['hashbrowns', 'hash browns'],
  ['malt', 'malted shake'],
  ['malts', 'malted shake'],
  ['plant based', 'vegan'],
  ['veggie', 'vegetarian'],
  ['meatless', 'vegetarian'],
  ['meat free', 'vegetarian'],
  ['no meat', 'vegetarian'],
  ['without meat', 'vegetarian'],
  ['dont eat meat', 'vegetarian'],
  ['cant eat meat', 'vegetarian'],
  ['sugarless', 'sugar free'],
  ['no sugar', 'sugar free'],
  ['without sugar', 'sugar free'],
  ['diabetic friendly', 'sugar free'],
  ['diabetic', 'sugar free'],
  ['diabetes', 'sugar free'],
  ['veggies', 'vegetables'],
  ['coeliac', 'gluten allergy'],
  ['celiac', 'gluten allergy'],
];

/** Short names that mean one dish or a few, and the items they mean. */
export const NICKNAMES = [
  { words: ['fries'], itemIds: ['side-french-fries'] },
  { words: ['wings'], itemIds: ['wings-with-a-zing', 'cauliflower-wings'] },
  { words: ['chicken', 'wings'], itemIds: ['wings-with-a-zing'] },
  { words: ['shake'], itemIds: ['milk-shake', 'malted-shake', 'pie-shake', 'cake-shake'] },
  { words: ['pecan', 'pie'], itemIds: ['texas-pecan-pie-slice', 'texas-pecan-pie-whole'] },
  { words: ['chili'], itemIds: ['chili-cup', 'chili-bowl', 'chili-xl-bowl'] },
  { words: ['float'], itemIds: ['float'] },
  { words: ['beans'], itemIds: ['side-frijoles'] },
  { words: ['goo'], itemIds: ['bayou-goo-pie-slice', 'bayou-goo-pie-whole'] },
  { words: ['goo', 'pie'], itemIds: ['bayou-goo-pie-slice', 'bayou-goo-pie-whole'] },
];

/** The breakfast categories, which are served all day. */
const BREAKFAST = ['breakfast-favorites', 'from-the-griddle', 'omelettes', 'texas-breakfast'];

/** Every pie category, slices first so a list of pies opens with the smaller size. */
const PIES = [
  'cream-pies-slice',
  'fruit-pies-slice',
  'meringue-specialty-slice',
  'whole-cream-pies',
  'whole-fruit-pies',
  'whole-meringue-specialty',
];

/**
 * Kinds of food people ask for by one word. An item belongs when it is in one of the
 * categories or sections, has one of the words in its name, or lists one of the
 * allergens. Words with a space in them have to appear together.
 */
export const FOOD_GROUPS = [
  { words: ['pie'], one: 'pie', many: 'pies', categoryIds: PIES, path: '/menu/cream-pies-slice' },
  {
    words: ['cake'],
    one: 'cake',
    many: 'cakes',
    categoryIds: ['cakes-cheesecakes-slice', 'whole-cakes-cheesecakes'],
    path: '/menu/cakes-cheesecakes-slice',
  },
  {
    words: ['cookie'],
    one: 'cookie',
    many: 'cookies',
    nameWords: ['cookie'],
    notInName: ['cheesecake'],
    path: '/menu/other-goodies',
  },
  {
    words: ['dessert', 'treat', 'sweet tooth', 'something sweet', 'anything sweet', 'bakery'],
    one: 'dessert',
    many: 'desserts',
    sectionIds: ['bakery'],
    path: '/menu/specialty-dessert',
  },
  {
    words: ['burger'],
    one: 'burger',
    many: 'burgers',
    categoryIds: ['burgers'],
    path: '/menu/burgers',
  },
  {
    words: ['sandwich', 'sub', 'melt'],
    one: 'sandwich',
    many: 'sandwiches',
    categoryIds: ['sandwiches-melts'],
    path: '/menu/sandwiches-melts',
  },
  {
    words: ['salad'],
    one: 'salad',
    many: 'salads',
    itemIds: ['tuna-salad-boat', 'avocado-boat'],
    categoryIds: ['soups-salads'],
    mustHaveName: ['salad', 'boat'],
    path: '/menu/soups-salads',
  },
  {
    words: ['omelette'],
    one: 'omelette',
    many: 'omelettes',
    categoryIds: ['omelettes'],
    path: '/menu/omelettes',
  },
  {
    words: ['appetizer', 'starter', 'snack'],
    one: 'appetizer',
    many: 'appetizers',
    categoryIds: ['appetizers'],
    path: '/menu/appetizers',
  },
  {
    words: ['kid', 'child', 'children', 'toddler'],
    one: 'kids meal',
    many: 'kids meals',
    categoryIds: ['kids-corner'],
    path: '/menu/kids-corner',
  },
  {
    words: ['breakfast', 'brunch'],
    one: 'breakfast',
    many: 'breakfasts',
    categoryIds: BREAKFAST,
    path: '/menu/breakfast-favorites',
  },
  {
    words: ['lunch'],
    one: 'lunch dish',
    many: 'lunch dishes',
    categoryIds: ['burgers', 'sandwiches-melts', 'soups-salads', 'lunch-dinner'],
    path: '/menu/sandwiches-melts',
  },
  {
    words: ['dinner', 'supper', 'entree'],
    one: 'dinner dish',
    many: 'dinner dishes',
    categoryIds: ['lunch-dinner', 'fusion-specials', 'burgers'],
    path: '/menu/lunch-dinner',
  },
  {
    words: ['drink', 'beverage', 'thirsty'],
    one: 'drink',
    many: 'drinks',
    sectionIds: ['drinks'],
    path: '/menu/tea-soda',
  },
  {
    words: ['soda', 'pop', 'soft drink'],
    one: 'soda',
    many: 'sodas',
    categoryIds: ['tea-soda'],
    mustHaveName: ['coke', 'pepper', 'sprite', 'float'],
    path: '/menu/tea-soda',
  },
  {
    words: ['tea'],
    one: 'tea',
    many: 'teas',
    categoryIds: ['tea-soda'],
    mustHaveName: ['tea'],
    path: '/menu/tea-soda',
  },
  {
    words: ['juice'],
    one: 'juice',
    many: 'juices',
    nameWords: ['juice'],
    path: '/menu/juice-milk',
  },
  {
    words: ['side'],
    one: 'side',
    many: 'sides',
    sectionIds: ['sides'],
    path: '/menu/side-potatoes',
  },
  {
    words: ['vegetable'],
    one: 'vegetable side',
    many: 'vegetable sides',
    categoryIds: ['side-vegetables'],
    path: '/menu/side-vegetables',
  },
  {
    words: ['fruit'],
    one: 'fruit side',
    many: 'fruit sides',
    categoryIds: ['side-fruit'],
    path: '/menu/side-fruit',
  },
  {
    words: ['soup'],
    one: 'soup',
    many: 'soups',
    itemIds: ['soup-cup', 'soup-bowl', 'soup-xl-bowl'],
    nameWords: ['soup'],
    path: '/menu/soups-salads',
  },
  {
    words: ['seafood'],
    one: 'seafood dish',
    many: 'seafood dishes',
    allergens: ['fish', 'shellfish'],
    path: '/menu/lunch-dinner',
  },
  {
    words: ['pasta', 'noodle'],
    one: 'pasta dish',
    many: 'pasta dishes',
    nameWords: ['spaghetti', 'mac', 'macaroni', 'parmesan'],
    path: '/menu/fusion-specials',
  },
  {
    words: ['spicy', 'spice'],
    one: 'spicy dish',
    many: 'spicy dishes',
    textWords: ['spicy', 'jalapeno', 'jalapenos', 'picante'],
    path: '/menu/appetizers',
  },
  {
    words: ['berry'],
    one: 'item with berries',
    many: 'items with berries',
    textWords: ['strawberry', 'strawberries', 'blueberry', 'blueberries', 'cranberry'],
    path: '/menu/fruit-pies-slice',
  },
  {
    words: ['meat'],
    one: 'meat side',
    many: 'meat sides',
    categoryIds: ['side-meat'],
    path: '/menu/side-meat',
  },
];

/**
 * What people say they cannot have, and the allergens that covers. Anything else, such
 * as "no mushrooms", is checked against the ingredient words instead.
 */
export const AVOIDED_ALLERGENS = {
  nut: ['tree-nut', 'peanut'],
  peanut: ['peanut', 'tree-nut'],
  dairy: ['dairy'],
  milk: ['dairy'],
  lactose: ['dairy'],
  egg: ['egg'],
  wheat: ['wheat'],
  gluten: ['wheat'],
  soy: ['soy'],
  fish: ['fish'],
  shellfish: ['shellfish'],
  shrimp: ['shellfish'],
  seafood: ['fish', 'shellfish'],
};

/** Allergen words that are never the name of a dish, so asking for one means what has it. */
export const ALLERGEN_ONLY_WORDS = [
  'nut',
  'peanut',
  'dairy',
  'lactose',
  'gluten',
  'soy',
  'shellfish',
];

/**
 * Kinds of ingredient, and the words the menu uses for each. The menu does not say what is
 * in the words under maybe, so somebody avoiding pork is never sent to one, and somebody
 * asking about pork is not told it is there. Turkey sausage counts as pork to be safe.
 */
export const INGREDIENT_KINDS = {
  pork: { words: ['pork', 'bacon', 'ham', 'sausage'], maybe: ['meat', 'gravy'] },
  beef: {
    words: list('beef steak burger hamburger cheeseburger patty meatloaf philly'),
    maybe: ['meat', 'gravy', 'chili'],
  },
  spicy: { words: list('spicy jalapeno picante zing chili'), maybe: [] },
};

/**
 * Food people ask for that is not on the menu, and what to offer instead. Knowing the
 * word matters: otherwise the spelling check turns it into something that is.
 */
export const OFF_MENU = [
  { words: ['pizza', 'lasagna', 'ravioli', 'alfredo', 'ramen'], offer: 'pasta' },
  {
    words: ['tiramisu', 'creme brulee', 'churros', 'donut', 'donuts', 'doughnut'],
    offer: 'dessert',
  },
  {
    words: list('beer wine alcohol alcoholic cocktail cocktails margarita mimosa liquor champagne'),
    offer: 'drink',
    many: 'drinks without alcohol',
  },
  { words: ['oat milk', 'almond milk', 'soy milk', 'coconut milk'], offer: 'milk' },
  { words: ['peanut butter', 'nutella'], offer: 'dessert' },
  { words: ['smoothie', 'smoothies', 'slushie', 'frappe'], offer: 'shake' },
  { words: ['root beer', 'pepsi', 'fanta', 'red bull', 'energy drink'], offer: 'soda' },
  { words: list('sushi crab lobster salmon oyster oysters calamari tilapia'), offer: 'seafood' },
  { words: ['hot dog', 'hot dogs', 'hotdog', 'hotdogs'], offer: 'corn dogs' },
  { words: list('burrito burritos enchilada enchiladas nachos taquito'), offer: 'tacos' },
  { words: list('broccoli asparagus kale zucchini peas'), offer: 'vegetable' },
  {
    words: list('donut donuts doughnut doughnuts croissant scone cupcake cupcakes'),
    offer: 'dessert',
  },
  { words: list('mango grape grapes raspberry blackberry kiwi watermelon'), offer: 'fruit' },
  { words: list('tofu falafel hummus tempeh'), offer: 'salad' },
  { words: list('lamb duck goat venison'), offer: 'steak' },
  { words: list('gumbo pho curry teriyaki'), offer: 'soup' },
  { words: list('brisket barbecue bbq'), offer: 'steak' },
];

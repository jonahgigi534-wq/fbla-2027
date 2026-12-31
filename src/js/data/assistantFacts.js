/**
 * Short answers to questions the menu and the restaurant list do not cover: paying,
 * parking, birthdays, who runs the site, and small talk.
 *
 * When the site does not know something, the answer says so and gives the phone number
 * of the restaurant the customer picked. Guessing would send somebody to a restaurant
 * for a high chair or a halal kitchen it may not have.
 */

import { formatUSD } from '../domain/money.js';
import {
  DELIVERY_FEE_CENTS,
  DELIVERY_MINIMUM_CENTS,
  FREE_DELIVERY_THRESHOLD_CENTS,
  SALES_TAX_BASIS_POINTS,
  subtotalCents,
} from '../domain/pricing.js';
import { MINIMUM_PREP_MINUTES, SLOT_MINUTES } from '../domain/slots.js';
import { CATERING_NOTICE_HOURS } from './menu-catering.js';
import { PROMOS } from './promos.js';
import { routeTo } from './sitePaths.js';

/** Where the button under an answer can go. */
const CART = { label: 'Open your cart', path: '/cart' };
const MENU = { label: 'Browse the menu', path: '/menu' };
const RESTAURANTS = { label: 'See all six restaurants', path: '/locations' };
const HELP = { label: 'Open the help center', path: '/help' };
const CATERING = { label: 'See special orders', path: '/menu/special-orders' };

/**
 * Builds an answer.
 *
 * @param {string} text What to say.
 * @param {object[]} [links] Buttons to show.
 * @param {object[]} [items] Items to show.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
function reply(text, links = [], items = []) {
  return { text, items, links };
}

/**
 * Says who to call about something the site does not know.
 *
 * @param {object} context What every answer reads.
 * @param {object} context.location The restaurant the customer picked, or the first one.
 * @param {boolean} context.hasRestaurant Whether that one is known to be theirs.
 * @returns {string} Such as 'Kirby can tell you at (713) 528-3816.'.
 */
function askThem({ location, hasRestaurant }) {
  return hasRestaurant
    ? `${location.name} can tell you at ${location.phone}.`
    : `Call the restaurant you want to ask, such as ${location.name} at ${location.phone}.`;
}

/**
 * Names the restaurant to call when something has to be sorted out.
 *
 * @param {object} context What askThem takes.
 * @returns {string} Such as 'Kirby at (713) 528-3816'.
 */
function whoToCall({ location, hasRestaurant }) {
  const start = hasRestaurant ? '' : 'the restaurant, such as ';
  return `${start}${location.name} at ${location.phone}`;
}

/**
 * Says how much more food makes delivery free.
 *
 * @param {object} context What every answer reads.
 * @param {object[]} context.cart The cart.
 * @param {object} context.state The saved state. A promo code changes the sum, so with one
 *   applied the cart screen is left to do it.
 * @returns {string} A sentence with a space before it, or an empty string.
 */
function untilFreeDelivery({ cart, state }) {
  if (cart.length === 0 || state.promoCode) {
    return '';
  }
  const food = subtotalCents(cart);
  const short = FREE_DELIVERY_THRESHOLD_CENTS - food;
  return short > 0
    ? ` Your cart has ${formatUSD(food)} of food, so ${formatUSD(short)} more makes it free.`
    : ` Your cart has ${formatUSD(food)} of food, so yours is free.`;
}

/**
 * Finds items by id, in stock only.
 *
 * @param {object[]} items Every item, with live stock.
 * @param {string[]} ids The ids wanted.
 * @returns {object[]} The items.
 */
function pick(items, ids) {
  return items.filter((item) => ids.includes(item.id) && item.stock > 0);
}

/**
 * Answers checked before the menu, because their words also name food: "apple pay" is
 * not a pie, and "birthday cake" is about the cakes with a message on top.
 */
export const FACTS = [
  {
    id: 'emergency',
    phrases: ['allergic reaction', 'choking', 'cant breathe', 'call 911'],
    answer: () => reply('If someone is having a reaction or cannot breathe, call 911 now.'),
  },
  {
    id: 'holiday-hours',
    phrases: [
      'christmas',
      'christmas eve',
      'thanksgiving',
      'easter',
      'new years',
      'holiday',
      'holidays',
      'labor day',
      'memorial day',
    ],
    answer: (context) =>
      reply(`This site only has the regular weekly hours, not holiday hours. ${askThem(context)}`, [
        RESTAURANTS,
      ]),
  },
  {
    id: 'one-code',
    phrases: PROMOS.map((promo) => promo.code.toLowerCase()),
    answer: ({ question }) => {
      const promo = PROMOS.find(({ code }) => question.includes(code.toLowerCase()));
      return reply(
        `${promo.code}: ${promo.description}. To use it, go to ${routeTo('Use a promo code')}.`,
        [CART]
      );
    },
  },
  {
    id: 'cart-place',
    phrases: [
      'where is the cart',
      'wheres the cart',
      'find the cart',
      'find my cart',
      'where is my cart',
      'where do i see my cart',
    ],
    answer: () => reply('Your cart is the bag icon at the top right of every page.', [CART]),
  },
  {
    id: 'cart-change',
    phrases: [
      'clear my cart',
      'empty my cart',
      'remove an item',
      'remove something',
      'take something out',
      'delete an item',
      'from my cart',
    ],
    unless: ['order i placed'],
    answer: () =>
      reply(`Go to ${routeTo('Change a quantity or remove something before ordering')}.`, [CART]),
  },
  {
    id: 'whole-menu',
    phrases: [
      'where is the menu',
      'wheres the menu',
      'see the menu',
      'show me the menu',
      'full menu',
      'whole menu',
      'show menu',
      'view the menu',
      'get to the menu',
    ],
    answer: ({ items }) =>
      reply(
        `The whole menu is under Menu at the top of the page. It has ${items.length} items, and you can search and filter them.`,
        [MENU]
      ),
  },
  {
    id: 'cooked-to-order',
    phrases: [
      'well done',
      'medium rare',
      'medium well',
      'cooked rare',
      'instead of',
      'substitute',
      'swap',
      'extra cheese',
      'extra sauce',
      'on the side',
      'special instructions',
    ],
    answer: () =>
      reply(
        `You can ask for that in a note to the kitchen. Go to ${routeTo('Add several, or leave a note for the kitchen')}.`,
        [MENU]
      ),
  },
  {
    id: 'security-code',
    phrases: ['security code', 'cvv', 'cvc', 'code on my card', 'code on the card'],
    answer: () =>
      reply(
        'The security code is the 3 digits on the back of your card. An American Express card has 4, on the front.',
        []
      ),
  },
  {
    id: 'privacy',
    phrases: [
      'save my card',
      'store my card',
      'keep my card',
      'card safe',
      'data safe',
      'my data',
      'privacy',
      'private',
      'is it safe',
      'is this safe',
      'secure',
    ],
    unless: ['allergic', 'allergy', 'celiac', 'gluten', 'eat'],
    answer: () =>
      reply(
        'Your cart and orders stay in this browser. Only the last four digits of a card are kept, for the receipt. With AI answers on, your question goes to OpenRouter with the menu, your cart, your recent orders, and what page you are on, and never your name, phone, address, or card.',
        [HELP]
      ),
  },
  {
    id: 'app',
    phrases: [
      'have an app',
      'mobile app',
      'phone app',
      'iphone app',
      'android app',
      'download the app',
    ],
    answer: () =>
      reply('There is no app to download. This site works in the browser, on a phone too.', [MENU]),
  },
  {
    id: 'email',
    phrases: ['email', 'e mail', 'instagram', 'facebook', 'tiktok', 'twitter'],
    answer: (context) => reply(`This site does not list one. ${askThem(context)}`, [RESTAURANTS]),
  },
  {
    id: 'group-discounts',
    phrases: [
      'senior',
      'seniors',
      'military',
      'veteran',
      'veterans',
      'student discount',
      'discount for students',
      'discount for teachers',
    ],
    answer: () =>
      reply(
        `This site has no senior, student, or military discount. The promo codes work for everyone: ${PROMOS.map((promo) => promo.code).join(', ')}.`,
        [CART]
      ),
  },
  {
    id: 'half-pie',
    phrases: ['half a pie', 'half pie', 'half of a pie', 'half a cake'],
    answer: () =>
      reply('Pies and cakes come by the slice or whole. There is no half size.', [
        { label: 'See the bakery', path: '/menu/bakery' },
      ]),
  },
  {
    id: 'clock',
    phrases: [
      'what day is it',
      'what time is it',
      'whats the time',
      'whats the date',
      'what is the date',
      'todays date',
    ],
    answer: ({ now }) =>
      reply(
        `It is ${now.toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`
      ),
  },
  {
    id: 'feelings',
    phrases: [
      'are you single',
      'are you married',
      'do you like',
      'have you tried',
      'do you eat',
      'can you eat',
    ],
    answer: () =>
      reply(
        'I am a program, so I have never tasted any of it. I can tell you what is in a dish and what it costs.'
      ),
  },
  {
    id: 'how-to-add',
    phrases: ['how do i add', 'how to add', 'how can i add', 'how do you add'],
    unless: ['tip', 'note'],
    answer: () =>
      reply(
        `Go to ${routeTo('Add one of something quickly')}. To add several, open the item first.`,
        [MENU]
      ),
  },
  {
    id: 'payment',
    phrases: [
      'cash',
      'apple pay',
      'google pay',
      'venmo',
      'paypal',
      'credit card',
      'debit card',
      'debit',
      'credit',
      'visa',
      'mastercard',
      'amex',
      'take card',
      'take cards',
      'accept card',
      'accept cards',
      'pay with',
      'how do i pay',
      'can i pay',
      'payment',
      'ebt',
    ],
    answer: (context) =>
      reply(
        `Checkout here takes a credit or debit card number, and nothing else. I do not know what the counter takes in person. ${askThem(context)}`,
        [CART]
      ),
  },
  {
    id: 'gift-cards',
    phrases: ['gift card', 'gift cards', 'gift certificate'],
    answer: (context) => reply(`This site does not sell or take gift cards. ${askThem(context)}`),
  },
  {
    id: 'rewards',
    phrases: [
      'rewards',
      'loyalty',
      'points',
      'membership',
      'create an account',
      'without an account',
      'need an account',
      'sign up',
      'make an account',
      'my account',
      'password',
    ],
    answer: () =>
      reply(
        'There are no accounts or reward points here. You can order without signing up, and your cart and orders stay on this device.',
        [MENU]
      ),
  },
  {
    id: 'reservation',
    phrases: [
      'reservation',
      'reservations',
      'reserve a table',
      'book a table',
      'reserve',
      'wait list',
      'waitlist',
    ],
    answer: (context) =>
      reply(
        `This site does not book tables. You can order ahead and choose Dine in. For a table, call ${whoToCall(context)}.`,
        [CART]
      ),
  },
  {
    id: 'amenities',
    phrases: [
      'wifi',
      'wi fi',
      'internet',
      'parking',
      'park',
      'bathroom',
      'bathrooms',
      'restroom',
      'restrooms',
      'toilet',
      'patio',
      'outdoor seating',
      'outside seating',
      'dog friendly',
      'pets',
      'pet friendly',
      'bring my dog',
      'high chair',
      'high chairs',
      'wheelchair',
      'accessible',
      'drive thru',
      'drive through',
      'happy hour',
      'dress code',
      'smoking',
      'jukebox',
      'live music',
      'curbside',
    ],
    answer: (context) =>
      reply(`This site does not say, so I would rather not guess. ${askThem(context)}`, [
        RESTAURANTS,
      ]),
  },
  {
    id: 'jobs',
    phrases: [
      'hiring',
      'job',
      'jobs',
      'career',
      'careers',
      'work here',
      'work for you',
      'job application',
    ],
    answer: (context) => reply(`This site does not list jobs. ${askThem(context)}`),
  },
  {
    id: 'religious-diet',
    phrases: ['halal', 'kosher'],
    answer: (context) =>
      reply(
        `The menu is not marked halal or kosher, so I cannot tell you that anything is. ${askThem(context)} The vegetarian items have no meat or fish, if that helps.`,
        [MENU]
      ),
  },
  {
    id: 'site',
    phrases: [
      'real house of pies',
      'official',
      'affiliated',
      'who made this',
      'who built this',
      'who runs this',
      'is this real',
      'is this legit',
    ],
    answer: () =>
      reply(
        'This is an independent ordering site built for an FBLA project. It is not affiliated with or endorsed by House of Pies.'
      ),
  },
  {
    id: 'history',
    phrases: [
      'who owns',
      'owner',
      'how old',
      'history',
      'founded',
      'been around',
      'been open',
      'family owned',
      'when did you start',
      'when did house of pies',
    ],
    answer: () =>
      reply(
        'House of Pies has been a Houston restaurant and bakery since 1967, and it is family owned. This ordering site is a separate project.'
      ),
  },
  {
    id: 'pie-size',
    phrases: [
      'how many slices',
      'slices in a',
      'slices are in',
      'slice and whole',
      'slice and a whole',
      'how big is a pie',
      'how big is a whole pie',
      'how big are the pies',
      'how big is the pie',
      'how many people does a pie',
      'size of a pie',
      'how many does a pie',
    ],
    answer: (context) =>
      reply(
        `The menu does not say how many slices are in a whole pie. The only size it gives is the mini pie, at five inches. ${askThem(context)}`,
        [],
        pick(context.items, ['mini-pie'])
      ),
  },
  {
    id: 'inscribed',
    phrases: [
      'birthday',
      'anniversary',
      'graduation',
      'write on',
      'writing on',
      'written on',
      'message on',
      'custom cake',
      'custom pie',
      'wedding cake',
      'personalized',
    ],
    answer: ({ items }) =>
      reply(
        `Yes, you can have a cake or a pie with your own message on top. Order it ${CATERING_NOTICE_HOURS} hours ahead, and put the message in Special instructions.`,
        [CATERING],
        pick(items, ['custom-inscribed-cake', 'custom-inscribed-pie'])
      ),
  },
  {
    id: 'crowd',
    phrases: ['feed', 'feeds', 'big group', 'large group', 'large party', 'potluck'],
    pattern: /\bfor (?:a party of )?(?:[89]|\d{2,3}) (?:people|guests|kids|friends)\b/,
    isSkippedWithPrice: true,
    answer: ({ items }) =>
      reply(
        `Look at the catering trays. A medium tray of chicken fried chicken or steak serves about eight, and a large one about sixteen. A tray of scrambled eggs serves about fifteen. Everything on the catering menu needs ${CATERING_NOTICE_HOURS} hours of notice.`,
        [{ label: 'See catering trays', path: '/menu/catering-entrees' }],
        items.filter((item) => /serves about/.test(item.description) && item.stock > 0).slice(0, 4)
      ),
  },
  {
    id: 'breakfast-hours',
    phrases: [
      'breakfast all day',
      'when is breakfast',
      'what time is breakfast',
      'time is breakfast',
      'breakfast hours',
      'serving breakfast',
      'serve breakfast',
      'breakfast served',
      'breakfast end',
      'breakfast start',
      'breakfast still',
    ],
    answer: () =>
      reply('Breakfast is served all day, whenever the restaurant is open.', [
        { label: 'See breakfast', path: '/menu/breakfast-favorites' },
      ]),
  },
  {
    id: 'tax',
    phrases: ['tax', 'taxes'],
    unless: ['report'],
    answer: () =>
      reply(
        `Sales tax is ${SALES_TAX_BASIS_POINTS / 100} percent. It comes after any discount, and the cart shows it on its own line.`,
        [CART]
      ),
  },
  {
    id: 'delivery-fee',
    phrases: [
      'how much is delivery',
      'delivery fee',
      'delivery cost',
      'delivery charge',
      'cost of delivery',
      'does delivery cost',
      'is delivery free',
      'free delivery',
      'delivery free',
      'minimum for delivery',
      'delivery minimum',
      'minimum order',
    ],
    unless: ['code'],
    answer: (context) =>
      reply(
        `Delivery is ${formatUSD(DELIVERY_FEE_CENTS)}, and free once the order reaches ${formatUSD(FREE_DELIVERY_THRESHOLD_CENTS)}. The food has to come to at least ${formatUSD(DELIVERY_MINIMUM_CENTS)}.${untilFreeDelivery(context)}`,
        [CART]
      ),
  },
  {
    id: 'wait',
    phrases: [
      'how long does',
      'how long will',
      'how long do',
      'how soon',
      'how fast',
      'wait time',
      'how long is the wait',
    ],
    unless: ['my order'],
    answer: () =>
      reply(
        `The soonest time you can pick is ${MINIMUM_PREP_MINUTES} minutes from now, and times go up every ${SLOT_MINUTES} minutes. Catering needs ${CATERING_NOTICE_HOURS} hours.`,
        [CART]
      ),
  },
  {
    id: 'order-ahead',
    phrases: [
      'order ahead',
      'order for tomorrow',
      'schedule',
      'in advance',
      'preorder',
      'pre order',
      'order for later',
      'pick a time',
      'order for tonight',
    ],
    answer: () =>
      reply(
        `You choose the time at checkout, from ${MINIMUM_PREP_MINUTES} minutes out. It offers the next open times, so an order placed late at night is for the next day. Go to ${routeTo('Check out')}.`,
        [CART]
      ),
  },
  {
    id: 'checkout',
    phrases: [
      'check out',
      'checkout',
      'place my order',
      'place an order',
      'finish my order',
      'submit my order',
    ],
    answer: () => reply(`Go to ${routeTo('Check out')}.`, [CART]),
  },
  {
    id: 'complaint',
    phrases: [
      'complaint',
      'complain',
      'wrong order',
      'order was wrong',
      'was cold',
      'missing item',
      'return my',
      'return food',
      'money back',
      'food poisoning',
      'speak to a manager',
      'talk to a manager',
      'talk to a person',
      'speak to someone',
      'real person',
      'customer service',
    ],
    answer: (context) =>
      reply(
        `I am sorry about that. Call ${whoToCall(context)} to put it right. I cannot refund or change a finished order from here.`,
        [RESTAURANTS]
      ),
  },
  {
    id: 'soup-of-the-day',
    phrases: ['soup of the day', 'todays soup', 'soup today', 'vegetable of the day'],
    answer: (context) =>
      reply(
        `It changes daily and this site does not post it. ${askThem(context)}`,
        [],
        pick(context.items, ['soup-cup', 'soup-bowl', 'soup-xl-bowl'])
      ),
  },
  {
    id: 'new',
    phrases: [
      'whats new',
      'what is new',
      'daily special',
      'daily specials',
      'todays special',
      'todays specials',
      'the special',
      'the specials',
      'any specials',
    ],
    answer: ({ items }) => {
      const seasonal = items.filter(
        (item) => item.dietaryTags.includes('seasonal') && item.stock > 0
      );
      return reply(
        `This site does not post daily specials. What changes with the season is ${seasonal.map((item) => item.name).join(', ')}.`,
        [MENU],
        seasonal
      );
    },
  },
];

/** What to say to questions that have nothing to do with ordering. */
const OUTSIDE =
  'That is outside what I know. I can help with the menu, prices, allergens, restaurants, and your order.';

/**
 * Small talk, checked last so "thanks, how much is the cheeseburger" is still about the
 * cheeseburger. An entry with isWhole only fits when nothing else was said.
 */
export const SMALL_TALK = [
  {
    id: 'hello',
    phrases: ['whats up', 'hows it going', 'hola', 'howdy'],
    whole: ['yo', 'sup'],
    answer: () => reply('Hello. Are you after breakfast, lunch, or pie?'),
  },
  {
    id: 'thanks',
    phrases: ['thanks', 'thank you', 'thx', 'ty', 'appreciate it'],
    answer: () => reply('You are welcome. Enjoy your food.'),
  },
  {
    id: 'bye',
    phrases: ['bye', 'goodbye', 'see you', 'see ya', 'good night', 'later'],
    answer: () => reply('Bye. Come back when you want pie.'),
  },
  {
    id: 'who',
    phrases: [
      'who are you',
      'what are you',
      'your name',
      'are you a robot',
      'are you a bot',
      'are you ai',
      'are you an ai',
      'are you human',
      'are you real',
      'are you a person',
      'chatgpt',
    ],
    answer: () =>
      reply(
        'I am the Pie Assistant, a program and not a person. I answer from this site’s menu, restaurant hours, and your cart.'
      ),
  },
  {
    id: 'help',
    phrases: [
      'what can you do',
      'what can i ask',
      'what do you know',
      'can you help',
      'help me',
      'how can you help',
      'i need help',
    ],
    whole: ['help', 'info', 'menu'],
    answer: () =>
      reply(
        'Ask me about any dish: what it costs, what is in it, or where it is on the menu. You can narrow it down, like “vegan pies under $5”, compare two dishes, or check a restaurant’s hours. I can also read the page you are on, so “which of these is cheapest”, “the second one”, and “why can’t I check out” all work.',
        [MENU, HELP]
      ),
  },
  {
    id: 'language',
    phrases: ['spanish', 'espanol', 'french language', 'another language'],
    answer: () => reply('I only read English, sorry. Dish names on their own work too.'),
  },
  {
    id: 'joke',
    phrases: ['joke', 'make me laugh', 'something funny'],
    answer: () => reply('Why did the pie go to the dentist? It needed a filling.'),
  },
  {
    id: 'rude',
    phrases: [
      'you suck',
      'stupid',
      'dumb',
      'useless',
      'you are bad',
      'youre bad',
      'hate you',
      'not helpful',
      'thats wrong',
      'that is wrong',
      'youre wrong',
      'you are wrong',
      'is wrong',
      'didnt answer',
      'not what i asked',
      'not what i meant',
    ],
    answer: () =>
      reply(
        'Sorry, I got that wrong. Try naming the dish, or tell me what you want to know about it, like its price or what is in it.'
      ),
  },
  {
    id: 'kind',
    phrases: [
      'love you',
      'i love it',
      'good job',
      'youre great',
      'you are great',
      'awesome',
      'perfect',
    ],
    answer: () => reply('Thank you. Can I help you find something else?'),
  },
  {
    id: 'okay',
    phrases: [],
    whole: [
      'ok',
      'okay',
      'cool',
      'nice',
      'yes',
      'no',
      'yeah',
      'yep',
      'nope',
      'nah',
      'sure',
      'lol',
      'great',
      'alright',
      'nevermind',
      'never mind',
      'got it',
    ],
    answer: () =>
      reply('Okay. Ask me about a dish, a restaurant, or your order whenever you like.'),
  },
  {
    id: 'outside',
    phrases: [
      'weather',
      'president',
      'election',
      'politics',
      'religion',
      'god',
      'news',
      'football',
      'basketball',
      'homework',
      'essay',
      'capital of',
      'stock market',
      'bitcoin',
      'movie',
      'song',
      'meaning of life',
      'mcdonalds',
      'whataburger',
      'waffle house',
      'ihop',
      'dennys',
      'recipe',
      'girlfriend',
      'boyfriend',
    ],
    answer: () => reply(OUTSIDE),
  },
];

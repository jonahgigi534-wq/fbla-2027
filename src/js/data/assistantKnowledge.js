/**
 * What the Pie Assistant knows how to answer.
 *
 * Answers are built from the live state, so what the assistant says matches the
 * screens. Matching is done by domain/assistant.js.
 */

import { findItemsNamed } from '../domain/assistant.js';
import { formatUSD } from '../domain/money.js';
import { countOf } from '../domain/words.js';
import { customerOrders, describeOrderStatus } from '../domain/orders.js';
import { allergenAnswerFor, dietAnswerFor } from './assistantDishAnswers.js';
import { DELIVERY_MINIMUM_CENTS, FREE_DELIVERY_THRESHOLD_CENTS } from '../domain/pricing.js';
import { describeStatus } from '../domain/hours.js';
import { DAY_NAMES, LOCATIONS } from './locations.js';
import { PROMOS } from './promos.js';
import { SITE_PATHS, routeSteps, routeTo } from './sitePaths.js';

/** How many items to name before summarising the rest. */
const MAX_LISTED = 6;

/** Dishes offered for a calorie question, chosen by ingredients since none are listed. */
const LIGHTER_PICKS = [
  'dinner-salad',
  'hot-grilled-chicken-salad',
  'grilled-shrimp-salad',
  'fruit-salad',
  'overnight-oats-yogurt',
  'side-fruit-cup',
];

/**
 * Builds an answer.
 *
 * @param {string} text What the assistant says.
 * @param {object} [extras] Items to show as cards and links to offer.
 * @returns {object} The answer.
 */
function reply(text, extras = {}) {
  return { text, items: extras.items ?? [], links: extras.links ?? [] };
}

/** The screen to offer as a link, by the first step of a route. */
const ROUTE_LINKS = [
  { starts: 'the bag icon', link: { label: 'Open your cart', path: '/cart' } },
  { starts: 'Menu', link: { label: 'Open the menu', path: '/menu' } },
  { starts: 'Help', link: { label: 'Open the help center', path: '/help' } },
  { starts: 'Order now', link: { label: 'Find a restaurant', path: '/locations' } },
  { starts: 'Staff', link: { label: 'Open the staff area', path: '/manager' } },
];

/**
 * One intent per route that has words to find it by, answering with the route itself.
 * A how-to question gets "Go to X > Y > Z" whether or not the AI is switched on.
 */
const ROUTE_INTENTS = SITE_PATHS.filter((path) => (path.phrases ?? []).length > 0).map((path) => {
  const steps = routeSteps(path);
  const link = ROUTE_LINKS.find((entry) => steps.startsWith(entry.starts))?.link;
  return {
    id: `route-${path.task.toLowerCase().replace(/[^a-z]+/g, '-')}`,
    label: path.task,
    isSuggested: false,
    phrases: path.phrases,
    keywords: path.keywords,
    answer: () => reply(`Go to ${steps}.`, { links: link ? [link] : [] }),
  };
});

/** Every intent the assistant handles. */
export const INTENTS = [
  {
    id: 'diet',
    label: 'What is vegetarian?',
    isSuggested: true,
    phrases: ['plant based'],
    keywords: ['vegetarian', 'vegan', 'veggie', 'meatless', 'dietary', 'diet'],
    answer: ({ items, question = '' }) => {
      const named = findItemsNamed(items, question);
      if (named.length > 0) {
        return dietAnswerFor(named);
      }
      const vegetarian = items.filter(
        (item) => item.dietaryTags.includes('vegetarian') && item.stock > 0
      );
      const vegan = vegetarian.filter((item) => item.dietaryTags.includes('vegan'));
      return reply(
        `${vegetarian.length} vegetarian items are available right now, and ${vegan.length} of those are vegan. Here are a few, and the Vegetarian filter on the menu shows them all.`,
        {
          items: vegetarian.slice(0, MAX_LISTED),
          links: [{ label: 'Filter the menu', path: '/menu' }],
        }
      );
    },
  },
  {
    id: 'cheap',
    label: 'Anything under $10?',
    isSuggested: true,
    phrases: ['under 10', 'under $10', 'cheapest', 'on a budget', 'im broke', 'less than'],
    keywords: ['cheap', 'cheapest', 'budget', 'affordable', 'inexpensive', 'under', 'price'],
    answer: ({ items }) => {
      const affordable = items
        .filter((item) => item.priceCents <= 1000 && item.stock > 0)
        .sort((a, b) => a.priceCents - b.priceCents);
      return reply(
        `${affordable.length} items are ${formatUSD(1000)} or less. You can also set a spending limit in your cart and you will be warned before you go over it.`,
        {
          items: affordable.slice(0, MAX_LISTED),
          links: [{ label: 'Set a spending limit', path: '/cart' }],
        }
      );
    },
  },
  {
    id: 'popular',
    label: 'What do you recommend?',
    isSuggested: true,
    phrases: [
      'what is good',
      'whats good',
      'best seller',
      'most popular',
      'comfort food',
      'something filling',
      'what should i',
      'im hungry',
      'i am hungry',
      'surprise me',
      'something good',
    ],
    keywords: ['recommend', 'popular', 'favorite', 'best', 'famous', 'known', 'signature'],
    answer: ({ items }) =>
      reply(
        'These are the dishes House of Pies features on its own front page. The Bayou Goo pie is the one people come back for.',
        { items: items.filter((item) => item.isPopular).slice(0, MAX_LISTED) }
      ),
  },
  {
    id: 'soldout',
    label: 'What is sold out?',
    isSuggested: true,
    phrases: ['out of stock', 'sold out', 'run out', 'not available'],
    keywords: ['soldout', 'stock', 'unavailable', 'availability', 'restock'],
    answer: ({ items, stockFor, stockOverrides }) => {
      const gone = items.filter((item) => stockFor(item, stockOverrides) === 0);
      if (gone.length === 0) {
        return reply('Everything on the menu is available right now.');
      }
      const names = gone
        .slice(0, MAX_LISTED)
        .map((item) => item.name)
        .join(', ');
      const rest = gone.length - Math.min(gone.length, MAX_LISTED);
      return reply(
        `${countOf(gone.length, 'item is', 'items are')} sold out today: ${names}${rest > 0 ? `, and ${rest} more` : ''}. Open any of them for something similar that is still available.`,
        { items: gone.slice(0, 3) }
      );
    },
  },
  {
    id: 'hours',
    label: 'When are you open?',
    isSuggested: true,
    phrases: ['what time', 'open now', 'still open', 'open today', 'close today', 'opening hours'],
    keywords: ['hours', 'open', 'close', 'closing', 'opening', 'late', 'time'],
    answer: ({ now }) => {
      const statuses = LOCATIONS.map((location) => ({
        location,
        status: describeStatus(location, now, DAY_NAMES),
      }));
      const open = statuses.filter((entry) => entry.status.isOpen);
      const lines = statuses
        .map((entry) => `${entry.location.name}: ${entry.status.text}`)
        .join('. ');
      const headline =
        open.length === LOCATIONS.length
          ? `All ${LOCATIONS.length} restaurants are open right now.`
          : open.length === 0
            ? `All ${LOCATIONS.length} restaurants are closed right now.`
            : `${open.length} of the ${LOCATIONS.length} restaurants are open right now.`;
      return reply(`${headline} ${lines}.`, {
        links: [{ label: 'See all six restaurants', path: '/locations' }],
      });
    },
  },
  {
    id: 'delivery',
    label: 'Do you deliver?',
    isSuggested: true,
    phrases: ['deliver to', 'bring it to me', 'drop off'],
    keywords: ['delivery', 'deliver', 'pickup', 'collect', 'collection', 'takeout', 'takeaway'],
    answer: ({ location }) =>
      reply(
        `All six restaurants do pickup, delivery, and dine in. ${location.name} delivers to ${location.deliveryZips.join(', ')}. Delivery orders start at ${formatUSD(DELIVERY_MINIMUM_CENTS)} and the fee is waived from ${formatUSD(FREE_DELIVERY_THRESHOLD_CENTS)}.`,
        { links: [{ label: 'Choose how you want it', path: '/cart' }] }
      ),
  },
  {
    id: 'order-status',
    label: 'Where is my order?',
    isSuggested: true,
    phrases: ['my order', 'order status', 'track my', 'my food', 'my delivery', 'how long'],
    keywords: ['status', 'track', 'tracking', 'ready', 'waiting', 'progress'],
    answer: ({ orders }) => {
      // The same orders the cart lists, so the two never disagree.
      const live = customerOrders(orders);
      if (live.length === 0) {
        return reply(
          'You have not placed an order yet. Once you do, it shows up here and at the bottom of your cart with a live status.',
          {
            links: [{ label: 'Browse the menu', path: '/menu' }],
          }
        );
      }
      const latest = live[0];
      // A sample order finished long ago, so only a live one gets its time read out.
      const time = latest.isSeeded ? '' : ` It is set for ${latest.slotLabel}.`;
      return reply(
        `Your most recent order is number ${latest.orderNumber}. ${describeOrderStatus(latest)}${time}`,
        {
          links: [
            { label: `Open order ${latest.orderNumber}`, path: `/order/${latest.orderNumber}` },
          ],
        }
      );
    },
  },
  {
    id: 'cart',
    label: 'What is in my cart?',
    isSuggested: false,
    phrases: ['my cart', 'my basket', 'my order so far'],
    keywords: ['cart', 'basket', 'total', 'spending', 'subtotal'],
    answer: ({ cart, cartTotalCents }) => {
      if (cart.length === 0) {
        return reply('Your cart is empty at the moment.', {
          links: [{ label: 'Browse the menu', path: '/menu' }],
        });
      }
      const summary = cart.map((line) => `${line.quantity} x ${line.name}`).join(', ');
      return reply(`You have ${summary}, coming to ${formatUSD(cartTotalCents)} including tax.`, {
        links: [{ label: 'Open your cart', path: '/cart' }],
      });
    },
  },
  {
    /*
     * Gluten gets an intent of its own, and the answer is that this program does not
     * know.
     *
     * It used to be routed into the diet intent, so asking what is gluten free came
     * back with a count of vegetarian dishes. Nothing in the catalog carries gluten
     * information: the dietary tags are vegetarian, vegan, sugar free and seasonal,
     * and none of them is about gluten. A confidently wrong answer about a diet
     * someone may be medically bound to is worse than no answer at all.
     *
     * What the data does hold is the wheat allergen, read off the ingredient list, so
     * the answer offers that and is plain about what it is not.
     */
    id: 'gluten',
    label: 'Is anything gluten free?',
    isSuggested: false,
    phrases: ['gluten free', 'gluten intolerant', 'coeliac', 'celiac'],
    keywords: ['gluten'],
    answer: ({ items }) => {
      const withWheat = items.filter((item) => item.allergens.includes('wheat'));
      const withoutWheat = items.filter(
        (item) => !item.allergens.includes('wheat') && item.stock > 0
      );
      return reply(
        `This menu is not marked for gluten, so nothing here is listed as gluten free and I will not guess. What it does track is wheat: ${withWheat.length} items list it as an ingredient and ${withoutWheat.length} in stock items do not. That is read off the ingredient list rather than tested, and a kitchen this size shares its surfaces, so please tell the restaurant when you order.`,
        {
          items: withoutWheat.slice(0, 4),
          links: [{ label: 'See how allergens work', path: '/help' }],
        }
      );
    },
  },
  {
    id: 'allergens',
    label: 'What has nuts in it?',
    isSuggested: false,
    phrases: ['allergic to', 'contains nuts', 'nut free', 'dairy free'],
    keywords: [
      'allergy',
      'allergen',
      'allergens',
      'nuts',
      'peanut',
      'dairy',
      'wheat',
      'shellfish',
      'egg',
    ],
    answer: ({ items, question = '' }) => {
      const named = findItemsNamed(items, question);
      if (named.length > 0) {
        return allergenAnswerFor(named);
      }
      const withNuts = items.filter((item) => item.allergens.includes('tree-nut'));
      const nutFree = items.filter((item) => item.allergens.length === 0 && item.stock > 0);
      return reply(
        `${withNuts.length} items list tree nuts, mostly the pecan pies and anything with walnuts or coconut. ${nutFree.length} items list no common allergens at all. Every item page shows its allergen list, read from the ingredients rather than tested in a lab, so please tell the restaurant about any allergy when you order.`,
        { items: nutFree.slice(0, 4) }
      );
    },
  },
  {
    id: 'catering',
    label: 'Do you do catering?',
    isSuggested: false,
    phrases: ['for a party', 'for an event', 'large order', 'feed a crowd'],
    keywords: [
      'catering',
      'cater',
      'tray',
      'trays',
      'party',
      'event',
      'office',
      'wedding',
      'custom',
    ],
    answer: ({ items }) => {
      const catering = items.filter((item) => item.sectionId === 'catering');
      return reply(
        `Yes. There are ${catering.length} catering items, from breakfast trays to full size pies and custom cakes with a message written on top. Everything on that menu needs 48 hours’ notice, and checkout will not let you pick a time sooner than that.`,
        {
          items: catering.filter((item) => item.id.startsWith('custom-')).slice(0, 2),
          links: [{ label: 'See the catering menu', path: '/menu/special-orders' }],
        }
      );
    },
  },
  {
    id: 'promo',
    label: 'Any discounts?',
    isSuggested: false,
    phrases: ['promo code', 'discount code', 'money off', 'voucher', 'coupon'],
    keywords: ['promo', 'discount', 'code', 'deal', 'deals', 'offer', 'offers', 'coupon', 'sale'],
    answer: () =>
      reply(
        `There are ${PROMOS.length} codes running: ${PROMOS.map((promo) => `${promo.code} for ${promo.description.toLowerCase()}`).join(', ')}. To use one, go to ${routeTo('Use a promo code')}. The discount comes off before tax is worked out.`,
        { links: [{ label: 'Apply a code', path: '/cart' }] }
      ),
  },
  // Before how-to-order, so "how do i order the same thing again" ties go to the route.
  ...ROUTE_INTENTS,
  {
    id: 'how-to-order',
    label: 'How do I order?',
    isSuggested: false,
    phrases: ['how do i order', 'how does this work', 'how to use'],
    // No 'how' on its own: "how much is the pecan pie" is about the pie, not ordering.
    keywords: ['order', 'ordering', 'checkout', 'work', 'works', 'use', 'start'],
    answer: () =>
      reply(
        `First pick a restaurant: ${routeTo('Choose the restaurant')}. Then add food: ${routeTo('Add one of something quickly')}. Then check out: ${routeTo('Check out')}. You can change or cancel afterwards until the kitchen starts.`,
        {
          links: [
            { label: 'Browse the menu', path: '/menu' },
            { label: 'Open the help center', path: '/help' },
          ],
        }
      ),
  },
  {
    id: 'locations',
    label: 'Where are you?',
    isSuggested: false,
    phrases: ['how many locations', 'nearest one', 'where are you', 'how far'],
    keywords: [
      'location',
      'locations',
      'address',
      'where',
      'restaurant',
      'restaurants',
      'branch',
      'near',
    ],
    answer: () =>
      reply(
        `Six restaurants: ${LOCATIONS.map((location) => `${location.name} at ${location.street}`).join(', ')}. Fuqua never closes, and Katy runs around the clock on weekends.`,
        { links: [{ label: 'See all six restaurants', path: '/locations' }] }
      ),
  },
  {
    id: 'budget',
    label: 'Can I set a spending limit?',
    isSuggested: false,
    phrases: ['spending limit', 'stay under', 'budget cap', 'not spend more'],
    keywords: ['limit', 'budget', 'cap', 'afford', 'maximum'],
    answer: ({ budgetCapCents }) =>
      reply(
        budgetCapCents === null
          ? `Yes. Go to ${routeTo('Set a spending limit')}. You are warned as you get close, checkout stops if you go over, and you are told which item to remove to get back under.`
          : `Your limit is set to ${formatUSD(budgetCapCents)}. The cart shows how much of it is left.`,
        { links: [{ label: 'Set a limit', path: '/cart' }] }
      ),
  },
  {
    // A calorie question used to land on the recommendations, because "what should
    // I get" is one of their phrases, and answered a 400 calorie meal with a ribeye.
    id: 'calories',
    label: 'Anything lighter?',
    isSuggested: false,
    phrases: [
      'calorie',
      'lose weight',
      'on a diet',
      'low fat',
      'something light',
      'low carb',
      'keto',
      'nutrition',
    ],
    // No 'light', 'weight', or 'carbs': one typo away from eight and cards.
    keywords: ['calorie', 'calories', 'healthy', 'lighter', 'protein'],
    answer: ({ items }) =>
      reply(
        'The menu does not list calories or nutrition, so I cannot promise any dish is under a number. Going by their ingredients, salads, grilled dishes, oats, and fruit are the lighter places to start.',
        {
          items: items.filter((item) => LIGHTER_PICKS.includes(item.id) && item.stock > 0),
          links: [{ label: 'See the salads', path: '/menu/soups-salads' }],
        }
      ),
  },
  {
    // Last on purpose. Ties go to whichever intent comes first, so "hi, do you
    // deliver?" is answered about delivery rather than with a hello.
    id: 'greeting',
    label: 'Hello',
    isSuggested: false,
    isFollowUp: false,
    phrases: ['good morning', 'good afternoon', 'good evening', 'how are you'],
    keywords: ['hi', 'hello', 'hey', 'howdy'],
    answer: () =>
      reply(
        'Hello. Ask me what is vegetarian, what is sold out, when a restaurant is open, or where your order is.'
      ),
  },
];

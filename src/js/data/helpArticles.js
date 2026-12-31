/**
 * The how-to articles in the help center.
 *
 * The help center search matches title, body, and keywords. Articles that quote a price
 * or a rule build the sentence from the figure the checkout uses, so the two cannot
 * drift apart.
 */

import { PROMOS } from './promos.js';
import {
  DELIVERY_FEE_CENTS,
  DELIVERY_MINIMUM_CENTS,
  FREE_DELIVERY_THRESHOLD_CENTS,
} from '../domain/pricing.js';
import { formatUSD } from '../domain/money.js';
import { SLOT_CAPACITY } from '../domain/slots.js';

/**
 * Lists the promo codes in a sentence, each with what it does.
 *
 * @returns {string} For example "PIE10 (10% off your order), and LATENIGHT (...)".
 */
function promoList() {
  const codes = PROMOS.map(
    (promo) =>
      `${promo.code} (${promo.description.charAt(0).toLowerCase()}${promo.description.slice(1)})`
  );
  return `${codes.slice(0, -1).join(', ')}, and ${codes.at(-1)}`;
}

/** Every article, grouped by the part of the program it covers. */
export const HELP_ARTICLES = [
  {
    id: 'place-an-order',
    group: 'Ordering',
    title: 'How to place an order',
    keywords: ['order', 'start', 'buy', 'checkout', 'begin', 'tip'],
    body: 'Pick a restaurant first, since hours and delivery areas differ between the six. The site asks the first time you open the menu, and the map shows where each one is. Open the menu and press Add on anything you want, or open an item to choose a quantity and leave a note. When you are ready, press the bag icon at the top right, choose pickup, delivery, or dine in under How would you like it, then press Go to checkout. You will be asked for your name, phone number, an email for the receipt, card details, and a time. The order summary beside the form is where you add a tip if you want one, and the total updates as you choose.',
  },
  {
    id: 'find-something',
    group: 'Ordering',
    title: 'Finding something on a menu of 426 items',
    keywords: ['search', 'filter', 'find', 'vegetarian', 'vegan', 'sort', 'browse'],
    body: 'The strip under the header lists every category, and the magnifying glass at its start opens search, with a few suggested searches and every category before you type. Search matches item names first and ingredients second, so searching pecan puts the pecan pies above a turtle cheesecake that only has pecans in its ingredients. The filters above the items narrow to vegetarian, vegan, sugar free, seasonal, or Available now to hide what has sold out. Sort by best match, price, or name. Add on any tile puts one in your order straight away.',
  },
  {
    id: 'spending-limit',
    group: 'Ordering',
    title: 'Setting a spending limit',
    keywords: ['budget', 'limit', 'cap', 'spend', 'afford', 'money'],
    body: 'Press the bag icon at the top right, type the amount you want to stay under in Spending limit, and press Set limit. The limit is checked against the full total including tax, not the subtotal, because that is the figure that leaves your account. As you approach it you get a warning, and if you go over, checkout is blocked and you are shown the cheapest item to remove that would bring you back under.',
  },
  {
    id: 'sold-out',
    group: 'Ordering',
    title: 'When something is sold out',
    keywords: ['sold out', 'unavailable', 'stock', 'substitute', 'alternative'],
    body: 'Sold out items stay on the menu, grayed out and labeled, rather than disappearing. Hiding them would leave you hunting for something you were told the restaurant sells. Open one and you are offered three alternatives from the same part of the menu, closest in price first.',
  },
  {
    id: 'catering-notice',
    group: 'Ordering',
    title: 'Catering and custom orders',
    keywords: ['catering', 'tray', 'party', 'custom', 'cake', 'notice', 'event'],
    body: 'Catering trays and custom cakes need 48 hours’ notice, which is the restaurant’s own rule. If one is in your order, the times offered at checkout start two days out and nothing sooner can be chosen. You can write a message to go on top of a custom cake or pie in the special instructions.',
  },
  {
    id: 'promo-codes',
    group: 'Ordering',
    title: 'Using a promo code',
    keywords: ['promo', 'code', 'discount', 'coupon', 'deal', 'offer', 'save'],
    body: `Type a code in the Promo code box in your cart and press Apply. The codes running now are ${promoList()}. One code works at a time. If a code is saved but not taking anything off yet, the cart says why, such as an order under the code's minimum.`,
  },
  {
    id: 'delivery-costs',
    group: 'Ordering',
    title: 'What delivery costs',
    keywords: ['delivery', 'deliver', 'fee', 'minimum', 'free', 'zip', 'area'],
    body: `Delivery orders need at least ${formatUSD(DELIVERY_MINIMUM_CENTS)} of food. The fee is ${formatUSD(DELIVERY_FEE_CENTS)}, and delivery is free on orders of ${formatUSD(FREE_DELIVERY_THRESHOLD_CENTS)} or more. Each restaurant delivers to the ZIP codes around it, and checkout tells you if yours is outside the area. Pickup and dine in cost nothing extra.`,
  },
  {
    id: 'change-order',
    group: 'After ordering',
    title: 'Changing or canceling an order',
    keywords: ['cancel', 'change', 'edit', 'modify', 'refund', 'mistake'],
    body: 'While an order is still Received you can change the quantity of any item on it or cancel it outright, both from the order screen. Once it moves to Baking the kitchen has started and the ingredients are committed, so neither is offered any more. Canceling puts the stock back on the shelf.',
  },
  {
    id: 'track-order',
    group: 'After ordering',
    title: 'Following an order',
    keywords: ['track', 'status', 'ready', 'progress', 'where', 'history', 'past', 'spending'],
    body: 'Every order moves through Received, Baking, Ready, and Complete. The order screen shows how far along yours is, and Recent orders, at the bottom of your cart, lists everything placed on this device. Open any of them to order it again in one tap. See your spending, under the list, adds up what you have spent.',
  },
  {
    id: 'receipt',
    group: 'After ordering',
    title: 'Getting a receipt',
    keywords: ['receipt', 'print', 'invoice', 'proof', 'itemized', 'tip'],
    body: 'Every order has an itemized receipt showing the restaurant, the pickup or delivery time, every line, and the full breakdown of subtotal, discount, delivery, tax, and any tip you added. Press Print receipt and the navigation and buttons are stripped out, leaving the document on its own.',
  },
  {
    id: 'assistant',
    group: 'Using the site',
    title: 'Asking the Pie Assistant',
    keywords: ['assistant', 'ask', 'question', 'help', 'chat', 'ai', 'llama', 'key'],
    body: 'Press the round chat button in the bottom right corner of any page to open the assistant. It reads the live menu, stock, cart, and orders, and the page behind it, so you can ask about “the second one” or why a button is off. With a key saved under AI settings it answers with Llama 3.3 through OpenRouter. Without one it answers from this device with no internet, copes with typos, and offers the nearest topics when it does not understand. You can narrow a question down, such as vegan pies under $5 or breakfast without eggs, and ask a second one about the same dish, such as how much is it. Pick a restaurant, or say where you are, and questions like are you open are answered for the restaurant closest to you. If the AI cannot answer, the built in answers take over and say so. The line under the title always says which one is answering.',
  },
  {
    id: 'allergens',
    group: 'Using the site',
    title: 'How allergen information works',
    keywords: ['allergy', 'allergen', 'nuts', 'dairy', 'safe', 'ingredients'],
    body: 'Allergens are read from each item’s ingredient list by matching words, so they stay correct when a description changes. That is useful but it is not a lab test and it is not a promise. Tell the restaurant about any allergy when you order.',
  },
  {
    id: 'privacy',
    group: 'Using the site',
    title: 'What is saved, and what is sent',
    keywords: ['privacy', 'data', 'card', 'payment', 'saved', 'security', 'ai', 'sent'],
    body: 'Your cart and orders are saved on this device, in your browser. No card number is kept: only the last four digits reach the saved order, so a receipt can identify which card was used. The one thing that ever leaves this device is a question to the assistant while AI answers are switched on. It goes to OpenRouter with the menu and stock, your cart, spending limit, and promo code, your last five orders with their totals, these help guides, and a description of the page you are on. That says what is listed, which boxes are empty, and any error, but not what is in the boxes. Your name, phone, email, address, and card are never included. A question asked on the staff sales report goes with sales totals and nothing about any customer. Some browsers block saving on a page opened directly from a file, and a notice at the top says so if that happens.',
  },
  {
    id: 'what-is-checked',
    group: 'Using the site',
    title: 'What the site checks for you',
    keywords: ['check', 'rules', 'limit', 'stock', 'invalid', 'mistake', 'budget', 'unavailable'],
    body: 'The cart works out the subtotal, any discount, delivery, tax, and tip as you add things, so the total is always current. You cannot add more of an item than the restaurant has left, and a sold out item offers three others instead. Each checkout field checks itself when you leave it and says what to fix. A ZIP outside the delivery area, a card that has expired, or a time the kitchen cannot make is caught before the order goes through. If you set a spending limit, checkout stops when the total goes over it and names the cheapest item to take out. After ordering, you can change or cancel until the kitchen starts.',
  },
  {
    id: 'staff',
    group: 'Using the site',
    title: 'The staff area',
    keywords: [
      'staff',
      'manager',
      'pin',
      'admin',
      'reports',
      'inventory',
      'sign in',
      'login',
      'account',
    ],
    body: 'Press Sign in at the top right, then Staff sign in, for the order queue, the stock screen, and the sales reports, which have an assistant that answers questions about the figures. The staff PIN is shown under the field that asks for it. Customers do not need an account.',
  },
  {
    id: 'topic',
    group: 'About this site',
    title: 'How this site covers the topic',
    keywords: ['fbla', 'topic', 'judge', 'requirements', 'prompt', 'competition', 'project'],
    // One line for each part of the topic, so the help screen shows them as a list.
    body: [
      'The topic asked for a digital ordering system for a local business. This is where each part of it is.',
      'Products and services: the Menu, catering included.',
      'Placing and managing orders: the bag icon at the top right, then Recent orders. Open one to follow it, change it, cancel it, order it again, or print the receipt.',
      'Totals: the summary in your cart, worked out in whole cents with any discount taken off before tax.',
      'Unavailable items: a sold out dish says so and offers three others.',
      'Inventory limits: Add stops at what the restaurant has left, counting what is already in your cart.',
      'Invalid entries: each checkout field checks itself when you leave it and says what to fix.',
      'Budget constraints: Spending limit in your cart warns you, holds checkout while you are over, and names what to remove.',
      `Helping the business: each time slot takes ${SLOT_CAPACITY} orders at most, and the staff area has the order queue, stock levels, and sales reports.`,
    ].join('\n'),
  },
];

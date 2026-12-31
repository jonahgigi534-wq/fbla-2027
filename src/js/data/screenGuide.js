/**
 * What each page is and what a customer can do on it, for when they ask the Pie Assistant
 * what they are looking at. {title} is the heading on the page.
 */

/** Page name, from ui/screenReader.js, to its two sentences. */
export const SCREEN_GUIDE = {
  home: {
    is: 'You are on the home page.',
    todo: 'Press See menu to start an order, or scroll down and spin the pie wheel if you cannot decide.',
  },
  menu: {
    is: 'You are on the menu, looking at {title}.',
    todo: 'Press Add to put one in your order, or press a name to open it. The strip above has the other categories.',
  },
  search: {
    is: 'You have the menu search open.',
    todo: 'Type a dish or an ingredient, or press Close to go back to the menu.',
  },
  item: {
    is: 'You have {title} open.',
    todo: 'Set how many you want, add a note if you like, and press Add to order.',
  },
  cart: {
    is: 'This is your order.',
    todo: 'Change a quantity, choose pickup, delivery, or dine in, and then press Go to checkout.',
  },
  'empty-cart': {
    is: 'This is your order, and nothing is in it yet. Orders you already placed are under Recent orders.',
    todo: 'Press Browse the menu to add something.',
  },
  checkout: {
    is: 'This is checkout, the last step.',
    todo: 'Fill in your details, choose a time, and press Place order.',
  },
  order: {
    is: 'This is the page for {title}.',
    todo: 'The tracker at the top shows how far along it is, with the receipt below. You can order the same again or print it.',
  },
  spending: {
    is: 'This page adds up what you have spent.',
    todo: 'Pick a time range to change the figures. What you order most is below.',
  },
  help: {
    is: 'This is the Help center.',
    todo: 'Search the guides, or open one to read it.',
  },
  locations: {
    is: 'This is Find a restaurant, with a map and a list.',
    todo: 'Search a city or ZIP code, then press Order now on the one you want.',
  },
  staff: {
    is: 'This is the staff area.',
    todo: 'It is for people who work at the restaurant. Customers order from the menu.',
  },
  'not-found': {
    is: 'This page does not exist, so the link was probably mistyped or old.',
    todo: 'Press Go to the menu, or Back to home.',
  },
};

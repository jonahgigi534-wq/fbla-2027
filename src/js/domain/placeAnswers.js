/**
 * The Pie Assistant's answers about the restaurants: how to reach one, which is nearest,
 * who delivers to a ZIP code, and which one the customer is ordering from.
 *
 * A question about one restaurant is answered about that one, not all six, and a
 * question that names none is about the customer's own, from domain/whereabouts.js.
 */

import { milesBetween, nearestFirst } from './geo.js';
import { describeStatus } from './hours.js';
import { answerHours } from './hoursAnswers.js';
import { listOf } from './menuAnswers.js';
import { formatUSD } from './money.js';
import { DELIVERY_FEE_CENTS, DELIVERY_MINIMUM_CENTS } from './pricing.js';
import { FAR_MILES } from './whereabouts.js';

/** What each question about a restaurant is recognized by. Checked in this order. */
const TOPICS = [
  {
    id: 'switch',
    test: /\b(change|switch|different|wrong)\b.*\b(restaurant|location|store|branch)\b|\b(order|pick up|pickup|collect) (from|at|in)\b/,
  },
  {
    id: 'mine',
    test: /\b(what|which) (restaurant|location|store|branch|one) (am i|did i|do i have|is my|is this)\b/,
  },
  { id: 'deliver', test: /\b(deliver|delivers|delivery|bring)\b/ },
  { id: 'phone', test: /^(?!.*\bmy order\b).*\b(phone|telephone|call|number|contact)\b/ },
  {
    id: 'nearest',
    test: /\b(closest|nearest|nearby|near|close to|closer|how far|which one should i|where (can|should) i (go|eat))\b/,
  },
  { id: 'hours', test: /\b(open|opens|opened|close|closes|closed|closing|opening|hours|24 7)\b/ },
  {
    id: 'address',
    test: /\b(address|directions|located|where (are|r|is) (you|u|yall|it|house of pies|the (restaurant|store|place))|get (to you|there)|your location)\b/,
  },
];

/** Asks whether delivery is possible, not what it costs or how to pick it. */
const ASKS_FOR_DELIVERY =
  /\b(do|does|can|could|will|would|is|are)\b.*\b(deliver|delivers|delivery|bring)\b|\bdeliver (to|here|in)\b/;

/** Links to the map, under every answer here. */
const LINKS = [{ label: 'See all six restaurants', path: '/locations' }];

/**
 * Builds an answer.
 *
 * @param {string} text What to say.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
function reply(text) {
  return { text, items: [], links: LINKS };
}

/**
 * Writes a distance.
 *
 * @param {number} miles How far.
 * @returns {string} Such as 'about 7 miles'.
 */
function about(miles) {
  return miles < 1 ? 'less than a mile' : `about ${Math.round(miles)} miles`;
}

/**
 * Answers which restaurant is nearest to a place.
 *
 * @param {object} place A place from domain/whereabouts.js.
 * @param {object[]} locations Every restaurant.
 * @returns {string} The answer.
 */
function answerNearest(place, locations) {
  const [first, second] = nearestFirst(locations, place);
  const far =
    first.miles > FAR_MILES ? ' All six are around Houston, so that is a long drive.' : '';
  const start =
    first.location.name === place.label
      ? `${first.location.name} has its own restaurant, at`
      : `The closest to ${place.label} is ${first.location.name}, ${about(first.miles)} away in a straight line, at`;
  return `${start} ${first.location.street}, ${first.location.cityStateZip}. Next is ${second.location.name}, ${about(second.miles)}.${far}`;
}

/**
 * Answers whether anyone delivers to a ZIP code.
 *
 * @param {string} zip Five digits.
 * @param {object|null} place Where the ZIP is, when it is known.
 * @param {object[]} locations Every restaurant.
 * @param {object|null} picked The restaurant the order is set to, if any.
 * @returns {string} The answer.
 */
function answerDelivery(zip, place, locations, picked) {
  const serving = locations.filter((location) => location.deliveryZips.includes(zip));
  if (serving.length > 0) {
    const isWrongOne = picked !== null && !serving.includes(picked);
    const change = isWrongOne
      ? ` Your order is set to ${picked.name}, which does not deliver there, so switch restaurant first.`
      : '';
    return `Yes, ${listOf(serving.map((location) => location.name))} ${serving.length === 1 ? 'delivers' : 'deliver'} to ${zip}. It costs ${formatUSD(DELIVERY_FEE_CENTS)}, and the order has to be at least ${formatUSD(DELIVERY_MINIMUM_CENTS)}.${change}`;
  }
  const nearest = place ? nearestFirst(locations, place)[0] : null;
  const isNear = nearest !== null && nearest.miles <= FAR_MILES;
  const instead = isNear
    ? ` The closest for pickup is ${nearest.location.name}, about ${Math.round(nearest.miles)} miles away.`
    : ' All six restaurants are around Houston, Texas.';
  return `No, none of the restaurants deliver to ${zip}.${instead}`;
}

/**
 * Answers whether the customer can get delivery, when the question gives no ZIP code.
 *
 * @param {object} whereabouts From readWhereabouts.
 * @param {object[]} locations Every restaurant.
 * @param {object|null} picked The restaurant the order is set to, if any.
 * @returns {string} The answer.
 */
function answerDeliveryToMe({ given, place, theirs, note }, locations, picked) {
  if (place?.zip) {
    return answerDelivery(place.zip, place, locations, picked);
  }
  if (given) {
    // A town covers several ZIP codes, so it cannot be a yes or a no.
    const { location } = nearestFirst(locations, given)[0];
    return `It depends on your ZIP code, so tell me yours. The closest to ${given.label} is ${location.name}, which delivers to ${listOf(location.deliveryZips)}.`;
  }
  return theirs
    ? `Yes, ${theirs.name} delivers to ${listOf(theirs.deliveryZips)}. It costs ${formatUSD(DELIVERY_FEE_CENTS)}, and the order has to be at least ${formatUSD(DELIVERY_MINIMUM_CENTS)}.${note}`
    : `Yes, all six restaurants deliver, each to the ZIP codes around it. Tell me your ZIP code and I will check. It costs ${formatUSD(DELIVERY_FEE_CENTS)}, and the order has to be at least ${formatUSD(DELIVERY_MINIMUM_CENTS)}.`;
}

/**
 * Answers which restaurant is nearest, or how far one is.
 *
 * @param {string} text The corrected question.
 * @param {object} whereabouts From readWhereabouts.
 * @param {object[]} locations Every restaurant.
 * @returns {string} The answer.
 */
function answerDistance(text, { named, place, given, home }, locations) {
  const from = given ?? place;
  const [target] = named;
  if (from && target && target.name !== from.label && /\bfar\b/.test(text)) {
    return `${target.name} is ${about(milesBetween(from, target))} from ${from.label} in a straight line, at ${target.street}, ${target.cityStateZip}.`;
  }
  if (from) {
    return answerNearest(from, locations);
  }
  const ask =
    'Tell me a ZIP code or a town, like “closest to 77002”, and I will work out which is closest to you.';
  return home
    ? `You picked ${home.name}, at ${home.street}, ${home.cityStateZip}. ${ask}`
    : `${ask} The six are ${listOf(locations.map((entry) => `${entry.name} at ${entry.street}`))}.`;
}

/**
 * Describes a restaurant: where it is, its phone, and its hours.
 *
 * @param {object} location A restaurant.
 * @param {{now: Date, dayNames: string[]}} context The moment, and the day names.
 * @returns {string} A few sentences.
 */
function describe(location, { now, dayNames }) {
  return `${location.name} is at ${location.street}, ${location.cityStateZip}. Phone ${location.phone}. Hours: ${location.hoursLabel}. Right now: ${describeStatus(location, now, dayNames).text}.`;
}

/**
 * Answers which restaurant the order is going to, and how to change it.
 *
 * @param {string} topic 'mine' or 'switch'.
 * @param {object|null} picked The restaurant picked on the site, if any.
 * @param {object} [wanted] The restaurant the question names, if any.
 * @returns {string} The answer.
 */
function answerPicked(topic, picked, wanted) {
  if (!picked) {
    return wanted
      ? `Yes. Pick ${wanted.name} on the map, and the menu and your cart will go by it.`
      : 'You have not picked a restaurant yet. Pick one on the map, and the menu and your cart will go by it.';
  }
  if (wanted && wanted.id !== picked.id) {
    return `Yes. You are ordering from ${picked.name} now. To order from ${wanted.name}, go to the restaurant name at the top right > Change restaurant.`;
  }
  const how = 'To switch, go to the restaurant name at the top right > Change restaurant.';
  return topic === 'mine'
    ? `You are ordering from ${picked.name}, at ${picked.street}, ${picked.cityStateZip}. ${how}`
    : `${how} You are ordering from ${picked.name} now.`;
}

/**
 * Answers a question about the restaurants.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {string} raw The question as typed.
 * @param {object} context What the answer reads.
 * @param {object[]} context.locations Every restaurant.
 * @param {object|null} context.picked The restaurant the customer picked, if any.
 * @param {object} context.whereabouts From readWhereabouts.
 * @param {boolean} context.isAskingMore Whether the question also asks something that is
 *   not about a restaurant, as in "im in katy, what should i get".
 * @param {Date} context.now The current moment.
 * @param {string[]} context.dayNames Day names, Sunday first.
 * @returns {{text: string, items: object[], links: object[]}|null} The answer, or null
 *   when the question is not about the restaurants, or needs no more than the general
 *   answer the topics already give.
 */
export function answerAboutPlaces(words, raw, context) {
  const { locations, picked, whereabouts, isAskingMore } = context;
  const { named, given, isStated, isDenied, theirs, note } = whereabouts;
  const text = words.join(' ');
  const topic = TOPICS.find((candidate) => candidate.test.test(text))?.id ?? null;
  const isOwn = named.length === 0 && theirs !== null;
  const asked = isOwn ? [theirs] : named;
  const why = isOwn || isStated ? note : '';

  const isSwitching =
    topic === 'switch' &&
    (named.length > 0 || !/\b(order|pick up|pickup|collect) (from|at|in)\b/.test(text));
  if (isSwitching || topic === 'mine') {
    return reply(answerPicked(topic, picked, named[0]));
  }
  if (topic === 'deliver') {
    const zip = words.find((word) => /^\d{5}$/.test(word));
    if (zip) {
      return reply(answerDelivery(zip, given, locations, picked));
    }
    if (named.length > 0) {
      const lines = named.map(
        (entry) => `${entry.name} delivers to ${listOf(entry.deliveryZips)}.`
      );
      return reply(lines.join(' '));
    }
    return (given || ASKS_FOR_DELIVERY.test(text)) && !/\bcater/.test(text)
      ? reply(answerDeliveryToMe(whereabouts, locations, picked))
      : null;
  }
  if (topic === 'phone') {
    const about = asked.length > 0 ? asked : locations;
    return reply(`${listOf(about.map((entry) => `${entry.name} is at ${entry.phone}`))}.${why}`);
  }
  const isMeasuring = given !== null || whereabouts.place !== null || named.length === 0;
  if (topic === 'nearest' && isMeasuring) {
    return reply(answerDistance(text, whereabouts, locations));
  }
  if (topic === 'hours') {
    return reply(`${answerHours(asked, text, raw, context)}${why}`);
  }
  if (isAskingMore) {
    return null;
  }
  if (isDenied) {
    return reply(
      'Got it. Tell me a town or a ZIP code, and I will go by the restaurant closest to it.'
    );
  }
  if (named.length > 0 || (topic === 'address' && isOwn)) {
    return reply(`${asked.map((entry) => describe(entry, context)).join(' ')}${why}`);
  }
  return given ? reply(answerNearest(given, locations)) : null;
}

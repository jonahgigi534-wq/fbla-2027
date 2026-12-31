/**
 * Works out which restaurant a question is about, and where the customer is.
 *
 * "Are you open" from somebody who picked Cypress, or who said "im in cypress" three
 * questions ago, is about Cypress. What they said in the chat wins over the restaurant
 * they picked, until they pick another one.
 */

import { findPlace, nearestFirst } from './geo.js';
import { baseForm } from './spelling.js';

/** Miles past which a restaurant is not really nearby. */
export const FAR_MILES = 60;

/** Nothing said yet about where the customer is. */
export const NOWHERE = { place: null, pickedId: null, talkedAboutId: null };

/** Asks about every restaurant, whichever one is theirs. */
const ALL_WORDS =
  /\b(all|any|every|each|which|other|others|another|restaurants|locations|stores|branches|anywhere|anyone|six|both)\b|\b(whats|what is|whos|who is) open\b/;

/** Points back at the restaurant in the last answer. */
const SAME_ONE = /\b(it|its|they|there|that one|that location)\b/;

/** Says that the customer means themselves. */
const ABOUT_ME = /\b(i|im|ill|ive|id|we|were|weve|me|my|us|our|here|closest|nearest|near|far)\b/;

/** Says that the customer is somewhere else. */
const NOT_THERE = /\b(not|isnt|arent|left|leaving)\b/;

/** Says where somebody else is, as in "my friend is in katy". */
const SOMEBODY_ELSE =
  /\bmy (?!zip|house|home|place|address|area|apartment)\w+ (is|are|lives?|works?|stays?)\b/;

/**
 * Finds the restaurants a question names.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {object[]} locations Every restaurant.
 * @returns {object[]} The ones named.
 */
function restaurantsNamed(words, locations) {
  const forms = new Set(words.map(baseForm));
  return locations.filter((location) =>
    location.name
      .toLowerCase()
      .split(' ')
      .filter((word) => word !== 'the')
      .every((word) => forms.has(baseForm(word)))
  );
}

/**
 * Finds the town or ZIP code a question gives as a place, such as "in tomball". A town
 * has to follow a word like in or near, because "al fresco" is one typo from Frisco.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {object[]} locations Every restaurant. Some streets, like Kirby, are not towns.
 * @param {object} tables The place tables in data/places.js.
 * @returns {object|null} label, lon, lat, and zip, which is null for a town.
 */
function placeIn(words, locations, tables) {
  const zip = words.find((word) => /^\d{5}$/.test(word));
  if (zip) {
    const found = findPlace(zip, tables);
    return found && { ...found, zip };
  }
  const text = words.join(' ');
  const isGiven = ({ name }) => {
    const town = name.toLowerCase().replace(/^the /, '');
    if (!text.includes(town)) {
      return false;
    }
    return (
      text.replace(/^the /, '') === town ||
      new RegExp(`\\b(in|near|to|from|around|by|at|on|outside) (the )?${town}\\b`).test(text)
    );
  };
  const [place] = [...tables.places, ...locations]
    .filter(isGiven)
    .sort((a, b) => b.name.length - a.name.length);
  return place ? { label: place.name, lon: place.lon, lat: place.lat, zip: null } : null;
}

/**
 * Works out what to remember about where the customer is.
 *
 * @param {string} text The corrected question.
 * @param {object|null} given The place in this question, from placeIn.
 * @param {object} before What was remembered, shaped like NOWHERE.
 * @param {string|null} pickedId The restaurant picked on the site, if any.
 * @returns {{place: object|null, isStated: boolean, isDenied: boolean}} The place to go by,
 *   and whether this question is the one that said so, or that took it back.
 */
function placeToKeep(text, given, before, pickedId) {
  // Picking another restaurant is newer than anything said before it.
  const kept = before.pickedId === pickedId ? before.place : null;
  const isAlone = given !== null && text.replace(/^the /, '').split(' ').length <= 2;
  const isTheirs = given?.zip || isAlone || ABOUT_ME.test(text);
  if (given === null || !isTheirs || SOMEBODY_ELSE.test(text)) {
    return { place: kept, isStated: false, isDenied: false };
  }
  if (NOT_THERE.test(text)) {
    return { place: kept?.label === given.label ? null : kept, isStated: false, isDenied: true };
  }
  return { place: given, isStated: true, isDenied: false };
}

/**
 * Reads which restaurant a question is about.
 *
 * @param {string[]} words The question's words, corrected.
 * @param {object} before What was remembered from earlier questions, shaped like NOWHERE.
 * @param {object} context What is known without asking.
 * @param {object[]} context.locations Every restaurant.
 * @param {object|null} context.picked The restaurant picked on the site, if any.
 * @param {object} context.placeTables places, zipPoints, and zipAreas from data/places.js.
 * @returns {object} named, the restaurants in the question; given, the place in it;
 *   isStated and isDenied; place, where the customer is; theirs, the restaurant to answer about, or
 *   null for all six; note, a sentence on why that one; and remembered.
 */
export function readWhereabouts(words, before, { locations, picked, placeTables }) {
  const text = words.join(' ');
  const pickedId = picked?.id ?? null;
  const given = placeIn(words, locations, placeTables);
  const { place, isStated, isDenied } = placeToKeep(text, given, before, pickedId);
  const found = restaurantsNamed(words, locations);
  // "Im in cypress, is katy open" is about Katy.
  const others = found.filter((location) => location.name !== given?.label);
  const named = isStated && others.length > 0 ? others : found;

  const nearest = place ? nearestFirst(locations, place)[0] : null;
  const isNear = nearest !== null && nearest.miles <= FAR_MILES;
  const home = isNear ? nearest.location : picked;
  const talkedAbout = locations.find((location) => location.id === before.talkedAboutId) ?? null;
  const isSameOne = talkedAbout !== null && SAME_ONE.test(text);
  const own = isSameOne ? talkedAbout : home;

  return {
    named,
    given,
    isStated,
    isDenied,
    place,
    theirs: ALL_WORDS.test(text) ? null : own,
    home,
    note: isSameOne || !home ? '' : noteFor(home, isNear ? place : null, picked),
    remembered: {
      place,
      pickedId,
      talkedAboutId: named.length === 1 ? named[0].id : (own?.id ?? before.talkedAboutId),
    },
  };
}

/**
 * Says why an answer is about one restaurant and not another, so a wrong guess shows.
 *
 * @param {object} home The restaurant the answer is about.
 * @param {object|null} place Where the customer said they are, if that decided it.
 * @param {object|null} picked The restaurant picked on the site, if any.
 * @returns {string} A sentence or two with a space before, or an empty string.
 */
function noteFor(home, place, picked) {
  if (!place) {
    return ' That is the restaurant you picked.';
  }
  const why = place.label === home.name ? '' : ` That is the closest to ${place.label}.`;
  const isElsewhere = picked !== null && picked.id !== home.id;
  return isElsewhere
    ? `${why} Your order is still set to ${picked.name}, so switch it before you check out if you want ${home.name}.`
    : why;
}

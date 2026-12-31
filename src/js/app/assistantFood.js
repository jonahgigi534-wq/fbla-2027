/**
 * The Pie Assistant's answers about food: a dish, part of the menu, what is in a dish,
 * leaving something out, food that is not on the menu, and follow up questions.
 */

import { MAX_SHOWN, answerAboutDishes, answerAboutIngredient } from '../domain/menuAnswers.js';
import { answerWithList } from '../domain/menuLists.js';
import { isNarrowed } from '../domain/menuQuestions.js';
import { baseForm } from '../domain/spelling.js';
import { AVOIDED_ALLERGENS, OFF_MENU } from '../data/assistantWords.js';
import { findFoodIn, hasPhrase, withoutFiller } from './assistantReading.js';

/** Asks for a dish to be changed, which goes in Special instructions. */
const CHANGE_WORDS =
  /\b(can i (get|have|order)|could i (get|have)|make it|hold the|substitute|swap)\b/;

/** "Does the cheeseburger come with fries", and "is there pork in the beans". */
const INGREDIENT_QUESTIONS = [
  /^(?:does|do) (?:the |a |an |your )?(?<dish>.+?) (?:come with|comes with|have|has|contain|include|includes) (?:any |a |the )?(?<part>.+?)(?: in it| on it)?$/,
  /^(?:is|are) there (?:any |a )?(?<part>.+?) (?:in|on) (?:the |a |an |your )?(?<dish>.+)$/,
];

/**
 * Answers for food that is not on the menu, with the closest thing that is.
 *
 * @param {string} text The corrected question.
 * @param {object} context From answerQuestion, with the menu index.
 * @returns {object|null} The answer, or null when every food named might be on the menu.
 */
export function answerOffMenu(text, context) {
  // The longest name wins, so "root beer" is a soda and not a beer.
  const [asked] = OFF_MENU.flatMap((entry) => entry.words.map((word) => ({ entry, word })))
    .filter(({ word }) => hasPhrase(text, word))
    .sort((a, b) => b.word.length - a.word.length);
  if (!asked) {
    return null;
  }
  const { entry, word } = asked;
  const { dishes, group } = findFoodIn(entry.offer, context.index);
  const items = dishes.flatMap((dish) => dish.items).filter((item) => item.stock > 0);
  const many = entry.many ?? group?.many;
  const closest = many ? `are the ${many}` : `is ${dishes[0].name}`;
  return {
    text: `This menu has no ${word}. The closest ${closest}.`,
    items: items.slice(0, MAX_SHOWN),
    links: [{ label: 'Open the menu', path: group?.path ?? '/menu' }],
  };
}

/**
 * Answers a question about whether one dish has something in it.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}|null} The answer, or null when the
 *   question is not that kind.
 */
export function answerIngredient({ text, request }, context) {
  if (request.containing.length > 0 || request.avoid.length > 0 || request.diets.length > 0) {
    return null;
  }
  for (const pattern of INGREDIENT_QUESTIONS) {
    const parts = text.match(pattern)?.groups;
    if (!parts) {
      continue;
    }
    const isEarlier = /^(it|that|this|they)$/.test(parts.dish) && context.earlier.length > 0;
    const { kind, dishes } = isEarlier
      ? { kind: 'dish', dishes: context.earlier }
      : findFoodIn(parts.dish, context.index);
    const wanted = withoutFiller(parts.part);
    const allergen = wanted.length === 1 ? baseForm(wanted[0]) : '';
    if (allergen in AVOIDED_ALLERGENS && ['dish', 'list'].includes(kind)) {
      // The allergen list knows a pancake has egg in it when the description does not say.
      const asked = { ...request, containing: [allergen] };
      return answerFood({ kind, dishes, group: null, words: [parts.dish] }, asked, context);
    }
    if (['dish', 'list'].includes(kind) && dishes.length <= 3 && wanted.length > 0) {
      return { answer: answerAboutIngredient(dishes[0], wanted, context), dishes: [dishes[0]] };
    }
  }
  return null;
}

/**
 * Answers a request to leave something out, which goes in Special instructions.
 *
 * @param {object} question From readQuestion.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}|null} The answer, or null when nothing is
 *   being left out.
 */
export function answerChange({ text, request, food }, context) {
  // "Can I get this without whipped cream" is about the dish, not a search for one.
  // An allergy is never left to a note, so nuts and the like are answered as one.
  const isAllergen = request.avoid.some(({ allergens }) => allergens.length > 0);
  const pointed = context.earlier.length > 0 && !isAllergen && text.match(LEAVE_OUT)?.groups.part;
  const isPlainIngredient = request.avoid.some(({ allergens }) => allergens.length === 0);
  const isChange =
    Boolean(pointed) ||
    (food.kind === 'dish' && isPlainIngredient) ||
    (food.kind === 'none' &&
      CHANGE_WORDS.test(text) &&
      !(isAllergen && context.earlier.length > 0));
  if ((request.avoid.length === 0 && !pointed) || request.isAllergy || !isChange) {
    return null;
  }
  const without = pointed || request.avoid.map(({ word }) => word).join(' or ');
  const dishes = food.kind === 'dish' && !pointed ? food.dishes : context.earlier;
  return {
    answer: {
      text: `You can ask. Open the dish, write “no ${without}” under Special instructions, and then press Add to order. The kitchen sees the note.`,
      items: dishes.flatMap((dish) => dish.items).slice(0, MAX_SHOWN),
      links: [{ label: 'Open the menu', path: '/menu' }],
    },
    dishes,
  };
}

/**
 * Answers a question about food: a dish, two dishes, or part of the menu.
 *
 * @param {object} food From findFood.
 * @param {object} request From readRequest.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}|null} The answer and the dishes it is
 *   about, or null when nothing on the menu fits.
 */
export function answerFood(food, request, context) {
  const listContext = { ...context, group: food.group, words: food.words };
  // "Is the hamburger cheaper than the cheeseburger" compares two dishes.
  const isChoosing =
    (request.sort !== null && food.dishes.length === 1) ||
    request.minCents !== null ||
    request.maxCents !== null;
  if (food.kind === 'dish' && !isChoosing) {
    return { answer: answerAboutDishes(food.dishes, request, context), dishes: food.dishes };
  }
  if (food.kind === 'dish' || food.kind === 'list') {
    const words = food.kind === 'dish' ? [food.dishes[0].name] : food.words;
    const named = food.kind === 'dish' ? { ...listContext, group: null, words } : listContext;
    const answer = answerWithList(food.dishes, request, named);
    return { answer, dishes: [], isEmpty: answer.isEmpty };
  }
  if (food.kind === 'closest') {
    const items = food.dishes.flatMap((dish) => dish.items).filter((item) => item.stock > 0);
    return {
      answer: {
        text: `Nothing on the menu is called ${food.words.join(' ')}. These come closest, going by their names and ingredients.`,
        items: items.slice(0, MAX_SHOWN),
        links: [{ label: 'Search the menu', path: '/menu' }],
      },
      dishes: [],
    };
  }
  return null;
}

/**
 * Finds what a follow up question such as "how much is it" is about.
 *
 * @param {object} request From readRequest.
 * @param {object} context From answerQuestion.
 * @returns {{answer: object, dishes: object[]}|null} The answer, or null when it does not
 *   point back at anything.
 */
export function answerFollowUp(request, context) {
  const { earlier, conversation } = context;
  const isPointingBack =
    request.isAboutEarlier ||
    /^(and|what about|how about|any|which|under|without)\b/.test(request.text);
  const isComparing = /\b(cheaper|better|compare|difference|both)\b/.test(request.text);
  if (isComparing && earlier.length === 1 && context.before.length === 1) {
    const both = [...context.before, ...earlier].map((dish) => ({ ...dish, quantity: 1 }));
    const asked = { ...request, sort: null, aspect: 'general', text: `compare ${request.text}` };
    return { answer: answerAboutDishes(both, asked, context), dishes: both };
  }
  const isAsking = request.aspect !== 'general' || isNarrowed(request) || request.isAllergy;
  if (!isAsking && request.size === null && !request.isAboutEarlier) {
    return null;
  }
  if (earlier.length > 0 && (isPointingBack || request.size !== null)) {
    const quantity = 1;
    const dishes = earlier.map((dish) => ({ ...dish, quantity }));
    return { answer: answerAboutDishes(dishes, request, context), dishes };
  }
  const isNewList = /\b(anything|something|everything|items?|menu)\b/.test(request.text);
  if (conversation.food !== null && !isNewList && isNarrowed(request)) {
    // "Any vegan ones" after a list of pies keeps the pies and adds the diet.
    const { food, request: before } = conversation;
    const both = {
      ...request,
      diets: [...new Set([...before.diets, ...request.diets])],
      avoid: [...before.avoid, ...request.avoid],
      maxCents: request.maxCents ?? before.maxCents,
    };
    return { ...answerFood(food, both, context), food, request: both };
  }
  const isUnclear = request.isAboutEarlier && ['price', 'contents', 'add'].includes(request.aspect);
  return isUnclear || (request.isAboutEarlier && isNarrowed(request) && !request.sort)
    ? {
        answer: {
          text: 'Which dish do you mean? Name it, like bayou goo pie, and I will look it up.',
          items: [],
          links: [],
        },
        dishes: [],
      }
    : null;
}

/** Asks for the dish being talked about with something left out. */
const LEAVE_OUT = /\b(?:get|have|order|make|do) (?:it|this|that) (?:without|with no) (?<part>.+)$/;

/** Asks for food by name: "do you have ravioli", "how much is the brisket". */
const ASKS_FOR_FOOD =
  /\b(do you (have|sell|serve|make|carry)|can i (get|have|order)|i want|got any)\b/;

/**
 * Says so when a question asks for food and none of its words are on the menu.
 *
 * @param {object} question From readQuestion.
 * @returns {{answer: object}|null} The answer, or null when the question may be about
 *   something else.
 */
export function answerUnknownFood({ text, request, food }) {
  const isAskingForFood =
    ASKS_FOR_FOOD.test(text) || ['price', 'contents', 'add', 'where'].includes(request.aspect);
  return food.kind === 'unknown' && isAskingForFood
    ? {
        answer: {
          text: `I could not find ${food.words.join(' ')} on the menu. Check the spelling, or search the menu for an ingredient.`,
          items: [],
          links: [{ label: 'Search the menu', path: '/menu' }],
        },
      }
    : null;
}

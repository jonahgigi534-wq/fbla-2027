/**
 * Answers about one dish the customer named, for the diet and allergen questions.
 *
 * "Is the bayou goo pie vegetarian?" deserves a yes or no about that pie, not a count
 * of every vegetarian item on the menu. The intents in assistantKnowledge.js hand off
 * to these when domain/assistant.js finds a dish named in the question.
 */

import { dishName } from '../domain/assistant.js';
import { ALLERGEN_LABELS } from './dietaryRules.js';

/** Said after any dietary answer, because the tags come from ingredient lists. */
const SOURCE_NOTE =
  'This is worked out from the ingredients on the menu, so please tell the restaurant about any allergy or strict diet when you order.';

/**
 * Joins words into a readable list: "a", "a and b", "a, b and c".
 *
 * @param {string[]} words The words to join.
 * @returns {string} The list as one phrase.
 */
function listOf(words) {
  if (words.length <= 1) {
    return words.join('');
  }
  return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/**
 * Answers whether a named dish is vegetarian, and whether it is vegan.
 *
 * Sizes of one dish share their ingredients, so the dish counts as vegetarian only
 * when every size is.
 *
 * @param {object[]} named The items findItemsNamed returned, never empty.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
export function dietAnswerFor(named) {
  const dish = dishName(named[0].name);
  const isVegetarian = named.every((item) => item.dietaryTags.includes('vegetarian'));
  const isVegan = named.every((item) => item.dietaryTags.includes('vegan'));

  let verdict = `No, the ${dish} is not vegetarian.`;
  if (isVegan) {
    verdict = `Yes, the ${dish} is vegetarian and vegan.`;
  } else if (isVegetarian) {
    verdict = `Yes, the ${dish} is vegetarian. It is not vegan.`;
  }
  return { text: `${verdict} ${SOURCE_NOTE}`, items: named, links: [] };
}

/**
 * Lists the allergens a named dish contains.
 *
 * @param {object[]} named The items findItemsNamed returned, never empty.
 * @returns {{text: string, items: object[], links: object[]}} The answer.
 */
export function allergenAnswerFor(named) {
  const dish = dishName(named[0].name);
  const codes = [...new Set(named.flatMap((item) => item.allergens))];
  const labels = codes.map((code) => (ALLERGEN_LABELS[code] ?? code).toLowerCase());

  const verdict =
    labels.length === 0
      ? `The ${dish} lists no common allergens.`
      : `The ${dish} lists ${listOf(labels)}.`;
  return { text: `${verdict} ${SOURCE_NOTE}`, items: named, links: [] };
}

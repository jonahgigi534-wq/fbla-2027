/**
 * Works out which dishes a question names, for the Pie Assistant.
 *
 * A dish named outright wins. Then two or more dishes joined by "and" or "or". Then a
 * kind of food, such as pies, narrowed by any other food words. After that, anything on
 * the menu with all of the words in its name or ingredients. When nothing has every
 * word, it says so, and gives the dishes that come closest.
 */

import { hasAll } from './menuIndex.js';
import { baseForm } from './spelling.js';

/** Words that join two dishes. "Cheeseburger with bacon" is one dish, so not "with". */
const JOINERS = new Set(['and', 'or', 'vs', 'versus', 'plus', 'than']);

/** Most dishes one half of "this or that" may mean before it is too vague to use. */
const MAX_PER_HALF = 2;

/**
 * Whether a question asks for catering sizes.
 *
 * @param {string[]} forms The question's food words.
 * @returns {boolean} True when it does.
 */
function isTrayAsked(forms) {
  return forms.some((form) => ['tray', 'gallon', 'catering', 'pound'].includes(form));
}

/**
 * Leaves out catering trays unless the question asks for them, or there is nothing else.
 *
 * @param {object[]} dishes Dishes from the index.
 * @param {string[]} forms The question's food words.
 * @returns {object[]} The dishes to offer.
 */
function withoutTrays(dishes, forms) {
  const everyday = dishes.filter((dish) => !dish.isCatering);
  return isTrayAsked(forms) || everyday.length === 0 ? dishes : everyday;
}

/**
 * Finds the dish whose whole name is a set of words.
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @returns {object[]} The dish, or a few when a nickname means several.
 */
function calledExactly(forms, index) {
  if (forms.length === 0) {
    return [];
  }
  const nickname = index.nicknames.get(index.nicknameKey(new Set(forms)));
  if (nickname) {
    return nickname;
  }
  const size = new Set(forms).size;
  return index.dishes.filter((dish) => dish.words.size === size && hasAll(forms, dish.words));
}

/**
 * Finds the one dish a set of words can mean, by its whole name or by being the only
 * dish with those words in its name.
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @returns {object[]} The dish. Empty when the words fit none, or more than one.
 */
function namedOutright(forms, index) {
  const exact = calledExactly(forms, index);
  if (exact.length > 0 || forms.length === 0) {
    return exact;
  }
  const containing = withoutTrays(
    index.dishes.filter((dish) => hasAll(forms, dish.words)),
    forms
  );
  const isTrayOnly = containing.every((dish) => dish.isCatering) && !isTrayAsked(forms);
  return containing.length === 1 && !isTrayOnly ? containing : [];
}

/**
 * Runs a search with all the words, then again without the ones that only say how a dish
 * is served, so "a nice hot coffee" still finds Coffee. When some dish has every word in
 * its name, none is dropped: "iced tea" is not every tea.
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @param {Function} search Takes forms and returns dishes.
 * @returns {object[]} The first result that found something.
 */
function withFewerWords(forms, index, search) {
  const found = search(forms);
  const fewer = forms.filter((form) => !index.serving.has(form));
  const isDone =
    found.length > 0 ||
    fewer.length === 0 ||
    fewer.length === forms.length ||
    index.dishes.some((dish) => hasAll(forms, dish.words));
  return isDone ? found : search(fewer);
}

/**
 * Finds two or more dishes joined by words such as "and" and "or".
 *
 * "Apple or pecan pie" means two pies, so each half is also tried with the last word of
 * the question added.
 *
 * @param {Array<{word: string, form: string, isFood: boolean}>} tokens The question.
 * @param {object} index From createMenuIndex.
 * @returns {Array<{name: string, items: object[], quantity: number}>} The dishes, or an
 *   empty array when either half is not clearly one.
 */
function joinedDishes(tokens, index) {
  const halves = [[]];
  for (const token of tokens) {
    if (JOINERS.has(token.word)) {
      halves.push([]);
    } else {
      halves[halves.length - 1].push(token);
    }
  }
  const parts = halves
    .map((half) => ({
      forms: half.filter((token) => token.isFood).map((token) => token.form),
      quantity: quantityIn(half),
    }))
    .filter((part) => part.forms.length > 0);
  if (parts.length < 2) {
    return [];
  }
  const lastForm = parts[parts.length - 1].forms.at(-1);
  const found = parts.map(({ forms, quantity }) => {
    const search = (tried) => namedOutright(tried, index);
    const shared = forms.includes(lastForm) ? [] : calledExactly([...forms, lastForm], index);
    const dishes = shared.length > 0 ? shared : withFewerWords(forms, index, search);
    return dishes.length > MAX_PER_HALF ? [] : dishes.map((dish) => ({ ...dish, quantity }));
  });
  return found.some((dishes) => dishes.length === 0) ? [] : found.flat();
}

/** Small numbers people write out. */
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];

/** Most of one dish worth adding up. A bigger number is a price, a ZIP, or a party. */
const MAX_QUANTITY = 50;

/**
 * Reads how many of a dish are wanted.
 *
 * @param {Array<{word: string}>} tokens The words around the dish.
 * @returns {number} The number, or 1 when none is given.
 */
export function quantityIn(tokens) {
  for (const { word } of tokens) {
    const written = NUMBER_WORDS.indexOf(word);
    const number = written > 1 ? written : Number(word);
    if (Number.isInteger(number) && number > 0 && number <= MAX_QUANTITY) {
      return number;
    }
  }
  return 1;
}

/**
 * Finds a dish whose whole name is in the question among words that are not food, such
 * as "a cheeseburger for my grandma".
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @returns {object[]} The dish with the longest name, or an empty array.
 */
function dishAmongOthers(forms, index) {
  const known = forms.filter((form) => index.forms.has(form));
  return known.length === forms.length
    ? []
    : withFewerWords(known, index, (tried) => namedOutright(tried, index));
}

/**
 * Finds the kinds of food a question names, and the words left over once they are out.
 *
 * @param {string} text The question's words joined by spaces.
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @returns {{groups: object[], rest: string[]}} The groups and the other food words.
 */
function groupsIn(text, forms, index) {
  const used = new Set();
  const groups = index.groups.filter((group) => {
    const phrase = group.words.find((word) =>
      word.includes(' ') ? ` ${text} `.includes(` ${word} `) : forms.includes(baseForm(word))
    );
    phrase?.split(' ').forEach((word) => used.add(baseForm(word)));
    return phrase !== undefined;
  });
  return { groups, rest: forms.filter((form) => !used.has(form)) };
}

/**
 * Lists every dish with all of the words. Those with the words in their name come first,
 * shortest name first, so "steak" starts with Chopped Steak and not Ham Steak & Eggs.
 * Words typed side by side are looked for side by side first, so "grilled cheese" is not
 * every grilled dish with cheese on it.
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object[]} dishes Where to look.
 * @returns {object[]} The dishes.
 */
function mentioning(forms, dishes) {
  const inName = dishes
    .filter((dish) => hasAll(forms, dish.words))
    .sort((a, b) => a.words.size - b.words.size);
  const inText = dishes.filter((dish) => !inName.includes(dish) && hasAll(forms, dish.text));
  const all = [...inName, ...inText];
  const together = all.filter((dish) => dish.phrase.includes(` ${forms.join(' ')} `));
  return together.length > 0 ? together : all;
}

/**
 * Lists the dishes that share the most words with a question that matched nothing.
 *
 * @param {string[]} forms Food words as base forms.
 * @param {object} index From createMenuIndex.
 * @returns {object[]} The closest first, or an empty array.
 */
function closestDishes(forms, index) {
  const scoreOf = (dish) =>
    forms.reduce(
      (score, form) => score + (dish.words.has(form) ? 2 : 0) + (dish.text.has(form) ? 1 : 0),
      0
    );
  return index.dishes
    .filter((dish) => !dish.isCatering)
    .map((dish) => ({ dish, score: scoreOf(dish) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.dish);
}

/**
 * Writes the food words of a question as phrases, keeping words typed side by side
 * together: "key lime", or "bacon" and "cheese".
 *
 * @param {Array<{word: string, form: string}>} tokens The question's words in order.
 * @param {string[]} forms Which words to keep.
 * @returns {string[]} The phrases.
 */
function phrasesOf(tokens, forms) {
  const kept = tokens.map((token) => (forms.includes(token.form) ? token.word : '|'));
  return kept
    .join(' ')
    .split('|')
    .map((phrase) => phrase.trim())
    .filter(Boolean);
}

/**
 * Reads the food in a question.
 *
 * @param {Array<{word: string, form: string, isFood: boolean}>} tokens The question's
 *   words in order, each marked as food or not.
 * @param {object} index From createMenuIndex.
 * @returns {{kind: string, dishes: object[], group: object|null, words: string[]}} The
 *   kind is 'dish' for one or more dishes named, 'list' for part of the menu, 'closest'
 *   when nothing fits every word, 'unknown' when no word is on the menu, and 'none' when
 *   the question names no food. Group is the kind of food, and words the other food words.
 */
export function findFood(tokens, index) {
  const food = tokens.filter((token) => token.isFood);
  const forms = [...new Set(food.map((token) => token.form))];
  const text = tokens.map((token) => token.word).join(' ');
  const { groups, rest } = groupsIn(text, forms, index);
  const words = phrasesOf(tokens, rest);
  const group = groups[0] ?? null;
  const quantity = quantityIn(tokens);
  const result = (kind, dishes) => ({ kind, dishes, group, words });
  const asDish = (found) =>
    result(
      'dish',
      found.map((dish) => ({ ...dish, quantity }))
    );
  // A list of one is just that dish.
  const asList = (found) => (found.length === 1 ? asDish(found) : result('list', found));

  if (forms.length === 0 && groups.length === 0) {
    return result('none', []);
  }
  const isGroupAlone = groups.length > 0 && rest.length === 0;
  const isPlainGroup = isGroupAlone && forms.length <= 1;
  if (!isPlainGroup) {
    const exact = withFewerWords(forms, index, (tried) => calledExactly(tried, index));
    if (exact.length > 0) {
      return asDish(exact);
    }
    const joined = joinedDishes(tokens, index);
    if (joined.length > 0) {
      return result('dish', joined);
    }
    const named = withFewerWords(forms, index, (tried) => namedOutright(tried, index));
    if (named.length > 0) {
      return asDish(named);
    }
  }
  if (groups.length > 0) {
    const isIn = (one) => (dish) => dish.items.some((item) => one.memberIds.has(item.id));
    const inAll = index.dishes.filter((dish) => groups.every((one) => isIn(one)(dish)));
    const members = inAll.length > 0 ? inAll : index.dishes.filter(isIn(group));
    const found = withFewerWords(rest, index, (tried) =>
      withoutTrays(mentioning(tried, members), forms)
    );
    if (found.length > 0) {
      return asList(found);
    }
  }
  const mentioned = withFewerWords(forms, index, (tried) =>
    withoutTrays(mentioning(tried, index.dishes), tried)
  );
  if (mentioned.length > 0) {
    // "Dinner rolls" are not dinner, so the kind of food goes back to being plain words.
    return { ...asList(mentioned), group: null, words: phrasesOf(tokens, forms) };
  }
  const among = dishAmongOthers(forms, index);
  if (among.length > 0) {
    return asDish(among);
  }
  const closest = closestDishes(forms, index);
  const asked = food.map((token) => token.word);
  return { ...result(closest.length > 0 ? 'closest' : 'unknown', closest), words: asked };
}

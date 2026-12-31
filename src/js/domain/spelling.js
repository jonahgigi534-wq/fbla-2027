/**
 * Reads misspelled questions for the Pie Assistant.
 *
 * A word nobody knows is swapped for the closest word the assistant does know, so
 * a cheeseburger with two letters wrong is still a cheeseburger. Longer words are
 * allowed more mistakes than short ones, because a short word with two letters changed
 * is just another word. Words split apart or run together are put right too.
 */

/** Shortest word that is ever corrected. */
const SHORTEST_FIXED = 4;

/** Shortest half when one word is split into two, so "together" is not "to get her". */
const SHORTEST_HALF = 3;

/** How many mistakes a word of each length may have, longest first. */
const MISTAKES_ALLOWED = [
  { from: 11, mistakes: 3 },
  { from: 8, mistakes: 2 },
  { from: 5, mistakes: 1 },
];

/** Endings that take "es" in the plural, such as sandwiches and radishes. */
const ES_PLURAL = /(?:ch|sh|x|ss|zz|o)es$/;

/**
 * Reduces a word to one form for singular and plural, so "pies" and "pie" compare equal.
 * The result is only for comparing. It is not always a real word.
 *
 * @param {string} word A lowercase word.
 * @returns {string} The form to compare.
 */
export function baseForm(word) {
  if (word.length <= 3 || /(?:ss|us|is)$/.test(word)) {
    return word;
  }
  if (word === 'pies') {
    return 'pie';
  }
  if (/ies?$/.test(word)) {
    return word.replace(/ies?$/, 'y');
  }
  if (ES_PLURAL.test(word)) {
    return word.slice(0, -2);
  }
  return word.endsWith('s') ? word.slice(0, -1) : word;
}

/**
 * Splits text into lowercase words. Apostrophes close up, so "what's" is one word.
 *
 * @param {string} text Anything typed, or a menu name.
 * @returns {string[]} The words, in order.
 */
export function wordsOf(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/**
 * Counts the typing mistakes between two words: letters added, missed, or changed, and
 * neighbors swapped.
 *
 * @param {string} first One word.
 * @param {string} second The other.
 * @returns {number} How many mistakes apart they are.
 */
export function mistakesBetween(first, second) {
  let twoBack = [];
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let row = 1; row <= first.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= second.length; column += 1) {
      const isSame = first[row - 1] === second[column - 1];
      const isSwap =
        row > 1 &&
        column > 1 &&
        first[row - 1] === second[column - 2] &&
        first[row - 2] === second[column - 1];
      const best = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + (isSame ? 0 : 1)
      );
      current.push(isSwap ? Math.min(best, twoBack[column - 2] + 1) : best);
    }
    twoBack = previous;
    previous = current;
  }
  return previous[second.length];
}

/**
 * How many mistakes one word may have and still be read as another.
 *
 * Four letter words only allow a missed letter or a swap, since changing one letter of a
 * short word usually makes a different real word: joke and coke.
 *
 * @param {string} typed The word typed.
 * @param {string} known The word it might be.
 * @returns {number} The most mistakes allowed, or 0.
 */
function allowedMistakes(typed, known) {
  if (typed.length === SHORTEST_FIXED) {
    const isSwapped = [...typed].sort().join('') === [...known].sort().join('');
    return known.length === typed.length + 1 || isSwapped ? 1 : 0;
  }
  return MISTAKES_ALLOWED.find((step) => typed.length >= step.from)?.mistakes ?? 0;
}

/**
 * Finds the known word closest to one that is not known. The same first letter breaks a
 * tie, then a word from the menu.
 *
 * @param {string} typed The word typed.
 * @param {Map<string, boolean>} known Every known word, and whether it is on the menu.
 * @returns {string} The closest known word, or the word as typed when none is close.
 */
function closestWord(typed, known) {
  let best = null;
  for (const [word, isOnMenu] of known) {
    const allowed = word.length < SHORTEST_FIXED ? 0 : allowedMistakes(typed, word);
    if (allowed === 0 || Math.abs(word.length - typed.length) > allowed) {
      continue;
    }
    // The singular is tried too, so an s on the end is not counted as a mistake.
    const mistakes = Math.min(
      mistakesBetween(typed, word),
      mistakesBetween(baseForm(typed), baseForm(word))
    );
    const isSameStart = word[0] === typed[0];
    if (mistakes > allowed || (mistakes > 1 && !isSameStart)) {
      continue;
    }
    // "Sprit" is Sprite with its end missing before it is split with a wrong letter.
    const isUnfinished = word.startsWith(typed);
    const cost =
      mistakes + (isSameStart ? 0 : 0.5) + (isOnMenu ? 0 : 0.25) - (isUnfinished ? 0.3 : 0);
    if (best === null || cost < best.cost) {
      best = { word, cost };
    }
  }
  return best ? best.word : typed;
}

/**
 * Splits a word that is really two menu words run together, such as "milkshake".
 *
 * @param {string} typed The word typed.
 * @param {Function} isMenuWord Whether a word is on the menu.
 * @returns {string[]|null} The two words, or null when it does not split.
 */
function splitWord(typed, isMenuWord) {
  for (let at = SHORTEST_HALF; at <= typed.length - SHORTEST_HALF; at += 1) {
    const halves = [typed.slice(0, at), typed.slice(at)];
    if (halves.every(isMenuWord)) {
      return halves;
    }
  }
  return null;
}

/**
 * Builds the function that corrects a question.
 *
 * @param {Iterable<string>} menuWords Every word on the menu.
 * @param {Iterable<string>} otherWords Every other word the assistant understands. These
 *   are never changed into food.
 * @returns {function(string): string[]} Takes a question and gives its words, corrected.
 */
export function createSpeller(menuWords, otherWords) {
  const known = new Map();
  for (const word of otherWords) {
    known.set(word, false);
  }
  for (const word of menuWords) {
    known.set(word, true);
  }
  const forms = new Set([...known.keys()].map(baseForm));
  const menuForms = new Set([...menuWords].map(baseForm));
  const isMenuWord = (word) => menuForms.has(baseForm(word));

  const fixWord = (word) => {
    if (/\d/.test(word) || word.length < SHORTEST_FIXED || forms.has(baseForm(word))) {
      return [word];
    }
    return splitWord(word, isMenuWord) ?? [closestWord(word, known)];
  };

  return (question) => {
    const joined = [];
    for (const word of wordsOf(question).flatMap(fixWord)) {
      const previous = joined[joined.length - 1];
      if (previous && word.length >= SHORTEST_HALF && isMenuWord(previous + word)) {
        joined[joined.length - 1] = previous + word;
      } else {
        joined.push(word);
      }
    }
    return joined;
  };
}

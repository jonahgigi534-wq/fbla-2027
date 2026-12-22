/**
 * Small helpers for words: counts in sentences, and spotting typos.
 */

/** Shortest word worth checking for typos. Below this, edits are just other words. */
export const MIN_FUZZY_LENGTH = 5;

/**
 * Writes a count with its noun, singular for one and plural for any other number.
 *
 * @param {number} count How many.
 * @param {string} singular The words for one, such as 'item'.
 * @param {string} [plural] The words for any other number. Defaults to singular plus s.
 * @returns {string} For example '1 item' or '3 items'.
 */
export function countOf(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Reports whether two words are within one typo of each other.
 *
 * One typo is a letter added, missed, or changed, or two neighbors swapped.
 *
 * @param {string} first One word.
 * @param {string} second The other.
 * @returns {boolean} True when they differ by at most one typo.
 */
export function isWithinOneEdit(first, second) {
  if (first === second) {
    return true;
  }
  const [shorter, longer] = first.length <= second.length ? [first, second] : [second, first];
  if (longer.length - shorter.length > 1) {
    return false;
  }

  let at = 0;
  while (at < shorter.length && shorter[at] === longer[at]) {
    at += 1;
  }
  // Everything after the first difference has to line up once the typo is stepped over.
  if (shorter.length !== longer.length) {
    return shorter.slice(at) === longer.slice(at + 1);
  }
  const isSwap = shorter[at] === longer[at + 1] && shorter[at + 1] === longer[at];
  return (
    shorter.slice(at + 1) === longer.slice(at + 1) ||
    (isSwap && shorter.slice(at + 2) === longer.slice(at + 2))
  );
}

/**
 * Writing numbers into sentences.
 */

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

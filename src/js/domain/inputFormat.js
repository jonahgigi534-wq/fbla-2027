/**
 * Formatting typed into the checkout's phone and card fields as it is typed, so
 * 7135283816 shows as (713) 528-3816 and a card number falls into groups of four.
 *
 * Only digits are kept from whatever was typed or pasted, and the separators are put
 * back in their places. A separator is never left hanging at the end, so Backspace
 * always deletes a digit rather than bumping into a space the formatter puts straight
 * back.
 *
 * The validators in validation.js strip the formatting again, so they accept either.
 */

/** Digits in a US number after any country code. */
const PHONE_DIGITS = 10;

/** The longest card number there is. */
const CARD_MAX_DIGITS = 19;

/** American Express numbers are 15 digits, grouped 4, 6, 5 as printed on the card. */
const AMEX = { prefixes: ['34', '37'], length: 15, groups: [4, 6, 5] };

/** Every other card is grouped in fours. */
const CARD_GROUP = 4;

/**
 * Keeps only the digits of some text.
 *
 * @param {string} text Whatever was typed.
 * @returns {string} The digits, in order.
 */
function digitsOf(text) {
  return String(text).replace(/\D/g, '');
}

/**
 * Formats a US phone number, as far as it has been typed.
 *
 * Area codes never start with 1, so a leading 1 is the country code and is shown as
 * +1 in front.
 *
 * @param {string} text Whatever is in the field.
 * @returns {string} For example "(713) 528-38" partway through, or "(713) 528-3816".
 */
export function formatPhone(text) {
  const all = digitsOf(text);
  const hasCountryCode = all.startsWith('1');
  const digits = (hasCountryCode ? all.slice(1) : all).slice(0, PHONE_DIGITS);
  const prefix = hasCountryCode ? '+1 ' : '';
  if (digits === '') {
    return hasCountryCode ? '+1' : '';
  }
  const area = digits.slice(0, 3);
  const exchange = digits.slice(3, 6);
  const line = digits.slice(6);
  if (exchange === '') {
    return `${prefix}(${area}`;
  }
  return `${prefix}(${area}) ${exchange}${line ? `-${line}` : ''}`;
}

/**
 * Splits digits into groups of the given sizes, with any left over in groups of four.
 *
 * @param {string} digits The digits.
 * @param {number[]} sizes The size of each group, in order.
 * @returns {string} The groups joined by spaces.
 */
function group(digits, sizes) {
  const groups = [];
  let start = 0;
  for (let index = 0; start < digits.length; index += 1) {
    const size = sizes[index] ?? CARD_GROUP;
    groups.push(digits.slice(start, start + size));
    start += size;
  }
  return groups.join(' ');
}

/**
 * Formats a card number, as far as it has been typed.
 *
 * @param {string} text Whatever is in the field.
 * @returns {string} For example "4111 1111 1111 1111", or "3782 822463 10005" for
 *   American Express.
 */
export function formatCardNumber(text) {
  const all = digitsOf(text);
  const isAmex = AMEX.prefixes.some((prefix) => all.startsWith(prefix));
  const digits = all.slice(0, isAmex ? AMEX.length : CARD_MAX_DIGITS);
  return group(digits, isAmex ? AMEX.groups : []);
}

/**
 * Counts the digits in some text.
 *
 * @param {string} text Any text.
 * @returns {number} How many digits it has.
 */
export function countDigits(text) {
  return digitsOf(text).length;
}

/**
 * Removes the last digit before the caret. Backspace pressed just after a separator
 * deletes only the separator, which formatting would put straight back, so the field
 * does this instead and the key does what the customer meant.
 *
 * @param {string} text The field's text after the separator was deleted.
 * @param {number} caret Where the caret is in that text.
 * @returns {{text: string, caret: number}} The text without that digit, and the caret.
 */
export function deleteDigitBefore(text, caret) {
  const before = text.slice(0, caret).replace(/\d(?=\D*$)/, '');
  return { text: before + text.slice(caret), caret: before.length };
}

/**
 * Works out where the caret belongs after formatting, so typing or deleting in the
 * middle of a number does not throw it to the end.
 *
 * It counts the digits before the caret in the text as typed, then finds the spot in
 * the formatted text with the same number of digits before it.
 *
 * @param {string} typed The field's text before formatting.
 * @param {number} caret Where the caret was in that text.
 * @param {string} formatted The field's text after formatting.
 * @returns {number} Where the caret goes in the formatted text.
 */
export function caretAfterFormat(typed, caret, formatted) {
  const digitsBefore = digitsOf(typed.slice(0, caret)).length;
  if (digitsBefore === 0) {
    const firstDigit = formatted.search(/\d/);
    return firstDigit === -1 ? formatted.length : firstDigit;
  }
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) {
      seen += 1;
      if (seen === digitsBefore) {
        return index + 1;
      }
    }
  }
  return formatted.length;
}

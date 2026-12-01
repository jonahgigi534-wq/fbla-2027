/**
 * Tests for the formatting the checkout puts on phone and card numbers as they are
 * typed.
 *
 * Every formatted value is also run back through the validator, since a formatter
 * that produced something the validator then refused would block checkout.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  caretAfterFormat,
  deleteDigitBefore,
  formatCardNumber,
  formatPhone,
} from '../src/js/domain/inputFormat.js';
import { validateCardNumber, validatePhone } from '../src/js/domain/validation.js';

test('a phone number takes its shape digit by digit', () => {
  const typed = '7135283816';
  const steps = [...typed].map((_, index) => formatPhone(typed.slice(0, index + 1)));
  assert.deepEqual(steps, [
    '(7',
    '(71',
    '(713',
    '(713) 5',
    '(713) 52',
    '(713) 528',
    '(713) 528-3',
    '(713) 528-38',
    '(713) 528-381',
    '(713) 528-3816',
  ]);
});

test('a phone number pasted in any shape comes out the same', () => {
  for (const pasted of ['713-528-3816', '713.528.3816', ' (713)5283816 ', '7135283816']) {
    assert.equal(formatPhone(pasted), '(713) 528-3816', pasted);
  }
});

test('a leading 1 is shown as the country code', () => {
  assert.equal(formatPhone('17135283816'), '+1 (713) 528-3816');
  assert.equal(formatPhone('1'), '+1');
});

test('a phone number stops at ten digits and drops letters', () => {
  assert.equal(formatPhone('713528381699'), '(713) 528-3816');
  assert.equal(formatPhone('abc'), '');
});

test('a card number falls into groups of four, with no space left at the end', () => {
  assert.equal(formatCardNumber('4111'), '4111');
  assert.equal(formatCardNumber('41111'), '4111 1');
  assert.equal(formatCardNumber('4111111111111111'), '4111 1111 1111 1111');
  assert.equal(formatCardNumber('4111-1111 1111x1111'), '4111 1111 1111 1111');
});

test('an American Express number is grouped 4, 6, 5 and stops at 15 digits', () => {
  assert.equal(formatCardNumber('3782822463100059'), '3782 822463 10005');
});

test('a card number stops at 19 digits', () => {
  assert.equal(formatCardNumber('1'.repeat(25)).replace(/\s/g, '').length, 19);
});

test('formatted numbers still pass the validators', () => {
  assert.equal(validatePhone(formatPhone('7135283816')).valid, true);
  assert.equal(validatePhone(formatPhone('17135283816')).valid, true);
  assert.equal(validateCardNumber(formatCardNumber('4111111111111111')).valid, true);
  assert.equal(validateCardNumber(formatCardNumber('378282246310005')).valid, true);
});

test('the caret stays beside the digit it was after', () => {
  // The fourth digit typed at the end jumps past the ") " that formatting adds.
  assert.equal(caretAfterFormat('(7135', 5, '(713) 5'), 7);
  // A digit typed in the middle keeps the caret just after it.
  assert.equal(caretAfterFormat('(7139) 528-381', 5, '(713) 952-81'), 7);
  assert.equal(caretAfterFormat('', 0, ''), 0);
});

test('Backspace just after a separator removes the digit before it', () => {
  // "(713) 528-|3816" with the dash deleted.
  assert.deepEqual(deleteDigitBefore('(713) 5283816', 9), { text: '(713) 523816', caret: 8 });
});

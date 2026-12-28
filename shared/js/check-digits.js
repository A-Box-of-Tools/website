/**
 * The arithmetic that tells an account number from a run of digits.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/check-digits.js and
 * the build copies it to <tool>/src/shared/check-digits.js for the tools that
 * ask for it with `js_parts = ["check-digits", ...]`. It imports nothing.
 *
 * Some numbers carry their own proof: the last digit, or the two after a
 * country code, are worked out from the rest. That is worth more than any
 * pattern, because the things that merely look like a card number - a
 * timestamp, an order reference, a tracking code - fail it nine times in ten.
 * The PDF redactor wrote the first two for itself; the tools that look for
 * private things in text need the same answer, so there is one copy.
 */

/** The check digit every payment card carries, which is what separates a card
 *  number from sixteen digits that are not one. */
export function luhn(digits) {
  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let double = false;
  for (let at = digits.length - 1; at >= 0; at -= 1) {
    let value = digits.charCodeAt(at) - 48;
    if (value < 0 || value > 9) return false;
    if (double) {
      value *= 2;
      if (value > 9) value -= 9;
    }
    sum += value;
    double = !double;
  }
  return sum % 10 === 0;
}

/** An IBAN's checksum: move the country code to the end, spell the letters as
 *  numbers, and the whole thing modulo 97 has to be 1. */
export function mod97(account) {
  if (account.length < 15 || account.length > 34) return false;
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(account)) return false;

  const moved = account.slice(4) + account.slice(0, 4);
  let remainder = 0;
  for (const character of moved) {
    const value = /\d/.test(character)
      ? character
      : String(character.charCodeAt(0) - 55);
    for (const digit of value) {
      remainder = (remainder * 10 + Number(digit)) % 97;
    }
  }
  return remainder === 1;
}

const CN_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const CN_CHECKS = '10X98765432';

/** The eighteenth character of a mainland Chinese identity number (GB 11643),
 *  with the birth date in the middle asked to be a date at all. */
export function chinaId(number) {
  if (!/^\d{17}[\dXx]$/.test(number)) return false;
  const month = Number(number.slice(10, 12));
  const day = Number(number.slice(12, 14));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const sum = CN_WEIGHTS.reduce((total, weight, at) => total + weight * Number(number[at]), 0);
  return CN_CHECKS[sum % 11] === number[17].toUpperCase();
}

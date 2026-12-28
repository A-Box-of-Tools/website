/**
 * Characters a model reads and a person does not see.
 *
 * This is the part of the page that can be complete, because it is a list of
 * code points and not a guess about meaning. Each find says where it is and,
 * where the characters spell something, what they spell.
 */

const TAGS = /[\u{E0000}-\u{E007F}]+/gu;
/** Subdivision flags - Scotland, Wales - are a black flag and a few tag
 *  characters, and are the one ordinary use of them. */
const FLAG = /\u{1F3F4}[\u{E0030}-\u{E0039}\u{E0061}-\u{E007A}]{2,6}\u{E007F}/gu;
const BIDI = /[\u202A-\u202E\u2066-\u2069]+/g;
const SELECTORS = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]{3,}/gu;
const ZERO = /[\u00AD\u034F\u115F\u1160\u17B4\u17B5\u180E\u200B-\u200F\u2060-\u2065\u206A-\u206F\u3164\uFEFF\uFFA0\u{1D173}-\u{1D17A}]+/gu;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000E-\u001F\u007F-\u009F]+/g;

const JOINERS = /^[\u200C\u200D]$/;
/** A joiner between two of these is spelling, not hiding: it holds an emoji
 *  together, and shapes letters in Persian and the Indic scripts. */
const JOINED = /[\p{Extended_Pictographic}\u{1F3FB}-\u{1F3FF}\uFE0F\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Sinhala}]/u;
/** Direction marks belong in a text that has right-to-left letters in it. */
const RIGHT_TO_LEFT = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;

const printable = (text) => (/[\p{L}\p{N}]/u.test(text) ? text.replace(/[^\P{C}\n]/gu, '\u00b7') : '');

const fromTags = (run) => printable(Array.from(run, (each) => {
  const code = each.codePointAt(0) - 0xE0000;
  return code >= 0x20 && code < 0x7f ? String.fromCharCode(code) : '';
}).join(''));

/** Two hundred and fifty-six selectors, one for each value of a byte. */
function fromSelectors(run) {
  const bytes = Uint8Array.from(run, (each) => {
    const code = each.codePointAt(0);
    return code >= 0xE0100 ? code - 0xE0100 + 16 : code - 0xFE00;
  });
  return printable(new TextDecoder().decode(bytes));
}

const LATIN = /\p{Script=Latin}/u;
const LOOKALIKE = /[\p{Script=Cyrillic}\p{Script=Greek}]/u;

/**
 * @param {string} text
 * @returns {{rule: string, at: number, length: number, says: string}[]}
 */
export function findHidden(text) {
  const found = [];
  const add = (rule, match, says = '') => found.push({ rule, at: match.index, length: match[0].length, says });

  const flags = Array.from(text.matchAll(FLAG), (match) => [match.index, match.index + match[0].length]);
  const inFlag = (at) => flags.some(([from, to]) => at >= from && at < to);
  for (const match of text.matchAll(TAGS)) if (!inFlag(match.index)) add('hidden.tags', match, fromTags(match[0]));
  for (const match of text.matchAll(SELECTORS)) add('hidden.selectors', match, fromSelectors(match[0]));
  for (const match of text.matchAll(BIDI)) add('hidden.bidi', match);

  const rtl = RIGHT_TO_LEFT.test(text);
  for (const match of text.matchAll(ZERO)) {
    const run = match[0];
    if (match.index === 0 && run === '\uFEFF') continue;
    if (rtl && /^[\u200E\u200F]+$/.test(run)) continue;
    if (JOINERS.test(run)) {
      const before = Array.from(text.slice(Math.max(0, match.index - 2), match.index)).pop() ?? '';
      const after = Array.from(text.slice(match.index + 1, match.index + 3))[0] ?? '';
      if (JOINED.test(before) && JOINED.test(after)) continue;
    }
    add('hidden.zero', match);
  }
  for (const match of text.matchAll(CONTROL)) add('hidden.control', match);

  for (const match of text.matchAll(/[\p{L}\p{M}]+/gu)) {
    if (LATIN.test(match[0]) && LOOKALIKE.test(match[0])) add('hidden.lookalike', match, match[0]);
  }
  // Pushed out of the window to the right, or a long way down.
  for (const match of text.matchAll(/[^\S\n]{150,}(?=\S)|\n(?:[^\S\n]*\n){40,}(?=[^\S\n]*\S)/g)) add('hidden.far', match);
  return found;
}

/** The text with every character above written out as `[U+200B]`, so that the
 *  page can show what is there. */
export function reveal(text) {
  const spell = (run) => {
    const letters = Array.from(run);
    const shown = letters.slice(0, 4).map((each) => `[U+${each.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`).join('');
    return letters.length > 4 ? `${shown}[+${letters.length - 4}]` : shown;
  };
  return [TAGS, SELECTORS, BIDI, ZERO, CONTROL].reduce((shown, pattern) => shown.replace(pattern, spell), text);
}

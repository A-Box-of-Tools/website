import test from 'node:test';
import assert from 'node:assert/strict';

import { findChanges, wordOps } from '../../tools/compare-files/src/compare-words.js';
import { alignRows, findBoxes, placeRows } from '../../tools/compare-files/src/compare-pixels.js';
import { pageWords, placer } from '../../tools/compare-files/src/words.js';
import { exampleFiles } from '../../tools/compare-files/src/example.js';
import { readPdf } from '../../tools/compare-files/src/read-pdf.js';

const w = (text) => text.split(' ');
const said = (a, b) => findChanges(w(a), w(b)).map(({ kind, a: x, b: y }) => [kind, w(a).slice(...x).join(' '), w(b).slice(...y).join(' ')]);

test('edits are named for what happened', () => {
  assert.deepEqual(said('pay within 30 days of the invoice', 'pay within 14 days of the invoice'), [['changed', '30', '14']]);
  assert.deepEqual(said('a b c d', 'a b c d e'), [['added', '', 'e']]);
  assert.deepEqual(said('a b c d', 'a c d'), [['removed', 'b', '']]);
  assert.deepEqual(said('a b c d', 'a b c d'), []);
});

test('a rewritten sentence is one change, and two far edits are two', () => {
  assert.equal(said('The tenant shall give notice of three months in writing to the owner', 'The tenant may leave after telling a month of advance by mail to the owner').length, 1);
  assert.equal(said('one x two three four five six seven y eight', 'one p two three four five six seven q eight').length, 2);
});

test('a paragraph put elsewhere has moved', () => {
  const passage = 'alpha beta gamma delta epsilon zeta';
  const rest = 'one two three four five six seven eight nine';
  assert.deepEqual(said(`${passage} ${rest}`, `${rest} ${passage}`), [['moved', passage, passage]]);
  assert.deepEqual(said(`old ${passage} ${rest}`, `${rest} ${passage} new`),
    [['removed', 'old', ''], ['moved', passage, passage], ['added', '', 'new']]);
});

test('quotes and hyphens that a new export swapped are not edits', () => {
  assert.deepEqual(said('the owner\u2019s \u201cflat\u201d', 'the owner\'s "flat"'), []);
});

test('the edits rebuild both sides, for a long text with thousands of them', () => {
  let seed = 7;
  const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const a = Array.from({ length: 60000 }, () => `w${random(4000)}`);
  const b = [];
  a.forEach((word) => { const roll = random(20); if (roll === 0) return; b.push(roll === 1 ? `new${random(99)}` : word); });
  const ops = wordOps(a, b);
  const left = [];
  const right = [];
  let kept = 0;
  for (const op of ops) {
    if (op.type !== 'insert') left.push(...a.slice(op.aStart, op.aStart + op.count));
    if (op.type !== 'delete') right.push(...b.slice(op.bStart, op.bStart + op.count));
    if (op.type === 'equal') { kept += op.count; assert.equal(a[op.aStart], b[op.bStart]); }
  }
  assert.deepEqual(left, a);
  assert.deepEqual(right, b);
  assert.ok(kept > 50000, `kept ${kept}`);
});

/** A picture whose rows are given as colours. */
function picture(width, colours) {
  const data = new Uint8ClampedArray(width * colours.length * 4);
  colours.forEach((colour, y) => {
    for (let x = 0; x < width; x += 1) data.set([colour, (x * 7) % 256, 0, 255], (y * width + x) * 4);
  });
  return { data, width, height: colours.length };
}
const ramp = (n) => Array.from({ length: n }, (_, y) => y);

test('a mark on a picture is found where it is', () => {
  const a = picture(100, ramp(100));
  const b = picture(100, ramp(100));
  for (let y = 40; y < 50; y += 1) for (let x = 20; x < 35; x += 1) b.data[(y * 100 + x) * 4 + 2] = 200;
  const found = findBoxes(a, b, 16);
  assert.equal(found.changed, 150);
  assert.deepEqual(found.boxes, [{ x: 16, y: 40, width: 24, height: 16, changed: 150 }]);
  assert.equal(findBoxes(a, b, 210).boxes.length, 0);
});

test('a different size is a difference, and clear pixels have no colour', () => {
  assert.deepEqual(findBoxes(picture(16, ramp(16)), picture(16, ramp(24)), 16).boxes, [{ x: 0, y: 16, width: 16, height: 8, changed: 128 }]);
  const a = { data: Uint8ClampedArray.from([255, 0, 0, 0]), width: 1, height: 1 };
  const b = { data: Uint8ClampedArray.from([0, 0, 255, 0]), width: 1, height: 1 };
  assert.equal(findBoxes(a, b, 0).changed, 0);
});

test('rows pushed down by a banner are lined up again', () => {
  const a = picture(40, ramp(100));
  const b = picture(40, [...ramp(20), ...Array(16).fill(250), ...ramp(100).slice(20)]);
  const rows = alignRows(a, b);
  assert.equal(rows.a.length, 116);
  const found = findBoxes(placeRows(a, rows.a), placeRows(b, rows.b), 16);
  assert.equal(found.changed, 16 * 40);
  assert.equal(alignRows(a, picture(40, ramp(100))), null);
  assert.equal(alignRows(a, picture(41, ramp(100))), null);
  assert.equal(alignRows(a, picture(40, ramp(100).map((c) => 255 - c))), null);
});

test('a turned page is measured as it is seen', () => {
  const box = { x: 0, y: 0, width: 600, height: 800 };
  assert.deepEqual(placer(box, 0).at(0, 800), [0, 0]);
  assert.deepEqual(placer(box, 90).at(0, 0), [0, 0]);
  assert.deepEqual([placer(box, 90).width, placer(box, 90).height], [800, 600]);
  assert.deepEqual(placer(box, 180).at(600, 0), [0, 0]);
  assert.deepEqual(placer(box, 270).at(600, 800), [0, 0]);
});

test('Chinese is split by character', () => {
  const glyph = (text, x) => ({ text, height: 10, origin: { x, y: 0 }, trm: [10, 0, 0, 10, x, 0], advanceWidth: 1000, ascent: 800, descent: -200 });
  const page = { box: { x: 0, y: 0, width: 100, height: 100 }, images: [], glyphs: [...'租金ab c'].map((text, at) => glyph(text, at * 10)) };
  assert.deepEqual(pageWords(page).words.map((word) => word.text), ['租', '金', 'ab', 'c']);
});

test('the example differs in the ways it was written to', async () => {
  const [before, after] = await exampleFiles();
  const a = await readPdf(before);
  const b = await readPdf(after);
  const words = (doc) => doc.pages.flatMap((page) => page.words.map((word) => word.text));
  const found = findChanges(words(a), words(b));
  assert.deepEqual([...new Set(found.map((change) => change.kind))].sort(), ['added', 'changed', 'moved', 'removed']);
  assert.ok(found.length >= 4 && found.length <= 8, String(found.length));
});

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  clean, hitsFor, labeller, readLabels, restore, scan, writeLabels,
} from '../../tools/redact-for-ai/src/labels.js';

const run = (text, { kept = [], terms = [], spare = [] } = {}) => {
  const rows = scan(text, [...terms.map((value) => ({ kind: 'term', value })), ...kept]);
  const labels = labeller(kept, text);
  for (const hit of hitsFor(text, rows)) labels.for(hit.kind, hit.value);
  return { rows, labels, ...clean(text, rows.filter((row) => !spare.includes(row.value)), labels) };
};
const joined = (answer, entries) => restore(answer, entries).pieces.map((piece) => piece.text).join('');

test('a value has one label everywhere, and the answer gets it back', () => {
  const { text, labels } = run('Dear Harold Finch, call +44 7700 900461.\nHarold Finch knows.');
  assert.equal(text, 'Dear [NAME_1], call [PHONE_1].\n[NAME_1] knows.');
  assert.equal(joined('Ask [NAME_1] on [PHONE_1].', labels.list()), 'Ask Harold Finch on +44 7700 900461.');
});

test('Chinese names and numbers make the round trip', () => {
  const source = '联系人：张伟，手机13800138000。张伟说合同已经签了。';
  const { text, labels } = run(source);
  assert.equal(text, '联系人：[NAME_1]，手机[PHONE_1]。[NAME_1]说合同已经签了。');
  assert.equal(joined(text, labels.list()), source);
});

test('a second message keeps the labels the first one handed out', () => {
  const first = run('Mail ann@example.com');
  const second = run('bob@example.com wrote to ann@example.com', { kept: first.labels.list() });
  assert.equal(second.text, '[EMAIL_2] wrote to [EMAIL_1]');
});

test('a name known from before is found where no pattern would find it', () => {
  const kept = run('Dear Harold Finch, hello').labels.list();
  assert.equal(run('so Harold Finch refused', { kept }).text, 'so [NAME_1] refused');
});

test('a label already in the text is never given to something else', () => {
  assert.equal(run('[EMAIL_1] and ann@example.com').text, '[EMAIL_1] and [EMAIL_2]');
});

test('an unticked value stays, and the others keep their numbers', () => {
  assert.equal(run('ann@example.com, bob@example.com', { spare: ['ann@example.com'] }).text,
    'ann@example.com, [EMAIL_2]');
});

test('a value that survives its own replacement is reported', () => {
  const { left } = run('NAME is a word', { terms: ['NAME', 'PRIVATE'] });
  assert.deepEqual(left, []);
  assert.deepEqual(run('PRIVATE matters', { terms: ['PRIVATE'] }).left, ['PRIVATE']);
});

const entries = [
  { label: 'NAME_1', kind: 'name', value: 'Ann Lee' },
  { label: 'PRIVATE_KEY_2', kind: 'key', value: 'KEY' },
];

test('a label is recognised however a model bends it', () => {
  for (const bent of ['[NAME_1]', '[name_1]', '\\[NAME\\_1\\]', '【NAME_1】', '［NAME_1］', '[Name 1]', '[ NAME_1 ]', 'NAME_1', 'NAME\\_1']) {
    assert.equal(joined(`to ${bent}, now`, entries), 'to Ann Lee, now', bent);
  }
  assert.equal(joined('[PRIVATE_KEY_2]', entries), 'KEY');
  assert.equal(joined("**[NAME_1]**'s", entries), "**Ann Lee**'s");
});

test('ordinary words and other numbers are left alone', () => {
  for (const words of ['name 1', 'NAME_12', 'MY_NAME_1', 'NAME_1a', 'see [1] and [Figure 2]', 'a[0]']) {
    assert.deepEqual([joined(words, entries), restore(words, entries).restored], [words, 0], words);
  }
});

test('a label nobody handed out is named', () => {
  assert.deepEqual(restore('[NAME_1] met [NAME_7] and [EMAIL_3]', entries).unknown, ['[NAME_7]', '[EMAIL_3]']);
});

test('a restored value is not searched for labels in its turn', () => {
  assert.equal(joined('[NAME_1]', [{ label: 'NAME_1', kind: 'name', value: '[NAME_2]' },
    { label: 'NAME_2', kind: 'name', value: 'wrong' }]), '[NAME_2]');
});

test('saved labels come back, and a clash or another file is refused', () => {
  assert.deepEqual(readLabels(writeLabels(entries), []), entries);
  assert.deepEqual(readLabels(writeLabels(entries), entries), entries);
  assert.throws(() => readLabels(writeLabels(entries), [{ label: 'NAME_1', kind: 'name', value: 'Bob' }]), /labels\.clash/);
  for (const bad of ['', '{}', '[]', '{"format":"abox.tools labels","labels":[{"label":"<b>","kind":"name","value":"x"}]}',
    '{"format":"abox.tools labels","labels":[{"label":"EMAIL_1","kind":"name","value":"x"}]}']) {
    assert.throws(() => readLabels(bad, []), /labels\.format/);
  }
});

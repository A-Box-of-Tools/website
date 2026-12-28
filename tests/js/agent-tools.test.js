import test from 'node:test';
import assert from 'node:assert/strict';

import { offerToAgents, wrongArgument } from '../../shared/js/agent-tools.js';
import { formatForAgent } from '../../tools/json-formatter/src/agent.js';
import { compareForAgent } from '../../tools/text-diff/src/agent.js';
import { hashForAgent } from '../../tools/hash-checksum/src/agent.js';
import { qrForAgent } from '../../tools/qr-barcode/src/agent.js';

// phrase() looks a word up in the page, and hands back the key without one.
globalThis.document ??= { querySelector: () => null };

const schema = {
  properties: {
    text: { type: 'string', minLength: 1, maxLength: 5 },
    kind: { type: 'string', enum: ['a', 'b'] },
    size: { type: 'integer', minimum: 1, maximum: 8 },
    on: { type: 'boolean' },
  },
  required: ['text'],
};
const tool = { name: 'shout', ...schema, run: ({ text }) => ({ text: text.toUpperCase() }) };
const taker = () => { const taken = []; return { taken, registerTool: (...given) => { taken.push(given); return Promise.resolve(); } }; };

test('an argument that does not fit is named', () => {
  assert.equal(wrongArgument({ text: 'abc', kind: 'a', size: 8, on: false }, schema), null);
  for (const [input, wrong] of [[null, 'input'], [[], 'input'], [{}, 'text'], [{ text: 1 }, 'text'],
    [{ text: '' }, 'text'], [{ text: 'abcdef' }, 'text'], [{ text: 'a', kind: 'c' }, 'kind'], [{ text: 'a', size: 9 }, 'size'],
    [{ text: 'a', size: 1.5 }, 'size'], [{ text: 'a', size: '1' }, 'size'], [{ text: 'a', other: 1 }, 'other'],
    [{ text: 'a', toString: 'x' }, 'toString']]) assert.equal(wrongArgument(input, schema), wrong);
});

test('a browser without the API is the normal case', () => {
  assert.equal(offerToAgents(tool, {}), false);
  assert.equal(offerToAgents(tool, { document: {}, navigator: {} }), false);
});

test('each name for the API is given the shape it takes, once', async () => {
  const [newest, trial, older] = [taker(), taker(), taker()];
  assert.equal(offerToAgents(tool, { toolManager: newest, document: { modelContext: trial }, navigator: { modelContext: older } }), true);
  assert.deepEqual([newest.taken.length, trial.taken.length, older.taken.length], [1, 0, 0]);
  const [now] = newest.taken[0];
  assert.equal(now.naturalLanguageProperties.inputSchema.additionalProperties, false);
  assert.equal(now.naturalLanguageProperties.annotations.effectHint, 'none');

  offerToAgents(tool, { document: { modelContext: trial }, navigator: { modelContext: older } });
  const [then] = trial.taken[0];
  assert.equal(older.taken.length, 0);
  assert.deepEqual([then.name, then.title, then.description], ['shout', 'agent.title', 'agent.description']);
  assert.deepEqual(then.annotations, { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true });
  assert.deepEqual(await then.execute({ text: 'abc' }), { ok: true, text: 'ABC' });
  assert.deepEqual(await then.execute({ text: 5 }), { ok: false, code: 'invalid_arguments', argument: 'text' });
});

test('a refusal does not reach the page', async () => {
  const throwing = { registerTool() { throw new Error('no'); } };
  const rejecting = { registerTool: () => Promise.reject(new Error('no')) };
  const older = taker();
  assert.equal(offerToAgents(tool, { document: { modelContext: throwing }, navigator: { modelContext: older } }), true);
  assert.equal(older.taken.length, 1);
  assert.equal(offerToAgents(tool, { document: { modelContext: rejecting } }), true);
  await new Promise((done) => setTimeout(done, 5));
});

test('an error in the work is an answer', async () => {
  const context = taker();
  offerToAgents({ ...tool, run() { throw new Error('broken'); }, explain: (error) => `said ${error.message}` }, { document: { modelContext: context } });
  assert.deepEqual(await context.taken[0][0].execute({ text: 'a' }), { ok: false, code: 'failed', message: 'said broken' });
});

test('json-formatter: lays out, minifies and converts', () => {
  assert.deepEqual(formatForAgent({ text: '{"b":1,"a":[2]}', sort_keys: true, minify: true }), { language: 'json', text: '{"a":[2],"b":1}\n' });
  const yaml = formatForAgent({ text: '{"b":1}', to: 'yaml' });
  assert.equal(yaml.language, 'yaml');
  assert.equal(yaml.text.trim(), 'b: 1');
  assert.equal(formatForAgent({ text: '{"b":1,"a":2}', to: 'yaml', sort_keys: true }).text, 'a: 2\nb: 1\n');
  assert.equal(JSON.parse(formatForAgent({ text: 'b: 1', from: 'yaml', to: 'json' }).text).b, 1);
  assert.throws(() => formatForAgent({ text: '<p>x</p>', from: 'html', to: 'json' }), /agent\.noconversion/);
  assert.throws(() => formatForAgent({ text: '{"b":' }));
});

test('text-diff, hash-checksum and qr-barcode', async () => {
  const { patch, ...counts } = compareForAgent({ original: 'a\nb\n', changed: 'a\nc\n' });
  assert.deepEqual(counts, { identical: false, lines_added: 1, lines_removed: 1 });
  assert.match(patch, /^-b$/m);
  assert.equal(compareForAgent({ original: 'A\n', changed: 'a\n', ignore_case: true }).lines_added, 0);
  assert.deepEqual(await hashForAgent({ text: 'abc' }), { algorithm: 'sha256', checksum: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' });
  assert.equal((await hashForAgent({ text: '', algorithm: 'md5' })).checksum, 'd41d8cd98f00b204e9800998ecf8427e');
  assert.match(qrForAgent({ text: 'https://abox.tools/' }).svg, /^<svg .*<\/svg>$/s);
});

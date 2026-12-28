/** A session read as a conversation, and a copy of the file without the secrets. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { readSession } from '../../tools/ai-session-viewer/src/session.js';
import {
  findPrivate, idOf, leftBehind, redactFile, redactLine, redactor, REMOVED,
} from '../../tools/ai-session-viewer/src/redact.js';
import { safeMarkdown, toHtml, toMarkdown } from '../../tools/ai-session-viewer/src/write.js';
import { makeExample } from '../../tools/ai-session-viewer/src/example.js';

const jsonl = (...records) => records.map((record) => JSON.stringify(record)).join('\n');
const term = (value) => ({ id: idOf('term', value), kind: 'term', value, contextual: false });

test('the example reads as Claude Code and nothing ticked survives in the copy', async () => {
  const session = await readSession(await makeExample().text());
  assert.equal(session.format, 'claude');
  assert.deepEqual([...new Set(session.entries.map((entry) => entry.kind))], ['text', 'thinking', 'call', 'result']);
  const rows = await findPrivate(session.lines);
  const kinds = new Set(rows.map((row) => row.kind));
  for (const kind of ['token', 'password', 'email', 'phone', 'name', 'user']) assert.ok(kinds.has(kind), kind);
  const output = await redactFile(session.lines, redactor(rows));
  assert.deepEqual(leftBehind(output, rows), []);
  for (const row of rows) assert.ok(!output.includes(row.value) || row.contextual, row.value);
  const again = await readSession(output);
  assert.equal(again.entries.length, session.entries.length);
});

test('a second copy outside the message is cleaned too', async () => {
  const session = await readSession(jsonl({
    type: 'user', uuid: '1', message: { role: 'user', content: 'hi' }, toolUseResult: { stdout: 'PASSWORD=t4ble-Lamp-92' },
  }));
  const rows = await findPrivate(session.lines);
  const output = await redactFile(session.lines, redactor(rows));
  assert.equal(JSON.parse(output).toolUseResult.stdout, 'PASSWORD=[PASSWORD_1]');
});

test('both Codex layouts are read, and the terminal copy is not shown twice', async () => {
  const wrapped = await readSession(jsonl(
    { timestamp: '2026-01-01T00:00:00Z', type: 'session_meta', payload: { id: 'x', cwd: '/home/ann/p' } },
    { type: 'event_msg', payload: { type: 'user_message', message: 'hello' } },
    { type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'hello' }] } },
    { type: 'response_item', payload: { type: 'function_call', name: 'shell', call_id: 'c', arguments: '{"command":["ls","-l"]}' } },
    { type: 'response_item', payload: { type: 'function_call_output', call_id: 'c', output: '{"output":"a.txt","metadata":{}}' } },
  ));
  assert.equal(wrapped.format, 'codex');
  assert.deepEqual(wrapped.entries.map((entry) => [entry.kind, entry.text, entry.label]), [
    ['text', 'hello', undefined], ['call', 'ls -l', 'shell'], ['result', 'a.txt', 'shell'],
  ]);
  const bare = await readSession(jsonl({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'yes' }] }));
  assert.equal(bare.entries[0].text, 'yes');
});

test('a file that is not a session is refused by name', async () => {
  await assert.rejects(readSession('just some words'), /read\.not-session/);
  await assert.rejects(readSession('{"a":1}'), /read\.no-messages/);
});

test('a line cut short is kept, searched, and counted', async () => {
  const text = `${jsonl({ type: 'user', uuid: '1', message: { role: 'user', content: 'x' } })}\n{"type":"user","message":"ann@example.com`;
  const session = await readSession(text);
  assert.equal(session.broken, 1);
  const rows = await findPrivate(session.lines);
  assert.match(await redactFile(session.lines, redactor(rows)), /"\[EMAIL_1\]\n$/);
});

test('a line with nothing in it comes out byte for byte', () => {
  const raw = '{ "id":12345678901234567890, "a":"\\u00e9", "n":1.0 }';
  assert.equal(redactLine({ raw, json: true }, redactor([term('nothing')])), raw);
});

test('a term inside JSON inside JSON is found, however it was escaped', () => {
  const raw = JSON.stringify({ arguments: '{"who":"\\u5f20\\u4f1f","note":"张伟"}' });
  const out = redactLine({ raw, json: true }, redactor([term('张伟')]));
  assert.deepEqual(JSON.parse(JSON.parse(out).arguments), { who: '[PRIVATE_1]', note: '[PRIVATE_1]' });
});

test('the words of the format are not taken for the visitor\'s, and what stays is reported', () => {
  const raw = '{"type":"user","message":{"role":"user","content":"the user said"}}';
  const chosen = [term('user')];
  const out = redactLine({ raw, json: true }, redactor(chosen));
  assert.equal(out, '{"type":"user","message":{"role":"user","content":"the [PRIVATE_1] said"}}');
  assert.deepEqual(leftBehind(out, chosen), ['user']);
});

test('pictures and sealed blocks go unless they are asked for', () => {
  const picture = 'iVBORw0KGgo'.repeat(60);
  const raw = JSON.stringify({ source: { data: picture }, signature: 'abc', url: `see data:image/png;base64,${picture}` });
  const out = JSON.parse(redactLine({ raw, json: true }, redactor([])));
  assert.deepEqual(out, { source: { data: REMOVED }, signature: REMOVED, url: `see ${REMOVED}` });
  assert.equal(redactLine({ raw, json: true }, redactor([]), { unseal: false }), raw);
});

test('Markdown cannot load a picture, open a tag or swallow the next message', () => {
  assert.equal(safeMarkdown('![x](https://e.example/?q=1) <img src=x>'), '!\\[x](https://e.example/?q=1) &lt;img src=x>');
  assert.equal(safeMarkdown('use `<div>` here'), 'use `<div>` here');
  assert.match(safeMarkdown('```js\nnever closed'), /^````text\n```js\nnever closed\n````$/);
  const out = toMarkdown([{ heading: 'Tool', kind: 'result', text: '```\n# not a heading\n```' }], { title: 'T', picture: 'P' });
  assert.match(out, /````text\n```\n# not a heading\n```\n````/);
});

test('the web page escapes everything and may load nothing', () => {
  const out = toHtml([{ heading: '<b>', kind: 'text', text: '<script>alert(1)</script>' }], { title: 'T"', picture: 'P', lang: 'en' });
  assert.ok(!out.includes('<script'));
  assert.ok(!out.includes('<b>'));
  assert.match(out, /default-src 'none'/);
});

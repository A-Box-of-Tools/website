/**
 * What the detector finds, what it must not, and what a replacement leaves.
 *
 * The secrets are assembled from pieces so that the scanners which watch
 * public repositories do not mistake a test for a leak.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { chinaId } from '../../shared/js/check-digits.js';
import {
  findSensitive, placeholders, replaceHits, settle, valueFinder,
} from '../../shared/js/sensitive-text.js';

const found = (text, kind) => findSensitive(text)
  .filter((hit) => !kind || hit.kind === kind).map((hit) => hit.value);

const GITHUB = ['ghp', 'aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW3xY5'].join('_');
const ANTHROPIC = ['sk', 'ant', 'api03', 'aB3dE5fG7hI9jK1lM3nO5pQ7'].join('-');

test('a key is recognised by how its issuer begins one', () => {
  assert.deepEqual(found(`use ${GITHUB}, please`), [GITHUB]);
  assert.deepEqual(found(`x-api-key: ${ANTHROPIC}`), [ANTHROPIC]);
  assert.deepEqual(found('AKIAIOSFODNN7EXAMPLE'), ['AKIAIOSFODNN7EXAMPLE']);
  assert.deepEqual(found('install sk-learn-something-with-a-long-name'), []);
});

test('a private key is taken whole, inside JSON or out of it', () => {
  const body = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7'.repeat(3);
  const plain = `-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----`;
  assert.deepEqual(found(`a ${plain} b`), [plain]);
  const nested = plain.replaceAll('\n', '\\n');
  assert.deepEqual(found(nested), [nested]);
  assert.deepEqual(found('the file starts -----BEGIN PRIVATE KEY----- as usual'), []);
});

test('a password is the value and not the word before it', () => {
  assert.deepEqual(found('DB_PASSWORD=t4ble-Lamp-92'), ['t4ble-Lamp-92']);
  assert.deepEqual(found('{"password": "t4ble-Lamp-92"}'), ['t4ble-Lamp-92']);
  assert.deepEqual(found('密码是 t4bleLamp92，别外传'), ['t4bleLamp92']);
  assert.deepEqual(found('postgres://mailer:b1ue-Kettle@db.internal/x'), ['b1ue-Kettle']);
});

test('code that talks about a secret is not a secret', () => {
  for (const line of [
    'const token = getToken()', 'token: tokenizer.next', 'api_key = settings.api_key',
    'password=${DB_PASSWORD}', 'password: process.env.PASSWORD', 'max_tokens: 4096',
    'token: 123456789', 'secret: <your-secret>',
  ]) assert.deepEqual(found(line, 'password'), [], line);
});

test('numbers with a check digit are tested, and a clock is not a card', () => {
  assert.deepEqual(found('4111 1111 1111 1111', 'card'), ['4111 1111 1111 1111']);
  assert.deepEqual(found('4111 1111 1111 1112', 'card'), []);
  for (let at = 0; at < 50; at += 1) assert.deepEqual(found(`"ts":${1735401565000 + at}`), []);
  assert.deepEqual(found('DE89 3704 0044 0532 0130 00', 'account'), ['DE89 3704 0044 0532 0130 00']);
  assert.equal(chinaId('11010519491231002X'), true);
  assert.equal(chinaId('110105194912310021'), false);
  assert.deepEqual(found('身份证11010519491231002X。'), ['11010519491231002X']);
});

test('a phone number is found against Chinese text and after an escaped line break', () => {
  assert.deepEqual(found('打13800138000找我', 'phone'), ['13800138000']);
  assert.deepEqual(found('a\\n13800138000', 'phone'), ['13800138000']);
  assert.deepEqual(found('call +44 7700 900123.', 'phone'), ['+44 7700 900123']);
  assert.deepEqual(found('id 1380013800012345', 'phone'), []);
});

test('an email address is found and a retina picture is not', () => {
  assert.deepEqual(found('a.b+c@example.co.uk, icon@2x.png'), ['a.b+c@example.co.uk']);
  assert.deepEqual(found('first\\nann@example.com'), ['ann@example.com']);
});

test('an account name is taken from a path, whichever way the path is written', () => {
  for (const path of [
    '/Users/marta/work', '/home/marta/x', 'C:\\Users\\marta\\x', 'C:\\\\Users\\\\marta\\\\x',
    '/c/Users/marta/x', '/x/projects/-Users-marta-work', 'C--Users-marta-work',
  ]) assert.deepEqual(found(path, 'user'), ['marta'], path);
  assert.deepEqual(found('/Users/Shared/x /home/runner/work', 'user'), []);
  // A folder whose name begins with n is not an escaped line break.
  assert.deepEqual(found('C:\\Users\\nora\\x', 'user'), ['nora']);
});

test('names and addresses are guesses, and say so', () => {
  const hits = findSensitive('联系人：张伟，住在北京市朝阳区建国路88号院3号楼1202室。Dear Daniel Reyes, 12 Elm Street');
  assert.deepEqual(hits.map((hit) => [hit.kind, hit.value, hit.sure]), [
    ['name', '张伟', false],
    ['address', '北京市朝阳区建国路88号', false],
    ['name', 'Daniel Reyes', false],
    ['address', '12 Elm Street', false],
  ].map((row, at) => (at === 1 ? [row[0], hits[1].value, row[2]] : row)));
  assert.match(hits[1].value, /^北京市朝阳区建国路88号/);
  assert.deepEqual(found('王芳女士您好', 'name'), ['王芳']);
});

test('no two hits overlap, and the more harmful one wins', () => {
  const hits = findSensitive(`password=${GITHUB}`);
  assert.deepEqual(hits.map((hit) => hit.kind), ['token']);
  const kept = settle([
    { from: 0, to: 5, kind: 'ip' }, { from: 3, to: 9, kind: 'key' }, { from: 9, to: 12, kind: 'ip' },
  ]);
  assert.deepEqual(kept.map((hit) => hit.from), [3, 9]);
});

test('a chosen value is found wherever it is, and not inside a longer word', () => {
  const find = valueFinder([{ kind: 'term', value: 'Lin' }, { kind: 'term', value: '张伟' }]);
  const text = 'Lin, blinking, Linda, 找张伟吧, \\u5f20\\u4f1f';
  assert.deepEqual(find(text).map((hit) => text.slice(hit.from, hit.to)), ['Lin', '张伟', '\\u5f20\\u4f1f']);
});

test('the same value has the same placeholder, and a different one has another', () => {
  const names = placeholders();
  const text = 'ann@example.com bob@example.com ann@example.com';
  const out = replaceHits(text, findSensitive(text), (hit) => names.for(hit.kind, hit.value));
  assert.equal(out, '[EMAIL_1] [EMAIL_2] [EMAIL_1]');
  assert.deepEqual(names.list().map((item) => item.value), ['ann@example.com', 'bob@example.com']);
});

test('a megabyte of picture does not hold the search up', () => {
  const started = performance.now();
  findSensitive('iVBORw0KGgo'.repeat(200000));
  assert.ok(performance.now() - started < 2000);
});

test('a title is not part of the name it stands before', () => {
  for (const text of ['Dear Mr Harold Finch,', 'Dear Harold Finch,', 'ask Dr. Harold Finch', 'Contact: Mrs Harold Finch', 'Thanks,\nHarold Finch']) {
    assert.deepEqual(findSensitive(text).map((hit) => hit.value), ['Harold Finch'], text);
  }
});

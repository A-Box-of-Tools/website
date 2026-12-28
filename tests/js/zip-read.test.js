import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';

import { makeZip } from '../../shared/js/zip.js';
import { isZip, readZip } from '../../shared/js/zip-read.js';

const bytes = (text) => new TextEncoder().encode(text);
const packed = async (files) => new Uint8Array(await makeZip(files).arrayBuffer());
const text = async (entry) => new TextDecoder().decode(await entry.read());

/** One entry, with the size its directory claims chosen by the test. */
function single(name, data, { claims = data.length, flags = 0x800, method = 8 } = {}) {
  const body = method === 8 ? deflateRawSync(data) : Buffer.from(data);
  const title = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(title.length, 26);
  const entry = Buffer.alloc(46);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(flags, 8);
  entry.writeUInt16LE(method, 10);
  entry.writeUInt32LE(body.length, 20);
  entry.writeUInt32LE(claims, 24);
  entry.writeUInt16LE(title.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + title.length + body.length, 16);
  return new Uint8Array(Buffer.concat([local, title, body, entry, title, end]));
}

test('what zip.js writes is read back', async () => {
  const archive = await packed([{ name: 'a/one.txt', data: bytes('one') }, { name: '说明.md', data: bytes('two') }]);
  assert.ok(isZip(archive));
  const entries = readZip(archive);
  assert.deepEqual(entries.map((entry) => [entry.name, entry.size]), [['a/one.txt', 3], ['说明.md', 3]]);
  assert.equal(await text(entries[1]), 'two');
});

test('a deflated entry is expanded', async () => {
  const [entry] = readZip(single('x.txt', bytes('abc '.repeat(5000))));
  assert.equal(await text(entry), 'abc '.repeat(5000));
});

test('an entry that expands past its stated size is refused', async () => {
  const [entry] = readZip(single('x.txt', bytes('a'.repeat(100000)), { claims: 10 }));
  await assert.rejects(entry.read(), /zip\.bad/);
});

test('limits, locks and other methods have their own answers', async () => {
  assert.throws(() => readZip(single('x', bytes('abc'), { claims: 2 ** 31 })), /zip\.big/);
  await assert.rejects(readZip(single('x', bytes('abc'), { flags: 1 }))[0].read(), /zip\.locked/);
  await assert.rejects(readZip(single('x', bytes('abc'), { method: 12 }))[0].read(), /zip\.method/);
  assert.throws(() => readZip(bytes('this is not an archive at all, only text')), /zip\.bad/);
  assert.equal(isZip(bytes('PK')), false);
});

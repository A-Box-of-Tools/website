import test from 'node:test';
import assert from 'node:assert/strict';
import { roomCodes, controlFrame } from '../../shared/js/peer-room.js';
import { createFileTransfers, cleanName, CHUNK } from '../../shared/js/peer-files.js';

test('an invitation code is read from a link or by itself, and only for its own tool', () => {
  const codes = roomCodes('scan');
  assert.match(codes.make(), codes.pattern);
  assert.equal(codes.parse(' https://abox.tools/scan-to-computer/#SCAN-ABCDEFGHIJKLMNOP '), 'scan-abcdefghijklmnop');
  assert.equal(codes.parse('scan-abcdefghijklmnop'), 'scan-abcdefghijklmnop');
  for (const bad of ['', null, 'scan-short', 'chat-abcdefghijklmnop', 'https://', 'scan-abcdefghijklmno1']) assert.equal(codes.parse(bad), null);
  assert.equal(codes.link('https://abox.tools/scan-to-computer/?old=1#old', 'scan-abcdefghijklmnop'),
    'https://abox.tools/scan-to-computer/#scan-abcdefghijklmnop');
  assert.throws(() => codes.link('https://abox.tools/', 'chat-abcdefghijklmnop'), /code.invalid/);
});

test('a control frame of another protocol, type or shape is refused', () => {
  const frame = (value) => controlFrame(JSON.stringify({ protocol: 'scan-v1', ...value }), 'scan-v1');
  assert.equal(frame({ type: 'request', note: 'Phone' }).note, 'Phone');
  assert.deepEqual(frame({ type: 'app', data: { t: 'x' } }).data, { t: 'x' });
  assert.equal(frame({ type: 'request', note: '', proof: 'A'.repeat(43) }).proof.length, 43);
  for (const bad of [{ type: 'request', note: '', proof: 'short' }, { type: 'approved', proof: 'A'.repeat(43) }, { type: 'request' }, { type: 'request', note: 'x'.repeat(81) }, { type: 'nonsense' },
    { type: 'app', data: null }, { type: 'app', data: [] }, { type: 'app', data: 'text' },
    { type: 'app', data: {}, token: 'x' }, { type: 'app', data: {}, protocol: 'other-v1' }]) assert.equal(frame(bad), null);
  assert.equal(controlFrame('{', 'scan-v1'), null);
  assert.equal(controlFrame('x'.repeat(65537), 'scan-v1'), null);
});

// Two links joined back to back. Delivery is asynchronous and ordered, as a
// data channel's is.
class Lane extends EventTarget {
  constructor(label) { super(); Object.assign(this, { label, readyState: 'open', bufferedAmount: 0, peer: null }); }
  send(data) { setImmediate(() => this.peer.dispatchEvent(new MessageEvent('message', { data }))); }
  close() {
    if (this.readyState === 'closed') return;
    this.readyState = 'closed';
    setImmediate(() => { this.dispatchEvent(new Event('close')); this.peer.close(); });
  }
}
function pair(receiver = {}) {
  const ends = [];
  const said = [];
  const link = (other) => ({
    send(data) { said.push(data.t); setImmediate(() => ends[other].receive(data)); return true; },
    lane(label) {
      const here = new Lane(label), there = new Lane(label);
      here.peer = there; there.peer = here;
      ends[other].lane(there);
      return here;
    },
  });
  ends.push(createFileTransfers({ link: link(1) }), createFileTransfers({ link: link(0), ...receiver }));
  return { from: ends[0], to: ends[1], said };
}

test('a file arrives whole, under a name with no path in it', async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(CHUNK / 2 + 7));
  let got;
  const { from } = pair({ onFile: (meta, blob) => { got = { meta, blob }; } });
  await from.send(new Blob([bytes], { type: 'image/jpeg' }), { name: '../../page 1.jpg', info: { page: 1 } }).done;
  assert.equal(got.meta.name, 'page 1.jpg');
  assert.deepEqual(got.meta.info, { page: 1 });
  assert.equal(got.blob.type, 'image/jpeg');
  assert.deepEqual(new Uint8Array(await got.blob.arrayBuffer()), bytes);
});

test('an empty file still finishes', async () => {
  let size = null;
  const { from } = pair({ onFile: (meta, blob) => { size = blob.size; } });
  await from.send(new Blob([]), { name: 'empty.txt' }).done;
  assert.equal(size, 0);
});

test('a file too large or not wanted is refused before a lane is opened for it', async () => {
  for (const receiver of [{ maxSize: 3 }, { accept: () => false }]) {
    const { from, said } = pair(receiver);
    await assert.rejects(from.send(new Blob(['four']), { name: 'a' }).done, /file.refused/);
    assert.ok(!said.includes('file-take'));
  }
});

test('more bytes than were announced end the transfer', async () => {
  let broken = null, got = false;
  const to = createFileTransfers({ link: { send: () => true }, onBroken: (meta) => { broken = meta; }, onFile: () => { got = true; } });
  const id = '0123456789abcdef';
  to.receive({ t: 'file-offer', id, name: 'a', type: '', size: 2 });
  const lane = new Lane(`file:${id}`);
  lane.peer = new Lane(`file:${id}`); lane.peer.peer = lane;
  assert.equal(to.lane(lane), true);
  lane.dispatchEvent(new MessageEvent('message', { data: new ArrayBuffer(3) }));
  assert.equal(broken.id, id);
  assert.equal(got, false);
});

test('a name from another device cannot hide its ending or carry a path', () => {
  assert.equal(cleanName('C:\\secret\\a.pdf'), 'a.pdf');
  assert.equal(cleanName('photo\u202egpj.exe'), 'photogpj.exe');
  assert.equal(cleanName('...'), 'file');
  const long = cleanName(`${'x'.repeat(300)}.jpeg`);
  assert.equal(long.length, 160);
  assert.ok(long.endsWith('.jpeg'));
});

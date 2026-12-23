import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileList } from '../../tools/folder-sync/src/folder.js';
import { SyncSession } from '../../tools/folder-sync/src/session.js';

const file = (webkitRelativePath, size = 1) => ({ webkitRelativePath, name: webkitRelativePath.split('/').at(-1), size, lastModified: 5 });

test('a folder from the file input loses its own name from every path, not only the first', () => {
  const found = readFileList([file('Papers/a.txt'), file('Papers/b.txt', 2), file('Papers/deep/c.txt', 3), file('Papers/deep/Thumbs.db')]);
  assert.equal(found.name, 'Papers');
  assert.deepEqual([...found.entries.keys()], ['a.txt', 'b.txt', 'deep/c.txt']);
  assert.deepEqual(found.skipped, [{ path: 'deep/Thumbs.db', reason: 'system' }]);
  assert.equal(found.bytes, 6);
});

test('a folder inside one of the same name keeps the inner one', () => {
  const found = readFileList([file('Papers/Papers/a.txt'), file('Papers/b.txt')]);
  assert.deepEqual([...found.entries.keys()], ['Papers/a.txt', 'b.txt']);
});

// The browser may report the far page going as an error before it reports the close.
for (const [admitted, last] of [[true, 'host.lost'], [false, 'host.waiting']]) {
  test(`a channel error ${admitted ? 'after' : 'before'} approval leaves the host at ${last}`, () => {
    const states = [];
    const session = new SyncSession({ onState: (key) => states.push(key) });
    session.role = 'host';
    const channel = Object.assign(new EventTarget(), { readyState: 'connecting', close() {}, send() {} });
    const entry = { id: 'v:1', pc: { close() {} }, revision: session.revision, timers: new Map(), approved: admitted, admitted };
    session.peers.set(entry.id, entry);
    session.channel(entry, channel);
    channel.dispatchEvent(new Event('error'));
    channel.dispatchEvent(new Event('close'));
    assert.equal(states.at(-1), last);
    assert.equal(session.peers.size, 0);
  });
}

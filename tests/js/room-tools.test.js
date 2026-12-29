/** The parts of the tools on peer-room.js that need neither a page nor a peer. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { median, latency, throughput, verdict } from '../../tools/device-speed-test/src/measure.js';
import { createList, readScan, cell, toCsv } from '../../tools/barcode-to-computer/src/list.js';
import { createLog, readEntry, linkRuns, KEEP } from '../../tools/wifi-chat/src/log.js';
import { clockOffset, positionAt, correction, readState } from '../../tools/synced-playback/src/sync.js';
import { createBoard, readStroke } from '../../tools/shared-whiteboard/src/board.js';
import { createTrigger, difference } from '../../tools/camera-monitor/src/watch.js';
import { splitNotes } from '../../tools/presentation-remote/src/deck.js';

const id = (n) => n.toString(16).padStart(16, '0');

test('speed: a lost packet counts as loss and never as delay', () => {
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([]), null);
  assert.deepEqual(latency([4, 6, null, 8]), { median: 6, jitter: 2, loss: 0.25 });
  assert.deepEqual(latency([null, null]), { median: null, jitter: null, loss: 1 });
});

test('speed: the first part of a transfer is left out of the rate', () => {
  const samples = [{ at: 0, bytes: 0 }, { at: 1500, bytes: 100 }, { at: 2500, bytes: 1000100 }];
  assert.equal(throughput(samples), 8e6);
  assert.equal(throughput([{ at: 0, bytes: 0 }]), 0);
  assert.equal(throughput([{ at: 0, bytes: 0 }, { at: 1000, bytes: 125000 }]), 1e6);
});

test('speed: loss and a full queue are said before a fast rate is praised', () => {
  const good = { down: 3e8, up: 3e8, idle: 4, busy: 20, loss: 0 };
  assert.equal(verdict(good), 'verdict.fast');
  assert.equal(verdict({ ...good, loss: 0.05 }), 'verdict.loss');
  assert.equal(verdict({ ...good, busy: 400 }), 'verdict.queue');
  assert.equal(verdict(good, 1000), 'verdict.plan-slow');
  assert.equal(verdict({ ...good, idle: null, busy: null, loss: null }, 200), 'verdict.plan-ok');
});

test('barcode: the same scan sent twice is one item, and repeats follow the choice', () => {
  const scan = (n, text = '4006381333931') => ({ id: id(n), text, format: 'ean13' });
  const list = createList();
  assert.equal(list.add(scan(1)).what, 'new');
  assert.equal(list.add(scan(1)).what, 'heard');
  assert.equal(list.add(scan(2)).what, 'counted');
  assert.equal(list.add(scan(3), { repeats: 'ignore' }).what, 'ignored');
  assert.equal(list.add(scan(4), { repeats: 'row' }).what, 'new');
  assert.equal(list.rows.length, 2);
  assert.equal(list.items, 3);
  assert.equal(readScan({ id: id(1), text: 'x', format: 'constructor' }), null);
  assert.equal(readScan({ id: id(1), text: '', format: 'qr' }), null);
});

test('barcode: a spreadsheet neither runs a code nor rounds it', () => {
  assert.equal(cell('=1+1'), "'=1+1");
  assert.equal(cell('0012', true), '"=""0012"""');
  assert.equal(cell('a,"b"'), '"a,""b"""');
  const csv = toCsv([{ text: '-1', count: 2, format: 'qr', at: 0, from: '@me' }], ['Code', 'Count', 'Kind', 'Time', 'From']);
  assert.equal(csv, "Code,Count,Kind,Time,From\r\n'-1,2,qr,1970-01-01T00:00:00.000Z,'@me\r\n");
});

test('chat: the host orders and signs entries, and keeps a bounded number', () => {
  const log = createLog();
  log.accept(readEntry({ id: id(1), text: 'hello', from: 'Somebody else', n: 99 }), 'Phone', 5);
  assert.deepEqual(log.get(id(1)), { id: id(1), from: 'Phone', at: 5, n: 1, text: 'hello' });
  assert.equal(log.accept(readEntry({ id: id(1), text: 'again' }), 'Phone'), null);
  for (let n = 2; n < KEEP + 10; n += 1) log.accept({ id: id(n), text: 'x' }, 'A');
  assert.equal(log.size, KEEP);
  assert.equal(readEntry({ id: id(1), text: '   ' }), null);
  assert.equal(readEntry({ id: id(1), file: { name: 'a', size: -1 } }), null);
});

test('chat: only web addresses become links', () => {
  assert.deepEqual(linkRuns('see https://abox.tools/a. ok'),
    [{ text: 'see ' }, { text: 'https://abox.tools/a', href: 'https://abox.tools/a' }, { text: '. ok' }]);
  assert.ok(linkRuns('javascript:alert(1)').every((run) => !run.href));
});

test('playback: the quickest answer sets the clock and small gaps are closed by speed', () => {
  assert.deepEqual(clockOffset([{ sent: 0, heard: 100, host: 1080 }, { sent: 200, heard: 210, host: 1205 }]), { trip: 10, offset: 1000 });
  assert.equal(clockOffset([]), null);
  const state = readState({ playing: true, position: 2, at: 1000, loop: true });
  assert.equal(positionAt(state, 4000, 4), 1);
  assert.equal(positionAt(state, 500, 4), 2);
  assert.equal(positionAt({ ...state, loop: false }, 9000, 4), 4);
  assert.deepEqual(correction(0.005), { jump: false, rate: 1 });
  assert.ok(correction(0.1).rate < 1 && correction(-0.1).rate > 1);
  assert.equal(correction(-2).jump, true);
  assert.equal(readState({ playing: true, position: -1, at: 0 }), null);
});

test('whiteboard: strokes settle into the order of the host', () => {
  const stroke = (n) => readStroke({ id: id(n), tool: 'pen', colour: '#111827', width: 6, points: [0, 0, 10, 10] });
  const board = createBoard();
  const mine = stroke(1), theirs = stroke(2);
  board.add(mine);
  assert.equal(board.add({ ...theirs, n: 1 }), false);
  assert.deepEqual(board.strokes.map((entry) => entry.id), [id(2), id(1)]);
  board.place(id(1), 2);
  assert.deepEqual(board.strokes.map((entry) => entry.n), [1, 2]);
  for (const bad of [{ width: 1000 }, { colour: 'red' }, { points: [1] }, { points: [NaN, 0] }, { points: [99999, 0] }]) {
    assert.equal(readStroke({ id: id(1), tool: 'pen', colour: '#111827', width: 6, points: [0, 0], ...bad }), null);
  }
});

test('monitor: a lamp is not movement, and one event is one alert', () => {
  const before = new Uint8Array(100).fill(50), lamp = new Uint8Array(100).fill(120);
  assert.equal(difference(before, lamp), 0);
  const cat = before.slice(); cat.fill(200, 0, 5);
  assert.equal(difference(before, cat), 0.05);
  const trigger = createTrigger({ high: 1, hold: 2, rest: 2 });
  assert.deepEqual([1, 1, 1, 0.8, 1, 0, 0, 1, 1].map((value) => trigger.feed(value)),
    [false, true, false, false, false, false, false, false, true]);
});

test('presentation: notes are parted by lines of dashes', () => {
  assert.deepEqual(splitNotes('\ufeffone\r\n---\r\ntwo - not a break\n-----\n'), ['one', 'two - not a break', '']);
});

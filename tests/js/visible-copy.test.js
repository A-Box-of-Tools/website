/**
 * What a copy of an edited video keeps, and what it leaves out.
 *
 * The promise the reader's refusal exists for is that footage somebody cut out
 * never comes back. visible-copy.js is the one place allowed past that refusal,
 * so these pin its choices: which frames and packets are inside an edit list,
 * where each of them lands, and which lists are still turned away. The codecs
 * themselves need a browser; everything decided before one is asked is here.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { demux, UnsupportedTimeline } from '../../shared/js/mp4-reader.js';
import {
  copyableRun, makeVisibleCopy, planVisibleCopy, shownPackets, shownPictures,
} from '../../shared/js/visible-copy.js';
import { AVCC, asFile, audioEntry, box, editList, plainFile, visualEntry } from './mp4-fixtures.js';

/** Ten pictures a tenth of a second long, keyframes at 0 and 0.5 s. */
const VIDEO = {
  id: 1, handler: 'vide', entry: visualEntry('avc1', { config: box('avcC', AVCC) }),
  timescale: 1000, duration: 1000, width: 640, height: 360,
  sizes: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], deltas: [[10, 100]], keyframes: [1, 6],
};
/** Ten packets of a tenth of a second, on their own clock. */
const SOUND = {
  id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000,
  duration: 48000, sizes: [20, 21, 22, 23, 24, 25, 26, 27, 28, 29], deltas: [[10, 4800]],
};

const built = (video, sound) => plainFile({ tracks: [
  { ...VIDEO, ...(video && { editBoxes: editList(video) }) },
  { ...SOUND, ...(sound && { editBoxes: editList(sound) }) },
] });
const edited = async (video, sound) => demux(asFile(built(video, sound).bytes), { timeline: 'edited' });
const named = (bytes, name) => new File([bytes], name);

const near = (got, want) => {
  assert.equal(got.length, want.length);
  got.forEach((value, i) => assert.ok(Math.abs(value - want[i]) < 1e-6, `${got} is not ${want}`));
};

test('a cut between keyframes shows only the frames from its mark, and cannot be copied', async () => {
  const { video } = await edited([{ duration: 700, mediaTime: 300 }]);
  const { frames, end } = shownPictures(video);
  assert.deepEqual(frames.map((frame) => frame.index), [3, 4, 5, 6, 7, 8, 9]);
  near(frames.map((frame) => frame.time), [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]);
  near([end], [0.7]);
  assert.equal(copyableRun(video, frames), null);
});

test('an edit that starts partway through a frame shows that frame from its start', async () => {
  const { video } = await edited([{ duration: 300, mediaTime: 350 }]);
  const { frames } = shownPictures(video);
  assert.deepEqual(frames.map((frame) => frame.index), [3, 4, 5, 6]);
  near(frames.map((frame) => frame.time), [0, 0.05, 0.15, 0.25]);
});

test('a length rounded up to the movie clock does not let the next frame in', async () => {
  const fine = { ...VIDEO, timescale: 30000, duration: 10010, deltas: [[10, 1001]] };
  // Three frames are 100.1 ms, which the movie clock can only call 101.
  const { bytes } = plainFile({ tracks: [{ ...fine, editBoxes: editList([{ duration: 101, mediaTime: 0 }]) }] });
  const { video } = await demux(asFile(bytes), { timeline: 'edited' });
  assert.deepEqual(shownPictures(video).frames.map((frame) => frame.index), [0, 1, 2]);
});

test('two pieces are joined, and a gap holds the picture', async () => {
  const { video } = await edited([
    { duration: 200, mediaTime: -1 }, { duration: 200, mediaTime: 100 }, { duration: 200, mediaTime: 700 },
  ]);
  const { frames, end } = shownPictures(video);
  assert.deepEqual(frames.map((frame) => frame.index), [1, 2, 7, 8]);
  // The first is brought back to zero, where a player would show nothing.
  near(frames.map((frame) => frame.time), [0, 0.3, 0.4, 0.5]);
  near([end], [0.6]);
  assert.equal(copyableRun(video, frames), null);
});

test('repeats, reordered pieces and altered speeds are still refused', async () => {
  for (const list of [
    [{ duration: 500, mediaTime: 0 }, { duration: 500, mediaTime: 0 }],
    [{ duration: 300, mediaTime: 600 }, { duration: 300, mediaTime: 100 }],
    [{ duration: 500, mediaTime: 0, rate: 0x00020000 }],
  ]) {
    await assert.rejects(() => edited(list), UnsupportedTimeline);
  }
});

test('a packet hidden in any part is left out whole, at both ends', async () => {
  const { audio } = await edited(null, [{ duration: 450, mediaTime: 12000 }]);
  const packets = shownPackets(audio, null);
  // The edit is 0.25 to 0.70 s. The packet at 0.2 is half hidden.
  assert.deepEqual(packets.map(({ sample }) => audio.samples.indexOf(sample)), [3, 4, 5, 6]);
  assert.deepEqual(packets.map(({ dts }) => dts), [0, 4800, 9600, 14400]);
});

test('sound that starts late is led in with silence, or refused where there is none', async () => {
  const { audio } = await edited(null, [{ duration: 300, mediaTime: -1 }, { duration: 1000, mediaTime: 0 }]);
  const silence = new Uint8Array(6);
  const packets = shownPackets(audio, silence);
  assert.deepEqual(packets.slice(0, 4).map(({ sample }) => sample === null), [true, true, true, false]);
  assert.equal(packets[3].dts, 14400);
  assert.equal(packets.length, 13);
  assert.equal(shownPackets(audio, null), null);
});

test('a cut on a keyframe is copied byte for byte, and the copy has no hidden part', async () => {
  const { bytes, layout } = built([{ duration: 500, mediaTime: 500 }], [{ duration: 490, mediaTime: 24480 }]);
  const file = named(bytes, 'holiday.mov');
  await assert.rejects(() => demux(file), UnsupportedTimeline);

  const plan = await planVisibleCopy(file);
  assert.deepEqual(plan.run, { first: 5, last: 9 });
  const copy = await makeVisibleCopy(file, plan);
  assert.equal(copy.name, 'holiday.mp4');

  // Read the ordinary, strict way: the copy is a file every tool takes.
  const { video, audio } = await demux(copy);
  assert.deepEqual(video.samples.map((sample) => sample.size), VIDEO.sizes.slice(5));
  assert.deepEqual(video.samples.map((sample) => sample.pts), [0, 100, 200, 300, 400]);
  assert.deepEqual(audio.samples.map((sample) => sample.size), SOUND.sizes.slice(6));
  const out = new Uint8Array(await copy.arrayBuffer());
  video.samples.forEach((sample, i) => {
    const from = layout[0].offsets[5 + i];
    assert.deepEqual(out.slice(sample.offset, sample.offset + sample.size),
      bytes.slice(from, from + sample.size));
  });
});

test('frames shown out of decode order are copied onto zero without an edit list', async () => {
  const reordered = {
    ...VIDEO, sizes: [10, 11, 12, 13], duration: 400, deltas: [[4, 100]], keyframes: [1],
    compositions: [[1, 100], [1, 200], [1, 0], [1, 100]],
  };
  const { bytes } = plainFile({ tracks: [
    { ...reordered, editBoxes: editList([{ duration: 400, mediaTime: 100 }]) },
    { ...SOUND, editBoxes: editList([{ duration: 300, mediaTime: 2400 }]) },
  ] });
  const file = named(bytes, 'a.mp4');
  const { video } = await demux(await makeVisibleCopy(file, await planVisibleCopy(file)));
  assert.deepEqual(video.samples.map((sample) => sample.pts), [0, 200, 100, 300]);
});

test('a cut that needs encoding is not offered where there is no encoder', async (t) => {
  // The probe asks the page's window, and an empty one has no codecs in it.
  globalThis.window = {};
  t.after(() => { delete globalThis.window; });
  const file = named(built([{ duration: 700, mediaTime: 300 }]).bytes, 'a.mp4');
  assert.equal(await planVisibleCopy(file), null);
});

test('a tool that never opens the sound is not held up by it', async () => {
  const wide = { ...SOUND, entry: audioEntry('ac-3', { channels: 6 }) };
  const { bytes } = plainFile({ tracks: [
    { ...VIDEO, editBoxes: editList([{ duration: 500, mediaTime: 500 }]) },
    { ...wide, editBoxes: editList([{ duration: 500, mediaTime: -1 }, { duration: 500, mediaTime: 0 }]) },
  ] });
  const file = named(bytes, 'a.mp4');
  assert.equal(await planVisibleCopy(file), null);
  const plan = await planVisibleCopy(file, { audio: false });
  const { audio } = await demux(await makeVisibleCopy(file, plan));
  assert.equal(audio, null);
});

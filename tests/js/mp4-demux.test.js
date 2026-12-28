/**
 * shared/js/mp4-reader.js - the hand-written MP4 reader.
 *
 * This is the file that turns somebody else's video into the list every video
 * tool works from - where each frame is, how big it is, when it is shown, and
 * whether it can be decoded on its own. Six tools ship it, and for a long time
 * each carried its own copy and none of them had a test: the reader was loaded
 * by the suite and never once executed, which read as 21% of its lines covered
 * and 0% of its functions.
 *
 * An error here does not throw. It hands back a list that is the right length
 * and the right shape and points at the wrong bytes, and what a person sees is
 * a still of the wrong moment, or a trim that starts half a second late, or a
 * frame decoded from the middle of the one before it. So the assertions below
 * are mostly about arithmetic that has no visible failure mode.
 *
 * The copies came in two variants - the trim and reverse tools' carried the
 * display matrix and the sample entry out whole, because they write both back
 * untouched, and the re-encoding tools' did not - and every test here used to
 * run once against each. The shared module is the superset, so there is one
 * reader to test, and the last test below is what the four re-encoding tools
 * gained without asking.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { demux, FileWindow, UnsupportedFile, UnsupportedTimeline } from '../../shared/js/mp4-reader.js';

import {
  AV1C, AVCC, FTYP, HVCC, VPCC_BODY,
  asFile, audioEntry, box, editList, fillBytes, fragmentedFile, full, largeBox, mvhd,
  plainFile, trak, u64be, visualEntry, zeros,
} from './mp4-fixtures.js';
import { ascii, concat, u16be, u32be } from './helpers.js';

/**
 * Kept from when every case ran against one copy from each duplicate group;
 * the bodies still take the reader as an argument, and there is one reader.
 */
function forEachReader(name, body) {
  test(name, () => body({ demux, FileWindow, UnsupportedFile }));
}

const avc1 = (options = {}) => visualEntry('avc1', { config: box('avcC', AVCC), ...options });

/** The video track most of these files have: six frames at 30 fps on a 600 clock. */
const VIDEO = {
  id: 1,
  entry: avc1(),
  timescale: 600,
  duration: 120,
  sizes: [100, 40, 10, 10, 40, 10],
  deltas: [[6, 20]],
  chunkRuns: [[1, 4], [2, 2]],
  keyframes: [1, 5],
};

/** Read a fixture, or fail the test with the reason rather than a stack. */
async function read(demux, bytes) {
  return demux(asFile(bytes));
}

/** Assert that reading these bytes is refused, and for the stated reason. */
async function refuses(demux, UnsupportedFile, bytes, reason) {
  const error = await read(demux, bytes).then(
    () => null,
    (thrown) => thrown,
  );
  assert.ok(error, `expected ${reason}, but the file was accepted`);
  assert.ok(error instanceof UnsupportedFile,
    `expected UnsupportedFile, got ${error.name}: ${error.message}`);
  assert.equal(error.reason, reason);
  return error;
}

/* ------------------------------------------------------------ sample table */

forEachReader('the sample table becomes one flat list of frames', async ({ demux }) => {
  const { bytes, layout } = plainFile({ tracks: [VIDEO] });
  const { video } = await read(demux, bytes);

  assert.equal(video.samples.length, 6);
  // Against the arithmetic that laid the file out, not a remembered list.
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
  assert.deepEqual(video.samples.map((s) => s.size), VIDEO.sizes);
  assert.deepEqual(video.samples.map((s) => s.dts), [0, 20, 40, 60, 80, 100]);
});

forEachReader('chunk offsets are read, not assumed to be contiguous', async ({ demux }) => {
  const { bytes, layout } = plainFile({ tracks: [{ ...VIDEO, chunkGap: 4096 }] });
  const { video } = await read(demux, bytes);

  // The fixture puts 4 KB of filler between the two chunks. A reader that
  // walked `mdat` accumulating sizes would put sample 4 immediately after
  // sample 3 and be exactly one gap out for the rest of the file.
  const [, second] = [layout[0].offsets[3], layout[0].offsets[4]];
  assert.equal(second - (layout[0].offsets[3] + 10), 4096);
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
});

forEachReader('stsc runs are followed from one chunk to the next', async ({ demux }) => {
  // One sample in the first chunk and three in each one after it - the shape a
  // muxer writes when it flushes a keyframe on its own. The earlier fixtures
  // cannot catch a reader that reads the first `stsc` entry and then stops
  // consulting the table, because their last run happens to run out of samples
  // at the same moment. This one does not: staying on the first run gives
  // seven chunks of one where the file declares three.
  const { bytes, layout } = plainFile({
    tracks: [{
      ...VIDEO,
      sizes: [90, 30, 30, 30, 25, 25, 25],
      deltas: [[7, 20]],
      chunkRuns: [[1, 1], [2, 3]],
      keyframes: [1],
    }],
  });
  const { video } = await read(demux, bytes);

  assert.equal(video.samples.length, 7);
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
});

forEachReader('stss names the keyframes, and nothing else is one', async ({ demux }) => {
  const { bytes } = plainFile({ tracks: [VIDEO] });
  const { video } = await read(demux, bytes);

  // stss is 1-based; samples are not. Off by one here is a decode that starts
  // from a frame that cannot be decoded on its own.
  assert.deepEqual(video.samples.map((s) => s.isKey),
    [true, false, false, false, true, false]);
});

forEachReader('a file with no stss is all keyframes', async ({ demux }) => {
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, keyframes: null }] });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.isKey), Array(6).fill(true));
});

forEachReader('stts runs give a variable frame rate its real times', async ({ demux }) => {
  // 30 fps for three frames, then 24 - what a phone that got warm writes.
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, deltas: [[3, 20], [3, 25]] }],
  });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.dts), [0, 20, 40, 60, 85, 110]);
});

forEachReader('an stts that runs out early keeps the samples in order', async ({ demux }) => {
  // Four frames described, six stored. The remaining two must not stack up on
  // one instant, or "the next frame" stops meaning anything.
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, deltas: [[4, 20]] }] });
  const { video } = await read(demux, bytes);

  const times = video.samples.map((s) => s.dts);
  assert.deepEqual(times.slice(0, 4), [0, 20, 40, 60]);
  assert.ok(times[4] > times[3] && times[5] > times[4], `not increasing: ${times}`);
});

forEachReader('ctts is what makes pts differ from dts', async ({ demux }) => {
  // Stored I P B B P B, watched I B B P B P: the P frames decode before the B
  // frames that are shown in front of them.
  const { bytes } = plainFile({
    tracks: [{
      ...VIDEO,
      deltas: [[6, 20]],
      compositions: [[1, 0], [1, 40], [2, -20], [1, 40], [1, -20]],
      cttsVersion: 1,
    }],
  });
  const { video } = await read(demux, bytes);

  assert.deepEqual(video.samples.map((s) => s.dts), [0, 20, 40, 60, 80, 100]);
  assert.deepEqual(video.samples.map((s) => s.pts), [0, 60, 20, 40, 120, 80]);
});

forEachReader('a version 0 ctts offset is unsigned', async ({ demux }) => {
  // The same table read as signed would make these negative and reorder the
  // frames; version 0 has no negative offsets to read.
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, compositions: [[6, 40]], cttsVersion: 0 }],
  });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.pts - s.dts), Array(6).fill(40));
});

forEachReader('a uniform stsz means every sample is that size', async ({ demux }) => {
  const { bytes, layout } = plainFile({
    tracks: [{ ...VIDEO, sizes: Array(6).fill(64), uniformSize: 64 }],
  });
  const { video } = await read(demux, bytes);

  assert.deepEqual(video.samples.map((s) => s.size), Array(6).fill(64));
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
});

forEachReader('co64 carries offsets past four gigabytes', async ({ demux }) => {
  const { bytes, layout } = plainFile({ tracks: [{ ...VIDEO, wide: true }] });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
});

forEachReader('an mdat with a 64-bit size does not shift the samples', async ({ demux }) => {
  // The largesize escape puts eight more bytes between the box type and its
  // payload. A reader that missed them would report every offset eight low.
  const { bytes, layout } = plainFile({ tracks: [VIDEO], mdatBox: largeBox });
  const { video } = await read(demux, bytes);

  assert.equal(layout[0].offsets[0], FTYP.length + 16);
  assert.deepEqual(video.samples.map((s) => s.offset), layout[0].offsets);
});

/* ----------------------------------------------------------- codec strings */

forEachReader('avcC becomes the string a decoder is configured with', async ({ demux }) => {
  const { bytes } = plainFile({ tracks: [VIDEO] });
  const { video } = await read(demux, bytes);

  assert.equal(video.codec, 'avc1.64001f');
  assert.equal(video.entryType, 'avc1');
  assert.deepEqual(video.description, AVCC);
});

forEachReader('avc3 keeps its own prefix', async ({ demux }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('avc3', { config: box('avcC', AVCC) }) }],
  });
  const { video } = await read(demux, bytes);
  assert.equal(video.codec, 'avc3.64001f');
});

forEachReader('hvcC is assembled per RFC 6381', async ({ demux }) => {
  // The compatibility flags are written in reverse bit order and the trailing
  // zero constraint bytes are dropped. Both are easy to get wrong and produce
  // a string a browser rejects outright.
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('hvc1', { config: box('hvcC', HVCC) }) }],
  });
  const { video } = await read(demux, bytes);
  assert.equal(video.codec, 'hvc1.1.6.L93.B0');
});

forEachReader('hev1 keeps its own prefix', async ({ demux }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('hev1', { config: box('hvcC', HVCC) }) }],
  });
  const { video } = await read(demux, bytes);
  assert.equal(video.codec, 'hev1.1.6.L93.B0');
});

forEachReader('av1C becomes an av01 string', async ({ demux }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('av01', { config: box('av1C', AV1C) }) }],
  });
  const { video } = await read(demux, bytes);
  assert.equal(video.codec, 'av01.0.08M.08');
});

forEachReader('vpcC is read as the full box it is', async ({ demux }) => {
  // vpcC is the one configuration written with a version and flags in front of
  // it. Reading it as a plain box shifts every field by four bytes.
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('vp09', { config: full('vpcC', 1, 0, VPCC_BODY) }) }],
  });
  const { video } = await read(demux, bytes);
  assert.equal(video.codec, 'vp09.00.41.08');
});

/* ---------------------------------------------------------------- rotation */

for (const [rotation, width, height] of [[0, 640, 360], [90, 360, 640], [180, 640, 360], [270, 360, 640]]) {
  forEachReader(`a ${rotation} degree matrix gives display ${width}x${height}`, async ({ demux }) => {
    const { bytes } = plainFile({ tracks: [{ ...VIDEO, rotation }] });
    const { video } = await read(demux, bytes);

    assert.equal(video.rotation, rotation);
    // The coded size never changes; only what it is presented as does.
    assert.equal(video.codedWidth, 640);
    assert.equal(video.codedHeight, 360);
    assert.equal(video.displayWidth, width);
    assert.equal(video.displayHeight, height);
  });
}

forEachReader('a version 1 tkhd puts the matrix somewhere else', async ({ demux }) => {
  // v0 and v1 differ only in the width of the times in front of the matrix, so
  // the reader counts back from the end of the box. A reader counting forward
  // reads twelve bytes of a timestamp as a rotation.
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, tkhdVersion: 1, rotation: 90 }],
  });
  const { video } = await read(demux, bytes);

  assert.equal(video.rotation, 90);
  assert.equal(video.trackId, 1);
});

forEachReader('a version 1 mdhd holds a 64-bit duration', async ({ demux }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, mdhdVersion: 1, timescale: 600, duration: 1800 }],
  });
  const { video, duration } = await read(demux, bytes);

  assert.equal(video.timescale, 600);
  assert.equal(video.duration, 1800);
  assert.equal(duration, 3);
});

/* ------------------------------------------------------------------- audio */

forEachReader('the audio track is found and its bytes left alone', async ({ demux }) => {
  const marker = ascii('an-esds-nothing-here-parses');
  const sound = audioEntry('mp4a', { channels: 1, sampleRate: 44100, extra: box('esds', marker) });

  const { bytes } = plainFile({
    tracks: [
      VIDEO,
      {
        id: 2, handler: 'soun', entry: sound, timescale: 44100, duration: 44100,
        sizes: [50, 50, 50], deltas: [[3, 1024]],
      },
    ],
  });
  const { video, audio } = await read(demux, bytes);

  assert.equal(video.trackId, 1);
  assert.equal(audio.trackId, 2);
  assert.equal(audio.channels, 1);
  assert.equal(audio.sampleRate, 44100);
  assert.equal(audio.samples.length, 3);
  // The whole entry is copied out and written back, so what matters is that it
  // arrives unchanged - including the box nothing here understands.
  assert.deepEqual(audio.sampleEntry, sound);
});

forEachReader('a file with no sound reports none', async ({ demux }) => {
  const { bytes } = plainFile({ tracks: [VIDEO] });
  const { audio } = await read(demux, bytes);
  assert.equal(audio, null);
});

/* --------------------------------------------------------------- fragments */

/** A fragmented file's video track: no sample tables, defaults in `trex`. */
const FRAGMENTED_VIDEO = {
  id: 1, entry: avc1(), timescale: 600, duration: 0,
  defaultDuration: 20, defaultSize: 30, defaultFlags: 0x10000,
};

forEachReader('a fragmented file has its tables in the fragments', async ({ demux }) => {
  const bytes = fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [
      {
        runs: [{
          trackId: 1,
          baseDecodeTime: 0,
          firstSampleFlags: 0,
          samples: [{ size: 100 }, { size: 40 }, { size: 10 }],
        }],
      },
      {
        runs: [{
          trackId: 1,
          baseDecodeTime: 60,
          firstSampleFlags: 0,
          samples: [{ size: 80 }, { size: 20 }],
        }],
      },
    ],
  });
  const { video, duration } = await read(demux, bytes);

  assert.equal(video.samples.length, 5);
  assert.deepEqual(video.samples.map((s) => s.size), [100, 40, 10, 80, 20]);
  // Durations come from trex, which the trun says nothing about.
  assert.deepEqual(video.samples.map((s) => s.dts), [0, 20, 40, 60, 80]);
  // The header declared zero; the clock the fragments ended on is the truth.
  assert.equal(video.duration, 100);
  assert.equal(duration, 100 / 600);
});

forEachReader('sample offsets in a fragment are counted from its moof', async ({ demux }) => {
  const bytes = fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [
      { runs: [{ trackId: 1, baseDecodeTime: 0, samples: [{ size: 100 }, { size: 40 }] }] },
      { runs: [{ trackId: 1, baseDecodeTime: 40, samples: [{ size: 70 }] }] },
    ],
  });
  const { video } = await read(demux, bytes);

  const [first, second, third] = video.samples;
  // Inside a fragment the samples are contiguous...
  assert.equal(second.offset, first.offset + 100);
  // ...and the next fragment starts over from its own moof, which is further
  // along the file than the last sample of the one before it.
  assert.ok(third.offset > second.offset + 40,
    `second fragment at ${third.offset} did not clear the first`);

  // What the offsets point at is checked below by reading the bytes back.
  assert.equal(video.samples.length, 3);
});

forEachReader('a fragment says which of its samples is a keyframe', async ({ demux }) => {
  // Bit 16 of the sample flags is "not a sync sample", so first_sample_flags of
  // 0 makes the opening frame a keyframe and the trex default makes the rest
  // ordinary. A reader that read the bit the other way up would mark every
  // frame decodable on its own and seek to the wrong one every time.
  const bytes = fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [{
      runs: [{
        trackId: 1,
        baseDecodeTime: 0,
        firstSampleFlags: 0,
        samples: [{ size: 100 }, { size: 40 }, { size: 10 }, { size: 10 }],
      }],
    }],
  });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.isKey), [true, false, false, false]);
});

forEachReader('tfdt moves the clock, and the trun does not have to', async ({ demux }) => {
  // A fragment that starts at 6000 rather than where the last one stopped is
  // what a file with a gap in it looks like, and what an appended recording
  // looks like. The clock has to follow the tfdt, not the running total.
  const bytes = fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [
      { runs: [{ trackId: 1, baseDecodeTime: 0, samples: [{ size: 100 }, { size: 40 }] }] },
      { runs: [{ trackId: 1, baseDecodeTime: 6000, samples: [{ size: 70 }] }] },
    ],
  });
  const { video } = await read(demux, bytes);
  assert.deepEqual(video.samples.map((s) => s.dts), [0, 20, 6000]);
});

forEachReader('a trun that states its own durations overrides trex', async ({ demux }) => {
  const bytes = fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [{
      runs: [{
        trackId: 1,
        baseDecodeTime: 0,
        samples: [
          { size: 100, duration: 33, composition: 0 },
          { size: 40, duration: 33, composition: 66 },
          { size: 10, duration: 33, composition: 33 },
        ],
      }],
    }],
  });
  const { video } = await read(demux, bytes);

  // trex said every sample lasts 20 and is 30 bytes; the trun says otherwise
  // about both, and the trun is the one that was written last.
  assert.deepEqual(video.samples.map((s) => s.size), [100, 40, 10]);
  assert.deepEqual(video.samples.map((s) => s.dts), [0, 33, 66]);
  assert.deepEqual(video.samples.map((s) => s.pts), [0, 99, 99]);
});

forEachReader('only a version 1 trun can put a frame before its decode time', async ({ demux }) => {
  // The same four bytes read as unsigned make a small negative offset into
  // roughly 4.29 billion, which sorts the frame to the end of the file instead
  // of one place earlier. Version 0 has no negative offsets to read, so the
  // reader has to take the version into account rather than the bytes alone.
  const withVersion = (trunVersion) => fragmentedFile({
    tracks: [FRAGMENTED_VIDEO],
    fragments: [{
      runs: [{
        trackId: 1,
        baseDecodeTime: 0,
        trunVersion,
        samples: [
          { size: 100, duration: 33, composition: 0 },
          { size: 40, duration: 33, composition: 66 },
          { size: 10, duration: 33, composition: -33 },
        ],
      }],
    }],
  });

  const signed = await read(demux, withVersion(1));
  assert.deepEqual(signed.video.samples.map((s) => s.pts), [0, 99, 33]);

  const unsigned = await read(demux, withVersion(0));
  assert.equal(unsigned.video.samples[2].pts, 66 + 0xffffffff - 32);
});

forEachReader('an audio track in a fragmented file is picked up too', async ({ demux }) => {
  const bytes = fragmentedFile({
    tracks: [
      FRAGMENTED_VIDEO,
      {
        id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000, duration: 0,
        defaultDuration: 1024, defaultSize: 50, defaultFlags: 0,
      },
    ],
    fragments: [{
      runs: [
        { trackId: 1, baseDecodeTime: 0, samples: [{ size: 100 }, { size: 40 }] },
        { trackId: 2, baseDecodeTime: 0, samples: [{ size: 50 }, { size: 50 }] },
      ],
    }],
  });
  const { video, audio } = await read(demux, bytes);

  assert.equal(video.samples.length, 2);
  assert.equal(audio.samples.length, 2);
  assert.deepEqual(audio.samples.map((s) => s.dts), [0, 1024]);
});

forEachReader('a fragmented file whose audio never appears reports none', async ({ demux }) => {
  // The moov declares a sound track and no fragment ever carries one, which is
  // what a recording stopped before the microphone started looks like. An
  // audio track with an empty sample list would be carried forward as though
  // there were sound to keep.
  const bytes = fragmentedFile({
    tracks: [
      FRAGMENTED_VIDEO,
      {
        id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000, duration: 0,
        defaultDuration: 1024, defaultSize: 50, defaultFlags: 0,
      },
    ],
    fragments: [{ runs: [{ trackId: 1, baseDecodeTime: 0, samples: [{ size: 100 }] }] }],
  });
  const { audio, video } = await read(demux, bytes);

  assert.equal(audio, null);
  assert.equal(video.samples.length, 1);
});

/* -------------------------------------------------------------- what it is */

forEachReader('the offsets point at the bytes they claim to', async ({ demux, FileWindow }) => {
  // The whole point of the list. `fillBytes` makes byte n of mdat equal to
  // n & 0xff, so a sample read back at its own offset names where it came from.
  const { bytes, layout } = plainFile({ tracks: [VIDEO] });
  const file = asFile(bytes);
  const { video } = await read(demux, bytes);

  const window = new FileWindow(file, 1 << 12);
  const dataStart = layout[0].offsets[0];

  for (const [index, sample] of video.samples.entries()) {
    const got = await window.read(sample.offset, sample.size);
    const expected = fillBytes(sample.offset - dataStart + sample.size)
      .subarray(sample.offset - dataStart);
    assert.deepEqual(new Uint8Array(got), expected, `sample ${index} read the wrong bytes`);
  }
});

/* -------------------------------------------------------------- FileWindow */

forEachReader('FileWindow slides rather than reading the file in', async ({ FileWindow }) => {
  const data = fillBytes(40_000);
  const window = new FileWindow(new Blob([data]), 4096);

  assert.deepEqual(new Uint8Array(await window.read(0, 10)), data.subarray(0, 10));
  // Forward past the end of the window: it moves rather than failing.
  assert.deepEqual(new Uint8Array(await window.read(30_000, 10)), data.subarray(30_000, 30_010));
  // Backwards, which a linear walk never does but a seek does.
  assert.deepEqual(new Uint8Array(await window.read(100, 10)), data.subarray(100, 110));
  // Bigger than the window itself: the window grows to fit one sample.
  assert.deepEqual(new Uint8Array(await window.read(0, 9000)), data.subarray(0, 9000));
});

forEachReader('FileWindow refuses a read that runs off the end', async ({ FileWindow, UnsupportedFile }) => {
  // A file truncated mid-frame. Returning the short read would hand a decoder
  // half a frame, which is worse than saying so.
  const window = new FileWindow(new Blob([fillBytes(1000)]), 4096);
  await assert.rejects(
    () => window.read(900, 200),
    (error) => error instanceof UnsupportedFile && error.reason === 'read.midframe',
  );
});

/* ----------------------------------------------------------- what it won't */

forEachReader('something that is not an MP4 at all', async ({ demux, UnsupportedFile }) => {
  await refuses(demux, UnsupportedFile,
    concat(ascii('this is not a video, it is a sentence about one')), 'read.notmp4');
});

forEachReader('an MP4 with no moov', async ({ demux, UnsupportedFile }) => {
  await refuses(demux, UnsupportedFile,
    concat(FTYP, box('mdat', fillBytes(64))), 'read.nomoov');
});

forEachReader('a file whose only track is sound', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{
      id: 1, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000, duration: 48000,
      sizes: [50, 50], deltas: [[2, 1024]],
    }],
  });
  await refuses(demux, UnsupportedFile, bytes, 'read.novideo');
});

forEachReader('an encrypted track, declared as encv', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('encv', { config: box('avcC', AVCC) }) }],
  });
  await refuses(demux, UnsupportedFile, bytes, 'read.encrypted');
});

forEachReader('an encrypted track hiding a sinf inside avc1', async ({ demux, UnsupportedFile }) => {
  // Common encryption leaves the four characters saying avc1 in place and adds
  // a protection scheme box beside the configuration. Decoding it anyway
  // produces noise, so a refusal is the honest answer.
  const { bytes } = plainFile({
    tracks: [{
      ...VIDEO,
      entry: visualEntry('avc1', {
        config: concat(box('avcC', AVCC), box('sinf', box('frma', ascii('avc1')))),
      }),
    }],
  });
  await refuses(demux, UnsupportedFile, bytes, 'read.encrypted');
});

forEachReader('a codec this reader has never heard of', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('mjpg', { config: box('jpeC', zeros(8)) }) }],
  });
  const error = await refuses(demux, UnsupportedFile, bytes, 'read.unknowncodec');
  // The four characters travel with the refusal, because the sentence on the
  // page names the codec and cannot know it in advance.
  assert.deepEqual(error.values, { type: 'mjpg' });
});

forEachReader('a known codec with no configuration box', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('avc1', { config: null }) }],
  });
  const error = await refuses(demux, UnsupportedFile, bytes, 'read.noconfig');
  assert.deepEqual(error.values, { type: 'avc1' });
});

forEachReader('an avcC too short to name a codec', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('avc1', { config: box('avcC', new Uint8Array([1, 0x64])) }) }],
  });
  await refuses(demux, UnsupportedFile, bytes, 'read.avcshort');
});

forEachReader('an hvcC too short to name a codec', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({
    tracks: [{ ...VIDEO, entry: visualEntry('hvc1', { config: box('hvcC', HVCC.subarray(0, 8)) }) }],
  });
  await refuses(demux, UnsupportedFile, bytes, 'read.hevcshort');
});

forEachReader('the compact sample size table, which is not read', async ({ demux, UnsupportedFile }) => {
  // stz2 is legal and rare. Saying so beats reading it as an stsz and handing
  // back sizes that are plausible and wrong.
  const { bytes } = plainFile({ tracks: [VIDEO] });
  const patched = renameBox(bytes, 'stsz', 'stz2');
  await refuses(demux, UnsupportedFile, patched, 'read.compactsizes');
});

forEachReader('a track with no sample tables', async ({ demux, UnsupportedFile }) => {
  const { bytes } = plainFile({ tracks: [VIDEO] });
  await refuses(demux, UnsupportedFile, renameBox(bytes, 'stts', 'free'), 'read.sampletables');
});

/* ------------------------------------------------------------- broken maps */

forEachReader('a box claiming to run past its parent stops the walk', async ({ demux, UnsupportedFile }) => {
  // A truncated download. Giving up whatever was read beats throwing, but a
  // moov whose first box swallows the rest has no tracks left to find.
  const { bytes } = plainFile({ tracks: [VIDEO] });
  const patched = bytes.slice();
  const view = new DataView(patched.buffer);
  const at = findBoxOffset(patched, 'trak');
  view.setUint32(at, 0x0fffffff);

  await refuses(demux, UnsupportedFile, patched, 'read.novideo');
});

forEachReader('a track whose timescale is zero', async ({ demux, UnsupportedFile }) => {
  // Dividing by it would make every time in the file Infinity, and a timeline
  // of Infinity draws as an empty strip rather than as an error.
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, timescale: 0 }] });
  await refuses(demux, UnsupportedFile, bytes, 'read.notimescale');
});

/* ------------------------------------ what the trim and reverse tools keep */

test('the matrix and the sample entry come out whole', async () => {
  // A trim writes the original frames back untouched, so the boxes describing
  // them have to survive the trip byte for byte rather than be rebuilt from
  // what was parsed out of them. The re-encoding tools never read these two
  // fields, and carrying them costs a copy of a few dozen bytes.
  const entry = avc1();
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, entry, rotation: 90 }] });
  const { video } = await demux(asFile(bytes));

  assert.deepEqual(video.sampleEntry, entry);
  assert.equal(video.matrix.length, 36);
  assert.equal(video.trackWidth, 640 * 65536);
  assert.equal(video.trackHeight, 360 * 65536);

  // And the copied matrix is the one that produced the rotation beside it.
  const view = new DataView(video.matrix.buffer, video.matrix.byteOffset, 36);
  assert.equal(view.getInt32(0), 0);
  assert.equal(view.getInt32(4), 0x00010000);
  assert.equal(video.rotation, 90);
});

/* ----------------------------------------------------------------- helpers */

/** Where a four-character box type sits in the file, by its first appearance. */
function findBoxOffset(bytes, type) {
  const needle = ascii(type);
  for (let at = 0; at + 4 <= bytes.length; at += 1) {
    if (needle.every((byte, i) => bytes[at + i] === byte)) return at - 4;
  }
  throw new Error(`no ${type} in the fixture`);
}

/**
 * Rename a box in place, which is how a fixture asks for a table the reader
 * does not handle without a second builder for every one of them.
 */
function renameBox(bytes, from, to) {
  const out = bytes.slice();
  out.set(ascii(to), findBoxOffset(out, from) + 4);
  return out;
}

/* ------------------------------------------------------ incoming timelines */

async function refusesTimeline(bytes, reason = 'read.edits') {
  await assert.rejects(() => demux(asFile(bytes)), (error) => {
    assert.ok(error instanceof UnsupportedTimeline);
    assert.ok(error instanceof UnsupportedFile);
    assert.equal(error.reason, reason);
    return true;
  });
}

test('full-span identities retain raw bytes, sample facts and both clock versions', async () => {
  const baseline = await demux(asFile(plainFile({ tracks: [VIDEO] }).bytes));
  for (const version of [0, 1]) {
    const { bytes, layout } = plainFile({
      movieTimescale: 90000, mvhdVersion: version,
      tracks: [{ ...VIDEO, mdhdVersion: version, editBoxes: editList([{ duration: 18000 }], { version, wide: true }) }],
    });
    const incoming = await demux(asFile(bytes));
    const inspected = await demux(asFile(bytes), { timeline: 'media' });
    assert.deepEqual(incoming, inspected);
    assert.equal(incoming.duration, 0.2);
    assert.deepEqual(incoming.video.samples, baseline.video.samples);
    assert.deepEqual(incoming.video.sampleEntry, baseline.video.sampleEntry);
    assert.deepEqual(incoming.video.matrix, baseline.video.matrix);
    assert.deepEqual(incoming.video.samples.map((sample) => sample.offset), layout[0].offsets);
  }
});

test('a literal signed edit hides non-keyframe preroll instead of becoming an identity', async () => {
  // This entry is literal format bytes: 100 movie ticks, media time 20 and
  // rate 1.0. It starts at frame 1, whose dependency is the hidden frame 0.
  const editBoxes = new Uint8Array([
    0, 0, 0, 36, 101, 100, 116, 115,
    0, 0, 0, 28, 101, 108, 115, 116,
    0, 0, 0, 0, 0, 0, 0, 1,
    0, 0, 0, 100, 0, 0, 0, 20, 0, 1, 0, 0,
  ]);
  const { bytes, layout } = plainFile({ tracks: [{ ...VIDEO, editBoxes }] });
  await refusesTimeline(bytes);
  const inspected = await demux(asFile(bytes), { timeline: 'media' });
  assert.equal(inspected.duration, 0.2);
  assert.equal(inspected.video.samples.length, 6);
  assert.equal(inspected.video.samples[0].isKey, true);
  assert.equal(inspected.video.samples[1].isKey, false);
  assert.deepEqual(inspected.video.samples.map((sample) => sample.offset), layout[0].offsets);
});

test('tail cuts, signed shifts, gaps, repeats, reordered pieces and altered rates are refused', async () => {
  const layouts = [
    [{ duration: 199 }], // one movie tick short must not round to 200
    [{ duration: 200, mediaTime: 1 }],
    [{ duration: 200, mediaTime: -1 }],
    [{ duration: 50, mediaTime: -1 }, { duration: 200 }],
    [{ duration: 100 }, { duration: 100 }],
    [{ duration: 100, mediaTime: 60 }, { duration: 100 }],
    [{ duration: 200, rate: 0 }],
    [{ duration: 200, rate: 0x00008000 }],
    [{ duration: 200, rate: -0x00010000 }],
  ];
  for (const version of [0, 1]) {
    for (const entries of layouts) {
      await refusesTimeline(plainFile({ tracks: [{ ...VIDEO, editBoxes: editList(entries, { version }) }] }).bytes);
    }
  }
});

test('a matching edit and short header cannot hide samples or negative presentation times', async () => {
  for (const spec of [
    { duration: 60, editBoxes: editList([{ duration: 100 }]) },
    { compositions: [[6, -1]], cttsVersion: 1, editBoxes: editList([{ duration: 200 }]) },
    { compositions: [[6, 1]], editBoxes: editList([{ duration: 200 }]) },
  ]) {
    await refusesTimeline(plainFile({ tracks: [{ ...VIDEO, ...spec }] }).bytes);
  }
  for (const deltas of [[[5, 20]], [[7, 20]], [[6, 0]]]) {
    await refusesTimeline(plainFile({ tracks: [{ ...VIDEO, deltas, editBoxes: editList([{ duration: 200 }]) }] }).bytes,
      'read.editinvalid');
  }
});

test('selected audio edits are checked independently, including codec fallback inputs', async () => {
  const sound = {
    id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000,
    duration: 9600, sizes: [20, 20], deltas: [[2, 4800]],
  };
  const identity = await demux(asFile(plainFile({ tracks: [VIDEO,
    { ...sound, editBoxes: editList([{ duration: 200 }], { version: 1 }) }],
  }).bytes));
  assert.equal(identity.audio.samples.length, 2);
  for (const picture of [VIDEO, { ...VIDEO, entry: visualEntry('zzzz') }]) {
    // 1024 is partway through this track's first packet, which is 4800 long.
    for (const entries of [[{ duration: 200, mediaTime: 1024 }], [{ duration: 199 }]]) {
      const bytes = plainFile({ tracks: [picture, { ...sound, editBoxes: editList(entries) }] }).bytes;
      await refusesTimeline(bytes, 'read.edits');
    }
  }
  await assert.rejects(() => demux(asFile(plainFile({ tracks: [{ ...VIDEO, entry: visualEntry('zzzz') }] }).bytes)),
    (error) => error instanceof UnsupportedFile && !(error instanceof UnsupportedTimeline)
      && error.reason === 'read.unknowncodec');
});

test('malformed edit containers, table lengths, clocks and unsafe wide fields are typed refusals', async () => {
  const malformed = [
    box('edts'),
    box('edts', box('elst', zeros(3))),
    editList([]),
    box('edts', full('elst', 0, 0, u32be(2), zeros(12))),
    concat(editList([{ duration: 200 }]), editList([{ duration: 200 }])),
    box('edts', full('elst', 0, 0, u32be(1), zeros(12)), full('elst', 0, 0, u32be(1), zeros(12))),
    concat(u32be(10000), ascii('edts'), zeros(4)),
    box('edts', concat(u32be(10000), ascii('elst'), zeros(4))),
    editList([{ duration: 2n ** 53n }], { version: 1 }),
    editList([{ duration: 200, mediaTime: 2n ** 53n }], { version: 1 }),
    editList([{ duration: 200, mediaTime: -2 }], { version: 1 }),
  ];
  for (const editBoxes of malformed) {
    await refusesTimeline(plainFile({ tracks: [{ ...VIDEO, editBoxes }] }).bytes, 'read.editinvalid');
  }
  for (const options of [{ version: 2 }, { flags: 1 }]) {
    await refusesTimeline(plainFile({ tracks: [{ ...VIDEO, editBoxes: editList([{ duration: 200 }], options) }] }).bytes);
  }
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, editBoxes: editList([{ duration: 200 }]) }], movieTimescale: 0 });
  await refusesTimeline(bytes, 'read.editinvalid');
  for (const version of [0, 1]) {
    const fixture = plainFile({ tracks: [{ ...VIDEO, mdhdVersion: version,
      editBoxes: editList([{ duration: 200 }]) }],
    }).bytes;
    const badVersion = fixture.slice();
    badVersion[findBoxOffset(badVersion, 'mdhd') + 8] = 2;
    await refusesTimeline(badVersion, 'read.editinvalid');
    const shortClock = fixture.slice();
    const at = findBoxOffset(shortClock, 'mdhd');
    new DataView(shortClock.buffer).setUint32(at, version ? 39 : 27);
    await refusesTimeline(shortClock, 'read.editinvalid');
  }
  const missingClock = bytes.slice();
  const typeAt = findBoxOffset(missingClock, 'mvhd') + 4;
  missingClock.set(ascii('free'), typeAt);
  await refusesTimeline(missingClock, 'read.editinvalid');
});

test('fragmented identities require actual complete sample extents before acceptance', async () => {
  const fragments = [{ runs: [{ trackId: 1, baseDecodeTime: 0,
    samples: [{ size: 30 }, { size: 20 }, { size: 10 }] }] }];
  for (const duration of [0, 100]) {
    for (const version of [0, 1]) {
      const bytes = fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
        editBoxes: editList([{ duration }], { version }) }], fragments });
      const incoming = await demux(asFile(bytes));
      assert.deepEqual(incoming, await demux(asFile(bytes), { timeline: 'media' }));
      assert.equal(incoming.video.duration, 60);
      assert.deepEqual(incoming.video.samples.map((sample) => sample.pts), [0, 20, 40]);
    }
  }
  for (const entries of [[{ duration: 99 }], [{ duration: 0, mediaTime: 20 }]]) {
    await refusesTimeline(fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO, editBoxes: editList(entries) }], fragments }));
  }
  const negative = [{ runs: [{ trackId: 1, baseDecodeTime: 0, trunVersion: 1,
    samples: [{ size: 30, composition: -1 }] }] }];
  await refusesTimeline(fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
    editBoxes: editList([{ duration: 0 }]) }], fragments: negative }));
});

test('empty or zero-duration edited fragments cannot establish an identity', async () => {
  for (const samples of [[], [{ size: 30, duration: 0 }, { size: 20, duration: 20 }]]) {
    await refusesTimeline(fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
      editBoxes: editList([{ duration: 0 }]) }], fragments: [{ runs: [{ trackId: 1, samples }] }],
    }), 'read.editinvalid');
  }
});

test('an unselected alternate picture does not change first-track processing', async () => {
  const { bytes, layout } = plainFile({ tracks: [VIDEO, { ...VIDEO, id: 3,
    editBoxes: editList([{ duration: 100, mediaTime: 20 }]) }],
  });
  const { video } = await demux(asFile(bytes));
  assert.equal(video.trackId, 1);
  assert.deepEqual(video.samples.map((sample) => sample.offset), layout[0].offsets);
});

test('raw media inspection is explicit and does not advertise movie timeline support', async () => {
  const { bytes } = plainFile({ tracks: [{ ...VIDEO, editBoxes: editList([{ duration: 100, mediaTime: 20 }]) }] });
  await refusesTimeline(bytes);
  const raw = await demux(asFile(bytes), { timeline: 'media' });
  assert.equal(raw.duration, 0.2);
  assert.deepEqual(raw.video.samples.map((sample) => sample.pts), [0, 20, 40, 60, 80, 100]);
  await assert.rejects(() => demux(asFile(bytes), { timeline: 'movie' }), TypeError);
});


test('edited identities require supported bounded decode and composition tables', async () => {
  for (const version of [0, 1]) {
    const bytes = plainFile({ tracks: [{ ...VIDEO, compositions: [[6, 0]], cttsVersion: version,
      editBoxes: editList([{ duration: 200 }]) }],
    }).bytes;
    const expected = await demux(asFile(bytes));
    for (const [type, field, value] of [
      ['stts', 8, 1], ['stts', 11, 1], ['ctts', 8, 2], ['ctts', 11, 1], ['tkhd', 8, 2],
    ]) {
      // Mutate only a literal full-box header, leaving all row bytes intact.
      // Raw inspection deliberately keeps interpreting those bytes as before.
      const unknown = bytes.slice();
      unknown[findBoxOffset(unknown, type) + field] |= value;
      await refusesTimeline(unknown, 'read.editinvalid');
      assert.deepEqual(await demux(asFile(unknown), { timeline: 'media' }), expected);
    }
    const incomplete = bytes.slice();
    new DataView(incomplete.buffer).setUint32(findBoxOffset(incomplete, 'ctts') + 16, 5);
    await refusesTimeline(incomplete, 'read.editinvalid');
    assert.deepEqual(await demux(asFile(incomplete), { timeline: 'media' }), expected);
    for (const type of ['stts', 'ctts']) {
      const short = bytes.slice();
      const at = findBoxOffset(short, type), view = new DataView(short.buffer);
      view.setUint32(at, view.getUint32(at) - 1);
      await refusesTimeline(short, 'read.editinvalid');
    }
  }
});

test('edited fragment proofs support both clock and composition versions without guessing new ones', async () => {
  for (const tfdtVersion of [0, 1]) {
    for (const trunVersion of [0, 1]) {
      const bytes = fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO, tkhdVersion: tfdtVersion,
        editBoxes: editList([{ duration: 0 }]) }], fragments: [{ runs: [{ trackId: 1,
        baseDecodeTime: 0, tfdtVersion, trunVersion,
        samples: [{ size: 30, composition: 0 }, { size: 20, composition: 0 }, { size: 10, composition: 0 }],
      }] }],
      });
      const expected = await demux(asFile(bytes));
      assert.deepEqual(expected.video.samples.map((sample) => sample.pts), [0, 20, 40]);
      for (const [type, field, value] of [
        ['trex', 8, 1], ['trex', 11, 1], ['tfhd', 8, 1], ['tfhd', 11, 4],
        ['tfdt', 8, 2], ['tfdt', 11, 1], ['trun', 8, 2], ['trun', 11, 2],
      ]) {
        const unknown = bytes.slice();
        unknown[findBoxOffset(unknown, type) + field] |= value;
        await refusesTimeline(unknown, 'read.editinvalid');
        assert.deepEqual(await demux(asFile(unknown), { timeline: 'media' }), expected);
      }
    }
  }
});

test('edited fragment proofs cannot lose malformed records or count an empty-duration run', async () => {
  const bytes = fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
    editBoxes: editList([{ duration: 0 }]) }], fragments: [{ runs: [{ trackId: 1,
    baseDecodeTime: 0, samples: [{ size: 30 }, { size: 20 }, { size: 10 }],
  }] }],
  });
  for (const type of ['trex', 'tfhd', 'tfdt', 'trun', 'traf']) {
    const short = bytes.slice();
    const at = findBoxOffset(short, type), view = new DataView(short.buffer);
    view.setUint32(at, view.getUint32(at) - 1);
    await refusesTimeline(short, 'read.editinvalid');
    const oversized = bytes.slice();
    new DataView(oversized.buffer).setUint32(at, 0x7fffffff);
    await refusesTimeline(oversized, 'read.editinvalid');
  }
  const empty = bytes.slice();
  empty[findBoxOffset(empty, 'tfhd') + 9] |= 1; // duration-is-empty, with three literal sample rows
  await refusesTimeline(empty, 'read.editinvalid');
  const missing = renameBox(bytes, 'tfhd', 'free');
  await refusesTimeline(missing, 'read.editinvalid');
});

/* ------------------------------------------- edits that hide nothing at all */

/**
 * Six frames stored I P B B P B and shown I B B P B P, the way x264 writes
 * them. A version-zero `ctts` cannot hold a negative offset, so every frame is
 * shown two frames late and the first picture is at 40, not at zero.
 */
const REORDERED = { ...VIDEO, compositions: [[1, 40], [1, 80], [2, 20], [1, 60], [1, 20]] };

test('an edit that starts at the first picture is a shift, and the pictures are put back on zero', async () => {
  // What ffmpeg writes for every file with B-frames: begin at the first
  // picture's own time and run the track's whole length. Refusing it refused
  // most of the MP4s there are.
  for (const version of [0, 1]) {
    const { bytes, layout } = plainFile({ tracks: [{ ...REORDERED, cttsVersion: version,
      editBoxes: editList([{ duration: 200, mediaTime: 40 }], { version }) }] });
    const { video, duration } = await demux(asFile(bytes));
    assert.equal(duration, 0.2);
    assert.deepEqual(video.samples.map((sample) => sample.dts), [0, 20, 40, 60, 80, 100]);
    assert.deepEqual(video.samples.map((sample) => sample.pts), [0, 60, 20, 40, 100, 80]);
    assert.deepEqual(video.samples.map((sample) => sample.offset), layout[0].offsets);
    // Raw inspection is still raw: it reads the tables and not the movie.
    const raw = await demux(asFile(bytes), { timeline: 'media' });
    assert.deepEqual(raw.video.samples.map((sample) => sample.pts), [40, 100, 60, 80, 140, 120]);
  }
});

test('a start that is not the first picture still hides or cuts something, and is refused', async () => {
  for (const entries of [
    [{ duration: 200, mediaTime: 60 }],  // begins a frame late: the first picture is hidden
    [{ duration: 200, mediaTime: 41 }],  // begins a tick late: the first picture is clipped
    [{ duration: 200, mediaTime: 20 }],  // begins early, so the same length ends before the last picture does
    [{ duration: 180, mediaTime: 40 }],  // begins in the right place and stops short
    [{ duration: 200, mediaTime: 40, rate: 0x00008000 }],
  ]) {
    await refusesTimeline(plainFile({ tracks: [{ ...REORDERED, editBoxes: editList(entries) }] }).bytes);
  }
});

test('a shifted start is proved against the fragments too', async () => {
  // I P B in decode order, shown I B P, each two frames late.
  const fragments = [{ runs: [{ trackId: 1, baseDecodeTime: 0, samples: [
    { size: 30, composition: 40 }, { size: 20, composition: 60 }, { size: 10, composition: 20 }] }] }];
  for (const duration of [0, 100]) {
    const bytes = fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
      editBoxes: editList([{ duration, mediaTime: 40 }]) }], fragments });
    const { video } = await demux(asFile(bytes));
    assert.deepEqual(video.samples.map((sample) => sample.pts), [0, 40, 20]);
    assert.deepEqual(video.samples.map((sample) => sample.dts), [0, 20, 40]);
  }
  await refusesTimeline(fragmentedFile({ tracks: [{ ...FRAGMENTED_VIDEO,
    editBoxes: editList([{ duration: 0, mediaTime: 60 }]) }], fragments }));
});

test('a length rounded up to the movie clock covers the track, and one rounded down cuts it', async () => {
  // Six frames of 29.97 fps are 200.2 ms, which a movie clock in milliseconds
  // cannot say. ffmpeg wrote that clock for years and rounds up.
  const ntsc = { ...VIDEO, timescale: 30000, duration: 6006, deltas: [[6, 1001]] };
  const accepted = await demux(asFile(plainFile({ tracks: [{ ...ntsc,
    editBoxes: editList([{ duration: 201 }]) }] }).bytes));
  assert.equal(accepted.video.samples.length, 6);
  assert.equal(accepted.video.samples[0].pts, 0);
  for (const duration of [200, 202]) {
    await refusesTimeline(plainFile({ tracks: [{ ...ntsc, editBoxes: editList([{ duration }]) }] }).bytes);
  }
  // Both at once, which is the ordinary case: B-frames at 29.97 fps.
  const both = await demux(asFile(plainFile({ tracks: [{ ...ntsc,
    compositions: [[1, 2002], [1, 4004], [2, 1001], [1, 3003], [1, 1001]],
    editBoxes: editList([{ duration: 201, mediaTime: 2002 }]) }] }).bytes));
  assert.deepEqual(both.video.samples.map((sample) => sample.pts), [0, 3003, 1001, 2002, 5005, 4004]);
});

test('unevenly spaced frames are covered by an edit measured either way, and by nothing shorter', async () => {
  // Four frames stored I P B P and shown I B P P, with a gap that changes
  // halfway. Decoded, the gaps come to 80; shown, the last picture begins at
  // 70 and ends at 100. ffmpeg writes the second number for a phone clip.
  const uneven = { ...VIDEO, sizes: [100, 40, 30, 20], keyframes: [1],
    duration: 80, deltas: [[2, 10], [2, 30]], compositions: [[1, 20], [1, 50], [1, 10], [1, 40]], cttsVersion: 1 };
  const read = async (duration, mediaTime = 20) => demux(asFile(plainFile({ movieTimescale: VIDEO.timescale,
    tracks: [{ ...uneven, editBoxes: editList([{ duration, mediaTime }]) }] }).bytes));
  for (const duration of [80, 88, 90]) {
    const { video } = await read(duration);
    assert.deepEqual(video.samples.map((sample) => sample.pts), [0, 40, 10, 70]);
    // How long it plays, which is what a caller measures the last frame by.
    assert.equal(video.duration, 100);
  }
  for (const [duration, mediaTime] of [[79, 20], [102, 20], [80, 30], [80, 10]]) {
    await assert.rejects(() => read(duration, mediaTime), UnsupportedTimeline);
  }
});

/** Three packets of sound, a tenth of a second each, beside the six pictures. */
const SOUND = {
  id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000,
  duration: 14400, sizes: [20, 30, 40], deltas: [[3, 4800]],
};

test('a sound edit that starts on a packet is read without the packets in front of it', async () => {
  // What ffmpeg writes for all the AAC it encodes: the first packet primes
  // the decoder, and the edit starts after it and plays the rest. Refusing
  // that turned away most MP4s that have sound.
  for (const version of [0, 1]) {
    for (const [mediaTime, duration, kept] of [[4800, 200, 2], [9600, 100, 1]]) {
      const { bytes, layout } = plainFile({ tracks: [VIDEO,
        { ...SOUND, editBoxes: editList([{ duration, mediaTime }], { version }) }] });
      const { video, audio } = await demux(asFile(bytes));
      // The hidden packets are not handed over at all, so no caller can
      // decode them or write them into a new file.
      assert.equal(audio.samples.length, kept);
      assert.deepEqual(audio.samples.map((sample) => sample.offset), layout[1].offsets.slice(3 - kept));
      assert.deepEqual(audio.samples.map((sample) => sample.size), SOUND.sizes.slice(3 - kept));
      // What is left starts at zero and is as long as the edit says, so it is
      // in step with a picture that was never moved.
      assert.deepEqual(audio.samples.map((sample) => sample.dts), [0, 4800].slice(0, kept));
      assert.deepEqual(audio.samples.map((sample) => sample.pts), [0, 4800].slice(0, kept));
      assert.equal(audio.duration, kept * 4800);
      assert.deepEqual(video.samples.map((sample) => sample.offset), layout[0].offsets);
    }
  }
  // A last packet cut short by its own duration, as an encoder writes one
  // when the sound does not end on a packet: 0.25 s is two packets and a half.
  const short = { ...SOUND, duration: 16800, sizes: [20, 30, 40, 50], deltas: [[3, 4800], [1, 2400]] };
  const { audio } = await demux(asFile(plainFile({ tracks: [VIDEO,
    { ...short, editBoxes: editList([{ duration: 250, mediaTime: 4800 }]) }] }).bytes));
  assert.deepEqual(audio.samples.map((sample) => sample.dts), [0, 4800, 9600]);
  assert.equal(audio.duration, 12000);
  // Raw inspection still sees the track as it is stored.
  const stored = await demux(asFile(plainFile({ tracks: [VIDEO,
    { ...SOUND, editBoxes: editList([{ duration: 200, mediaTime: 4800 }]) }] }).bytes), { timeline: 'media' });
  assert.equal(stored.audio.samples.length, 3);
  assert.equal(stored.audio.duration, 14400);
});

test('a sound edit rounded down to a millisecond clock still starts on its packet', async () => {
  // A Matroska file remuxed: its priming packet is 1024 samples of 48 kHz,
  // which is 21.3 ms, and the edit says 21. The packet goes, as it would have.
  const primed = { ...SOUND, duration: 3072, deltas: [[3, 1024]] };
  const read = (mediaTime, duration) => demux(asFile(plainFile({ tracks: [VIDEO,
    { ...primed, editBoxes: editList([{ duration, mediaTime }]) }] }).bytes));
  const { audio } = await read(1008, 43);
  assert.deepEqual(audio.samples.map((sample) => sample.dts), [0, 1024]);
  assert.equal(audio.duration, 2048);
  // A whole tick early leaves sound that would be lost, and any amount late
  // hides sound in the packet that would be handed over.
  for (const mediaTime of [976, 1025, 1040]) {
    await assert.rejects(() => read(mediaTime, 43), UnsupportedTimeline);
  }
});

test('QuickTime sound is described the way an MP4 describes it', async () => {
  // An iPhone's MOV: a version 1 entry, 16 bytes longer, with the `esds`
  // inside a `wave`. Version 2 is 36 bytes longer and moves the numbers.
  const esds = full('esds', 0, 0, new Uint8Array([3, 1, 2]));
  const wave = box('wave', box('frma', ascii('mp4a')), box('mp4a', zeros(4)), esds, zeros(8));
  const head = (version, channels, rate) => concat(zeros(6), u16be(1), u16be(version), zeros(6),
    u16be(channels), u16be(16), u16be(0xfffe), u16be(0), u32be(rate));
  const rate64 = new Uint8Array(8);
  new DataView(rate64.buffer).setFloat64(0, 48000);
  const plain = box('mp4a', head(0, 1, 48000 * 65536).map((byte, i) => (i === 20 || i === 21 ? 0 : byte)), esds);
  for (const entry of [
    box('mp4a', head(1, 1, 48000 * 65536), zeros(16), wave),
    box('mp4a', head(2, 3, 65536), u32be(72), rate64, u32be(1), zeros(20), wave),
  ]) {
    const { audio } = await demux(asFile(plainFile({ tracks: [VIDEO, { ...SOUND, entry }] }).bytes));
    assert.deepEqual(audio.sampleEntry, plain);
    assert.equal(audio.channels, 1);
    assert.equal(audio.sampleRate, 48000);
  }
  // Nothing recognisable inside is carried as it was found.
  const odd = box('mp4a', head(1, 2, 48000 * 65536), zeros(16));
  const { audio } = await demux(asFile(plainFile({ tracks: [VIDEO, { ...SOUND, entry: odd }] }).bytes));
  assert.deepEqual(audio.sampleEntry, odd);
});

test('a sound edit that hides part of a packet, or anything but the start, is still refused', async () => {
  for (const entries of [
    [{ duration: 200, mediaTime: 1024 }],   // partway through the first packet
    [{ duration: 180, mediaTime: 5760 }],   // partway through the second
    [{ duration: 200, mediaTime: 14400 }],  // where the track ends, on no packet
    [{ duration: 199, mediaTime: 4800 }],   // the start skipped and the end cut as well
    [{ duration: 100, mediaTime: 4800 }],   // the same, by a whole packet
    [{ duration: 202, mediaTime: 4800 }],   // longer than what is left to play
    [{ duration: 200, mediaTime: 4800, rate: 0x00008000 }],
    [{ duration: 50, mediaTime: -1 }, { duration: 200, mediaTime: 4800 }], // and starting late
  ]) {
    await refusesTimeline(plainFile({ tracks: [VIDEO, { ...SOUND, editBoxes: editList(entries) }] }).bytes);
  }
  // A picture is never read this way: the frames in front of an edit are the
  // ones the first frame shown is decoded from. Every frame here is a
  // keyframe on a frame boundary, and it is refused all the same.
  await refusesTimeline(plainFile({ tracks: [
    { ...VIDEO, keyframes: [1, 2, 3, 4, 5, 6], editBoxes: editList([{ duration: 167, mediaTime: 20 }]) }] }).bytes);
});

test('a sound edit that starts on a packet is read from fragments too', async () => {
  const sound = {
    id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000, duration: 0,
    defaultDuration: 4800, defaultSize: 50, defaultFlags: 0,
  };
  const fragments = [{ runs: [
    { trackId: 1, baseDecodeTime: 0, samples: [{ size: 100 }, { size: 40 }] },
    { trackId: 2, baseDecodeTime: 0, samples: [{ size: 50 }, { size: 60 }, { size: 70 }] },
  ] }];
  const plain = fragmentedFile({ tracks: [FRAGMENTED_VIDEO, sound], fragments });
  const whole = await demux(asFile(plain));
  for (const duration of [0, 200]) {
    const edited = fragmentedFile({ tracks: [FRAGMENTED_VIDEO,
      { ...sound, editBoxes: editList([{ duration, mediaTime: 4800 }]) }], fragments });
    const { audio } = await demux(asFile(edited));
    assert.deepEqual(audio.samples.map((sample) => sample.dts), [0, 4800]);
    assert.deepEqual(audio.samples.map((sample) => sample.size), [60, 70]);
    // The same bytes as the second and third packets of the file with no
    // edit, further along by the size of the edit box in front of them.
    assert.deepEqual(audio.samples.map((sample) => sample.offset),
      whole.audio.samples.slice(1).map((sample) => sample.offset + edited.length - plain.length));
    assert.equal(audio.duration, 9600);
  }
  await refusesTimeline(fragmentedFile({ tracks: [FRAGMENTED_VIDEO,
    { ...sound, editBoxes: editList([{ duration: 0, mediaTime: 1024 }]) }], fragments }));
});

test('a caller that reads no sound is not refused for how the sound is edited', async () => {
  // A sound track that starts a twentieth of a second after the picture: an
  // empty edit, then the track. A tool that carries sound would have to carry
  // that wait into what it writes, and refuses the file. A tool that saves
  // stills never opens the track at all.
  const sound = {
    id: 2, handler: 'soun', entry: audioEntry('mp4a'), timescale: 48000,
    duration: 9600, sizes: [20, 20], deltas: [[2, 4800]],
    editBoxes: editList([{ duration: 50, mediaTime: -1 }, { duration: 200 }]),
  };
  const { bytes, layout } = plainFile({ tracks: [VIDEO, sound] });
  await refusesTimeline(bytes);
  const pictures = await demux(asFile(bytes), { audio: false });
  assert.equal(pictures.audio, null);
  assert.equal(pictures.duration, 0.2);
  assert.deepEqual(pictures.video.samples.map((sample) => sample.offset), layout[0].offsets);
  // The picture's own timeline is held to the same rule as ever.
  await assert.rejects(() => demux(asFile(plainFile({ tracks: [
    { ...VIDEO, editBoxes: editList([{ duration: 100, mediaTime: 20 }]) }, sound] }).bytes), { audio: false }),
  (error) => error instanceof UnsupportedTimeline && error.reason === 'read.edits');
  // And a sound track whose edit box is broken is still a broken file.
  await assert.rejects(() => demux(asFile(plainFile({ tracks: [VIDEO,
    { ...sound, editBoxes: box('edts') }] }).bytes), { audio: false }),
  (error) => error instanceof UnsupportedTimeline && error.reason === 'read.editinvalid');
});

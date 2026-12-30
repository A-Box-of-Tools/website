/**
 * A new video holding only what a player shows of an edited one.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/visible-copy.js and
 * the build copies it to <tool>/src/shared/visible-copy.js for the tools that
 * ask for it with `js_parts = ["visible-copy", "visible-copy-ui",
 * "picture-budget", "reencode-video", "mp4-reader", "mp4-writer", "mp4-boxes",
 * "aac", "frame-canvas", "video-support", "codec-support",
 * "codec-support-worker", "webcodecs", "errors", ...]`.
 *
 * A cut made without re-encoding cannot begin between two keyframes, so the
 * file keeps the frames in front of the mark and an edit list says not to show
 * them. mp4-reader refuses such a file, because a tool that worked from its raw
 * samples would bring back footage somebody cut out. That refusal is right and
 * it is also a dead end: the file plays everywhere else, and the trimmer on
 * this site writes files like it. This is the way on. It applies the edit list
 * once, properly, and what comes out has no edit list at all.
 *
 * WHAT IS COPIED AND WHAT IS ENCODED
 *
 *   - The picture is copied, untouched, when the frames shown are one unbroken
 *     run in the file that begins on a keyframe. That is every file refused
 *     only for its sound, and every cut that happened to land on a keyframe.
 *   - Otherwise it is encoded again, because the first frame shown depends on
 *     hidden ones. Those are decoded, and closed without being drawn.
 *   - The sound is always copied. A packet the edit hides any part of is left
 *     out whole, so no hidden sound survives, and packets stay within one
 *     packet, about 20 ms, of where they were. That is less than anybody can
 *     hear against a picture, and it needs no AAC encoder, which is what
 *     several browsers lack.
 *
 * WHAT IT WILL NOT DO
 *
 * An edit list that repeats or reorders the media, or plays it at another
 * speed, is still refused: see readShown in mp4-reader.js. A gap with nothing
 * to show is filled by holding the picture before it, or the first one.
 */

import { demux } from './mp4-reader.js';
import { Mp4Writer } from './mp4-writer.js';
import { audioDecoderConfig } from './aac.js';
import { reencodeVideo, VIDEO_TIMESCALE } from './reencode-video.js';
import { outputFrame, pictureBitrate } from './picture-budget.js';
import { averageFps, decoderConfig, micros } from './webcodecs.js';
import { canDecode, hasEncoder, hasWebCodecs, pickH264Codec } from './video-support.js';

/** An encode of an encode needs more room than the first one to look the same. */
const SECOND_GENERATION = 1.5;

/** The longest hole in the sound that may simply be closed up, in seconds: this,
    or one packet where packets are longer. */
const CLOSABLE = 0.025;

/**
 * One AAC-LC packet of silence, for a sound track that starts later than the
 * picture. By channel count; anything wider has no gap filled.
 */
const SILENCE = {
  1: new Uint8Array([0x00, 0xc8, 0x00, 0x80, 0x23, 0x80]),
  2: new Uint8Array([0x21, 0x00, 0x49, 0x90, 0x02, 0x19, 0x00, 0x23, 0x80]),
};

/* ------------------------------------------------------------ the picture */

/**
 * The frames a player shows, and when.
 *
 * A frame is on screen until the next one, so the one an edit starts partway
 * through is shown, from the start of the edit. A frame that would be on
 * screen for less than a tick of the movie clock is not: an edit's length is
 * rounded to that clock, and the excess must not let a hidden frame in.
 *
 * @param {object} video  a track from demux() with `timeline: 'edited'`
 * @returns {{frames: {index: number, time: number}[], end: number}} by time,
 *   in seconds, the first of them always at zero
 */
export function shownPictures(video) {
  const { samples, shown, timescale } = video;
  const order = samples.map((sample, index) => ({ index, pts: sample.pts }))
    .sort((a, b) => a.pts - b.pts);
  const last = samples[samples.length - 1];
  const tail = Math.max(1, video.duration - last.dts);
  const seen = new Set();
  const frames = [];
  let end = 0;

  for (const { from, to, at, tick } of shown) {
    order.forEach(({ index, pts }, i) => {
      const until = Math.min(to, order[i + 1]?.pts ?? pts + tail);
      const start = Math.max(from, pts);
      if (until <= start || (Number.isFinite(to) && to - start < tick)) return;
      end = at + (until - from) / timescale;
      if (seen.has(index)) return;
      seen.add(index);
      frames.push({ index, time: at + (start - from) / timescale });
    });
  }
  // Nothing on this site reads a picture that starts late, and a player shows
  // an empty screen until it does. The first frame is held there instead.
  if (frames.length) frames[0].time = 0;
  return { frames, end };
}

/**
 * Where the frames shown sit in the file, if they can be copied: one unbroken
 * run in decode order that starts on a keyframe, keeping its own spacing.
 *
 * @returns {{first: number, last: number}|null}
 */
export function copyableRun(video, frames) {
  if (!frames.length) return null;
  let first = Infinity;
  let last = -Infinity;
  for (const { index } of frames) {
    first = Math.min(first, index);
    last = Math.max(last, index);
  }
  const { samples, timescale } = video;
  if (last - first + 1 !== frames.length || !samples[first].isKey) return null;
  const zero = samples[frames[0].index].pts;
  const kept = frames.every(({ index, time }) => (
    Math.abs((samples[index].pts - zero) / timescale - time) * timescale < 0.5));
  return kept ? { first, last } : null;
}

function copiedPicture(file, video, { first, last }, { frames, end }) {
  const zero = video.samples[frames[0].index].pts;
  const start = video.samples[first].dts;
  const run = video.samples.slice(first, last + 1);
  // Decoded from zero and shown from zero: a frame shown before it decodes is
  // a signed composition offset, which needs no edit list to say.
  const samples = run.map((sample, i) => ({
    data: { file, offset: sample.offset, size: sample.size },
    isKey: sample.isKey,
    dts: sample.dts - start,
    pts: sample.pts - zero,
    duration: i + 1 < run.length ? run[i + 1].dts - sample.dts : 0,
  }));
  const tail = samples[samples.length - 1];
  tail.duration = Math.max(1, Math.round(end * video.timescale) - tail.dts);
  return {
    timescale: video.timescale,
    sampleEntry: video.sampleEntry,
    matrix: video.matrix,
    width: video.trackWidth,
    height: video.trackHeight,
    samples,
  };
}

/** What an encode needs decoded: from the keyframe before, to the last shown. */
function decodeRun(video, frames) {
  const { samples } = video;
  const earliest = samples[frames[0].index].pts;
  let lowest = Infinity;
  let last = 0;
  for (const { index } of frames) {
    lowest = Math.min(lowest, index);
    last = Math.max(last, index);
  }
  let first = 0;
  for (let i = lowest; i > 0; i -= 1) {
    // A keyframe shown after the frame wanted is no use to it: frames stored
    // behind such a keyframe and shown in front of it need the group before.
    if (samples[i].isKey && samples[i].pts <= earliest) { first = i; break; }
  }
  return samples.slice(first, last + 1);
}

function encodeSettings(video, { frames, end }) {
  const frame = outputFrame(video);
  const bytes = frames.reduce((sum, { index }) => sum + video.samples[index].size, 0);
  const fps = averageFps(video);
  return {
    frame,
    fps,
    bitrate: pictureBitrate({
      ...frame, fps, codec: video.codec,
      sourceBitrate: bytes * 8 / Math.max(0.1, end) * SECOND_GENERATION,
    }),
  };
}

/* -------------------------------------------------------------- the sound */

/**
 * The packets a player plays, laid end to end.
 *
 * Every packet is a whole number of ticks long and starts where the last one
 * stops, so the choice at each edit is which whole packets come closest to
 * what it asks for without reaching outside it.
 *
 * @param {object} audio  a track from demux() with `timeline: 'edited'`
 * @param {Uint8Array|null} silence  one packet of it, or null
 * @returns {{sample: object|null, dts: number, duration: number}[]|null}
 *   `sample` is null for silence; null altogether when there is a hole in the
 *   sound that cannot be filled
 */
export function shownPackets(audio, silence) {
  const { samples, shown, timescale } = audio;
  const lengths = samples.map((sample, i) => (samples[i + 1]?.dts ?? audio.duration) - sample.dts);
  if (lengths.length > 1 && !(lengths[lengths.length - 1] > 0)) {
    lengths[lengths.length - 1] = lengths[lengths.length - 2];
  }
  const typical = lengths[0];
  if (!(typical > 0)) return null;

  const out = [];
  let clock = 0;
  for (const { from, to, at, tick } of shown) {
    let i = samples.findIndex((sample) => sample.dts >= from);
    if (i < 0) continue;
    const wanted = at * timescale + samples[i].dts - from;
    const missing = Math.round((wanted - clock) / typical);
    if (missing > 0 && silence) {
      for (let n = 0; n < missing; n += 1) {
        out.push({ sample: null, dts: clock, duration: typical });
        clock += typical;
      }
    } else if (missing > 0 && wanted - clock > Math.max(typical, CLOSABLE * timescale)) {
      return null;
    } else if (missing < 0) {
      i -= missing;
    }
    for (; i < samples.length && samples[i].dts + lengths[i] < to + tick; i += 1) {
      if (!(lengths[i] > 0)) return null;
      out.push({ sample: samples[i], dts: clock, duration: lengths[i] });
      clock += lengths[i];
    }
  }
  return out;
}

function silenceFor(audio) {
  const config = audioDecoderConfig(audio);
  return config?.codec === 'mp4a.40.2' ? SILENCE[config.numberOfChannels] ?? null : null;
}

/* --------------------------------------------------------------- the copy */

/**
 * What it would take to make the copy, or null when it cannot be made here.
 *
 * Asked before anything is offered, so that a button is never put in front of
 * somebody whose browser then says no.
 *
 * @param {File} file
 * @param {{audio?: boolean}} [options]  false for a tool that never opens the
 *   sound, so that the sound cannot be what stands in the way
 */
export async function planVisibleCopy(file, { audio: wantAudio = true } = {}) {
  const { video, audio } = await demux(file, { timeline: 'edited', audio: wantAudio });
  const pictures = shownPictures(video);
  if (!pictures.frames.length) return null;

  let packets = [];
  if (audio) {
    packets = shownPackets(audio, silenceFor(audio));
    if (!packets) return null;
  }

  const plan = { video, audio, pictures, packets, run: copyableRun(video, pictures.frames) };
  if (plan.run) return plan;

  if (!hasWebCodecs() || !hasEncoder() || !await canDecode(decoderConfig(video))) return null;
  plan.settings = encodeSettings(video, pictures);
  const { frame, fps, bitrate } = plan.settings;
  const codec = await pickH264Codec({
    ...frame, bitrate, framerate: Math.max(1, Math.round(fps)),
  });
  return codec ? plan : null;
}

/**
 * @param {File} file
 * @param {object} plan  what planVisibleCopy() said of it
 * @param {{onProgress?: (fraction: number) => void, signal?: AbortSignal}} [options]
 * @returns {Promise<File>} under the same name, as an MP4
 */
export async function makeVisibleCopy(file, plan, { onProgress, signal } = {}) {
  const { video, audio, pictures, packets, run } = plan;

  let picture;
  if (run) {
    picture = copiedPicture(file, video, run, pictures);
  } else {
    const times = new Map(pictures.frames.map(({ index, time }) => (
      [micros(video.samples[index].pts, video.timescale), Math.round(time * 1_000_000)])));
    const { frame, bitrate, fps } = plan.settings;
    const encoded = await reencodeVideo({
      file,
      video: { ...video, samples: decodeRun(video, pictures.frames) },
      frame,
      bitrate,
      fps,
      placeAt: (timestamp) => times.get(timestamp) ?? null,
      onProgress: ({ done, total }) => onProgress?.(total ? Math.min(1, done / total) : 0),
      signal,
    });
    const tail = encoded.samples[encoded.samples.length - 1];
    tail.duration = Math.max(1, Math.round(pictures.end * VIDEO_TIMESCALE) - tail.dts);
    picture = {
      timescale: VIDEO_TIMESCALE,
      sampleEntry: encoded.sampleEntry,
      matrix: null,
      width: frame.width << 16,
      height: frame.height << 16,
      samples: encoded.samples,
    };
  }

  const writer = new Mp4Writer();
  const { samples, ...spec } = picture;
  const videoTrack = writer.addTrack({ kind: 'vide', ...spec });
  for (const sample of samples) videoTrack.addSample(sample);

  if (packets.length) {
    const silence = silenceFor(audio);
    const audioTrack = writer.addTrack({
      kind: 'soun', timescale: audio.timescale, sampleEntry: audio.sampleEntry,
    });
    for (const { sample, dts, duration } of packets) {
      audioTrack.addSample({
        data: sample ? { file, offset: sample.offset, size: sample.size } : silence,
        isKey: true,
        dts,
        pts: dts,
        duration,
      });
    }
  }

  const copy = new File([writer.finalize()], `${file.name.replace(/\.[^.]*$/, '')}.mp4`,
    { type: 'video/mp4' });
  // The tool is about to be handed this. Held to the same reading as any other
  // file, so a copy that is itself refused is a failure here and not a loop.
  await demux(copy, { audio: Boolean(audio) });
  return copy;
}

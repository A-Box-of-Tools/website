/**
 * A reader for ISO base media files - MP4, M4V and MOV.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/mp4-reader.js and the
 * build copies it to <tool>/src/shared/mp4-reader.js for every tool that asks
 * for it with `js_parts = ["mp4-reader", ...]` - six of them: the cropper, the
 * frame grabber, the time-lapse maker, the GIF maker, the trimmer and the
 * reverser. It was six copies in two variants until the tests could follow a
 * `./shared/` import; see tests/js/resolve-shared.mjs.
 *
 * It exists so a video can be worked on from its frames rather than from a
 * playback of them. Once the frames are laid out as a list - where each one
 * is, how big it is, when it is shown, and whether it can be decoded without
 * the one before it - a trim is choosing a run of that list and writing it
 * back with nothing decoded; a crop, a reverse or a time-lapse is handing the
 * right samples to a decoder in the right order; a frame grab is one sample
 * and the keyframe in front of it. The alternative - playing the file and
 * recording what comes out - accepts more containers but costs real time and
 * re-encodes everything, so it is every tool's fallback rather than its first
 * choice.
 *
 * The trim and reverse tools write the original frames back untouched, so the
 * whole sample entry and the display matrix beside it are carried out of here
 * verbatim for them. The re-encoding tools never read those two fields and
 * carry a copy of a few dozen bytes for it, which is the price of one reader.
 *
 * Written by hand, like the muxer beside it, because this project has no
 * dependencies and no build step: what is in this folder is byte for byte what
 * the browser runs.
 *
 * It reads both layouts an MP4 comes in: the plain one, where one table at the
 * front says where every sample is, and the fragmented one, where each fragment
 * carries its own small table. The second is what a browser's own MediaRecorder
 * writes, and what a lot of camera and streaming software writes, so refusing
 * it would have sent a great many ordinary files down the slow path.
 *
 * Scope, and what it deliberately does not do:
 *   - Encrypted tracks are refused: nothing here can decrypt them, and a
 *     garbled result is worse than an honest refusal.
 *   - An incoming edit list must show the whole track, once, at its own
 *     speed. Trims, gaps and repeats are refused because exposing their raw
 *     samples can reveal hidden media. Four edits are read. Three hide
 *     nothing: one that starts where the track's first picture does, which is
 *     how every file with B-frames says "begin at zero", one whose length
 *     was rounded up to a coarser movie clock, and one measured to the end of
 *     the last picture shown where the frames are unevenly spaced, which is
 *     how phones and screen recorders write. The fourth hides whole packets
 *     at the start of a sound track, which is how an encoder keeps its
 *     priming from being played, and those packets are left out of what this
 *     returns rather than handed over. See requireIdentity and skipPriming.
 *     Everything else is refused here and offered a way on by
 *     visible-copy.js, which asks for the 'edited' reading: the raw samples
 *     with the ranges a player shows beside them. See readShown.
 *     Explicit media inspection is reserved for generated-output checks, and
 *     does not interpret the movie timeline.
 *
 * Nothing in this file can reach the network. It is handed a File and returns a
 * description of what is in it.
 */

/**
 * Thrown when the file is well-formed but out of this demuxer's scope.
 *
 * `reason` is a phrase key, not a sentence: this module is copied byte for
 * byte into six tools and fifteen languages, so the sentence lives in each
 * tool's body.html and its main.js resolves the key against it. `values` carries what a sentence
 * cannot know in advance - the four characters naming a codec this reader has
 * never heard of.
 */
export class UnsupportedFile extends Error {
  constructor(reason, values) {
    super(reason);
    this.name = 'UnsupportedFile';
    this.reason = reason;
    this.values = values;
  }
}

/**
 * A timeline refusal must not become a playback fallback: a browser can ignore
 * an edit, too. Consumers report this typed condition as an incoming-file
 * refusal, while ordinary UnsupportedFile failures retain their usual fallback.
 */
export class UnsupportedTimeline extends UnsupportedFile {
  constructor(reason = 'read.edits') {
    super(reason);
    this.name = 'UnsupportedTimeline';
  }
}

/* ------------------------------------------------------------ box plumbing */

function fourcc(view, at) {
  return String.fromCharCode(
    view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3),
  );
}

/**
 * Walk the boxes between two offsets. A box that claims to run past the end of
 * its parent stops the walk rather than throwing: a truncated file should give
 * up whatever it holds up to that point rather than nothing at all.
 */
function* boxes(view, start, end) {
  let at = start;
  while (at + 8 <= end) {
    let size = view.getUint32(at);
    const type = fourcc(view, at + 4);
    let header = 8;

    if (size === 1) {
      if (at + 16 > end) return;
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) {
      size = end - at;
    }

    if (size < header || at + size > end) return;
    yield { type, start: at, body: at + header, end: at + size };
    at += size;
  }
}

function findBox(view, start, end, type) {
  for (const box of boxes(view, start, end)) {
    if (box.type === type) return box;
  }
  return null;
}

/** findBox, followed down a chain of types: findPath(view, trak, 'mdia', 'mdhd'). */
function findPath(view, box, ...types) {
  let current = box;
  for (const type of types) {
    if (!current) return null;
    current = findBox(view, current.body, current.end, type);
  }
  return current;
}

/** The version and flags of a full box, and where its payload starts. */
function fullBox(view, box) {
  return {
    version: view.getUint8(box.body),
    flags: view.getUint32(box.body) & 0xffffff,
    at: box.body + 4,
  };
}

/* -------------------------------------------------------- reading the file */

/**
 * A sliding window over a File.
 *
 * Video is the one thing this site handles that will not reliably fit in
 * memory, so sample data is never all read in at once: the demuxer hands back
 * offsets and this reads the few megabytes around the sample being asked for.
 * Samples are read in file order, so one window and a linear walk cover the
 * whole file with as many reads as there are windows.
 */
export class FileWindow {
  constructor(file, windowSize = 8 << 20) {
    this.file = file;
    this.windowSize = windowSize;
    this.start = 0;
    this.bytes = new Uint8Array(0);
  }

  /**
   * @returns {Promise<Uint8Array>} a view into the window, valid until the next
   * call - copy anything that has to outlive it.
   */
  async read(offset, length) {
    if (offset < this.start || offset + length > this.start + this.bytes.length) {
      const size = Math.max(this.windowSize, length);
      const end = Math.min(this.file.size, offset + size);
      this.start = offset;
      this.bytes = new Uint8Array(await this.file.slice(offset, end).arrayBuffer());
    }
    const at = offset - this.start;
    if (at + length > this.bytes.length) {
      throw new UnsupportedFile('read.midframe');
    }
    return this.bytes.subarray(at, at + length);
  }
}

/** Read the top-level boxes without reading the file they are in. */
async function topLevel(file) {
  const found = [];
  let at = 0;

  while (at + 8 <= file.size) {
    const head = new DataView(await file.slice(at, Math.min(file.size, at + 16)).arrayBuffer());
    if (head.byteLength < 8) break;

    let size = head.getUint32(0);
    const type = fourcc(head, 4);
    let header = 8;

    if (size === 1) {
      if (head.byteLength < 16) break;
      size = Number(head.getBigUint64(8));
      header = 16;
    } else if (size === 0) {
      size = file.size - at;
    }

    if (size < header) break;
    found.push({ type, start: at, body: at + header, end: at + size });
    at += size;
  }

  return found;
}

/* ----------------------------------------------------------- codec strings */

const hex = (n) => n.toString(16).padStart(2, '0');

/** avcC -> "avc1.640028", the string VideoDecoder wants. */
export function avcCodec(prefix, config) {
  if (config.length < 4) throw new UnsupportedFile('read.avcshort');
  return `${prefix}.${hex(config[1])}${hex(config[2])}${hex(config[3])}`;
}

/**
 * hvcC -> "hvc1.1.6.L93.B0".
 *
 * The compatibility flags are written in reverse bit order, per RFC 6381, and
 * trailing zero constraint bytes are dropped. Both are easy to get wrong, and
 * getting either wrong produces a string the browser rejects outright - which
 * at least fails loudly rather than decoding something else.
 */
export function hevcCodec(prefix, config) {
  if (config.length < 13) throw new UnsupportedFile('read.hevcshort');

  const space = ['', 'A', 'B', 'C'][(config[1] >> 6) & 0x3];
  const tier = ((config[1] >> 5) & 0x1) ? 'H' : 'L';
  const profile = config[1] & 0x1f;

  let compat = 0;
  for (let i = 0; i < 4; i++) compat = (compat << 8) | config[2 + i];
  let reversed = 0;
  for (let i = 0; i < 32; i++) reversed = (reversed << 1) | ((compat >>> i) & 1);

  const constraints = [];
  for (let i = 6; i <= 11; i++) constraints.push(config[i]);
  while (constraints.length && constraints[constraints.length - 1] === 0) constraints.pop();

  return [
    `${prefix}.${space}${profile}`,
    (reversed >>> 0).toString(16),
    `${tier}${config[12]}`,
    ...constraints.map((byte) => byte.toString(16).toUpperCase()),
  ].join('.');
}

/** av1C -> "av01.0.08M.08". */
export function av1Codec(config) {
  if (config.length < 3) throw new UnsupportedFile('read.av1short');
  const profile = (config[1] >> 5) & 0x7;
  const level = config[1] & 0x1f;
  const tier = ((config[2] >> 7) & 0x1) ? 'H' : 'M';
  const high = (config[2] >> 6) & 0x1;
  const twelve = (config[2] >> 5) & 0x1;
  const depth = high ? (twelve ? 12 : 10) : 8;
  return `av01.${profile}.${String(level).padStart(2, '0')}${tier}.${String(depth).padStart(2, '0')}`;
}

/** vpcC -> "vp09.00.41.08". */
function vp9Codec(view, box) {
  const { at } = fullBox(view, box);
  const profile = view.getUint8(at);
  const level = view.getUint8(at + 1);
  const depth = (view.getUint8(at + 2) >> 4) & 0xf;
  return `vp09.${String(profile).padStart(2, '0')}.${String(level).padStart(2, '0')}`
    + `.${String(depth).padStart(2, '0')}`;
}

/* ------------------------------------------------------------ sample table */

/**
 * Turn one stbl into a flat list of samples.
 *
 * Every one of these tables is a compression of the same fact - where a sample
 * is, how big it is, and when it is shown - so this is mostly bookkeeping. The
 * part worth naming is `pts`: `stts` gives decode times, and `ctts` the offset
 * to presentation time, which is how a file with B-frames stores frames in an
 * order other than the one they are watched in.
 */
function readSamples(view, stbl) {
  const stts = findBox(view, stbl.body, stbl.end, 'stts');
  const stsc = findBox(view, stbl.body, stbl.end, 'stsc');
  const stsz = findBox(view, stbl.body, stbl.end, 'stsz');
  const stco = findBox(view, stbl.body, stbl.end, 'stco')
    ?? findBox(view, stbl.body, stbl.end, 'co64');
  const ctts = findBox(view, stbl.body, stbl.end, 'ctts');
  const stss = findBox(view, stbl.body, stbl.end, 'stss');

  if (!stsz && findBox(view, stbl.body, stbl.end, 'stz2')) {
    throw new UnsupportedFile('read.compactsizes');
  }
  if (!stts || !stsc || !stsz || !stco) {
    throw new UnsupportedFile('read.sampletables');
  }

  // Sizes. A non-zero uniform size means every sample is that size and there is
  // no table at all.
  const sizesHead = fullBox(view, stsz);
  const uniform = view.getUint32(sizesHead.at);
  const count = view.getUint32(sizesHead.at + 4);
  const sizeAt = (index) => (uniform || view.getUint32(sizesHead.at + 8 + index * 4));

  // Decode times, run-length encoded.
  const times = new Float64Array(count);
  {
    const head = fullBox(view, stts);
    const entries = view.getUint32(head.at);
    let sample = 0;
    let clock = 0;
    for (let e = 0; e < entries && sample < count; e++) {
      const runs = view.getUint32(head.at + 4 + e * 8);
      const delta = view.getUint32(head.at + 8 + e * 8);
      for (let i = 0; i < runs && sample < count; i++) {
        times[sample++] = clock;
        clock += delta;
      }
    }
    // A table that ran out early leaves the remaining samples one tick apart,
    // which keeps them in order rather than stacking them on one instant.
    for (; sample < count; sample++) {
      times[sample] = clock;
      clock += 1;
    }
  }

  // Presentation offsets. Version 1 stores them signed, which is how a file
  // says a frame is shown before one that decodes ahead of it.
  const offsets = new Float64Array(count);
  if (ctts) {
    const head = fullBox(view, ctts);
    const entries = view.getUint32(head.at);
    let sample = 0;
    for (let e = 0; e < entries && sample < count; e++) {
      const runs = view.getUint32(head.at + 4 + e * 8);
      const value = head.version === 1
        ? view.getInt32(head.at + 8 + e * 8)
        : view.getUint32(head.at + 8 + e * 8);
      for (let i = 0; i < runs && sample < count; i++) offsets[sample++] = value;
    }
  }

  // Sync samples. No stss at all means every sample is a keyframe, which is
  // what an all-intra file says.
  let keyframes = null;
  if (stss) {
    const head = fullBox(view, stss);
    const entries = view.getUint32(head.at);
    keyframes = new Set();
    for (let e = 0; e < entries; e++) keyframes.add(view.getUint32(head.at + 4 + e * 4) - 1);
  }

  // Chunk offsets.
  const chunkHead = fullBox(view, stco);
  const chunkCount = view.getUint32(chunkHead.at);
  const wide = stco.type === 'co64';
  const chunkAt = (index) => (wide
    ? Number(view.getBigUint64(chunkHead.at + 4 + index * 8))
    : view.getUint32(chunkHead.at + 4 + index * 4));

  // How many samples sit in each chunk, as runs of "from this chunk onwards".
  const runsHead = fullBox(view, stsc);
  const runCount = view.getUint32(runsHead.at);
  const runs = [];
  for (let r = 0; r < runCount; r++) {
    runs.push({
      first: view.getUint32(runsHead.at + 4 + r * 12) - 1,
      perChunk: view.getUint32(runsHead.at + 8 + r * 12),
    });
  }
  if (!runs.length) throw new UnsupportedFile('read.chunktable');

  const samples = [];
  let index = 0;
  let run = 0;

  for (let chunk = 0; chunk < chunkCount && index < count; chunk++) {
    while (run + 1 < runs.length && runs[run + 1].first <= chunk) run++;
    let offset = chunkAt(chunk);

    for (let i = 0; i < runs[run].perChunk && index < count; i++) {
      const size = sizeAt(index);
      samples.push({
        offset,
        size,
        dts: times[index],
        pts: times[index] + offsets[index],
        isKey: keyframes ? keyframes.has(index) : true,
      });
      offset += size;
      index++;
    }
  }

  if (!samples.length) throw new UnsupportedFile('read.nosamples');
  return samples;
}

/* --------------------------------------------------------------- fragments */

/**
 * A fragmented file keeps no sample table in `moov` at all. Instead each `moof`
 * carries the table for the fragment behind it, and `trex` in the `moov` holds
 * the defaults those tables leave out. The result is the same flat list of
 * samples the plain layout produces, so nothing downstream has to know which
 * kind of file it came from.
 */
function fragmentDefaults(view, moov, bounds = null) {
  const defaults = new Map();
  const mvex = findBox(view, moov.body, moov.end, 'mvex');
  if (!mvex) return defaults;

  const children = bounds?.size ? proofBoxes(view, mvex.body, mvex.end) : boxes(view, mvex.body, mvex.end);
  for (const trex of children) {
    if (trex.type !== 'trex') continue;
    if (bounds?.size && trex.body + 8 > trex.end) throw new UnsupportedTimeline('read.editinvalid');
    const { at, version, flags } = fullBox(view, trex);
    const trackId = view.getUint32(at);
    if (bounds?.has(trackId) && (version !== 0 || flags || at + 20 !== trex.end || defaults.has(trackId))) {
      throw new UnsupportedTimeline('read.editinvalid');
    }
    defaults.set(trackId, {
      duration: view.getUint32(at + 8),
      size: view.getUint32(at + 12),
      flags: view.getUint32(at + 16),
    });
  }
  return defaults;
}

/**
 * Walk every `moof` in the file and add its samples to the tracks that asked
 * for them.
 *
 * @param {Map<number, object[]>} wanted  track id -> the list to append to
 * @returns {Promise<Map<number, number>>} track id -> where its clock ended up
 */
async function readFragments(file, top, defaults, wanted, bounds = null) {
  const clocks = new Map();

  for (const fragment of top) {
    if (fragment.type !== 'moof') continue;

    const bytes = new Uint8Array(
      await file.slice(fragment.start, fragment.end).arrayBuffer());
    const view = new DataView(bytes.buffer);
    const moof = { body: fragment.body - fragment.start, end: bytes.length };

    const children = bounds?.size ? proofBoxes(view, moof.body, moof.end) : boxes(view, moof.body, moof.end);
    for (const traf of children) {
      if (traf.type !== 'traf') continue;

      let records = [...boxes(view, traf.body, traf.end)];
      const tfhd = records.find((record) => record.type === 'tfhd');
      if (!tfhd) {
        // An unassigned fragment cannot prove which edited track owns its rows.
        if (bounds?.size) throw new UnsupportedTimeline('read.editinvalid');
        continue;
      }

      if (bounds?.size && tfhd.body + 8 > tfhd.end) throw new UnsupportedTimeline('read.editinvalid');
      const head = fullBox(view, tfhd);
      let at = head.at;
      const trackId = view.getUint32(at);
      at += 4;
      const extent = bounds?.get(trackId);
      if (extent) {
        records = proofBoxes(view, traf.body, traf.end);
        const width = 4 + (head.flags & 0x1 ? 8 : 0) + (head.flags & 0x2 ? 4 : 0)
          + (head.flags & 0x8 ? 4 : 0) + (head.flags & 0x10 ? 4 : 0) + (head.flags & 0x20 ? 4 : 0);
        if (head.version !== 0 || (head.flags & ~0x03003b) || head.at + width !== tfhd.end
          || records.filter((record) => record.type === 'tfhd').length !== 1) {
          throw new UnsupportedTimeline('read.editinvalid');
        }
      }

      // Without an explicit base, offsets are counted from the start of this
      // moof, which is what `default-base-is-moof` asks for and what every
      // writer that omits the flag does anyway.
      let base = fragment.start;
      if (head.flags & 0x1) { base = Number(view.getBigUint64(at)); at += 8; }
      if (head.flags & 0x2) at += 4;    // sample description index, unused: there is only one

      const fallback = defaults.get(trackId) ?? { duration: 0, size: 0, flags: 0 };
      let defaultDuration = fallback.duration;
      let defaultSize = fallback.size;
      let defaultFlags = fallback.flags;
      if (head.flags & 0x8) { defaultDuration = view.getUint32(at); at += 4; }
      if (head.flags & 0x10) { defaultSize = view.getUint32(at); at += 4; }
      if (head.flags & 0x20) { defaultFlags = view.getUint32(at); at += 4; }

      const samples = wanted.get(trackId);
      if (!samples) continue;

      let clock = clocks.get(trackId) ?? 0;
      const tfdt = records.find((record) => record.type === 'tfdt');
      if (tfdt) {
        if (extent && tfdt.body + 4 > tfdt.end) throw new UnsupportedTimeline('read.editinvalid');
        const time = fullBox(view, tfdt);
        if (extent && ((time.version !== 0 && time.version !== 1) || time.flags
          || time.at + (time.version === 1 ? 8 : 4) !== tfdt.end
          || records.filter((record) => record.type === 'tfdt').length !== 1)) {
          throw new UnsupportedTimeline('read.editinvalid');
        }
        clock = time.version === 1
          ? Number(view.getBigUint64(time.at))
          : view.getUint32(time.at);
      }

      let offset = base;
      for (const trun of records) {
        if (trun.type !== 'trun') continue;
        if (extent && trun.body + 8 > trun.end) throw new UnsupportedTimeline('read.editinvalid');

        const run = fullBox(view, trun);
        let read = run.at;
        const count = view.getUint32(read);
        read += 4;
        if (extent) {
          const prefix = (run.flags & 0x1 ? 4 : 0) + (run.flags & 0x4 ? 4 : 0);
          const width = (run.flags & 0x100 ? 4 : 0) + (run.flags & 0x200 ? 4 : 0)
            + (run.flags & 0x400 ? 4 : 0) + (run.flags & 0x800 ? 4 : 0);
          if ((run.version !== 0 && run.version !== 1) || (run.flags & ~0x000f05)
            || read + prefix + count * width !== trun.end || (count && (head.flags & 0x010000))) {
            throw new UnsupportedTimeline('read.editinvalid');
          }
        }
        if (run.flags & 0x1) { offset = base + view.getInt32(read); read += 4; }
        let firstFlags = null;
        if (run.flags & 0x4) { firstFlags = view.getUint32(read); read += 4; }

        for (let i = 0; i < count; i++) {
          let duration = defaultDuration;
          let size = defaultSize;
          let flags = i === 0 && firstFlags !== null ? firstFlags : defaultFlags;
          let composition = 0;

          if (run.flags & 0x100) { duration = view.getUint32(read); read += 4; }
          if (run.flags & 0x200) { size = view.getUint32(read); read += 4; }
          if (run.flags & 0x400) { flags = view.getUint32(read); read += 4; }
          if (run.flags & 0x800) {
            composition = run.version === 0 ? view.getUint32(read) : view.getInt32(read);
            read += 4;
          }

          samples.push({
            offset,
            size,
            dts: clock,
            pts: clock + composition,
            // Bit 16 of the sample flags is "this is not a sync sample", so a
            // fragment that says nothing about a sample is saying it is one.
            isKey: (flags & 0x10000) === 0,
          });
          if (extent) {
            if (!duration) throw new UnsupportedTimeline('read.editinvalid');
            extent.start = Math.min(extent.start, clock + composition);
            extent.end = Math.max(extent.end, clock + composition + duration);
            extent.lastStart = Math.max(extent.lastStart, clock + composition);
            extent.decodeEnd = Math.max(extent.decodeEnd, clock + duration);
          }
          offset += size;
          clock += duration;
        }
      }

      clocks.set(trackId, clock);
    }
  }

  return clocks;
}

/* ------------------------------------------------------------------ tracks */

/** The rotation a track's display matrix asks for, as 0, 90, 180 or 270. */
function rotationOf(view, at) {
  const a = view.getInt32(at) / 65536;
  const b = view.getInt32(at + 4) / 65536;
  const c = view.getInt32(at + 12) / 65536;
  const d = view.getInt32(at + 16) / 65536;

  if (a === 0 && d === 0) {
    if (b === 1 && c === -1) return 90;
    if (b === -1 && c === 1) return 270;
  }
  if (a === -1 && d === -1) return 180;
  return 0;
}

const VIDEO_ENTRIES = new Set(['avc1', 'avc3', 'hvc1', 'hev1', 'av01', 'vp09']);

function readVideoTrack(view, trak, timescale, duration, fragmented) {
  const tkhd = findBox(view, trak.body, trak.end, 'tkhd');
  const stbl = findPath(view, trak, 'mdia', 'minf', 'stbl');
  if (!tkhd || !stbl) throw new UnsupportedFile('read.nostbl');

  const head = fullBox(view, tkhd);
  const trackId = view.getUint32(head.at + (head.version === 1 ? 16 : 8));

  // tkhd v0 and v1 differ only in the width of the times before the matrix, so
  // the matrix is found by counting back from the end of the box rather than
  // forward from its start: it is always the 36 bytes before the 8 that hold
  // the display width and height.
  const rotation = rotationOf(view, tkhd.end - 44);

  // The matrix itself, and the two fixed-point sizes that follow it, are copied
  // out whole. A trim writes the original frames back untouched, so the box
  // that says which way up they are has to go back untouched with them - and
  // copying the bytes is the only way to be sure the output presents exactly as
  // the input did, including the matrices no one thought to test against.
  const matrix = new Uint8Array(view.buffer.slice(
    view.byteOffset + tkhd.end - 44, view.byteOffset + tkhd.end - 8));
  const trackWidth = view.getUint32(tkhd.end - 8);
  const trackHeight = view.getUint32(tkhd.end - 4);

  const stsd = findBox(view, stbl.body, stbl.end, 'stsd');
  if (!stsd) throw new UnsupportedFile('read.nostsd');
  const [entry] = [...boxes(view, fullBox(view, stsd).at + 4, stsd.end)];
  if (!entry) throw new UnsupportedFile('read.emptystsd');

  if (entry.type === 'encv' || findBox(view, entry.body + 78, entry.end, 'sinf')) {
    throw new UnsupportedFile('read.encrypted');
  }
  if (!VIDEO_ENTRIES.has(entry.type)) {
    throw new UnsupportedFile('read.unknowncodec', { type: entry.type });
  }

  const codedWidth = view.getUint16(entry.body + 24);
  const codedHeight = view.getUint16(entry.body + 26);

  // The whole sample entry, verbatim - the codec configuration inside it, the
  // colour information beside it, and anything else the writer of this file
  // chose to put there. On the copy path it is written back into the trimmed
  // file exactly as it was found, so a description that is never parsed is a
  // description that cannot be got wrong.
  const sampleEntry = new Uint8Array(view.buffer.slice(
    view.byteOffset + entry.start, view.byteOffset + entry.end));

  // The codec configuration box sits after the fixed 78-byte visual sample
  // entry header. It is handed to VideoDecoder untouched: this file works out
  // what to call the codec, and never rewrites what describes it.
  let codec = null;
  let description = null;
  for (const box of boxes(view, entry.body + 78, entry.end)) {
    const payload = () => new Uint8Array(
      view.buffer.slice(view.byteOffset + box.body, view.byteOffset + box.end));

    if (box.type === 'avcC') {
      description = payload();
      codec = avcCodec(entry.type === 'avc3' ? 'avc3' : 'avc1', description);
    } else if (box.type === 'hvcC') {
      description = payload();
      codec = hevcCodec(entry.type === 'hev1' ? 'hev1' : 'hvc1', description);
    } else if (box.type === 'av1C') {
      description = payload();
      codec = av1Codec(description);
    } else if (box.type === 'vpcC') {
      codec = vp9Codec(view, box);
    }
    if (codec) break;
  }
  if (!codec) throw new UnsupportedFile('read.noconfig', { type: entry.type });

  const samples = fragmented ? [] : readSamples(view, stbl);
  const turned = rotation === 90 || rotation === 270;

  return {
    trackId,
    codec,
    description,
    sampleEntry,
    matrix,
    trackWidth,
    trackHeight,
    entryType: entry.type,
    codedWidth,
    codedHeight,
    displayWidth: turned ? codedHeight : codedWidth,
    displayHeight: turned ? codedWidth : codedHeight,
    rotation,
    timescale,
    duration,
    samples,
  };
}

/**
 * A sound track's description, as an MP4 writes one.
 *
 * It is copied out whole and written back whole. Nothing in this app has to
 * understand what is inside it, and a description that is never parsed is a
 * description that cannot be got wrong - which is the whole reason the audio
 * can be carried across untouched.
 *
 * The one exception is AAC in a QuickTime file, which is what an iPhone and
 * most cameras write. QuickTime puts 16 or 36 bytes more in front of the
 * boxes and hides the `esds` inside one called `wave`, a layout MP4 does not
 * have: looked for where an MP4 keeps it the `esds` is not there, and the
 * MOV converter and the rotator took ordinary iPhone sound for something no
 * browser can decode and left it out. So the same facts are laid out again
 * the MP4 way, with the `esds` itself still copied byte for byte. Done here,
 * every tool that writes an MP4 also stops putting QuickTime's layout in it.
 */
function soundEntry(view, entry) {
  const plain = {
    sampleEntry: new Uint8Array(
      view.buffer.slice(view.byteOffset + entry.start, view.byteOffset + entry.end)),
    channels: view.getUint16(entry.body + 16),
    sampleRate: view.getUint32(entry.body + 24) / 65536,
  };
  if (entry.type !== 'mp4a' || findBox(view, entry.body + 28, entry.end, 'esds')) return plain;

  const version = view.getUint16(entry.body + 8);
  const children = entry.body + 28 + (version === 1 ? 16 : version === 2 ? 36 : 0);
  const wave = findBox(view, children, entry.end, 'wave');
  const esds = findBox(view, children, entry.end, 'esds')
    ?? (wave && findBox(view, wave.body, wave.end, 'esds'));
  if (!esds) return plain;

  // Version 2 keeps fixed numbers in the old fields and the real ones after.
  if (version === 2) {
    plain.sampleRate = view.getFloat64(entry.body + 32);
    plain.channels = view.getUint32(entry.body + 40);
  }

  const size = 36 + esds.end - esds.start;
  const out = new Uint8Array(size);
  const write = new DataView(out.buffer);
  write.setUint32(0, size);
  // The type, the reserved bytes and the data reference, as they were; the
  // version and what follows it stay zero, which is what an MP4 has there.
  out.set(plain.sampleEntry.subarray(4, 16), 4);
  write.setUint16(24, plain.channels);
  write.setUint16(26, 16);
  write.setUint32(32, Math.round(plain.sampleRate) * 65536);
  out.set(new Uint8Array(view.buffer, view.byteOffset + esds.start, esds.end - esds.start), 36);
  return { ...plain, sampleEntry: out };
}

function readAudioTrack(view, trak, timescale, duration, fragmented) {
  const tkhd = findBox(view, trak.body, trak.end, 'tkhd');
  const stbl = findPath(view, trak, 'mdia', 'minf', 'stbl');
  const stsd = stbl && findBox(view, stbl.body, stbl.end, 'stsd');
  if (!stsd || !tkhd) return null;

  const [entry] = [...boxes(view, fullBox(view, stsd).at + 4, stsd.end)];
  if (!entry) return null;
  if (entry.type === 'enca' || findBox(view, entry.body + 28, entry.end, 'sinf')) return null;

  const head = fullBox(view, tkhd);
  const { sampleEntry, channels, sampleRate } = soundEntry(view, entry);

  return {
    trackId: view.getUint32(head.at + (head.version === 1 ? 16 : 8)),
    sampleEntry,
    entryType: entry.type,
    channels,
    sampleRate,
    timescale,
    duration,
    samples: fragmented ? [] : readSamples(view, stbl),
  };
}

/* -------------------------------------------------------- movie timelines */

// Truncated recovery cannot establish an edited identity: an unread timing
// record may describe samples that the visible movie deliberately hides.
function proofBoxes(view, start, end) {
  const found = [...boxes(view, start, end)];
  if ((found.at(-1)?.end ?? start) !== end) throw new UnsupportedTimeline('read.editinvalid');
  return found;
}

/**
 * An edit box with a broken size must not disappear into the general box
 * walk's truncated-file recovery. That would turn an unknown movie timeline
 * into an apparently unedited track. Other boxes keep that walk's old scope.
 */
function timelineBoxes(view, start, end, wanted) {
  const found = [];
  for (let at = start; at + 8 <= end;) {
    let size = view.getUint32(at);
    const type = fourcc(view, at + 4);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) {
        if (type === wanted) throw new UnsupportedTimeline('read.editinvalid');
        break;
      }
      size = Number(view.getBigUint64(at + 8));
      header = 16;
    } else if (size === 0) {
      size = end - at;
    }
    if (!Number.isSafeInteger(size) || size < header || at + size > end) {
      if (type === wanted) throw new UnsupportedTimeline('read.editinvalid');
      break;
    }
    if (type === wanted) found.push({ body: at + header, end: at + size });
    at += size;
  }
  return found;
}

function readEdits(view, trak) {
  const containers = timelineBoxes(view, trak.body, trak.end, 'edts');
  if (!containers.length) return null;
  if (containers.length !== 1) throw new UnsupportedTimeline('read.editinvalid');
  const [container] = containers;
  const lists = timelineBoxes(view, container.body, container.end, 'elst');
  if (lists.length !== 1) throw new UnsupportedTimeline('read.editinvalid');
  const [list] = lists;
  if (list.body + 8 > list.end) throw new UnsupportedTimeline('read.editinvalid');
  const { at, version, flags } = fullBox(view, list);
  if ((version !== 0 && version !== 1) || flags) return { identity: false };
  const count = view.getUint32(at);
  const width = version === 1 ? 20 : 12;
  if (!count || count !== (list.end - at - 4) / width) {
    throw new UnsupportedTimeline('read.editinvalid');
  }

  // The one supported incoming layout is a single entry that plays the media
  // through. Multiple entries can repeat or reorder media, so do not allocate
  // their table to ignore it.
  if (count !== 1) return { identity: false };
  const entry = at + 4;
  const duration = version === 1 ? view.getBigUint64(entry) : BigInt(view.getUint32(entry));
  const mediaTime = version === 1 ? view.getBigInt64(entry + 8) : BigInt(view.getInt32(entry + 4));
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  if (duration > limit || mediaTime > limit || mediaTime < -1n) {
    throw new UnsupportedTimeline('read.editinvalid');
  }
  const rate = view.getInt32(entry + (version === 1 ? 16 : 8));
  // A media time of -1 is an empty edit: a gap, and not a place in the media.
  // Whether a start later than zero hides anything depends on where the
  // samples are, which only requireIdentity can say.
  return { duration, start: Number(mediaTime), identity: mediaTime >= 0n && rate === 0x00010000 };
}

function movieTimescale(view, moov) {
  const mvhd = findBox(view, moov.body, moov.end, 'mvhd');
  if (!mvhd || mvhd.body + 4 > mvhd.end) throw new UnsupportedTimeline('read.editinvalid');
  const { at, version, flags } = fullBox(view, mvhd);
  if ((version !== 0 && version !== 1) || flags
    || at + (version === 1 ? 28 : 16) > mvhd.end) {
    throw new UnsupportedTimeline('read.editinvalid');
  }
  const scale = view.getUint32(at + (version === 1 ? 16 : 8));
  if (!scale) throw new UnsupportedTimeline('read.editinvalid');
  return BigInt(scale);
}

/**
 * The ranges of a track a player shows, for the one caller that applies them.
 *
 * Each entry of an edit list plays a stretch of the media, or nothing for a
 * while. What comes back is the stretches: `from` and `to` on the track's own
 * clock, `at` in seconds on the movie's, and `tick`, one tick of the movie
 * clock in the track's units, which is how far a length may have been rounded.
 *
 * Only lists that play the media forwards, once and at its own speed. One that
 * goes back over something, or changes the speed, is refused as it always was.
 */
function readShown(view, trak, timescale, movieScale, fragmented) {
  const containers = timelineBoxes(view, trak.body, trak.end, 'edts');
  if (!containers.length) return [{ from: 0, to: Infinity, at: 0, tick: 0 }];
  if (containers.length !== 1) throw new UnsupportedTimeline('read.editinvalid');
  const lists = timelineBoxes(view, containers[0].body, containers[0].end, 'elst');
  if (lists.length !== 1 || lists[0].body + 8 > lists[0].end || !timescale) {
    throw new UnsupportedTimeline('read.editinvalid');
  }
  const { at: head, version, flags } = fullBox(view, lists[0]);
  if ((version !== 0 && version !== 1) || flags) throw new UnsupportedTimeline();
  const count = view.getUint32(head);
  const width = version === 1 ? 20 : 12;
  if (!count || count !== (lists[0].end - head - 4) / width) {
    throw new UnsupportedTimeline('read.editinvalid');
  }

  const tick = timescale / movieScale;
  const shown = [];
  let clock = 0;
  let reached = 0;
  for (let entry = head + 4; entry < lists[0].end; entry += width) {
    const duration = version === 1 ? Number(view.getBigUint64(entry)) : view.getUint32(entry);
    const from = version === 1 ? Number(view.getBigInt64(entry + 8)) : view.getInt32(entry + 4);
    if (!Number.isSafeInteger(duration) || !Number.isSafeInteger(from) || from < -1) {
      throw new UnsupportedTimeline('read.editinvalid');
    }
    if (from >= 0) {
      if (view.getInt32(entry + (version === 1 ? 16 : 8)) !== 0x00010000 || from < reached) {
        throw new UnsupportedTimeline();
      }
      // A file written before its length was known says zero and means "to the
      // end". Anywhere else a length of zero plays nothing.
      const open = duration === 0 && fragmented && entry + width === lists[0].end;
      const to = open ? Infinity : from + duration * tick;
      // A length rounded up may run a tick into the next stretch.
      reached = Math.max(0, to - tick);
      if (to > from) shown.push({ from, to, at: clock / movieScale, tick });
    }
    clock += duration;
  }
  return shown;
}

/**
 * Declaring a full-span edit is not enough if the sample tables extend beyond
 * that span. Keep decode dependencies and presentation bounds intact rather
 * than accepting hidden frames because mdhd repeated the edit's short length.
 */
function plainBounds(view, trak, track) {
  const stbl = findPath(view, trak, 'mdia', 'minf', 'stbl');
  if (!stbl) throw new UnsupportedTimeline('read.editinvalid');
  const tables = proofBoxes(view, stbl.body, stbl.end);
  const decode = tables.filter((table) => table.type === 'stts');
  const composition = tables.filter((table) => table.type === 'ctts');
  if (decode.length !== 1 || composition.length > 1) throw new UnsupportedTimeline('read.editinvalid');
  const [stts] = decode;
  if (stts.body + 8 > stts.end) throw new UnsupportedTimeline('read.editinvalid');
  const { at, version, flags } = fullBox(view, stts);
  const count = view.getUint32(at);
  if (version !== 0 || flags || at + 4 + count * 8 !== stts.end) {
    throw new UnsupportedTimeline('read.editinvalid');
  }
  if (composition.length) {
    const [ctts] = composition;
    if (ctts.body + 8 > ctts.end) throw new UnsupportedTimeline('read.editinvalid');
    const head = fullBox(view, ctts);
    const entries = view.getUint32(head.at);
    if ((head.version !== 0 && head.version !== 1) || head.flags || head.at + 4 + entries * 8 !== ctts.end) {
      throw new UnsupportedTimeline('read.editinvalid');
    }
    let samples = 0;
    for (let row = 0; row < entries; row++) samples += view.getUint32(head.at + 4 + row * 8);
    if (samples !== track.samples.length) throw new UnsupportedTimeline('read.editinvalid');
  }
  const bounds = { start: Infinity, end: -Infinity, lastStart: -Infinity, decodeEnd: 0 };
  let index = 0;
  for (let row = 0; row < count; row++) {
    const run = view.getUint32(at + 4 + row * 8);
    const duration = view.getUint32(at + 8 + row * 8);
    if (!duration || index + run > track.samples.length) {
      throw new UnsupportedTimeline('read.editinvalid');
    }
    for (let i = 0; i < run; i++) {
      const sample = track.samples[index++];
      bounds.start = Math.min(bounds.start, sample.pts);
      bounds.end = Math.max(bounds.end, sample.pts + duration);
      bounds.lastStart = Math.max(bounds.lastStart, sample.pts);
      bounds.decodeEnd += duration;
    }
  }
  if (index !== track.samples.length) throw new UnsupportedTimeline('read.editinvalid');
  return bounds;
}

/**
 * Leave out the packets a sound track's edit starts after.
 *
 * An AAC encoder begins every track with a packet made to prime its decoder,
 * and the file says not to play it with an edit that starts one packet in.
 * ffmpeg writes that for all the AAC it encodes, which is the sound in most
 * of the MP4s there are, and refusing it turned those files away from every
 * tool that carries sound: an ordinary video with ordinary sound was told it
 * used "a playback edit list that this tool cannot preserve".
 *
 * A picture cannot be treated this way, because the frames an edit hides are
 * the ones the first frame shown is decoded from. A sound packet is decoded
 * on its own, so the ones in front of the edit can simply not be handed over.
 * Nothing the edit hides is then decoded, copied or written by any caller,
 * which is the promise the edit check exists to keep, and what is left is a
 * track that starts at zero like any other.
 *
 * What that costs is the first hundredth of a second of sound. A packet
 * overlaps the one before it, so the first one kept is decoded with nothing
 * to overlap: in a copy of a 44.1 kHz track ffmpeg played 10 ms of silence
 * and was sample for sample the original from 13 ms on. The sound stays in
 * step with the picture throughout, because every packet keeps its time.
 *
 * Only when the edit starts where a packet does, or less than one tick of the
 * movie clock before it. That tick is for sound that has been through a
 * Matroska file, whose clock is in milliseconds: the priming packet is 21.3 ms
 * long and the edit says 21, which leaves a third of a millisecond of it to
 * play. Leaving that out too exposes nothing. A start anywhere else inside a
 * packet hides part of it, and a packet cannot be handed over in part: that
 * is left as it was found, and requireIdentity refuses it as it refuses any
 * other start with media in front of it. So is a start just after a packet
 * begins, because the packet holds sound the edit hides.
 *
 * @returns {number} where the edit starts on the track as it now is
 */
function skipPriming(track, editStart, bounds, movieScale) {
  if (!(editStart > 0)) return editStart;
  const { samples } = track;
  const first = samples.findIndex((sample) => sample.dts >= editStart);
  if (first < 1) return editStart;
  const cut = samples[first].dts;
  if (BigInt(cut - editStart) * movieScale >= BigInt(track.timescale)) return editStart;
  // Counting packets off the front is only a cut when the packets are played
  // in the order they are stored, each at the time it is decoded.
  for (let i = 0; i < samples.length; i++) {
    if (samples[i].pts !== samples[i].dts || (i && samples[i].dts <= samples[i - 1].dts)) return editStart;
  }
  samples.splice(0, first);
  for (const sample of samples) {
    sample.dts -= cut;
    sample.pts -= cut;
  }
  track.duration -= cut;
  bounds.start = samples[0].pts;
  bounds.end -= cut;
  bounds.decodeEnd -= cut;
  return 0;
}

/**
 * Prove that an edit hides nothing, and put the track on the clock it asks
 * for.
 *
 * The strict form of this - media time zero, and a length equal to the
 * track's to the tick - refused most of the MP4s there are, for two things an
 * ordinary encoder writes and neither of which hides a sample:
 *
 *   - A start later than zero. A file with B-frames decodes its first picture
 *     before it shows it, so that picture's presentation time is a frame or
 *     two after zero, and the edit names that time as where playback begins.
 *     ffmpeg writes this for everything x264 and x265 produce by default. It
 *     is a shift of the whole track, and it is accepted when no sample is
 *     presented before the edit starts: a sample that is would be the hidden
 *     preroll this check exists for.
 *   - A length rounded up. The edit's length is on the movie clock, and a
 *     movie clock in milliseconds - what ffmpeg wrote for years - cannot say
 *     3.3367 seconds of 29.97 fps video. Writers round up, so the edit runs
 *     past the last sample by less than one movie tick. An edit that covers
 *     the media and a fraction of a tick more cuts nothing. One that is
 *     shorter, by a single tick or by rounding the other way, is still a cut.
 *
 *   - A length measured by what is shown instead of by what is stored. The
 *     track's own length is the sum of the gaps between frames as they are
 *     decoded. Where the frame rate wanders and there are B-frames, those are
 *     not the gaps between frames as they are shown, and the last picture can
 *     end later than that sum, or earlier. ffmpeg writes the edit to the end
 *     of the last picture, and a file remuxed out of a Matroska one, whose
 *     clock is in milliseconds, has a length between the two. Any length from
 *     one measure to the other covers the track, as long as the last picture
 *     begins before the edit ends: every frame is then shown. Where frames
 *     are evenly spaced the two are the same number, and this accepts nothing
 *     the rule above does not.
 *
 * An accepted start is then taken off every presentation time, so the first
 * picture is at zero here as it is in a player, and a caller that compares the
 * two never has to know there was an edit.
 *
 * A sound track is held to the same proof after skipPriming has left out the
 * packets its edit starts after, which is the one thing a sound track's edit
 * may hide.
 */
function requireIdentity(track, editDuration, editStart, movieScale, fragmented, bounds, sound) {
  if (!Number.isSafeInteger(track.duration) || !(track.duration > 0)
    || !Number.isSafeInteger(track.timescale) || !(track.timescale > 0)
    || !bounds || !Number.isSafeInteger(bounds.start) || !Number.isSafeInteger(bounds.end)
    || !Number.isSafeInteger(bounds.decodeEnd)) {
    throw new UnsupportedTimeline('read.editinvalid');
  }
  if (sound) editStart = skipPriming(track, editStart, bounds, movieScale);
  if (bounds.start < editStart || bounds.decodeEnd !== track.duration) throw new UnsupportedTimeline();
  const shown = bounds.end - editStart;
  // Only a picture is measured by what is shown, and only when the edit begins
  // exactly at the first one: a gap in front would hide in the difference.
  const uneven = !sound && bounds.start === editStart && shown !== track.duration;
  if (!uneven && shown > track.duration) throw new UnsupportedTimeline();
  // Duration is on the movie clock, media time on the track clock. Compared
  // as whole numbers on the product of the two, where one movie tick is
  // `track.timescale`: rounding to the nearest would turn a one-tick-short cut
  // into a full span.
  const edited = editDuration * BigInt(track.timescale);
  const shortest = uneven ? Math.min(shown, track.duration) : track.duration;
  const longest = uneven ? Math.max(shown, track.duration) : track.duration;
  if (!(fragmented && editDuration === 0n) && (edited < BigInt(shortest) * movieScale
    || edited - BigInt(longest) * movieScale >= BigInt(track.timescale)
    || (uneven && edited <= BigInt(bounds.lastStart - editStart) * movieScale))) {
    throw new UnsupportedTimeline();
  }
  // What is shown is how long the track plays, so a caller that measures the
  // last frame by the track's length does not find it over before it begins.
  if (uneven && shown > track.duration) track.duration = shown;
  if (editStart) for (const sample of track.samples) sample.pts -= editStart;
}

/* -------------------------------------------------------------------- read */

/**
 * @param {File} file
 * @param {{timeline?: 'incoming'|'media'|'edited', audio?: boolean}} [options]  Incoming
 *   reads require an unmodified timeline. 'media' is explicit raw-sample
 *   inspection for trusted generated-output checks, and makes no claim about an
 *   edited movie timeline. 'edited' returns the raw samples too, with `shown`
 *   on each track saying which of them a player shows: a caller that asks for
 *   it has to honour that, and visible-copy.js is the only one. `audio: false` is for a caller that makes pictures
 *   and never opens the sound: the sound track is not read, `audio` comes back
 *   null, and how that track is edited is no reason to refuse the file. A
 *   sound track can be edited in ways this still refuses - one that starts
 *   later than the picture, or partway through a packet - and a tool that
 *   saves stills has no reason to turn a video away over sound it would never
 *   have touched.
 * @returns {Promise<{video: object, audio: object|null, duration: number}>}
 * @throws {UnsupportedTimeline} when incoming edits cannot be preserved. This
 *   refusal must be reported without a playback fallback.
 * @throws {UnsupportedFile} for other out-of-scope files. A consumer may retain
 *   its ordinary playback fallback and say why it did.
 */
export async function demux(file, { timeline = 'incoming', audio: wantAudio = true } = {}) {
  if (!['incoming', 'media', 'edited'].includes(timeline)) throw new TypeError('read.timeline');
  const top = await topLevel(file);
  if (!top.some((box) => box.type === 'ftyp' || box.type === 'moov')) {
    throw new UnsupportedFile('read.notmp4');
  }

  const outer = top.find((box) => box.type === 'moov');
  if (!outer) throw new UnsupportedFile('read.nomoov');

  const bytes = new Uint8Array(await file.slice(outer.start, outer.end).arrayBuffer());
  const view = new DataView(bytes.buffer);
  const moov = { body: outer.body - outer.start, end: bytes.length };

  // Either layout is fine; which one this is decides where the samples are
  // read from, and nothing else.
  const fragmented = Boolean(findBox(view, moov.body, moov.end, 'mvex'))
    || top.some((box) => box.type === 'moof');

  let video = null;
  let audio = null;
  let triedVideo = false;
  let readFailure = null;
  const timelines = [];
  const fragmentBounds = new Map();

  for (const trak of boxes(view, moov.body, moov.end)) {
    if (trak.type !== 'trak') continue;

    // A malformed edit size can hide the metadata that normally selects a
    // track. Detect it before the general truncated-box walk skips that track.
    const edits = timeline === 'incoming' ? readEdits(view, trak) : null;
    const mdhd = findPath(view, trak, 'mdia', 'mdhd');
    const hdlr = findPath(view, trak, 'mdia', 'hdlr');
    if (!mdhd || !hdlr) {
      if (edits !== null) throw new UnsupportedTimeline('read.editinvalid');
      continue;
    }

    let timescale, duration, kind;
    try {
      const head = fullBox(view, mdhd);
      if (edits && ((head.version !== 0 && head.version !== 1) || head.flags
        || head.at + (head.version === 1 ? 28 : 16) > mdhd.end || hdlr.body + 12 > hdlr.end)) {
        throw new UnsupportedTimeline('read.editinvalid');
      }
      timescale = head.version === 1 ? view.getUint32(head.at + 16) : view.getUint32(head.at + 8);
      duration = head.version === 1 ? Number(view.getBigUint64(head.at + 20)) : view.getUint32(head.at + 12);
      kind = fourcc(view, hdlr.body + 8);
    } catch (error) {
      if (edits !== null) throw new UnsupportedTimeline('read.editinvalid');
      throw error;
    }
    if (!((kind === 'vide' && !triedVideo) || (kind === 'soun' && !audio && wantAudio))) continue;
    if (edits && !edits.identity) throw new UnsupportedTimeline();
    const editDuration = edits?.duration ?? null;
    if (edits) {
      const tkhd = findBox(view, trak.body, trak.end, 'tkhd');
      if (!tkhd || tkhd.body + 4 > tkhd.end) throw new UnsupportedTimeline('read.editinvalid');
      const head = fullBox(view, tkhd);
      if ((head.version !== 0 && head.version !== 1)
        || head.at + (head.version === 1 ? 20 : 12) > tkhd.end) {
        throw new UnsupportedTimeline('read.editinvalid');
      }
    }
    let selected = null;
    try {
      if (kind === 'vide') {
        triedVideo = true;
        selected = video = readVideoTrack(view, trak, timescale, duration, fragmented);
      } else {
        selected = audio = readAudioTrack(view, trak, timescale, duration, fragmented);
      }
    } catch (error) {
      readFailure ??= error;
    }
    if (timeline === 'edited' && selected) {
      selected.shown = readShown(view, trak, timescale, Number(movieTimescale(view, moov)), fragmented);
    }
    if (editDuration !== null) {
      // A failed codec/table read cannot prove that an edit is an identity.
      // Keep inspecting the selected sound timeline before an ordinary codec
      // refusal is allowed to choose a playback fallback.
      if (!selected) {
        // A broken timing box can hide another mandatory table before the
        // later bounds proof, so missing tables are invalid edited timing too.
        const invalid = readFailure && (!(readFailure instanceof UnsupportedFile)
          || readFailure.reason === 'read.sampletables');
        throw new UnsupportedTimeline(invalid ? 'read.editinvalid' : 'read.edits');
      }
      timelines.push({ track: selected, trak, editDuration, editStart: edits.start, sound: kind === 'soun' });
      fragmentBounds.set(selected.trackId, { start: Infinity, end: -Infinity, lastStart: -Infinity, decodeEnd: 0 });
    }
  }

  if (readFailure) {
    if (timelines.length) {
      throw new UnsupportedTimeline(readFailure instanceof UnsupportedFile ? 'read.edits' : 'read.editinvalid');
    }
    throw readFailure;
  }
  if (!video) throw new UnsupportedFile('read.novideo');
  if (!video.timescale) {
    if (timelines.length) throw new UnsupportedTimeline('read.editinvalid');
    throw new UnsupportedFile('read.notimescale');
  }

  if (fragmented) {
    const wanted = new Map([[video.trackId, video.samples]]);
    if (audio) wanted.set(audio.trackId, audio.samples);

    let clocks;
    try {
      clocks = await readFragments(file, top, fragmentDefaults(view, moov, fragmentBounds), wanted, fragmentBounds);
      if (!video.samples.length) throw new UnsupportedFile('read.nofragments');
    } catch (error) {
      if (timelines.length) throw new UnsupportedTimeline('read.editinvalid');
      throw error;
    }

    // A fragmented file usually declares a duration of zero in the header,
    // because the header is written before the fragments exist. Where it does,
    // the clock the fragments ended on is the real length.
    for (const track of [video, audio]) {
      const clock = track && clocks.get(track.trackId);
      if (track && clock && clock > track.duration) track.duration = clock;
    }
    if (audio && !audio.samples.length) audio = null;
  }

  if (timelines.length) {
    const movieScale = movieTimescale(view, moov);
    for (const { track, trak, editDuration, editStart, sound } of timelines) {
      requireIdentity(track, editDuration, editStart, movieScale, fragmented,
        fragmented ? fragmentBounds.get(track.trackId) : plainBounds(view, trak, track), sound);
    }
  }
  return { video, audio, duration: video.duration / video.timescale };
}

/**
 * Whole files between two admitted devices, over a link from peer-room.js.
 *
 * A file is announced on the control channel and gets a lane of its own only
 * once the other side has said it will take it. That order is what lets the
 * receiver refuse on size or kind before a byte arrives, and it means a lane
 * is never opened towards a device that has not finished being admitted.
 *
 * The receiver holds the file in memory until it is whole, so `maxSize` is a
 * promise about this page rather than about the network. Chunks are folded
 * into Blobs as they arrive, which lets a browser keep them on disk.
 */
export const CHUNK = 64 * 1024;
const READ = 1024 * 1024;
const HIGH = 4 * 1024 * 1024;
const LOW = 1024 * 1024;
const FOLD = 8 * 1024 * 1024;
const STALL = 30000;
const LANE = 'file:';
const ID = /^[a-f0-9]{16}$/;

/** A name fit to show and to save under: no path, no control characters. */
export function cleanName(value, fallback = 'file') {
  const name = String(value ?? '').split(/[\\/]/).pop()
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069<>:"|?*]/g, '').replace(/^\.+/, '').trim();
  if (name.length <= 160) return name || fallback;
  const dot = name.lastIndexOf('.');
  const end = dot > 0 && name.length - dot <= 12 ? name.slice(dot) : '';
  return name.slice(0, 160 - end.length) + end;
}

const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
const cleanType = (value) => (typeof value === 'string' && /^[\w.+-]+\/[\w.+-]+(?:;[\w .=+-]*)?$/.test(value) && value.length <= 100 ? value : '');

/**
 * @param {object} options
 * @param {object} options.link  a link handed over by RoomSession
 * @param {(meta: object) => boolean} [options.accept]  whether to take a file
 * @param {(meta: object, received: number) => void} [options.onProgress]
 * @param {(meta: object, blob: Blob) => void} [options.onFile]
 * @param {(meta: object) => void} [options.onBroken]  an accepted file that will not arrive
 */
export function createFileTransfers({ link, maxSize = 512 * 1024 * 1024, accept = () => true,
  onProgress = () => {}, onFile = () => {}, onBroken = () => {} }) {
  const outgoing = new Map();
  const incoming = new Map();
  let queue = Promise.resolve();
  let closed = false;

  function send(blob, { name = blob.name, info = null } = {}, progress = () => {}) {
    const job = { id: makeId(), blob, progress, cancelled: false };
    const work = async () => {
      if (closed || job.cancelled) throw new Error('file.stopped');
      const taken = new Promise((resolve, reject) => { job.taken = resolve; job.fail = reject; });
      outgoing.set(job.id, job);
      const offer = { t: 'file-offer', id: job.id, name: cleanName(name), type: cleanType(blob.type), size: blob.size, info };
      if (!link.send(offer)) job.fail(new Error('file.stopped'));
      try {
        await taken;
        await pump(job);
      } finally {
        outgoing.delete(job.id);
        // The receiver has it all, or never will; either way the lane is done.
        try { job.channel?.close(); } catch {}
      }
    };
    const done = queue.then(work);
    queue = done.catch(() => {});
    done.catch(() => {});
    return { id: job.id, done, cancel() {
      job.cancelled = true;
      link.send({ t: 'file-cancel', id: job.id });
      job.fail?.(new Error('file.cancelled'));
    } };
  }

  async function pump(job) {
    const channel = job.channel = link.lane(LANE + job.id);
    channel.binaryType = 'arraybuffer';
    channel.bufferedAmountLowThreshold = LOW;
    const ended = new Promise((resolve, reject) => {
      const fail = job.fail = reject;
      job.finish = resolve;
      channel.addEventListener('close', () => fail(new Error('file.stopped')));
      channel.addEventListener('error', () => fail(new Error('file.stopped')));
    });
    ended.catch(() => {});
    if (channel.readyState !== 'open') {
      await Promise.race([ended, new Promise((resolve) => channel.addEventListener('open', resolve, { once: true }))]);
    }
    for (let offset = 0; offset < job.blob.size; offset += READ) {
      const buffer = await job.blob.slice(offset, offset + READ).arrayBuffer();
      if (!buffer.byteLength) throw new Error('file.unreadable');
      for (let at = 0; at < buffer.byteLength; at += CHUNK) {
        if (channel.bufferedAmount > HIGH) {
          await Promise.race([ended, new Promise((resolve) => channel.addEventListener('bufferedamountlow', resolve, { once: true }))]);
        }
        if (closed || job.cancelled || channel.readyState !== 'open') throw new Error('file.stopped');
        channel.send(buffer.slice(at, at + CHUNK));
      }
      job.progress(Math.min(offset + READ, job.blob.size), job.blob.size);
    }
    await ended;
  }

  function drop(entry) {
    if (!incoming.delete(entry.meta.id)) return;
    clearTimeout(entry.stall);
    try { entry.channel?.close(); } catch {}
    onBroken(entry.meta);
  }
  function wait(entry) {
    clearTimeout(entry.stall);
    entry.stall = setTimeout(() => drop(entry), STALL);
  }

  function complete(entry) {
    incoming.delete(entry.meta.id);
    clearTimeout(entry.stall);
    link.send({ t: 'file-done', id: entry.meta.id });
    onFile(entry.meta, new Blob([...entry.blobs, ...entry.chunks], { type: entry.meta.type }));
  }

  /** Handles a control message about files. False means it was not one. */
  function receive(data) {
    if (typeof data.t !== 'string' || !data.t.startsWith('file-')) return false;
    if (!ID.test(data.id)) return true;
    if (data.t === 'file-offer') {
      const size = data.size;
      const meta = { id: data.id, name: cleanName(data.name), type: cleanType(data.type), size,
        info: data.info !== null && typeof data.info === 'object' ? data.info : null };
      if (incoming.has(meta.id)) return true;
      if (closed || !Number.isSafeInteger(size) || size < 0 || size > maxSize || !accept(meta)) {
        link.send({ t: 'file-refuse', id: meta.id });
        return true;
      }
      const entry = { meta, blobs: [], chunks: [], held: 0, received: 0 };
      incoming.set(meta.id, entry);
      wait(entry);
      link.send({ t: 'file-take', id: meta.id });
      return true;
    }
    const job = outgoing.get(data.id);
    if (data.t === 'file-take') job?.taken();
    else if (data.t === 'file-refuse') job?.fail(new Error('file.refused'));
    else if (data.t === 'file-done') job?.finish?.();
    else if (data.t === 'file-cancel' && incoming.has(data.id)) drop(incoming.get(data.id));
    return true;
  }

  /** Takes a lane this module opened on the other side. False means it is not one. */
  function lane(channel) {
    if (!channel.label.startsWith(LANE)) return false;
    const entry = incoming.get(channel.label.slice(LANE.length));
    if (!entry || entry.channel) { channel.close(); return true; }
    entry.channel = channel;
    channel.binaryType = 'arraybuffer';
    channel.addEventListener('message', ({ data }) => {
      if (incoming.get(entry.meta.id) !== entry) return;
      if (!(data instanceof ArrayBuffer) || entry.received + data.byteLength > entry.meta.size) { drop(entry); return; }
      entry.received += data.byteLength;
      entry.chunks.push(data);
      entry.held += data.byteLength;
      if (entry.held >= FOLD) {
        entry.blobs.push(new Blob(entry.chunks));
        entry.chunks = [];
        entry.held = 0;
      }
      wait(entry);
      onProgress(entry.meta, entry.received);
      if (entry.received === entry.meta.size) complete(entry);
    });
    channel.addEventListener('close', () => { if (incoming.get(entry.meta.id) === entry) drop(entry); });
    // An empty file has no first byte to finish on.
    if (entry.meta.size === 0) complete(entry);
    return true;
  }

  function close() {
    closed = true;
    for (const job of outgoing.values()) job.fail?.(new Error('file.stopped'));
    for (const entry of [...incoming.values()]) drop(entry);
  }
  return { send, receive, lane, close };
}

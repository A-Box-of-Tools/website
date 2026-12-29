/**
 * One run between two linked devices.
 *
 * Two lanes carry it. `echo` is unordered and never resends, so a packet the
 * network drops stays dropped and can be counted; on an ordinary data channel
 * loss is hidden behind a retransmission and shows up only as delay. `bulk` is
 * reliable and is kept full.
 *
 * The device that pressed the button runs the test and the other answers. The
 * lanes open only after it has agreed, which is what keeps two people from
 * starting a run each and measuring one another.
 */
import { latency, throughput } from './measure.js';

export const PINGS = 60;
const PING_GAP = 25;
const PING_WAIT = 1200;
const BULK_MS = 6000;
const PIECE = 64 * 1024;
const HIGH = 1024 * 1024;
const STALL = 12000;
const ID = /^[a-f0-9]{8}$/;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => byte.toString(16).padStart(2, '0')).join('');

const opened = (channel) => new Promise((resolve, reject) => {
  if (channel.readyState === 'open') { resolve(); return; }
  channel.addEventListener('open', resolve, { once: true });
  channel.addEventListener('close', () => reject(new Error('run.lost')), { once: true });
  setTimeout(() => reject(new Error('run.lost')), STALL);
});

/** Fills the lane until the clock runs out, and says how much went in. */
async function pour(channel, ms, stopped) {
  // Random bytes, so nothing on the way can make the test shorter by
  // compressing it.
  const piece = new Uint8Array(PIECE);
  crypto.getRandomValues(piece);
  channel.bufferedAmountLowThreshold = HIGH / 2;
  const until = performance.now() + ms;
  while (performance.now() < until && !stopped() && channel.readyState === 'open') {
    if (channel.bufferedAmount < HIGH) { channel.send(piece); continue; }
    await Promise.race([new Promise((resolve) => channel.addEventListener('bufferedamountlow', resolve, { once: true })), sleep(200)]);
  }
}

/** The answering side: echoes what it is sent, and counts or pours when told. */
export function createResponder({ link, busy, onBegin = () => {}, onEnd = () => {} }) {
  let run = null;
  function end() {
    if (!run) return;
    clearTimeout(run.stall);
    clearInterval(run.timer);
    run.over = true;
    for (const channel of [run.echo, run.bulk]) try { channel?.close(); } catch {}
    run = null;
    onEnd();
  }
  // A device that walked away mid-run must not leave this one busy for good.
  const alive = () => { clearTimeout(run.stall); run.stall = setTimeout(end, STALL * 2); };
  return {
    get running() { return run !== null; },
    receive(data) {
      if (data.t === 'run' && ID.test(data.id)) {
        if (run || busy()) { link.send({ t: 'run-busy', id: data.id }); return; }
        run = { id: data.id, bytes: 0, over: false };
        alive();
        onBegin();
        link.send({ t: 'run-ready', id: data.id });
      } else if (run && data.id === run.id) {
        alive();
        if (data.t === 'count') {
          const mine = run;
          mine.bytes = 0;
          clearInterval(mine.timer);
          mine.timer = setInterval(() => link.send({ t: 'counted', id: mine.id, at: Math.round(performance.now()), bytes: mine.bytes }), 200);
        } else if (data.t === 'pour' && run.bulk) {
          clearInterval(run.timer);
          const mine = run;
          void pour(run.bulk, BULK_MS, () => mine.over).then(() => link.send({ t: 'poured', id: mine.id }));
        } else if (data.t === 'run-end') end();
      }
    },
    lane(channel) {
      if (!run || channel.label !== `echo:${run.id}` && channel.label !== `bulk:${run.id}`) return false;
      channel.binaryType = 'arraybuffer';
      const mine = run;
      if (channel.label.startsWith('echo')) {
        run.echo = channel;
        channel.addEventListener('message', ({ data }) => { try { channel.send(data); } catch {} });
      } else {
        run.bulk = channel;
        channel.addEventListener('message', ({ data }) => { mine.bytes += data.byteLength ?? 0; });
      }
      return true;
    },
    end,
  };
}

/** The asking side. Resolves with the figures, or rejects with a phrase key. */
export function createRun({ link, onPhase = () => {}, onRate = () => {} }) {
  const id = makeId();
  let answer = null, over = false, abort;
  const aborted = new Promise((_, reject) => { abort = reject; });
  aborted.catch(() => {});
  let counted = [];
  const waits = new Map();
  const heard = (name, ms = STALL) => Promise.race([aborted, new Promise((resolve, reject) => {
    waits.set(name, resolve);
    setTimeout(() => reject(new Error('run.lost')), ms);
  })]);

  async function pings(channel, count, live = () => true) {
    const trips = [];
    const at = new Map();
    const listen = ({ data }) => {
      if (!(data instanceof ArrayBuffer) || data.byteLength !== 64) return;
      const n = new DataView(data).getUint32(0);
      if (at.has(n)) trips[n] = performance.now() - at.get(n);
    };
    channel.addEventListener('message', listen);
    for (let n = 0; n < count && live() && !over; n += 1) {
      const packet = new ArrayBuffer(64);
      new DataView(packet).setUint32(0, n);
      trips[n] = null;
      at.set(n, performance.now());
      try { channel.send(packet); } catch { break; }
      await sleep(PING_GAP);
    }
    await sleep(PING_WAIT);
    channel.removeEventListener('message', listen);
    return latency(trips);
  }

  async function work() {
    onPhase('phase.asking');
    answer = heard('ready');
    if (!link.send({ t: 'run', id })) throw new Error('run.lost');
    await answer;
    const echo = link.lane(`echo:${id}`, { ordered: false, maxRetransmits: 0 });
    const bulk = link.lane(`bulk:${id}`, { ordered: true });
    echo.binaryType = bulk.binaryType = 'arraybuffer';
    try {
      await Promise.race([aborted, Promise.all([opened(echo), opened(bulk)])]);
      onPhase('phase.latency');
      const idle = await Promise.race([aborted, pings(echo, PINGS)]);

      onPhase('phase.send');
      counted = [];
      link.send({ t: 'count', id });
      let sending = true;
      const loaded = pings(echo, 400, () => sending);
      await Promise.race([aborted, pour(bulk, BULK_MS, () => over)]);
      const upSamples = [...counted];
      sending = false;
      // What is still in the buffer has to leave before the other direction
      // starts, or the two share the air.
      while (bulk.bufferedAmount > 0 && !over) await Promise.race([aborted, sleep(50)]);
      const busy = await Promise.race([aborted, loaded]);

      onPhase('phase.receive');
      const samples = [];
      let bytes = 0;
      const listen = ({ data }) => { bytes += data.byteLength ?? 0; };
      bulk.addEventListener('message', listen);
      const timer = setInterval(() => {
        samples.push({ at: performance.now(), bytes });
        onRate(throughput(samples.slice(-6), 0));
      }, 200);
      try {
        link.send({ t: 'pour', id });
        await heard('poured', BULK_MS + STALL);
      } finally { clearInterval(timer); bulk.removeEventListener('message', listen); }

      return { up: throughput(upSamples), down: throughput(samples), idle: idle.median, jitter: idle.jitter,
        loss: idle.loss, busy: busy.median };
    } finally {
      link.send({ t: 'run-end', id });
      setTimeout(() => { echo.close(); bulk.close(); }, 200);
    }
  }

  return {
    result: work().finally(() => { over = true; }),
    receive(data) {
      if (data.id !== id) return;
      if (data.t === 'run-ready') waits.get('ready')?.();
      else if (data.t === 'run-busy') abort(new Error('run.busy'));
      else if (data.t === 'poured') waits.get('poured')?.();
      else if (data.t === 'counted' && Number.isFinite(data.at) && Number.isSafeInteger(data.bytes) && data.bytes >= 0) {
        counted.push({ at: data.at, bytes: data.bytes });
        onRate(throughput(counted.slice(-6), 0));
      }
    },
    stop(reason = 'run.stopped') { over = true; abort(new Error(reason)); },
  };
}

import { createRoom } from './shared/peer-room-ui.js';
import { createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { clockOffset, correction, positionAt, readState } from './sync.js';

const $ = (id) => document.getElementById(id);
const player = $('player');
const MAX_SIZE = 2 * 1024 * 1024 * 1024;
// Long enough for the order to reach everybody and every player to be ready.
const LEAD = 700;
const say = (key, values) => { $('play-status').textContent = key ? phrase(key, values) : ''; };

let role = null, host = null, media = null, url = '', offset = 0, state = { playing: false, position: 0, at: 0, loop: false };
let samples = [], starting = null, blocked = false, dragging = false, ready = false;
const peers = new Map();

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const hostNow = () => performance.now() + offset;
const trim = () => Number($('trim').value) / 1000;
const wanted = () => positionAt(state, hostNow(), player.duration);

/* ----------------------------------------------------------- the player */

function load(blob, name) {
  URL.revokeObjectURL(url);
  media = { blob, name };
  ready = false;
  url = URL.createObjectURL(blob);
  player.src = url;
  player.load();
  $('file-name').textContent = name;
  controls();
}
player.addEventListener('loadedmetadata', () => {
  $('player').classList.toggle('audio-only', !player.videoWidth);
  $('seek').max = Number.isFinite(player.duration) ? player.duration : 0;
  controls();
});
player.addEventListener('canplay', () => {
  if (ready) return;
  ready = true;
  host?.send({ t: 'have' });
  if (role === 'host') say(peers.size ? 'play.sending' : 'play.ready');
  else say(state.playing ? 'play.together' : 'play.waiting');
  follow();
  roster();
});
player.addEventListener('error', () => { if (player.src && media) { say('play.cannot'); host?.send({ t: 'cannot' }); } });

async function start() {
  if (blocked) return;
  try { await player.play(); $('allow').hidden = true; } catch (error) {
    if (error?.name !== 'NotAllowedError') return;
    blocked = true;
    $('allow').hidden = false;
    say('play.blocked');
  }
}
/** Makes this player agree with `state`, now or at the appointed time. */
function follow() {
  clearTimeout(starting);
  if (!ready) return;
  if (!state.playing) {
    player.pause();
    player.playbackRate = 1;
    player.currentTime = Math.min(state.position, player.duration || state.position);
    return;
  }
  const wait = state.at - hostNow();
  if (wait > 0) {
    player.pause();
    player.currentTime = Math.max(0, state.position);
    // `play()` takes a moment of its own, which the first corrections absorb.
    starting = setTimeout(start, wait);
  } else { player.currentTime = Math.max(0, wanted() + trim()); void start(); }
}
$('allow').addEventListener('click', () => { blocked = false; follow(); say('play.together'); });

setInterval(() => {
  const at = wanted();
  if (!dragging) $('seek').value = String(at || 0);
  $('time').textContent = `${clock(at || 0)} / ${clock(player.duration || 0)}`;
  if (!ready || !state.playing || hostNow() < state.at + 150 || blocked) return;
  if (!state.loop && at >= player.duration - 0.05) {
    if (role === 'host') command({ playing: false, position: 0 });
    return;
  }
  if (player.paused) { player.currentTime = at + trim(); void start(); return; }
  if (player.seeking) return;
  const ahead = player.currentTime - (at + trim());
  const { jump, rate } = correction(ahead);
  // Near the seam of a loop "behind" and "ahead" by a whole length are the same.
  if (jump && !(state.loop && Math.abs(Math.abs(ahead) - player.duration) < 0.4)) player.currentTime = Math.max(0, at + trim());
  player.playbackRate = rate;
  document.body.dataset.drift = ahead.toFixed(3);
}, 250);

/* ------------------------------------------------------------- the host */

function command(change) {
  const position = change.position ?? wanted();
  state = { ...state, ...change, position, at: hostNow() + (change.playing ?? state.playing ? LEAD : 0) };
  for (const { link } of peers.values()) link.send({ t: 'state', ...state });
  follow();
  controls();
  if (change.playing) globalThis.aboxToolComplete?.();
}
function give(peer) {
  if (!media) return;
  peer.have = false;
  peer.share = 0;
  peer.sending?.cancel();
  const job = peer.sending = peer.files.send(media.blob, { name: media.name }, (part, all) => { if (peer.sending === job) { peer.share = part / all; roster(); } });
  job.done.catch((error) => { if (error.message === 'file.refused') { peer.problem = 'device.large'; roster(); } });
  roster();
}
function roster() {
  const rows = [...peers.values()].map((peer) => {
    const item = document.createElement('li');
    item.textContent = phrase(peer.problem ?? (peer.have ? 'device.ready' : 'device.receiving'),
      { name: peer.link.note || phrase('device.unnamed'), percent: Math.floor((peer.share ?? 0) * 100) });
    return item;
  });
  $('devices').replaceChildren(...(role === 'host' ? rows : []));
  if (role === 'host' && media && peers.size && !state.playing) say([...peers.values()].every((peer) => peer.have || peer.problem) ? 'play.all-ready' : 'play.sending');
}
$('file').addEventListener('change', () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  if (file.size > MAX_SIZE) { say('play.large'); return; }
  state = { ...state, playing: false, position: 0 };
  blocked = false;
  for (const { link } of peers.values()) link.send({ t: 'state', ...state });
  load(file, file.name);
  for (const peer of peers.values()) { peer.problem = null; give(peer); }
});
$('toggle').addEventListener('click', () => {
  blocked = false;
  command({ playing: !state.playing });
  say(state.playing ? 'play.together' : 'play.paused');
});
$('seek').addEventListener('input', () => { dragging = true; });
$('seek').addEventListener('change', () => { dragging = false; command({ position: Number($('seek').value) }); });
$('loop').addEventListener('change', () => command({ loop: $('loop').checked }));
$('volume').addEventListener('input', () => { player.volume = Number($('volume').value); });
$('trim').addEventListener('input', () => { $('trim-value').textContent = phrase('trim.value', { n: $('trim').value }); });

function controls() {
  const hosting = role === 'host';
  $('host-controls').hidden = !hosting;
  $('toggle').disabled = !media || !hosting;
  $('toggle').textContent = phrase(state.playing ? 'button.pause' : 'button.play');
  $('seek').disabled = !hosting || !media;
}

/* ------------------------------------------------------------ the clock */

async function tellTime(link) {
  samples = [];
  for (let i = 0; i < 12 && link.live(); i += 1) {
    link.send({ t: 'clock', sent: performance.now() });
    await new Promise((resolve) => setTimeout(resolve, 90));
  }
}
// Two clocks drift apart by a few milliseconds a minute.
setInterval(() => { if (host) void tellTime(host); }, 30000);

function told(link, data) {
  if (peers.get(link.id)?.files.receive(data)) return;
  if (data.t === 'clock' && Number.isFinite(data.sent)) {
    samples.push({ sent: data.sent, heard: performance.now(), host: data.host });
    const best = clockOffset(samples);
    if (best) offset = best.offset;
  } else if (data.t === 'state') {
    const next = readState(data);
    if (!next) return;
    state = next;
    follow();
    controls();
    if (ready && !blocked) say(state.playing ? 'play.together' : 'play.paused');
  }
}
function heard(link, data) {
  const peer = peers.get(link.id);
  if (!peer) return;
  if (data.t === 'clock' && Number.isFinite(data.sent)) { link.send({ t: 'clock', sent: data.sent, host: performance.now() }); return; }
  if (peer.files.receive(data)) return;
  if (data.t === 'have') { peer.have = true; roster(); } else if (data.t === 'cannot') { peer.problem = 'device.cannot'; roster(); }
}

/* ------------------------------------------------------------- the room */

createRoom({
  tool: 'synced-playback',
  prefix: 'play',
  maxGuests: 6,
  prepare() {
    // The tap that joins is the only one this page gets before it has to play.
    // Safari ties that permission to the element it was used on.
    player.play().catch(() => {});
  },
  onRole(next) {
    role = next;
    offset = 0;
    blocked = false;
    clearTimeout(starting);
    if (next === 'host') { state = { playing: false, position: 0, at: 0, loop: $('loop').checked }; say(media ? 'play.ready' : 'play.choose'); }
    if (next === null) { player.pause(); state = { ...state, playing: false }; host = null; }
    $('playing').hidden = next === null || (next === 'guest' && !host);
    roster();
    controls();
  },
  onLink(link) {
    const files = createFileTransfers({ link, maxSize: MAX_SIZE, accept: (meta) => link.host && /^(audio|video)\//.test(meta.type),
      onProgress: (meta, received) => say('play.receiving', { percent: Math.floor((received / meta.size) * 100) }),
      onFile(meta, blob) { load(blob, meta.name); say('play.waiting'); }, onBroken: () => say('play.broken') });
    const peer = { link, files, have: false, share: 0, problem: null };
    peers.set(link.id, peer);
    if (link.host) {
      host = link;
      $('playing').hidden = false;
      say('play.waiting');
      void tellTime(link);
      // Coming back with the file already here: say so before it is sent again.
      link.send({ t: 'hello', name: media?.name ?? '', size: ready ? media.blob.size : -1 });
    }
    controls();
    roster();
  },
  onUnlink(link) {
    peers.get(link.id)?.files.close();
    peers.delete(link.id);
    if (link.host) { host = null; say('play.lost'); }
    roster();
  },
  onMessage(link, data) {
    if (link.host) { told(link, data); return; }
    if (data.t === 'hello') {
      const peer = peers.get(link.id);
      if (media && data.size === media.blob.size && data.name === media.name) { peer.have = true; roster(); } else give(peer);
      link.send({ t: 'state', ...state });
      return;
    }
    heard(link, data);
  },
  onLane(link, channel) { if (!peers.get(link.id)?.files.lane(channel)) channel.close(); },
});
$('trim-value').textContent = phrase('trim.value', { n: $('trim').value });
controls();

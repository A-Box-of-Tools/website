import { createRoom } from './shared/peer-room-ui.js';
import { phrase } from './shared/phrases.js';
import { createChime } from './shared/chime.js';
import { reasonFor } from './shared/code-camera.js';
import { MOTION, SAMPLE_MS, SOUND, createLevel, createPicture, createTrigger } from './watch.js';

const $ = (id) => document.getElementById(id);
const clock = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { timeStyle: 'medium' });
const QUIET_MS = 10000;
const chime = createChime();
const alarm = createChime({ notes: [0, 0.35, 0.7].map((starts) => ({ hertz: 620, starts, lasts: 0.22 })), buzz: [200, 100, 200] });
const say = (id, key, values) => { $(id).textContent = key ? phrase(key, values) : ''; };

let role = null, audio = null, sampling = null;
const tiles = new Map();

/* ---------------------------------------------------------- the monitor */

function createTile(link) {
  const name = link.note || phrase('tile.unnamed');
  const node = $('tile-template').content.firstElementChild.cloneNode(true);
  const part = (which) => node.querySelector(`[data-part=${which}]`);
  const tile = { link, name, node, part, stream: new MediaStream(), level: null, lastAlert: 0, lost: false,
    picture: createPicture(part('video')), motion: null, sound: null };
  part('video').srcObject = tile.stream;
  part('video').setAttribute('aria-label', phrase('tile.video', { name }));
  part('name').textContent = name;
  part('listen').setAttribute('aria-label', phrase('tile.listen-name', { name }));
  part('listen').addEventListener('click', () => {
    const listening = part('video').muted;
    part('video').muted = !listening;
    part('listen').setAttribute('aria-pressed', String(listening));
    part('listen').textContent = phrase(listening ? 'tile.mute' : 'tile.listen');
    part('listen').dataset.icon = listening ? 'volume-2' : 'volume-x';
    void part('video').play().catch(() => {});
  });
  part('large').setAttribute('aria-label', phrase('tile.large-name', { name }));
  part('large').addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (node.requestFullscreen) void node.requestFullscreen().catch(() => {});
    else part('video').webkitEnterFullscreen?.();
  });
  part('remove').setAttribute('aria-label', phrase('tile.remove-name', { name }));
  part('remove').addEventListener('click', () => { drop(tile); layout(); });
  return tile;
}
function drop(tile) {
  tile.level?.close();
  tile.node.remove();
  tiles.delete(tile.link.id);
}
function layout() {
  $('grid').dataset.count = String(tiles.size);
  $('grid-empty').hidden = tiles.size > 0;
}
function retune() {
  for (const tile of tiles.values()) {
    tile.motion = createTrigger({ high: MOTION[$('motion-level').value] ?? 1, hold: 2 });
    tile.sound = createTrigger({ high: SOUND[$('sound-level').value] ?? 1 });
  }
}
function log(key, name) {
  const item = document.createElement('li');
  item.textContent = `${clock.format(new Date())}  ${phrase(key, { name })}`;
  $('events').prepend(item);
  while ($('events').children.length > 100) $('events').lastElementChild.remove();
  $('events-panel').hidden = false;
  say('monitor-status', key, { name });
}
function alert(tile, key) {
  const now = performance.now();
  if (now - tile.lastAlert < QUIET_MS) return;
  tile.lastAlert = now;
  log(key, tile.name);
  tile.node.classList.add('alerting');
  setTimeout(() => tile.node.classList.remove('alerting'), 6000);
  if ($('alert-sound').checked) chime.play();
}
function sample() {
  for (const tile of tiles.values()) {
    if (tile.lost) continue;
    const moved = tile.picture();
    const loud = tile.level?.read() ?? 0;
    // Decibels, because that is how loudness sounds.
    tile.part('meter').value = Math.max(0, Math.min(1, 1 + Math.log10(Math.max(loud, 0.0001)) / 3));
    if ($('motion-level').value !== 'off' && tile.motion.feed(moved)) alert(tile, 'alert.motion');
    if ($('sound-level').value !== 'off' && tile.sound.feed(loud)) alert(tile, 'alert.sound');
  }
}
for (const id of ['motion-level', 'sound-level']) $(id).addEventListener('change', retune);
$('alert-sound').addEventListener('change', () => { if ($('alert-sound').checked) { chime.arm(); chime.play(); } });

/* ----------------------------------------------------------- the camera */

let stream = null, facing = 'environment', senders = [], monitor = null;

async function openCamera() {
  for (const track of stream?.getVideoTracks() ?? []) { track.stop(); stream.removeTrack(track); }
  const sound = $('send-sound').checked && !stream?.getAudioTracks().length;
  let got;
  try {
    got = await navigator.mediaDevices.getUserMedia({ audio: sound ? { echoCancellation: false, noiseSuppression: false, autoGainControl: true } : false,
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 24 } } });
  } catch (error) { throw Object.assign(new Error('camera'), { phrase: reasonFor(error) }); }
  if (stream) for (const track of got.getTracks()) stream.addTrack(track);
  else stream = got;
  $('self-view').srcObject = stream;
  void $('self-view').play().catch(() => {});
  const [video] = stream.getVideoTracks();
  video.addEventListener('ended', () => { if (stream?.getVideoTracks()[0] === video) { say('camera-status', 'camera.busy'); monitor?.send({ t: 'camera-stopped' }); } });
  await senders.find((sender) => sender.track?.kind === 'video')?.replaceTrack(video);
}
function closeCamera() {
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  $('self-view').srcObject = null;
}
$('flip').addEventListener('click', async () => {
  facing = facing === 'environment' ? 'user' : 'environment';
  try { await openCamera(); } catch (error) { say('camera-status', error.phrase); }
});
$('dim').addEventListener('click', () => { $('dark').hidden = false; $('dark').focus(); void document.documentElement.requestFullscreen?.().catch(() => {}); });
$('dark').addEventListener('click', () => {
  $('dark').hidden = true;
  if (document.fullscreenElement) void document.exitFullscreen();
  $('dim').focus();
});

/* ------------------------------------------------------------- the room */

createRoom({
  tool: 'camera-monitor',
  prefix: 'watch',
  maxGuests: 6,
  media: true,
  async prepare(which) {
    if (which === 'host') {
      chime.arm();
      alarm.arm();
      const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      audio = Context ? new Context() : null;
      void audio?.resume();
    } else if (!stream) await openCamera();
  },
  onRole(next) {
    role = next;
    $('monitor').hidden = next !== 'host';
    $('camera').hidden = next !== 'guest';
    $('camera-options').hidden = next !== null;
    clearInterval(sampling);
    sampling = null;
    if (next === 'host') { sampling = setInterval(sample, SAMPLE_MS); say('monitor-status', 'monitor.waiting'); }
    if (next === 'guest') say('camera-status', 'camera.joining');
    if (next !== null) return;
    for (const tile of [...tiles.values()]) drop(tile);
    void audio?.close().catch(() => {});
    audio = null;
    closeCamera();
    $('dark').hidden = true;
    $('events').replaceChildren();
    $('events-panel').hidden = true;
    layout();
  },
  onLink(link) {
    if (link.host) {
      monitor = link;
      senders = stream.getTracks().map((track) => link.pc.addTrack(track, stream));
      say('camera-status', stream.getAudioTracks().length ? 'camera.live-sound' : 'camera.live');
      return;
    }
    const tile = createTile(link);
    // A camera that dropped out and came back takes its old place.
    const old = [...tiles.values()].find((other) => other.lost && other.name === tile.name);
    if (old) { old.node.replaceWith(tile.node); drop(old); log('alert.back', tile.name); } else $('grid').append(tile.node);
    tiles.set(link.id, tile);
    retune();
    layout();
    if (!old) say('monitor-status', 'monitor.joined', { name: tile.name });
  },
  onUnlink(link) {
    if (link.host) { monitor = null; senders = []; say('camera-status', 'camera.lost'); return; }
    const tile = tiles.get(link.id);
    if (!tile || role !== 'host') return;
    // The picture stopping is the one thing a monitor must never be quiet about.
    tile.lost = true;
    tile.node.classList.add('lost');
    tile.part('state').textContent = phrase('tile.lost', { time: clock.format(new Date()) });
    tile.part('remove').hidden = false;
    log('alert.lost', tile.name);
    alarm.play();
  },
  onMessage(link, data) {
    const tile = tiles.get(link.id);
    if (tile && data.t === 'camera-stopped') { log('alert.stopped', tile.name); alarm.play(); }
  },
  onLane(link, channel) { channel.close(); },
  onTrack(link, { track }) {
    const tile = tiles.get(link.id);
    if (!tile || tile.stream.getTracks().some((other) => other.kind === track.kind)) { track.stop(); return; }
    tile.stream.addTrack(track);
    void tile.part('video').play().catch(() => {});
    if (track.kind !== 'audio') return;
    tile.part('listen').hidden = false;
    tile.part('meter').hidden = false;
    if (audio) try { tile.level = createLevel(audio, track); } catch { /* The picture still works. */ }
  },
});
addEventListener('pagehide', closeCamera);
layout();

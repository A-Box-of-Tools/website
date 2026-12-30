import { createRoom } from './shared/peer-room-ui.js';
import { createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { createChime } from './shared/chime.js';
import { reasonFor } from './shared/code-camera.js';
import { abilities, adjust, openLens, photoName, takePicture } from './lens.js';

const $ = (id) => document.getElementById(id);
const TICK = createChime({ notes: [{ hertz: 880, starts: 0, lasts: 0.09 }], buzz: 0 });
const DELAYS = [0, 3, 5, 10];
const KEEP = 30;
const say = (key, values) => { $('shutter-status').textContent = key ? phrase(key, values) : ''; };

let role = null, link = null, files = null, stream = null, sender = null, facing = 'environment', countdown = null, taken = 0;
let torch = false, zoom = null;

/* --------------------------------------------------------------- photos */

// Newest first. A phone cannot hold every photograph of a long session in a
// page, so the oldest go once there are more than KEEP of them.
function addPhoto(blob, name) {
  const item = document.createElement('li');
  const url = URL.createObjectURL(blob);
  const image = document.createElement('img');
  image.src = url;
  image.alt = name;
  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'ghost';
  save.textContent = phrase('photo.save');
  save.dataset.icon = 'download';
  save.setAttribute('aria-label', phrase('photo.save-name', { name }));
  save.addEventListener('click', () => saveBlob(blob, name));
  item.append(image, save);
  item.release = () => URL.revokeObjectURL(url);
  $('photos').prepend(item);
  while ($('photos').children.length > KEEP) { $('photos').lastElementChild.release(); $('photos').lastElementChild.remove(); }
  $('photos-panel').hidden = false;
  $('photos-dropped').hidden = $('photos').children.length < KEEP;
}

/* ----------------------------------------------------------- the camera */

async function openCamera() {
  // One camera at a time: a phone refuses the second while the first is open.
  for (const track of stream?.getTracks() ?? []) track.stop();
  stream = null;
  try { stream = await openLens(facing); } catch (error) { throw Object.assign(new Error('camera'), { phrase: reasonFor(error) }); }
  const [track] = stream.getVideoTracks();
  track.addEventListener('ended', () => { if (stream?.getVideoTracks()[0] === track) { say('camera.busy'); link?.send({ t: 'problem', key: 'camera.busy' }); } });
  torch = false;
  $('view').srcObject = stream;
  void $('view').play().catch(() => {});
  if (sender) await sender.replaceTrack(track);
  describe();
}
function describe() {
  if (!stream) return;
  const can = abilities(stream.getVideoTracks()[0]);
  zoom = can.zoom;
  link?.send({ t: 'camera', ...can, on: torch, facing });
}
async function shoot(delay) {
  if (countdown || !stream) return;
  countdown = {};
  const mine = countdown;
  for (let left = delay; left > 0; left -= 1) {
    $('count').textContent = String(left);
    TICK.play();
    link?.send({ t: 'count', left });
    await new Promise((resolve) => { mine.timer = setTimeout(resolve, 1000); mine.stop = resolve; });
    if (countdown !== mine) return;
  }
  $('count').textContent = '';
  link?.send({ t: 'count', left: 0 });
  $('frame').classList.add('flash');
  setTimeout(() => $('frame').classList.remove('flash'), 200);
  try {
    const { blob, still } = await takePicture($('view'), stream.getVideoTracks()[0]);
    const name = `${photoName()}.${blob.type === 'image/png' ? 'png' : 'jpg'}`;
    if (role === 'host') addPhoto(blob, name);
    if (files) {
      say('photo.sending');
      await files.send(blob, { name, info: { still } }).done;
      say('photo.sent', { n: ++taken });
    }
    globalThis.aboxToolComplete?.();
  } catch (error) {
    const key = String(error?.message).startsWith('file.') ? 'photo.unsent' : 'photo.failed';
    say(key);
    link?.send({ t: 'problem', key });
  }
  countdown = null;
}
function cancelCount() {
  if (!countdown) return;
  const old = countdown;
  countdown = null;
  clearTimeout(old.timer);
  old.stop?.();
  $('count').textContent = '';
}
async function obey(data) {
  if (data.t === 'shoot' && DELAYS.includes(data.delay)) void shoot(data.delay);
  else if (data.t === 'cancel') { cancelCount(); link?.send({ t: 'count', left: 0 }); }
  else if (data.t === 'flip' && !countdown) {
    facing = facing === 'environment' ? 'user' : 'environment';
    try { await openCamera(); } catch (error) { link?.send({ t: 'problem', key: error.phrase }); }
  } else if (data.t === 'zoom' && zoom && data.value >= zoom.min && data.value <= zoom.max) {
    await adjust(stream.getVideoTracks()[0], { zoom: data.value }).catch(() => {});
  } else if (data.t === 'torch') {
    torch = data.on === true;
    await adjust(stream.getVideoTracks()[0], { torch }).catch(() => {});
  }
}
$('flip-here').addEventListener('click', () => obey({ t: 'flip' }));

/* ----------------------------------------------------------- the remote */

const PROBLEMS = new Set(['camera.busy', 'camera.denied', 'camera.none', 'camera.failed', 'camera.unsupported', 'camera.insecure', 'photo.failed', 'photo.unsent']);
let counting = false;
function told(data) {
  if (data.t === 'camera') {
    $('torch-row').hidden = data.torch !== true;
    $('torch').checked = data.on === true;
    const range = data.zoom;
    const usable = range && [range.min, range.max, range.step, range.value].every(Number.isFinite) && range.max > range.min;
    $('zoom-row').hidden = !usable;
    if (usable) Object.assign($('zoom'), { min: range.min, max: range.max, step: range.step }).value = range.value;
    $('view').classList.toggle('mirror', data.facing === 'user');
  } else if (data.t === 'count' && Number.isInteger(data.left) && data.left >= 0 && data.left <= 10) {
    counting = data.left > 0;
    $('count').textContent = counting ? String(data.left) : '';
    $('shoot').textContent = phrase(counting ? 'shutter.cancel' : 'shutter.take');
    if (!counting) say('photo.taking');
  } else if (data.t === 'problem' && PROBLEMS.has(data.key)) say(data.key);
}
function press() {
  if (!link) return;
  if (counting) { link.send({ t: 'cancel' }); say('shutter.ready'); return; }
  link.send({ t: 'shoot', delay: Number($('delay').value) });
}
$('shoot').addEventListener('click', press);
$('flip').addEventListener('click', () => link?.send({ t: 'flip' }));
$('torch').addEventListener('change', () => link?.send({ t: 'torch', on: $('torch').checked }));
$('zoom').addEventListener('input', () => link?.send({ t: 'zoom', value: Number($('zoom').value) }));
document.addEventListener('keydown', (event) => {
  // Bluetooth shutter buttons type these.
  if (role !== 'guest' || !link || !['Space', 'Enter', 'AudioVolumeUp'].includes(event.code) || event.target.closest('button,input,select,textarea,a,summary')) return;
  event.preventDefault();
  press();
});

/* ------------------------------------------------------------- the room */

function render() {
  const camera = role === 'host';
  $('stage').hidden = !role || (!camera && !link);
  $('remote-controls').hidden = camera;
  $('camera-controls').hidden = !camera;
  $('stage-heading').textContent = phrase(camera ? 'heading.camera' : 'heading.remote');
}
createRoom({
  tool: 'remote-shutter',
  prefix: 'snap',
  maxGuests: 1,
  media: true,
  async prepare(which) {
    TICK.arm();
    if (which === 'host') await openCamera();
  },
  onRole(next) {
    role = next;
    if (next === 'host') say('camera.waiting');
    if (next === null) {
      cancelCount();
      for (const track of stream?.getTracks() ?? []) track.stop();
      stream = sender = null;
      taken = 0;
      $('view').srcObject = null;
    }
    render();
  },
  onLink(next) {
    link = next;
    files = createFileTransfers({ link, maxSize: 80 * 1024 * 1024, accept: (meta) => link.host && /^image\/(jpeg|png)$/.test(meta.type),
      onProgress: (meta, received) => say('photo.receiving', { percent: Math.round((received / meta.size) * 100) }),
      onFile(meta, blob) {
        addPhoto(blob, meta.name);
        say(meta.info?.still ? 'photo.arrived' : 'photo.arrived-frame');
        if ($('auto-save').checked) saveBlob(blob, meta.name);
      },
      onBroken: () => say('photo.unsent') });
    if (!link.host) {
      sender = link.pc.addTrack(stream.getVideoTracks()[0], stream);
      describe();
      say('camera.linked');
    } else say('shutter.starting');
    render();
  },
  onUnlink(old) {
    files?.close();
    link = files = sender = null;
    counting = false;
    $('count').textContent = '';
    $('shoot').textContent = phrase('shutter.take');
    if (old.host) $('view').srcObject = null;
    say(old.host ? 'shutter.lost' : 'camera.waiting');
    if (role === 'host') cancelCount();
    render();
  },
  onMessage(from, data) { if (files?.receive(data)) return; if (from.host) told(data); else void obey(data); },
  onLane(from, channel) { if (!files?.lane(channel)) channel.close(); },
  onTrack(from, { track, streams }) {
    if (!from.host || track.kind !== 'video') { track.stop(); return; }
    $('view').srcObject = streams[0] ?? new MediaStream([track]);
    void $('view').play().catch(() => {});
    say('shutter.ready');
  },
});
addEventListener('pagehide', () => { for (const track of stream?.getTracks() ?? []) track.stop(); });
render();

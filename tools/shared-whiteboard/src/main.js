import { createRoom } from './shared/peer-room-ui.js';
import { createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { COLOURS, HEIGHT, MAX_POINTS, MAX_STROKES, WIDTH, WIDTHS, createBoard, paint, readPoints, readStroke } from './board.js';

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const board = createBoard();
const peers = new Map();
const own = [];
// The picture behind the drawing, and the finished strokes. The one being
// drawn is painted over them every frame.
const settled = document.createElement('canvas');
let role = null, host = null, locked = false, active = null, dirty = false, stale = true;
let picture = null, pictureBlob = null;
const live = new Set();

const say = (key, values) => { $('board-status').textContent = key ? phrase(key, values) : ''; };
const chosen = (name) => document.querySelector(`input[name=${name}]:checked`).value;
const mayDraw = () => role === 'host' || (host !== null && !locked);
const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');

/* ------------------------------------------------------------- painting */

function fit() {
  const wide = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)));
  if (canvas.width === wide) return;
  for (const surface of [canvas, settled]) { surface.width = wide; surface.height = Math.round((wide * HEIGHT) / WIDTH); }
  stale = true;
  redraw();
}
function redraw() {
  if (dirty) return;
  dirty = true;
  requestAnimationFrame(() => {
    dirty = false;
    const scale = canvas.width / WIDTH;
    const under = settled.getContext('2d');
    if (stale) {
      stale = false;
      under.clearRect(0, 0, settled.width, settled.height);
      for (const stroke of board.strokes) if (!live.has(stroke.id)) paint(under, stroke, scale);
    }
    compose(canvas, settled, scale);
  });
}
function compose(target, ink, scale) {
  const context = target.getContext('2d');
  context.globalCompositeOperation = 'source-over';
  context.clearRect(0, 0, target.width, target.height);
  context.drawImage(ink, 0, 0);
  for (const stroke of board.strokes) if (live.has(stroke.id)) paint(context, stroke, scale);
  // The paper goes in last and underneath, so an eraser never cuts through it.
  context.globalCompositeOperation = 'destination-over';
  if (picture) {
    const ratio = Math.min(target.width / picture.width, target.height / picture.height);
    const width = picture.width * ratio, height = picture.height * ratio;
    context.drawImage(picture, (target.width - width) / 2, (target.height - height) / 2, width, height);
  }
  context.fillStyle = '#fff';
  context.fillRect(0, 0, target.width, target.height);
}
function settle(stroke) {
  live.delete(stroke.id);
  if (board.strokes.at(-1) === stroke && !stale) paint(settled.getContext('2d'), stroke, canvas.width / WIDTH);
  else stale = true;
  redraw();
}
function repaint() { stale = true; redraw(); tools(); }

/* -------------------------------------------------------------- drawing */

const tell = (data, except) => {
  if (role === 'host') { for (const { link } of peers.values()) if (link !== except) link.send(data); } else host?.send(data);
};
function begin(event) {
  if (active || !event.isPrimary || event.button > 0 || !mayDraw()) return;
  if (board.strokes.length >= MAX_STROKES) { say('board.full'); return; }
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  const stroke = { id: makeId(), tool: chosen('tool'), colour: chosen('colour'), width: Number(chosen('width')), points: spot(event), n: 0 };
  if (role === 'host') board.number(stroke);
  active = { stroke, sent: 0, pointer: event.pointerId };
  live.add(stroke.id);
  board.add(stroke);
  own.push(stroke.id);
  tell({ t: 'start', stroke: { ...stroke, points: [...stroke.points] } });
  active.sent = stroke.points.length;
  redraw();
}
function spot(event) {
  const box = canvas.getBoundingClientRect();
  return [Math.round(((event.clientX - box.left) / box.width) * WIDTH * 10) / 10, Math.round(((event.clientY - box.top) / box.height) * HEIGHT * 10) / 10]
    .map((value) => Math.max(-100, Math.min(WIDTH + 100, value)));
}
const shape = (stroke) => ['line', 'box', 'oval'].includes(stroke.tool);
function move(event) {
  if (!active || event.pointerId !== active.pointer) return;
  const { stroke } = active;
  if (shape(stroke)) stroke.points.splice(2, 2, ...spot(event));
  else {
    const moves = event.getCoalescedEvents?.() ?? [];
    for (const each of moves.length ? moves : [event]) {
      const [x, y] = spot(each);
      const [px, py] = stroke.points.slice(-2);
      if (Math.hypot(x - px, y - py) >= 1.5 && stroke.points.length < MAX_POINTS * 2) stroke.points.push(x, y);
    }
  }
  redraw();
}
function flush() {
  if (!active) return;
  const { stroke } = active;
  if (shape(stroke)) { if (stroke.points.length > 2) tell({ t: 'set', id: stroke.id, points: stroke.points }); return; }
  if (stroke.points.length > active.sent) {
    tell({ t: 'more', id: stroke.id, points: stroke.points.slice(active.sent) });
    active.sent = stroke.points.length;
  }
}
function finish() {
  if (!active) return;
  flush();
  const { stroke } = active;
  active = null;
  tell({ t: 'end', id: stroke.id });
  settle(stroke);
  tools();
  globalThis.aboxToolComplete?.();
}
setInterval(flush, 40);
canvas.addEventListener('pointerdown', begin);
canvas.addEventListener('pointermove', move);
canvas.addEventListener('pointerup', finish);
canvas.addEventListener('pointercancel', finish);
new ResizeObserver(fit).observe(canvas);

function undo() {
  while (own.length) {
    const id = own.pop();
    if (!board.remove(id)) continue;
    tell({ t: 'remove', id });
    repaint();
    return;
  }
}
$('undo').addEventListener('click', undo);
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z' && !event.target.closest('input[type=text],textarea') && role) { event.preventDefault(); undo(); }
});
$('clear').addEventListener('click', () => {
  board.clear();
  live.clear();
  tell({ t: 'clear' });
  repaint();
});
$('lock').addEventListener('change', () => { tell({ t: 'lock', on: $('lock').checked }); locked = $('lock').checked; });
$('save').addEventListener('click', () => {
  // Drawn again at twice the board's size, not copied off the screen.
  const ink = document.createElement('canvas'), out = document.createElement('canvas');
  for (const surface of [ink, out]) { surface.width = WIDTH * 2; surface.height = HEIGHT * 2; }
  for (const stroke of board.strokes) paint(ink.getContext('2d'), stroke, 2);
  compose(out, ink, 2);
  out.toBlob((blob) => { if (blob) saveBlob(blob, 'whiteboard.png'); }, 'image/png');
});
$('full').addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void $('board-frame').requestFullscreen?.().catch(() => {});
});
$('full').hidden = !document.documentElement.requestFullscreen;

/* ------------------------------------------------- the picture underneath */

async function setPicture(blob) {
  if (!blob) { picture = pictureBlob = null; redraw(); tools(); return true; }
  try { picture = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { return false; }
  pictureBlob = blob;
  redraw();
  tools();
  return true;
}
$('picture').addEventListener('change', async () => {
  const [file] = $('picture').files;
  $('picture').value = '';
  if (!file) return;
  if (!await setPicture(file)) { say('board.picture-failed'); return; }
  // Sent as a fresh JPEG no larger than the board can show, without whatever
  // the camera wrote into the original.
  const small = document.createElement('canvas');
  const ratio = Math.min(1, (WIDTH * 2) / picture.width, (HEIGHT * 2) / picture.height);
  small.width = Math.round(picture.width * ratio);
  small.height = Math.round(picture.height * ratio);
  const context = small.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, small.width, small.height);
  context.drawImage(picture, 0, 0, small.width, small.height);
  pictureBlob = await new Promise((resolve) => small.toBlob(resolve, 'image/jpeg', 0.88));
  for (const peer of peers.values()) sendPicture(peer);
});
$('picture-remove').addEventListener('click', () => { void setPicture(null); tell({ t: 'no-picture' }); });
function sendPicture(peer) { if (pictureBlob) peer.files.send(pictureBlob, { name: 'board.jpg' }); }

/* ------------------------------------------------------------- the room */

function tools() {
  const hosting = role === 'host';
  for (const element of document.querySelectorAll('.host-only')) element.hidden = !hosting;
  $('picture-remove').hidden = !hosting || !picture;
  $('undo').disabled = !own.some((id) => board.find(id));
  $('clear').disabled = !board.strokes.length;
  $('palette').disabled = !mayDraw();
  canvas.classList.toggle('still', !mayDraw());
}

/** Everything drawn so far, a few strokes at a time so a slow phone keeps up. */
async function replay(link) {
  link.send({ t: 'clear' });
  link.send({ t: 'lock', on: $('lock').checked });
  for (const stroke of [...board.strokes]) {
    while (link.live() && link.buffered() > 512 * 1024) await new Promise((resolve) => setTimeout(resolve, 30));
    if (!link.live()) return;
    if (board.find(stroke.id)) { link.send({ t: 'start', stroke: { ...stroke, points: stroke.points } }); if (!live.has(stroke.id)) link.send({ t: 'end', id: stroke.id }); }
  }
}

function heard(link, data) {
  const peer = peers.get(link.id);
  if (!peer || peer.files.receive(data)) return;
  const hosting = role === 'host';
  // A device may only change what it drew. On a guest, the host speaks for all.
  const allowed = (id) => !hosting || peer.drew.has(id);
  if (data.t === 'start') {
    const stroke = readStroke(data.stroke);
    if (!stroke || board.find(stroke.id)) return;
    if (hosting) {
      if ($('lock').checked || board.strokes.length >= MAX_STROKES) { link.send({ t: 'remove', id: stroke.id }); return; }
      board.number(stroke);
      peer.drew.add(stroke.id);
      link.send({ t: 'place', id: stroke.id, n: stroke.n });
      tell({ t: 'start', stroke: { ...stroke, points: [...stroke.points] } }, link);
    }
    live.add(stroke.id);
    board.add(stroke);
    redraw();
    tools();
    return;
  }
  if (data.t === 'more' || data.t === 'set') {
    const stroke = board.find(data.id);
    const points = readPoints(data.points);
    if (!stroke || !points || !allowed(data.id)) return;
    if (data.t === 'set') stroke.points = [...points];
    else if (stroke.points.length + points.length <= MAX_POINTS * 2) stroke.points.push(...points);
    if (hosting) tell({ t: data.t, id: data.id, points }, link);
    redraw();
    return;
  }
  if (data.t === 'end') {
    const stroke = board.find(data.id);
    if (!stroke || !allowed(data.id)) return;
    if (hosting) tell({ t: 'end', id: data.id }, link);
    settle(stroke);
    return;
  }
  if (data.t === 'remove') {
    if (!allowed(data.id) || typeof data.id !== 'string') return;
    live.delete(data.id);
    if (active?.stroke.id === data.id) active = null;
    if (board.remove(data.id) && hosting) tell({ t: 'remove', id: data.id }, link);
    repaint();
    return;
  }
  if (hosting) return;
  if (data.t === 'place' && Number.isSafeInteger(data.n)) { if (!board.place(data.id, data.n)) stale = true; redraw(); }
  else if (data.t === 'clear') { board.clear(); live.clear(); active = null; repaint(); }
  else if (data.t === 'lock') { locked = data.on === true; if (locked) finish(); say(locked ? 'board.locked' : 'board.ready'); tools(); }
  else if (data.t === 'no-picture') void setPicture(null);
}

for (const [index, colour] of COLOURS.entries()) {
  const label = document.createElement('label');
  label.className = 'swatch';
  label.style.setProperty('--ink', colour);
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'colour';
  input.value = colour;
  input.checked = index === 0;
  input.setAttribute('aria-label', phrase(`colour.${index}`));
  label.append(input);
  $('colours').append(label);
}
for (const input of document.querySelectorAll('input[name=width]')) input.value = String(WIDTHS[Number(input.dataset.step)]);

createRoom({
  tool: 'shared-whiteboard',
  prefix: 'board',
  maxGuests: 8,
  onRole(next) {
    role = next;
    if (next) {
      board.clear();
      live.clear();
      own.length = 0;
      active = null;
      locked = false;
      $('lock').checked = false;
      void setPicture(null);
    }
    if (next === 'host') { $('board-card').hidden = false; say('board.host'); }
    if (next === null) { host = null; $('board-card').hidden = !board.strokes.length && !picture; say('board.closed'); }
    fit();
    repaint();
  },
  onLink(link) {
    const peer = { link, drew: new Set(), files: createFileTransfers({ link, maxSize: 30 * 1024 * 1024,
      accept: (meta) => link.host && /^image\/jpeg$/.test(meta.type), onFile: (meta, blob) => setPicture(blob) }) };
    peers.set(link.id, peer);
    if (link.host) {
      host = link;
      own.length = 0;
      $('board-card').hidden = false;
      say('board.ready');
      fit();
      tools();
    } else { void replay(link); sendPicture(peer); }
  },
  onUnlink(link) {
    const peer = peers.get(link.id);
    peer?.files.close();
    peers.delete(link.id);
    // A line that was half drawn when its device left is as finished as it gets.
    if (role === 'host') for (const id of peer?.drew ?? []) if (live.has(id)) { tell({ t: 'end', id }); settle(board.find(id)); }
    if (link.host) { host = null; active = null; say('board.lost'); tools(); }
  },
  onMessage: heard,
  onLane(link, channel) { if (!peers.get(link.id)?.files.lane(channel)) channel.close(); },
});
tools();

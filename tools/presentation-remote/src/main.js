import { createRoom } from './shared/peer-room-ui.js';
import { createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { openDeck, splitNotes } from './deck.js';

const $ = (id) => document.getElementById(id);
const THUMB = [640, 480];
const peers = new Map();
let role = null, host = null;

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const broadcast = (data) => { for (const { link } of peers.values()) link.send(data); };

/* --------------------------------------------------- the screen: slides */

let deck = null, notes = [], index = 0, black = false, mode = 'slides', drawing = 0;
const cache = new Map();
const thumbs = new Map();

function box() {
  const frame = $('screen').getBoundingClientRect();
  const sharp = Math.min(2, devicePixelRatio || 1);
  return [Math.max(320, frame.width * sharp), Math.max(180, frame.height * sharp)];
}
function slide(at) {
  const [width, height] = box();
  const key = `${at}:${Math.round(width)}x${Math.round(height)}`;
  if (!cache.has(key)) {
    cache.set(key, deck.draw(at, width, height));
    if (cache.size > 6) cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
}
async function show() {
  if (!deck) return;
  const mine = ++drawing;
  $('slide-number').textContent = phrase('slide.number', { n: index + 1, total: deck.count });
  $('notes').value = notes[index] ?? '';
  $('previous').disabled = index === 0;
  $('next').disabled = index === deck.count - 1;
  broadcast(position());
  try {
    const canvas = await slide(index);
    if (mine !== drawing) return;
    $('slide').replaceChildren(canvas);
    // The next one is drawn before it is asked for, so the page turns at once.
    if (index + 1 < deck.count) void slide(index + 1).catch(() => {});
  } catch { if (mine === drawing) status('deck.page-failed'); }
}
const position = () => ({ t: 'slide', index, count: deck?.count ?? 0, note: (notes[index] ?? '').slice(0, 8000), black });
function go(to) {
  if (!deck || !Number.isInteger(to)) return;
  const next = clamp(to, 0, deck.count - 1);
  if (next === index) return;
  index = next;
  point(null);
  void show();
}
function setBlack(on) {
  black = on;
  $('screen').classList.toggle('black', black);
  $('blackout').setAttribute('aria-pressed', String(black));
  broadcast(position());
}
function point(at) {
  const canvas = $('slide').firstElementChild;
  $('dot').hidden = !at || !canvas;
  if ($('dot').hidden) return;
  $('dot').style.left = `${canvas.offsetLeft + at.x * canvas.offsetWidth}px`;
  $('dot').style.top = `${canvas.offsetTop + at.y * canvas.offsetHeight}px`;
}
const status = (key, values) => { $('screen-status').textContent = key ? phrase(key, values) : ''; };

// Small pictures for the phone, nearest slides first, made once per deck.
async function thumbnails(peer) {
  const mine = deck;
  peer.deck = mine;
  const order = Array.from({ length: mine.count }, (_, at) => at).sort((a, b) => Math.abs(a - index - 0.4) - Math.abs(b - index - 0.4));
  for (const at of order) {
    if (deck !== mine || peer.deck !== mine || !peer.link.live()) return;
    try {
      if (!thumbs.has(at)) {
        const canvas = await mine.draw(at, ...THUMB);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
        if (deck !== mine) return;
        thumbs.set(at, blob);
      }
      await peer.files.send(thumbs.get(at), { name: 'slide.jpg', info: { slide: at } }).done;
    } catch { if (!peer.link.live()) return; }
  }
}
function greet(peer) {
  peer.link.send({ t: 'mode', mode });
  peer.link.send(position());
  peer.link.send(prompt());
  if (deck) void thumbnails(peer);
}
$('deck-file').addEventListener('change', async () => {
  const files = [...$('deck-file').files];
  $('deck-file').value = '';
  if (!files.length) return;
  status('deck.opening');
  try {
    const next = await openDeck(files);
    deck?.close();
    deck = next;
  } catch (error) { status(error.message.startsWith('deck.') ? error.message : 'deck.unreadable'); return; }
  cache.clear();
  thumbs.clear();
  notes = [];
  index = 0;
  black = false;
  $('slide-tools').hidden = false;
  $('screen').classList.remove('black');
  status('deck.ready', { n: deck.count });
  broadcast({ t: 'new-deck' });
  await show();
  for (const peer of peers.values()) void thumbnails(peer);
  globalThis.aboxToolComplete?.();
});
$('notes').addEventListener('input', () => { notes[index] = $('notes').value; broadcast(position()); });
$('notes-file').addEventListener('change', async () => {
  const [file] = $('notes-file').files;
  $('notes-file').value = '';
  if (!file || file.size > 5 * 1024 * 1024) return;
  notes = splitNotes(await file.text());
  $('notes').value = notes[index] ?? '';
  broadcast(position());
  status('notes.loaded', { n: Math.min(notes.length, deck?.count ?? notes.length) });
});
$('previous').addEventListener('click', () => go(index - 1));
$('next').addEventListener('click', () => go(index + 1));
$('blackout').addEventListener('click', () => setBlack(!black));
$('full').addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void $('screen').requestFullscreen?.().catch(() => {});
});
$('full').hidden = !document.documentElement.requestFullscreen;
new ResizeObserver(() => { if (deck && mode === 'slides') { point(null); void show(); } }).observe($('screen'));

/* --------------------------------------------- the screen: teleprompter */

let rolling = false, speed = 5, offset = 0, last = 0;
const prompt = () => ({ t: 'prompt', rolling, speed, part: Math.round(1000 * clamp(offset / Math.max(1, reach()), 0, 1)) / 1000 });
const reach = () => Math.max(1, $('prompt-text').offsetHeight - $('screen').clientHeight * 0.35);
function place() { $('prompt-text').style.transform = `translateY(${-offset}px)`; }
function roll(now) {
  if (!rolling) return;
  // Speed is in lines of the text on screen, so it means the same at any size.
  const line = parseFloat(getComputedStyle($('prompt-text')).lineHeight) || 60;
  offset = Math.min(reach(), offset + Math.min(100, now - last) / 1000 * line * speed * 0.12);
  last = now;
  place();
  if (offset >= reach()) { setRolling(false); return; }
  requestAnimationFrame(roll);
}
function setRolling(on) {
  rolling = on && Boolean($('script').value.trim());
  $('roll').textContent = phrase(rolling ? 'prompt.pause' : 'prompt.start');
  $('roll').dataset.icon = rolling ? 'pause' : 'play';
  if (rolling) { if (offset >= reach()) offset = 0; last = performance.now(); requestAnimationFrame(roll); }
  broadcast(prompt());
}
function setSpeed(value) {
  if (!Number.isFinite(value)) return;
  speed = clamp(Math.round(value), 1, 20);
  $('speed').value = String(speed);
  broadcast(prompt());
}
function nudge(lines) {
  const line = parseFloat(getComputedStyle($('prompt-text')).lineHeight) || 60;
  offset = clamp(offset + line * lines, 0, reach());
  place();
  broadcast(prompt());
}
$('script').addEventListener('input', () => { $('prompt-text').textContent = $('script').value; offset = Math.min(offset, reach()); place(); });
$('roll').addEventListener('click', () => { setRolling(!rolling); globalThis.aboxToolComplete?.(); });
$('to-top').addEventListener('click', () => { offset = 0; place(); broadcast(prompt()); });
$('speed').addEventListener('input', () => setSpeed(Number($('speed').value)));
$('text-size').addEventListener('input', () => { $('screen').style.setProperty('--prompt-size', $('text-size').value); });
$('mirror').addEventListener('change', () => $('screen').classList.toggle('mirror', $('mirror').checked));

function setMode(next) {
  mode = next;
  setRolling(false);
  $('screen').dataset.mode = mode;
  $('slides-setup').hidden = mode !== 'slides';
  $('slide-tools').hidden = mode !== 'slides' || !deck;
  $('prompt-setup').hidden = mode !== 'prompt';
  broadcast({ t: 'mode', mode });
  if (mode === 'slides') void show();
}
for (const input of document.querySelectorAll('input[name=mode]')) input.addEventListener('change', () => setMode(input.value));
setInterval(() => { if (rolling) broadcast(prompt()); }, 1000);

document.addEventListener('keydown', (event) => {
  if (role === 'guest' || $('stage-card').hidden || event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input,textarea,select,summary')) return;
  const press = event.target.closest('button,a') && [' ', 'Enter'].includes(event.key);
  if (press) return;
  const forward = ['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key), back = ['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key);
  if (mode === 'slides' && forward) go(index + 1);
  else if (mode === 'slides' && back) go(index - 1);
  else if (mode === 'slides' && event.key.toLowerCase() === 'b') setBlack(!black);
  else if (mode === 'prompt' && event.key === ' ') setRolling(!rolling);
  else if (mode === 'prompt' && (forward || back)) nudge(forward ? 1 : -1);
  else return;
  event.preventDefault();
});

function obey(link, data) {
  if (data.t === 'step' && Math.abs(data.by) === 1) go(index + data.by);
  else if (data.t === 'go') go(data.to);
  else if (data.t === 'black') setBlack(data.on === true);
  else if (data.t === 'point') point(Number.isFinite(data.x) && Number.isFinite(data.y) ? { x: clamp(data.x, 0, 1), y: clamp(data.y, 0, 1) } : null);
  else if (data.t === 'roll') setRolling(data.on === true);
  else if (data.t === 'speed') setSpeed(data.value);
  else if (data.t === 'nudge' && Math.abs(data.lines) <= 10) nudge(data.lines);
}

/* ------------------------------------------------------------ the phone */

let remote = { index: 0, count: 0, black: false }, far = { rolling: false, speed: 5 };
const pictures = new Map();
function forget() { for (const url of pictures.values()) URL.revokeObjectURL(url); pictures.clear(); }
function picture(id, at) {
  const url = pictures.get(at);
  $(id).hidden = !url;
  if (url && $(id).src !== url) $(id).src = url;
}
function face() {
  $('remote-slides').hidden = remote.mode === 'prompt';
  $('remote-prompt').hidden = remote.mode !== 'prompt';
  $('remote-number').textContent = remote.count ? phrase('slide.number', { n: remote.index + 1, total: remote.count }) : phrase('remote.no-deck');
  picture('now-picture', remote.index);
  picture('next-picture', remote.index + 1);
  $('next-label').hidden = $('next-picture').hidden;
  $('remote-previous').disabled = !host || remote.index === 0;
  $('remote-next').disabled = !host || remote.index >= remote.count - 1;
  $('remote-black').setAttribute('aria-pressed', String(remote.black));
  $('remote-black').textContent = phrase(remote.black ? 'remote.show' : 'remote.black');
  $('remote-roll').textContent = phrase(far.rolling ? 'prompt.pause' : 'prompt.start');
  $('remote-roll').dataset.icon = far.rolling ? 'pause' : 'play';
  $('remote-speed').value = String(far.speed);
  $('remote-part').value = far.part ?? 0;
}
function told(data) {
  if (data.t === 'slide' && Number.isInteger(data.index) && Number.isInteger(data.count)) {
    remote = { ...remote, index: data.index, count: data.count, black: data.black === true };
    $('remote-notes').textContent = typeof data.note === 'string' ? data.note : '';
  } else if (data.t === 'mode') remote.mode = data.mode === 'prompt' ? 'prompt' : 'slides';
  else if (data.t === 'new-deck') forget();
  else if (data.t === 'prompt') far = { rolling: data.rolling === true, speed: clamp(Number(data.speed) || 5, 1, 20), part: clamp(Number(data.part) || 0, 0, 1) };
  face();
}
const step = (by) => { host?.send({ t: 'step', by }); navigator.vibrate?.(25); };
$('remote-previous').addEventListener('click', () => step(-1));
$('remote-next').addEventListener('click', () => { step(1); if (!timer.since && !timer.spent && $('auto-timer').checked) runTimer(true); });
$('remote-black').addEventListener('click', () => host?.send({ t: 'black', on: !remote.black }));
$('remote-roll').addEventListener('click', () => host?.send({ t: 'roll', on: !far.rolling }));
$('remote-speed').addEventListener('input', () => host?.send({ t: 'speed', value: Number($('remote-speed').value) }));
$('remote-back').addEventListener('click', () => host?.send({ t: 'nudge', lines: -3 }));
$('remote-forward').addEventListener('click', () => host?.send({ t: 'nudge', lines: 3 }));

// A finger on the small slide is a dot on the big one.
const aim = (event) => {
  const area = $('now-picture').getBoundingClientRect();
  host?.send({ t: 'point', x: (event.clientX - area.left) / area.width, y: (event.clientY - area.top) / area.height });
};
let aiming = false, aimed = 0;
$('now-picture').addEventListener('pointerdown', (event) => { event.preventDefault(); aiming = true; $('now-picture').setPointerCapture(event.pointerId); aim(event); });
$('now-picture').addEventListener('pointermove', (event) => { if (aiming && performance.now() - aimed > 25) { aimed = performance.now(); aim(event); } });
for (const type of ['pointerup', 'pointercancel']) $('now-picture').addEventListener(type, () => { aiming = false; host?.send({ t: 'point' }); });

const timer = { since: 0, spent: 0 };
const spent = () => timer.spent + (timer.since ? Date.now() - timer.since : 0);
function runTimer(on) {
  timer.spent = spent();
  timer.since = on ? Date.now() : 0;
  $('timer-run').textContent = phrase(on ? 'timer.pause' : 'timer.start');
  $('timer-run').dataset.icon = on ? 'pause' : 'play';
  tick();
}
function tick() {
  const seconds = Math.floor(spent() / 1000), planned = Math.round((Number($('minutes').value) || 0) * 60);
  const text = (value) => `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
  $('timer').textContent = text(seconds);
  $('timer-left').textContent = planned ? phrase(seconds <= planned ? 'timer.left' : 'timer.over', { time: text(Math.abs(planned - seconds)) }) : '';
  $('timer-left').classList.toggle('late', planned > 0 && seconds > planned);
}
$('timer-run').addEventListener('click', () => runTimer(!timer.since));
$('timer-reset').addEventListener('click', () => { timer.spent = 0; if (timer.since) timer.since = Date.now(); tick(); });
$('minutes').addEventListener('input', tick);
setInterval(tick, 500);

/* ------------------------------------------------------------- the room */

createRoom({
  tool: 'presentation-remote',
  prefix: 'show',
  maxGuests: 2,
  onRole(next) {
    role = next;
    $('stage-card').hidden = next === 'guest';
    $('remote-card').hidden = next !== 'guest' || !host;
    if (next === null) { host = null; forget(); runTimer(false); timer.spent = 0; point(null); }
  },
  onLink(link) {
    const files = createFileTransfers({ link, maxSize: 4 * 1024 * 1024,
      accept: (meta) => link.host && meta.type === 'image/jpeg' && Number.isInteger(meta.info?.slide),
      onFile(meta, blob) { URL.revokeObjectURL(pictures.get(meta.info.slide)); pictures.set(meta.info.slide, URL.createObjectURL(blob)); face(); } });
    const peer = { link, files, deck: null };
    peers.set(link.id, peer);
    if (!link.host) { greet(peer); return; }
    host = link;
    $('remote-card').hidden = false;
    $('remote-status').textContent = '';
    face();
  },
  onUnlink(link) {
    peers.get(link.id)?.files.close();
    peers.delete(link.id);
    point(null);
    if (link.host) { host = null; $('remote-status').textContent = phrase('remote.lost'); face(); }
  },
  onMessage(link, data) { if (peers.get(link.id)?.files.receive(data)) return; if (link.host) told(data); else obey(link, data); },
  onLane(link, channel) { if (!peers.get(link.id)?.files.lane(channel)) channel.close(); },
});
$('screen').dataset.mode = mode;
tick();

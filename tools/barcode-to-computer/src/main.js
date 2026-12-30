import { createRoom } from './shared/peer-room-ui.js';
import { phrase } from './shared/phrases.js';
import * as camera from './shared/code-camera.js';
import { sightings } from './shared/code-sightings.js';
import { createChime } from './shared/chime.js';
import { saveBlob } from './shared/download.js';
import { createReader } from './camera-reader.js';
import { FORMATS, createList, readScan, toCsv } from './list.js';

const $ = (id) => document.getElementById(id);
const clock = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { timeStyle: 'medium' });
const formatName = (id) => (id === 'typed' ? phrase('format.typed') : id === 'qr' ? phrase('format.qr') : FORMATS[id]);
const chime = createChime();
const names = new Map();

/* ---------------------------------------------------------- the computer */

const list = createList();
let latest = '';

function rowFor(row) {
  const line = document.createElement('tr');
  line.dataset.key = String(row.key);
  const code = document.createElement('td');
  code.className = 'code-text';
  code.textContent = row.text;
  const count = document.createElement('td');
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '1';
  input.max = '999999';
  input.value = String(row.count);
  input.setAttribute('aria-label', phrase('list.count-of', { code: row.text }));
  input.addEventListener('change', () => { input.value = String(list.count(row.key, Number(input.value))?.count ?? 1); totals(); });
  count.append(input);
  const format = document.createElement('td');
  format.textContent = formatName(row.format);
  const at = document.createElement('td');
  at.textContent = clock.format(row.at);
  const act = document.createElement('td');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'ghost';
  remove.dataset.icon = 'trash';
  remove.textContent = phrase('list.remove');
  remove.setAttribute('aria-label', phrase('list.remove-code', { code: row.text }));
  remove.addEventListener('click', () => { list.remove(row.key); line.remove(); totals(); });
  act.append(remove);
  line.append(code, count, format, at, act);
  return line;
}

function totals() {
  const some = list.rows.length > 0;
  $('list-empty').hidden = some;
  $('list-table').hidden = !some;
  $('list-total').textContent = some ? phrase('list.total', { rows: list.rows.length, items: list.items }) : '';
  for (const id of ['copy-list', 'save-csv', 'clear-list']) $(id).disabled = !some;
}

function add(scan, from = '') {
  const { row, what } = list.add(scan, { repeats: $('repeats').value, from });
  if (what === 'heard') return what;
  if (what === 'full') { say('list.full'); return what; }
  const body = $('list-rows');
  const old = body.querySelector(`[data-key="${row.key}"]`);
  // Newest at the top, because that is the one being checked against the shelf.
  if (what === 'new') body.prepend(rowFor(row));
  else if (what === 'counted') { old.replaceWith(rowFor(row)); body.prepend(body.querySelector(`[data-key="${row.key}"]`)); }
  const line = body.querySelector(`[data-key="${row.key}"]`);
  line?.classList.add('fresh');
  setTimeout(() => line?.classList.remove('fresh'), 1200);
  latest = row.text;
  say(`list.${what}`, { code: row.text.slice(0, 80) });
  totals();
  if ($('list-sound').checked) chime.play();
  if ($('auto-copy').checked) navigator.clipboard.writeText(latest).catch(() => say('list.copy-blocked'));
  globalThis.aboxToolComplete?.();
  return what;
}
const say = (key, values) => { $('list-status').textContent = phrase(key, values); };

$('add-code').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('typed-code').value.trim();
  if (!text) return;
  add({ id: makeId(), text, format: 'typed' });
  $('typed-code').value = '';
});
$('list-sound').addEventListener('change', () => { if ($('list-sound').checked) chime.arm(); });
$('copy-list').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(list.rows.map((row) => row.text).join('\n'));
    say('list.copied');
  } catch { say('list.copy-blocked'); }
});
$('clear-list').addEventListener('click', () => {
  list.clear();
  $('list-rows').replaceChildren();
  totals();
  say('list.cleared');
});
$('save-csv').addEventListener('click', () => {
  const headers = ['code', 'count', 'format', 'time', 'device'].map((name) => phrase(`csv.${name}`));
  const csv = toCsv(list.rows, headers, { asText: $('excel-text').checked, name: (row) => formatName(row.format) });
  saveBlob(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), `barcodes-${new Date().toISOString().slice(0, 10)}.csv`);
});

/* ------------------------------------------------------------- the phone */

const cam = camera.session();
const seen = sightings();
const reader = createReader($('scan-video'), read);
const waiting = new Map();
let host = null, sent = 0, paused = false;

function makeId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
const tell = (key, values) => { $('scan-status').textContent = phrase(key, values); };

function read(found) {
  if (!host || paused || seen.note(`${found.format}:${found.text}`, performance.now()) === 'still') return;
  submit(found);
}
function submit({ text, format }) {
  const scan = { t: 'code', id: makeId(), text: text.slice(0, 4096), format };
  waiting.set(scan.id, scan);
  $('scan-last').textContent = scan.text;
  if ($('scan-sound').checked) chime.play();
  $('viewfinder').classList.add('hit');
  setTimeout(() => $('viewfinder').classList.remove('hit'), 250);
  tell(host?.send(scan) ? 'scan.sending' : 'scan.waiting', { n: waiting.size });
}
function answered(data) {
  if (!waiting.delete(data.id)) return;
  if (data.what === 'full') { tell('scan.full'); return; }
  sent += 1;
  tell(data.what === 'ignored' ? 'scan.ignored' : data.count > 1 ? 'scan.counted' : 'scan.sent', { n: sent, count: data.count });
}

async function openCamera(options) {
  $('camera-error').hidden = true;
  try {
    const stream = await cam.open(options);
    if (!stream) return;
    $('scan-video').srcObject = stream;
    await $('scan-video').play().catch(() => {});
    if (!cam.isCurrent(stream)) return;
    const devices = await camera.cameras();
    const used = stream.getVideoTracks()[0]?.getSettings().deviceId;
    $('camera-pick').replaceChildren(...devices.map(({ deviceId, label }) => new Option(label, deviceId, false, deviceId === used)));
    $('camera-pick-row').hidden = devices.length < 2;
    $('torch-row').hidden = !camera.torchable(stream);
    $('torch').checked = false;
    stream.getVideoTracks()[0]?.addEventListener('ended', () => { if (cam.isCurrent(stream)) cameraProblem(null); });
    reader.start();
  } catch (error) { cameraProblem(error); }
}
function cameraProblem(error) {
  closeCamera();
  $('camera-error').hidden = false;
  $('camera-error-text').textContent = phrase(error ? camera.reasonFor(error) : 'camera.busy');
}
function closeCamera() {
  reader.stop();
  cam.stop();
  $('scan-video').srcObject = null;
}

$('camera-retry').addEventListener('click', () => openCamera());
$('camera-pick').addEventListener('change', () => openCamera({ deviceId: $('camera-pick').value }));
$('torch').addEventListener('change', () => camera.setTorch($('scan-video').srcObject, $('torch').checked));
$('scan-pause').addEventListener('click', () => {
  paused = !paused;
  $('scan-pause').textContent = phrase(paused ? 'scan.resume' : 'scan.pause');
  $('viewfinder').classList.toggle('paused', paused);
  seen.forget();
  tell(paused ? 'scan.paused' : 'scan.ready');
});
$('phone-code').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('phone-typed').value.trim();
  if (!text) return;
  submit({ text, format: 'typed' });
  $('phone-typed').value = '';
});

/* ------------------------------------------------------------- the room */

createRoom({
  tool: 'barcode-to-computer',
  prefix: 'scan',
  maxGuests: 4,
  prepare() { chime.arm(); },
  onRole(role) {
    if (role === 'host') { $('list-card').hidden = false; totals(); }
    if (role === 'guest' || role === null) { $('scan-card').hidden = true; closeCamera(); host = null; }
    if (role === null) { waiting.clear(); sent = 0; paused = false; $('scan-pause').textContent = phrase('scan.pause'); $('viewfinder').classList.remove('paused'); }
    $('list-card').hidden = role === 'guest' || (role === null && !list.rows.length);
  },
  onLink(link) {
    if (!link.host) { names.set(link.id, link.note); return; }
    host = link;
    $('scan-card').hidden = false;
    // Whatever was read while the connection was away goes first.
    for (const scan of waiting.values()) link.send(scan);
    if (!cam.isCurrent($('scan-video').srcObject)) void openCamera();
    tell('scan.ready');
  },
  onUnlink(link) {
    names.delete(link.id);
    if (link.host) { host = null; tell('scan.lost'); }
  },
  onMessage(link, data) {
    if (link.host) { if (data.t === 'got') answered(data); return; }
    if (data.t !== 'code') return;
    const scan = readScan(data);
    if (!scan) return;
    const what = add(scan, names.get(link.id) ?? '');
    const row = list.rows.find((entry) => entry.text === scan.text && entry.format === scan.format);
    link.send({ t: 'got', id: scan.id, what, count: row?.count ?? 1 });
  },
});
totals();

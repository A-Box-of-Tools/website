import { createRoom } from './shared/peer-room-ui.js';
import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { serializeTable } from './shared/table-data.js';
import { createResponder, createRun } from './probe.js';
import { verdict } from './measure.js';

const $ = (id) => document.getElementById(id);
const lang = document.documentElement.lang || undefined;
const clock = new Intl.DateTimeFormat(lang, { timeStyle: 'medium' });
const FIGURES = ['down', 'up', 'idle', 'jitter', 'busy', 'loss'];

let link = null;
let run = null;
let responder = null;
const history = [];

const number = (value, digits) => new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value);
const rate = (bits) => phrase('unit.mbps', { n: number(bits / 1e6, bits < 1e7 ? 1 : 0) });
const time = (ms) => (ms === null ? phrase('unit.none') : phrase('unit.ms', { n: number(ms, ms < 10 ? 1 : 0) }));
const share = (part) => (part === null ? phrase('unit.none') : phrase('unit.percent', { n: number(part * 100, 1) }));
const shown = { down: rate, up: rate, idle: time, jitter: time, busy: time, loss: share };

const room = createRoom({
  tool: 'device-speed-test',
  prefix: 'speed',
  maxGuests: 1,
  onLink(next) {
    link = next;
    responder = createResponder({ link, busy: () => run !== null,
      onBegin: () => { say('run.answering'); controls(); },
      onEnd: () => { if (link) say('run.ready'); controls(); } });
    say('run.ready');
    controls();
  },
  onUnlink() {
    link = null;
    run?.stop('run.lost');
    responder?.end();
    responder = null;
    controls();
  },
  onMessage(from, data) {
    if (data.t === 'figures') { take(data); return; }
    responder?.receive(data);
    run?.receive(data);
  },
  onLane(from, channel) { if (!responder?.lane(channel)) channel.close(); },
});

function say(key, error = false) {
  $('run-status').textContent = phrase(key);
  $('run-status').dataset.error = String(error);
}

function controls() {
  $('test-card').hidden = !link && !history.length;
  $('run').disabled = !link || run !== null || Boolean(responder?.running);
  $('run').hidden = run !== null;
  $('cancel').hidden = run === null;
  $('live').hidden = run === null;
}

function draw(entry) {
  $('figures').hidden = false;
  for (const key of FIGURES) $(`figure-${key}`).textContent = shown[key](entry[key]);
  const plan = Number($('plan').value) || 0;
  $('verdict').textContent = phrase(verdict(entry, plan), { plan: number(plan, 0) });
}

function record(entry) {
  history.unshift({ ...entry, at: new Date() });
  history.length = Math.min(history.length, 50);
  draw(entry);
  const row = $('history').insertRow(0);
  for (const text of [entry.place || phrase('history.unnamed'), clock.format(history[0].at), rate(entry.down), rate(entry.up), time(entry.idle), share(entry.loss)]) {
    row.insertCell().textContent = text;
  }
  while ($('history').rows.length > 50) $('history').deleteRow(-1);
  $('history-panel').hidden = false;
}

// The other device sees the same run from its own end, so what this one sent
// is what that one received.
function take(data) {
  const entry = { place: typeof data.place === 'string' ? data.place.slice(0, 60) : '' };
  for (const key of FIGURES) {
    const value = data[key];
    if (value !== null && !(Number.isFinite(value) && value >= 0)) return;
    entry[key] = value;
  }
  if (entry.up === null || entry.down === null) return;
  record({ ...entry, up: entry.down, down: entry.up });
  say('run.done');
}

$('run').addEventListener('click', async () => {
  if (!link || run) return;
  const place = $('place').value.trim();
  run = createRun({ link,
    onPhase: (key) => { say(key); $('live').textContent = ''; },
    onRate: (bits) => { $('live').textContent = rate(bits); } });
  controls();
  try {
    const entry = { place, ...await run.result };
    record(entry);
    link?.send({ t: 'figures', ...entry });
    say('run.done');
    globalThis.aboxToolComplete?.();
  } catch (error) {
    say(['run.busy', 'run.stopped'].includes(error?.message) ? error.message : 'run.lost', error?.message !== 'run.stopped');
  } finally {
    run = null;
    controls();
  }
});
$('cancel').addEventListener('click', () => run?.stop());
$('plan').addEventListener('input', () => { if (history.length) draw(history[0]); });
$('save').addEventListener('click', () => {
  const heads = [...document.querySelectorAll('#history-panel thead th')].map((cell) => cell.textContent.trim());
  const rows = history.map((entry) => [entry.place, entry.at.toISOString(), (entry.down / 1e6).toFixed(2), (entry.up / 1e6).toFixed(2),
    entry.idle === null ? '' : entry.idle.toFixed(1), entry.loss === null ? '' : (entry.loss * 100).toFixed(1)]);
  saveBlob(new Blob(['\ufeff', serializeTable(heads, rows)], { type: 'text/csv;charset=utf-8' }), 'device-speed-test.csv');
});
controls();

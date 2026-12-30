import { createRoom } from './shared/peer-room-ui.js';
import { cleanName, createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { sizeText } from './shared/format.js';
import { MAX_TEXT, cleanLabel, createLog, linkRuns, makeId, readEntry } from './log.js';

const $ = (id) => document.getElementById(id);
const clock = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { timeStyle: 'short' });
// What the host is willing to hold for everybody. It is memory in a web page.
const MAX_FILE = 512 * 1024 * 1024;
const MAX_HELD = 1024 * 1024 * 1024;
const PICTURE = /^image\/(png|jpeg|gif|webp|avif)$/;

const log = createLog();
const blobs = new Map();
const urls = new Map();
const mine = new Set();
const loading = new Map();
const peers = new Map();
let role = null, inbox = false, host = null, held = 0, people = [];

const size = (bytes) => sizeText(bytes, phrase, { under: 'size.bytes', gb: 'size.gb' });
const say = (key, values) => { $('chat-status').textContent = key ? phrase(key, values) : ''; };
const myName = () => cleanLabel($('my-name').value) || phrase('name.host');

/* ------------------------------------------------------------- the page */

function bubble(entry) {
  const item = document.createElement('li');
  item.dataset.id = entry.id;
  if (mine.has(entry.id)) item.className = 'mine';
  const head = document.createElement('p');
  head.className = 'bubble-head';
  const who = document.createElement('strong');
  who.textContent = mine.has(entry.id) ? phrase('name.me') : entry.from || phrase('name.unknown');
  head.append(who, ` ${entry.n ? clock.format(entry.at) : phrase('entry.sending')}`);
  item.append(head);
  if (entry.text !== undefined) {
    const body = document.createElement('p');
    body.className = 'bubble-text';
    for (const run of linkRuns(entry.text)) {
      if (!run.href) { body.append(run.text); continue; }
      const link = document.createElement('a');
      link.href = run.href;
      link.textContent = run.text;
      link.rel = 'noopener noreferrer nofollow';
      link.target = '_blank';
      body.append(link);
    }
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'ghost bubble-act';
    copy.textContent = phrase('entry.copy');
    copy.dataset.icon = 'copy';
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(entry.text); say('entry.copied'); } catch { say('entry.copy-blocked'); }
    });
    item.append(body, copy);
    return item;
  }
  const blob = blobs.get(entry.id);
  if (blob && PICTURE.test(blob.type)) {
    if (!urls.has(entry.id)) urls.set(entry.id, URL.createObjectURL(blob));
    const image = document.createElement('img');
    image.src = urls.get(entry.id);
    image.alt = entry.file.name;
    item.append(image);
  }
  const line = document.createElement('p');
  line.className = 'bubble-text';
  line.textContent = `${entry.file.name} (${size(entry.file.size)})`;
  const act = document.createElement('button');
  act.type = 'button';
  act.className = 'ghost bubble-act';
  const part = loading.get(entry.id);
  if (part !== undefined) {
    act.disabled = true;
    act.textContent = phrase('file.part', { percent: Math.floor(part * 100) });
  } else {
    act.textContent = phrase('file.save');
    act.dataset.icon = 'download';
    act.setAttribute('aria-label', phrase('file.save-name', { name: entry.file.name }));
    act.addEventListener('click', () => {
      if (blobs.has(entry.id)) { saveBlob(blobs.get(entry.id), entry.file.name); return; }
      if (!host) { say('file.away'); return; }
      loading.set(entry.id, 0);
      host.send({ t: 'want', id: entry.id });
      refresh(entry.id);
    });
  }
  item.append(line, act);
  return item;
}
const find = (id) => $('messages').querySelector(`[data-id="${CSS.escape(id)}"]`);
function refresh(id) {
  const entry = log.get(id);
  if (entry) find(id)?.replaceWith(bubble(entry));
}
function show(entry) {
  const list = $('messages');
  const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  find(entry.id)?.remove();
  const order = log.list();
  const next = order[order.findIndex((other) => other.id === entry.id) + 1];
  list.insertBefore(bubble(entry), next ? find(next.id) : null);
  $('chat-empty').hidden = true;
  if (near || mine.has(entry.id)) list.scrollTop = list.scrollHeight;
}
function showPeople() {
  $('people').textContent = people.length ? phrase('people.list', { names: people.join(', ') }) : '';
}
function wipe() {
  for (const url of urls.values()) URL.revokeObjectURL(url);
  for (const store of [urls, blobs, mine, loading]) store.clear();
  log.clear();
  held = 0;
  people = [];
  $('messages').replaceChildren();
  $('chat-empty').hidden = false;
}

/* ------------------------------------------------------------- the host */

const audience = (author) => [...peers.values()].filter(({ link }) => !inbox || author === null || link.id === author);
// `author` is the device that wrote it, or null for the host itself.
function publish(entry, from, author) {
  const placed = log.accept(entry, from);
  if (!placed) return;
  placed.author = author;
  for (const peer of audience(author)) peer.link.send({ t: 'entry', entry: { ...placed, author: undefined } });
  show(placed);
}
function roll() {
  people = [myName(), ...[...peers.values()].map(({ name }) => name)];
  if (inbox) for (const { link } of peers.values()) link.send({ t: 'people', names: [] });
  else for (const { link } of peers.values()) link.send({ t: 'people', names: people.slice(0, 20) });
  showPeople();
}

function welcome(link) {
  const name = cleanLabel(link.note) || phrase('name.unknown');
  const files = createFileTransfers({ link, maxSize: MAX_FILE,
    accept: (meta) => /^[a-f0-9]{16}$/.test(meta.info?.entry) && !log.has(meta.info.entry) && held + meta.size <= MAX_HELD,
    onProgress: (meta, received) => say('file.arriving', { name: meta.name, percent: Math.floor((received / meta.size) * 100) }),
    onFile(meta, blob) {
      const id = meta.info.entry;
      held += blob.size;
      blobs.set(id, blob);
      say('file.arrived', { name: meta.name });
      publish({ id, file: { name: meta.name, size: blob.size, type: blob.type } }, name, link.id);
    },
    onBroken: (meta) => say('file.broken', { name: meta.name }) });
  peers.set(link.id, { link, name, files });
  link.send({ t: 'welcome', inbox });
  // The conversation so far, except in an inbox, where it is nobody else's.
  if (!inbox) for (const entry of log.list()) link.send({ t: 'entry', entry: { ...entry, author: undefined } });
  else for (const entry of log.list()) if (entry.author === null) link.send({ t: 'entry', entry: { ...entry, author: undefined } });
  roll();
}
function heard(link, data) {
  const peer = peers.get(link.id);
  if (!peer || peer.files.receive(data)) return;
  if (data.t === 'entry') {
    const entry = readEntry(data.entry);
    if (entry?.text !== undefined && entry) publish({ id: entry.id, text: entry.text }, peer.name, link.id);
  } else if (data.t === 'want') {
    const entry = log.get(data.id);
    if (!entry?.file || !blobs.has(data.id) || (inbox && entry.author !== null && entry.author !== link.id)) { link.send({ t: 'gone', id: data.id }); return; }
    peer.files.send(blobs.get(data.id), { name: entry.file.name, info: { entry: data.id } });
  }
}

/* ------------------------------------------------------------ the guest */

function joinedHost(link) {
  const files = createFileTransfers({ link, maxSize: MAX_FILE,
    accept: (meta) => loading.has(meta.info?.entry),
    onProgress(meta, received) { loading.set(meta.info.entry, received / (meta.size || 1)); refresh(meta.info.entry); },
    onFile(meta, blob) {
      loading.delete(meta.info.entry);
      blobs.set(meta.info.entry, blob);
      refresh(meta.info.entry);
      const entry = log.get(meta.info.entry);
      if (entry) saveBlob(blob, entry.file.name);
    },
    onBroken(meta) { loading.delete(meta.info?.entry); refresh(meta.info?.entry); say('file.broken', { name: meta.name }); } });
  host = link;
  peers.set(link.id, { link, name: '', files });
  // Words typed while the connection was away.
  for (const entry of log.list()) if (!entry.n && entry.text !== undefined) link.send({ t: 'entry', entry: { id: entry.id, text: entry.text } });
}
function told(link, data) {
  if (peers.get(link.id)?.files.receive(data)) return;
  if (data.t === 'welcome') {
    inbox = data.inbox === true;
    $('chat-heading').textContent = phrase(inbox ? 'heading.inbox' : 'heading.chat');
    say(inbox ? 'chat.inbox-guest' : 'chat.ready');
  } else if (data.t === 'entry') {
    const entry = readEntry(data.entry);
    if (entry?.n) { log.put(entry); show(entry); }
  } else if (data.t === 'people' && Array.isArray(data.names)) {
    people = data.names.slice(0, 20).map(cleanLabel).filter(Boolean);
    showPeople();
  } else if (data.t === 'gone' && loading.delete(data.id)) { refresh(data.id); say('file.gone'); }
}

/* --------------------------------------------------------------- sending */

function sendText() {
  const text = $('message').value.slice(0, MAX_TEXT);
  if (!text.trim() || !role) return;
  const id = makeId();
  mine.add(id);
  $('message').value = '';
  if (role === 'host') publish({ id, text }, myName(), null);
  else {
    const entry = { id, text, from: '', at: Date.now(), n: 0 };
    log.put(entry);
    show(entry);
    host?.send({ t: 'entry', entry: { id, text } });
  }
  globalThis.aboxToolComplete?.();
}
async function sendFiles(files) {
  for (const file of files) {
    if (file.size > MAX_FILE) { say('file.large', { name: file.name }); continue; }
    const id = makeId();
    if (role === 'host') {
      if (held + file.size > MAX_HELD) { say('file.full'); return; }
      mine.add(id);
      held += file.size;
      blobs.set(id, file);
      publish({ id, file: { name: cleanName(file.name), size: file.size, type: file.type } }, myName(), null);
      continue;
    }
    const transfers = host && peers.get(host.id)?.files;
    if (!transfers) { say('file.away'); return; }
    mine.add(id);
    blobs.set(id, file);
    try {
      await transfers.send(file, { name: file.name, info: { entry: id } }, (part, all) => {
        say('file.sending', { name: file.name, percent: Math.floor((part / (all || 1)) * 100) });
      }).done;
      say('file.sent', { name: file.name });
    } catch (error) {
      mine.delete(id);
      blobs.delete(id);
      say(error.message === 'file.refused' ? 'file.full' : 'file.broken', { name: file.name });
    }
  }
}
$('write').addEventListener('submit', (event) => { event.preventDefault(); sendText(); });
$('message').addEventListener('keydown', (event) => {
  // Enter sends from a keyboard. A phone's Enter is a new line, as everywhere
  // else on a phone, and so is one that is finishing a word in an input method.
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || matchMedia('(pointer: coarse)').matches) return;
  event.preventDefault();
  sendText();
});
$('message').addEventListener('paste', (event) => {
  const files = [...event.clipboardData?.files ?? []];
  if (files.length) { event.preventDefault(); void sendFiles(files); }
});
$('attach').addEventListener('change', () => { const files = [...$('attach').files]; $('attach').value = ''; void sendFiles(files); });
const card = $('chat');
card.addEventListener('dragover', (event) => { if (event.dataTransfer?.types.includes('Files')) { event.preventDefault(); card.classList.add('over'); } });
card.addEventListener('dragleave', (event) => { if (!card.contains(event.relatedTarget)) card.classList.remove('over'); });
card.addEventListener('drop', (event) => {
  card.classList.remove('over');
  if (!event.dataTransfer?.files.length) return;
  event.preventDefault();
  void sendFiles([...event.dataTransfer.files]);
});

createRoom({
  tool: 'wifi-chat',
  prefix: 'chat',
  maxGuests: 12,
  onRole(next) {
    if (next) wipe();
    role = next;
    $('kind').hidden = next !== null;
    if (next === 'host') {
      inbox = document.querySelector('input[name=kind]:checked').value === 'inbox';
      $('chat-heading').textContent = phrase(inbox ? 'heading.inbox' : 'heading.chat');
      $('chat').hidden = false;
      say(inbox ? 'chat.inbox-host' : 'chat.ready');
      people = [myName()];
      showPeople();
    }
    // What was said stays readable after the room has closed.
    $('write').hidden = next === null;
    if (next === null) { host = null; if (log.size) say('chat.closed'); else $('chat').hidden = true; }
  },
  onLink(link) {
    if (link.host) { joinedHost(link); $('chat').hidden = false; } else welcome(link);
  },
  onUnlink(link) {
    peers.get(link.id)?.files.close();
    peers.delete(link.id);
    if (link.host) { host = null; loading.clear(); say('chat.lost'); } else if (role === 'host') roll();
  },
  onMessage(link, data) { (link.host ? told : heard)(link, data); },
  onLane(link, channel) { if (!peers.get(link.id)?.files.lane(channel)) channel.close(); },
});
$('kind').hidden = location.hash.length > 1;
addEventListener('hashchange', () => { if (!role) $('kind').hidden = location.hash.length > 1; });

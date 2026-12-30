import { createRoom } from './shared/peer-room-ui.js';
import { createFileTransfers } from './shared/peer-files.js';
import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { Corners } from './shared/corner-handles.js';
import { clampPoint, reorderCorners } from './shared/document-geometry.js';
import { finishPage, openPhoto } from './page.js';
import { makeImages, makePdf, readPage } from './desk.js';

const $ = (id) => document.getElementById(id);
const MAX_PAGE = 40 * 1024 * 1024;
const MAX_PAGES = 200;
const say = (id, key, values) => { $(id).textContent = key ? phrase(key, values) : ''; };

/* ---------------------------------------------------------- the computer */

let pages = [];
let saving = false;

function tile(page, index) {
  const item = document.createElement('li');
  const picture = document.createElement('div');
  picture.className = 'page-picture';
  const image = document.createElement('img');
  image.src = page.url;
  image.alt = phrase('page.alt', { n: index + 1 });
  image.style.rotate = `${page.turn * 90}deg`;
  if (page.turn % 2) image.style.scale = String(Math.min(1, page.height / page.width, page.width / page.height));
  picture.append(image);
  const row = document.createElement('div');
  row.className = 'page-actions';
  const number = document.createElement('span');
  number.textContent = String(index + 1);
  row.append(number);
  const act = (glyph, key, run, disabled = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ghost';
    button.textContent = glyph;
    button.setAttribute('aria-label', phrase(key, { n: index + 1 }));
    button.disabled = disabled || saving;
    button.addEventListener('click', () => { run(); renderPages(); });
    row.append(button);
  };
  const move = (to) => { pages.splice(to, 0, ...pages.splice(index, 1)); };
  act('\u2190', 'page.earlier', () => move(index - 1), index === 0);
  act('\u2192', 'page.later', () => move(index + 1), index === pages.length - 1);
  act('\u21bb', 'page.turn', () => { page.turn = (page.turn + 1) % 4; });
  act('\u00d7', 'page.remove', () => { pages.splice(index, 1); URL.revokeObjectURL(page.url); });
  item.append(picture, row);
  return item;
}
function renderPages() {
  $('pages').replaceChildren(...pages.map(tile));
  $('pages-empty').hidden = pages.length > 0;
  $('page-count').textContent = pages.length ? phrase('page.count', { n: pages.length }) : '';
  for (const id of ['save-pdf', 'save-images', 'clear-pages']) $(id).disabled = !pages.length || saving;
}
async function arrive(meta, blob) {
  const page = await readPage(meta, blob);
  if (!page || pages.length >= MAX_PAGES) { say('desk-status', page ? 'desk.full' : 'desk.unreadable'); return; }
  page.url = URL.createObjectURL(blob);
  pages.push(page);
  say('desk-status', 'desk.arrived', { n: pages.length });
  renderPages();
}
async function save(make) {
  if (saving || !pages.length) return;
  saving = true;
  renderPages();
  say('desk-status', 'desk.saving');
  try {
    const { name, blob } = await make([...pages]);
    saveBlob(blob, name);
    say('desk-status', 'desk.saved');
  } catch { say('desk-status', 'desk.failed'); }
  saving = false;
  renderPages();
}
$('save-pdf').addEventListener('click', () => save(async (list) => ({ name: `scan-${new Date().toISOString().slice(0, 10)}.pdf`, blob: await makePdf(list, $('page-size').value) })));
$('save-images').addEventListener('click', () => save(makeImages));
$('clear-pages').addEventListener('click', () => {
  for (const page of pages) URL.revokeObjectURL(page.url);
  pages = [];
  say('desk-status', 'desk.cleared');
  renderPages();
});

/* ------------------------------------------------------------- the phone */

let host = null, photo = null, transfers = null, sent = 0, working = false;
// Photographs still to be looked at, and pages finished but not yet delivered.
const photos = [];
const outbox = [];

const corners = new Corners($('stage'), {
  onChange(index, point) {
    photo.quad[index] = clampPoint(point, photo.width, photo.height);
    corners.render(photo.quad);
  },
  onGestureStart() {},
  cornerOf: (index) => photo?.quad[index] ?? { x: 0, y: 0 },
  describe: (index) => phrase(`corner.${['tl', 'tr', 'br', 'bl'][index]}`),
});

function renderPhone() {
  $('take').hidden = photo !== null;
  $('editor').hidden = photo === null;
  $('send-page').disabled = $('skip-page').disabled = working;
  $('waiting').textContent = photos.length ? phrase('phone.more', { n: photos.length }) : '';
}
async function nextPhoto() {
  if (photo || working) return;
  const file = photos.shift();
  if (!file) { renderPhone(); return; }
  working = true;
  say('phone-status', 'phone.looking');
  try { photo = await openPhoto(file); } catch { say('phone-status', 'phone.unreadable', { name: file.name }); }
  working = false;
  if (!photo) { await nextPhoto(); return; }
  if ($('straight-away').checked && photo.found) { await sendPage(); return; }
  const canvas = $('photo');
  canvas.width = photo.preview.width;
  canvas.height = photo.preview.height;
  canvas.getContext('2d').drawImage(photo.preview, 0, 0);
  $('stage').style.setProperty('--shape', photo.width / photo.height);
  corners.setSource(photo.width, photo.height);
  renderPhone();
  corners.render(photo.quad, { unsure: !photo.found });
  say('phone-status', photo.found ? 'phone.found' : 'phone.not-found');
}
async function sendPage() {
  if (!photo || working) return;
  working = true;
  renderPhone();
  say('phone-status', 'phone.preparing');
  // A corner dragged past its neighbour is put back in order, not refused.
  photo.quad = reorderCorners(photo.quad);
  try {
    outbox.push(await finishPage(photo, { mode: document.querySelector('input[name=mode]:checked').value }));
    photo = null;
    void deliver();
  } catch { say('phone-status', 'phone.failed'); }
  working = false;
  renderPhone();
  if (!photo) await nextPhoto();
}
let delivering = false;
async function deliver() {
  if (delivering) return;
  delivering = true;
  while (outbox.length && transfers) {
    const page = outbox[0];
    try {
      const { done } = transfers.send(page.blob, { name: `page.${page.extension}` }, (part, all) => {
        say('phone-status', 'phone.sending', { percent: Math.round((part / all) * 100) });
      });
      await done;
      sent += 1;
      outbox.shift();
      say('phone-status', 'phone.sent', { n: sent });
      globalThis.aboxToolComplete?.();
    } catch (error) {
      if (error.message === 'file.refused') { outbox.shift(); say('phone-status', 'phone.refused'); continue; }
      break;
    }
  }
  delivering = false;
  if (outbox.length && !transfers) say('phone-status', 'phone.held', { n: outbox.length });
}
for (const id of ['take-photo', 'choose-photos']) {
  $(id).addEventListener('change', () => {
    photos.push(...$(id).files);
    $(id).value = '';
    void nextPhoto();
  });
}
$('send-page').addEventListener('click', sendPage);
$('skip-page').addEventListener('click', () => { photo = null; say('phone-status', 'phone.skipped'); void nextPhoto(); });
$('turn-page').addEventListener('click', () => {
  if (!photo || working) return;
  // Which corner is called the top left is all that rotation is, before the
  // page is cut out.
  photo.quad = [photo.quad[3], photo.quad[0], photo.quad[1], photo.quad[2]];
  photo.turned = ((photo.turned ?? 0) + 1) % 4;
  corners.render(photo.quad);
  say('phone-status', `phone.turned-${photo.turned}`);
});

/* -------------------------------------------------------------- the room */

const receivers = new Map();
createRoom({
  tool: 'scan-to-computer',
  prefix: 'page',
  maxGuests: 3,
  onRole(role) {
    $('desk').hidden = role === 'guest' || (role === null && !pages.length);
    $('phone').hidden = role !== 'guest' || !host;
    if (role === null) { photos.length = outbox.length = sent = 0; photo = null; renderPhone(); }
  },
  onLink(link) {
    if (!link.host) {
      receivers.set(link.id, createFileTransfers({ link, maxSize: MAX_PAGE,
        accept: (meta) => /^image\/(jpeg|png)$/.test(meta.type) && pages.length < MAX_PAGES,
        onProgress: (meta, received) => say('desk-status', 'desk.receiving', { percent: Math.round((received / meta.size) * 100) }),
        onFile: arrive, onBroken: () => say('desk-status', 'desk.broken') }));
      return;
    }
    host = link;
    transfers = createFileTransfers({ link, accept: () => false });
    $('phone').hidden = false;
    renderPhone();
    if (!photo) say('phone-status', 'phone.ready');
    void deliver();
  },
  onUnlink(link) {
    if (!link.host) { receivers.get(link.id)?.close(); receivers.delete(link.id); return; }
    host = null;
    transfers?.close();
    transfers = null;
    say('phone-status', 'phone.lost');
  },
  onMessage(link, data) { (link.host ? transfers : receivers.get(link.id))?.receive(data); },
  onLane(link, channel) { if (!receivers.get(link.id)?.lane(channel)) channel.close(); },
});
renderPages();
renderPhone();

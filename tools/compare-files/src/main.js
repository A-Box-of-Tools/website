/** UI wiring and application state. */

import { phrase, sentences } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker } from './shared/file-picker.js';
import { EncryptedPdfError, NotAPdfError } from './shared/pdf-reader.js';
import { diffSequences } from './shared/diff.js';
import { findChanges } from './compare-words.js';
import { alignRows, findBoxes, placeRows } from './compare-pixels.js';
import { readPdf } from './read-pdf.js';
import { ADDED, REMOVED, drawBoxes, drawMask, drawWords } from './draw.js';
import { exampleFiles } from './example.js';

const $ = (id) => document.getElementById(id);
const lang = document.documentElement.lang || undefined;
const count = (n) => n.toLocaleString(lang);
const percent = (part) => part.toLocaleString(lang, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });

const el = {
  names: { a: $('name-a'), b: $('name-b') },
  swap: $('swap'),
  summary: $('summary'),
  note: $('compare-note'),
  tolerance: $('tolerance'),
  toleranceRow: $('tolerance-row'),
  list: $('changes'),
  saveList: $('download-list'),
  savePicture: $('download-picture'),
  views: $('views'),
  mapNote: $('map-note'),
  sheets: $('sheets'),
  a: $('sheet-a'),
  b: $('sheet-b'),
  holdA: $('hold-a'),
  holdB: $('hold-b'),
  labelA: $('label-a'),
  labelB: $('label-b'),
  wipe: $('wipe'),
  wipeRow: $('wipe-row'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};
const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));

/** Past this a tab holding both pictures and the workings can run out. */
const MAX_PIXELS = 50_000_000;
/** Words shown on either side of a change. */
const NEAR = 5;
/** Rows of the list drawn before the visitor asks for the rest. */
const LISTED = 200;

/** @type {{a: object|null, b: object|null}} what was read from each side */
const sides = { a: null, b: null };
/** Why a side is empty, so that two bad files are both answered for. */
const faults = { a: '', b: '' };
let result = null;
let chosen = 0;
let reading = null;

/* ------------------------------------------------------------------- input */

const pickers = {
  a: wireFilePicker({
    input: $('file-input'), dropzone: $('dropzone'), onFiles: (files) => arrived('a', files), example: exampleFiles,
  }),
  b: wireFilePicker({
    input: $('file-input-b'), dropzone: $('dropzone-b'), onFiles: (files) => arrived('b', files),
  }),
};

/** Two files dropped together are the two versions, wherever they landed. */
async function arrived(side, files) {
  if (files.length > 1) {
    await take('a', files[0]);
    await take('b', files[1]);
  } else {
    await take(side, files[0]);
  }
}

async function take(side, file) {
  reading?.abort();
  const mine = new AbortController();
  reading = mine;
  faults[side] = '';
  sayFaults();
  sides[side] = null;
  el.names[side].textContent = '';
  forget();
  pickers[side].busy(phrase('read.busy'));
  try {
    const read = await open(file, mine.signal, (done, of) => pickers[side].busy(phrase('read.page', { done: count(done), of: count(of) })));
    if (mine.signal.aborted) return;
    sides[side] = { ...read, name: file.name };
    el.names[side].textContent = `${file.name} · ${read.kind === 'pdf'
      ? phrase('name.pages', { count: count(read.pages.length) })
      : `${count(read.width)} × ${count(read.height)}`}`;
    compare();
  } catch (error) {
    if (mine.signal.aborted) return;
    faults[side] = `${file.name}: ${reasonFor(error)}`;
    sayFaults();
    pickers[side].waiting();
  } finally {
    pickers[side].done();
    if (reading === mine) reading = null;
  }
}

function sayFaults() {
  const said = sentences([faults.a, faults.b]);
  if (said) showLoadError(said); else clearLoadError();
}

function reasonFor(error) {
  if (error instanceof EncryptedPdfError) return phrase('read.locked');
  if (error instanceof NotAPdfError) return phrase('read.notpdf');
  return /^read\./.test(error?.message ?? '') ? phrase(error.message) : phrase('read.failed');
}

async function open(file, signal, onProgress) {
  const start = new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer());
  if (start.includes('%PDF-')) return { kind: 'pdf', ...await readPdf(file, { signal, onProgress }) };
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('read.notimage');
  }
  if (bitmap.width * bitmap.height > MAX_PIXELS) { bitmap.close(); throw new Error('read.big'); }
  const image = pixels(bitmap, bitmap.width, bitmap.height);
  bitmap.close();
  return { kind: 'image', ...image };
}

function pixels(source, width, height) {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}

el.swap.addEventListener('click', () => {
  [sides.a, sides.b] = [sides.b, sides.a];
  clearLoadError();
  [el.names.a.textContent, el.names.b.textContent] = [el.names.b.textContent, el.names.a.textContent];
  forget();
  compare();
});

function forget() {
  result = null;
  chosen = 0;
  el.summary.textContent = phrase(sides.a || sides.b ? 'compare.one' : 'compare.empty');
  el.note.textContent = '';
  el.list.replaceChildren();
  for (const part of [el.saveList, el.savePicture, el.toleranceRow, el.views, el.mapNote, el.sheets, el.wipeRow]) part.hidden = true;
  el.swap.hidden = !(sides.a && sides.b);
}

/* -------------------------------------------------------------- comparison */

function compare() {
  if (!sides.a || !sides.b) { forget(); return; }
  if (sides.a.kind !== sides.b.kind) {
    forget();
    showLoadError(phrase('compare.kinds'));
    return;
  }
  sayFaults();
  el.swap.hidden = false;
  chosen = 0;
  if (sides.a.kind === 'pdf') comparePdfs(); else preparePictures();
  drawList();
  drawView();
}

function comparePdfs() {
  const flat = (side) => side.pages.flatMap((page, number) => page.words.map((word, at) => ({ text: word.text, page: number, at })));
  const a = flat(sides.a);
  const b = flat(sides.b);
  const joined = (words, [from, to]) => joinWords(words.slice(from, to).map((word) => word.text));
  const changes = findChanges(a.map((word) => word.text), b.map((word) => word.text)).map((change) => ({
    kind: change.kind,
    was: joined(a, change.a),
    now: joined(b, change.b),
    // A changed figure means nothing without the words it stands among.
    before: change.kind === 'moved' ? '' : joined(b, [Math.max(0, change.b[0] - NEAR), change.b[0]]),
    after: change.kind === 'moved' ? '' : joined(b, [change.b[1], change.b[1] + NEAR]),
    a: a.slice(...change.a),
    b: b.slice(...change.b),
    // Where nothing was, the page is that of the word before the gap.
    pageA: (a[change.a[0]] ?? a.at(-1))?.page ?? 0,
    pageB: (b[change.b[0]] ?? b.at(-1))?.page ?? 0,
    picturesA: [],
    picturesB: [],
  }));

  const pictures = (side) => side.pages.flatMap((page, number) => page.pictures.map((picture) => ({ picture, page: number })));
  const pa = pictures(sides.a);
  const pb = pictures(sides.b);
  const ops = diffSequences(pa.map((each) => each.picture.is), pb.map((each) => each.picture.is));
  for (const op of ops) {
    if (op.type === 'equal') continue;
    const gone = op.type === 'delete';
    for (let i = 0; i < op.count; i += 1) {
      const from = gone ? pa[op.aStart + i] : pb[op.bStart + i];
      changes.push({
        kind: gone ? 'picture-gone' : 'picture-new', was: '', now: '', before: '', after: '', a: [], b: [],
        pageA: Math.min(from.page, sides.a.pages.length - 1), pageB: Math.min(from.page, sides.b.pages.length - 1),
        picturesA: gone ? [from.picture] : [], picturesB: gone ? [] : [from.picture],
      });
    }
  }
  result = { kind: 'pdf', changes, words: [a.length, b.length] };

  const notes = [];
  // A scan has no words in it. Two scans would come out as "nothing changed",
  // which is the worst thing this page could say about them.
  if (!a.length || !b.length) notes.push(phrase('note.scan'));
  if (sides.a.unreadable + sides.b.unreadable) notes.push(phrase('note.unreadable'));
  el.note.textContent = sentences(notes);
  el.summary.textContent = !a.length || !b.length ? phrase('compare.nowords')
    : changes.length ? phrase('compare.count', { count: count(changes.length) }) : phrase('compare.same-words');
}

/** What goes between two words as they are read: nothing, in Chinese. */
function between(left, right) {
  const alone = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\u3000-\u303f\uff00-\uffef]/u;
  return !left || !right || alone.test(left.at(-1)) || alone.test(right[0]) ? '' : ' ';
}

const joinWords = (words) => words.reduce((text, word) => text + between(text, word) + word, '');

function preparePictures() {
  let a = sides.a;
  let b = sides.b;
  const notes = [];
  // The same picture saved at two sizes is compared at the first one's size.
  const shape = (a.width / a.height) / (b.width / b.height);
  if ((a.width !== b.width) && Math.abs(shape - 1) < 0.01) {
    const canvas = new OffscreenCanvas(b.width, b.height);
    canvas.getContext('2d').putImageData(new ImageData(b.data, b.width, b.height), 0, 0);
    b = pixels(canvas, a.width, a.height);
    notes.push(phrase('note.scaled'));
  } else {
    // Lining up has to earn its place. A JPEG saved again shares only its blank
    // rows with the original, and matching on those would pull the rest apart.
    const rows = alignRows(a, b);
    const lined = rows && { a: placeRows(a, rows.a), b: placeRows(b, rows.b) };
    const near = Number(el.tolerance.defaultValue);
    if (lined && findBoxes(lined.a, lined.b, near).changed < findBoxes(a, b, near).changed) {
      ({ a, b } = lined);
      notes.push(phrase('note.lined'));
    } else if (a.width !== b.width || a.height !== b.height) notes.push(phrase('note.size'));
  }
  result = { kind: 'image', a, b };
  el.note.textContent = sentences(notes);
  comparePictures();
}

function comparePictures() {
  const found = findBoxes(result.a, result.b, Number(el.tolerance.value));
  Object.assign(result, { found, changes: found.boxes });
  const share = found.changed / (found.width * found.height);
  el.summary.textContent = found.changed
    ? phrase('compare.boxes', { count: count(found.boxes.length), share: share < 0.0001 ? `< ${percent(0.0001)}` : percent(share) })
    : phrase(Number(el.tolerance.value) ? 'compare.same-near' : 'compare.same-pixels');
}

let waiting = 0;
el.tolerance.addEventListener('input', () => {
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    if (result?.kind !== 'image') return;
    comparePictures();
    chosen = 0;
    drawList();
    drawView();
  }, 120);
});

/* ---------------------------------------------------------------- the list */

const node = (tag, className, text) => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
};

const pagesOf = (change) => (change.pageA === change.pageB
  ? phrase('list.page', { page: count(change.pageA + 1) })
  : phrase('list.pages', { a: count(change.pageA + 1), b: count(change.pageB + 1) }));

function drawList(most = LISTED) {
  const { kind, changes } = result;
  el.toleranceRow.hidden = kind !== 'image';
  el.saveList.hidden = kind !== 'pdf' || !changes.length;
  el.savePicture.hidden = kind !== 'image' || !changes.length;
  el.list.replaceChildren(...changes.slice(0, most).map((change, at) => {
    const item = node('li');
    const go = node('button', 'change');
    go.type = 'button';
    go.setAttribute('aria-pressed', String(at === chosen));
    if (kind === 'image') {
      go.append(node('strong', '', String(at + 1)), node('span', '', phrase('list.box', {
        width: count(change.width), height: count(change.height), x: count(change.x), y: count(change.y),
      })));
    } else {
      go.append(node('strong', '', phrase(`kind.${change.kind}`)), node('span', 'where', pagesOf(change)));
      const line = (tag, text) => {
        const made = node(tag);
        made.append(node('span', 'near', change.before + between(change.before, text)), text, node('span', 'near', between(text, change.after) + change.after));
        go.append(made);
      };
      if (change.was) line('del', change.was);
      if (change.now && change.kind !== 'moved') line('ins', change.now);
    }
    go.addEventListener('click', () => {
      choose(at);
      el.sheets.closest('.card').scrollIntoView({ block: 'start' });
    });
    item.append(go);
    return item;
  }));
  if (changes.length > most) {
    const more = node('button', 'ghost', phrase('list.more', { count: count(changes.length - most) }));
    more.type = 'button';
    more.addEventListener('click', () => drawList(Infinity));
    const item = node('li');
    item.append(more);
    el.list.append(item);
  }
}

function choose(at) {
  chosen = at;
  el.list.querySelectorAll('.change').forEach((button, index) => button.setAttribute('aria-pressed', String(index === at)));
  if (result.kind === 'pdf') showing = null;
  drawView();
}

el.saveList.addEventListener('click', () => {
  const lines = [`${sides.a.name} → ${sides.b.name}`, el.summary.textContent, ''];
  result.changes.forEach((change, at) => {
    lines.push(`${at + 1}. ${phrase(`kind.${change.kind}`)}, ${pagesOf(change)}`);
    if (change.was) lines.push(`   - ${change.was}`);
    if (change.now && change.kind !== 'moved') lines.push(`   + ${change.now}`);
  });
  saveBlob(new Blob([`${lines.join('\n')}\n`], { type: 'text/plain;charset=utf-8' }), 'changes.txt');
});

el.savePicture.addEventListener('click', () => {
  const canvas = document.createElement('canvas');
  paint(canvas, result.b);
  drawBoxes(canvas.getContext('2d'), result.changes, -1, REMOVED);
  canvas.toBlob((blob) => {
    if (blob) saveBlob(blob, 'changes-marked.png'); else showLoadError(phrase('save.failed'));
  }, 'image/png');
});

/* -------------------------------------------------------------- the sheets */

/** The pages looked at, when that is not the pages of the chosen change. */
let showing = null;

const view = () => document.querySelector('input[name="view"]:checked').value;
el.views.addEventListener('change', drawView);

function paint(canvas, picture) {
  canvas.width = picture.width;
  canvas.height = picture.height;
  canvas.getContext('2d').putImageData(new ImageData(picture.data, picture.width, picture.height), 0, 0);
}

function drawView() {
  const pdf = result.kind === 'pdf';
  el.sheets.hidden = false;
  el.views.hidden = pdf;
  el.mapNote.hidden = !pdf;
  for (const side of ['a', 'b']) $(`turn-${side}`).hidden = !pdf || sides[side].pages.length < 2;
  if (pdf) drawPages(); else drawPictures();
}

function drawPages() {
  el.sheets.className = 'sheets beside';
  el.wipeRow.hidden = true;
  el.holdB.hidden = false;
  el.holdB.style.clipPath = '';
  el.labelA.hidden = false;
  const change = result.changes[chosen];
  const at = showing ?? { a: change?.pageA ?? 0, b: change?.pageB ?? 0 };
  const draw = (side, canvas, colour) => {
    const number = Math.min(at[side], sides[side].pages.length - 1);
    const marks = { words: new Map(), pictures: new Set() };
    result.changes.forEach((each, index) => {
      for (const word of each[side]) if (word.page === number) marks.words.set(word.at, index === chosen ? 'chosen' : 'other');
      for (const picture of side === 'a' ? each.picturesA : each.picturesB) marks.pictures.add(picture);
    });
    drawWords(canvas, sides[side].pages[number], marks, colour);
    const label = phrase('sheet.page', { name: sides[side].name, page: count(number + 1), of: count(sides[side].pages.length) });
    (side === 'a' ? el.labelA : el.labelB).textContent = label;
    canvas.setAttribute('aria-label', label);
    $(`back-${side}`).disabled = number <= 0;
    $(`next-${side}`).disabled = number >= sides[side].pages.length - 1;
  };
  draw('a', el.a, REMOVED);
  draw('b', el.b, ADDED);
  current = at;
}

let current = { a: 0, b: 0 };
for (const side of ['a', 'b']) {
  for (const [name, step] of [['back', -1], ['next', 1]]) {
    $(`${name}-${side}`).addEventListener('click', () => {
      showing = { ...current, [side]: current[side] + step };
      drawPages();
    });
  }
}

function drawPictures() {
  const how = view();
  el.sheets.className = `sheets ${how}`;
  el.wipeRow.hidden = how !== 'over';
  el.holdB.hidden = how === 'mask';
  el.labelA.textContent = how === 'mask' ? phrase('sheet.mask') : sides.a.name;
  el.labelB.textContent = sides.b.name;
  if (how === 'mask') {
    // At the size of both, since one picture may be the bigger.
    drawMask(el.a, stretched(result.b, result.found), result.found.mask);
  } else {
    // On top of each other they have to be one size, or a point on the one is
    // not that point on the other.
    const size = how === 'over' ? result.found : null;
    paint(el.a, size ? stretched(result.a, size) : result.a);
    paint(el.b, size ? stretched(result.b, size) : result.b);
    drawBoxes(el.a.getContext('2d'), result.changes, chosen, REMOVED);
    drawBoxes(el.b.getContext('2d'), result.changes, chosen, REMOVED);
  }
  for (const [canvas, label] of [[el.a, el.labelA], [el.b, el.labelB]]) canvas.setAttribute('aria-label', label.textContent);
  wipe();
}

/** The same pixels on a sheet of another size, from the top left. */
function stretched(picture, { width, height }) {
  if (picture.width === width && picture.height === height) return picture;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < Math.min(height, picture.height); y += 1) {
    data.set(picture.data.subarray(y * picture.width * 4, y * picture.width * 4 + Math.min(width, picture.width) * 4), y * width * 4);
  }
  return { data, width, height };
}

function wipe() {
  el.holdB.style.clipPath = result?.kind === 'image' && view() === 'over' ? `inset(0 0 0 ${el.wipe.value}%)` : '';
}
el.wipe.addEventListener('input', wipe);

/* ------------------------------------------------- privacy panel + offline */

el.privacyToggle.addEventListener('click', () => {
  const show = el.privacyPanel.hidden;
  el.privacyPanel.hidden = !show;
  el.privacyToggle.setAttribute('aria-expanded', String(show));
});

/* -------------------------------------------------------------------- boot */

window.addEventListener('error', (event) => {
  showLoadError(phrase('error.broke', { detail: event.message }));
});
window.addEventListener('unhandledrejection', (event) => {
  showLoadError(phrase('error.broke', { detail: event.reason?.message ?? event.reason }));
});

forget();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

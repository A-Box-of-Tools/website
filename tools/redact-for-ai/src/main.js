/** UI wiring and application state. */

import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { readText, textImport } from './shared/text-import.js';
import { clipboardFeedback } from './shared/clipboard-feedback.js';
import { KINDS } from './shared/sensitive-text.js';
import {
  clean, hitsFor, idOf, labeller, readLabels, restore, scan, writeLabels,
} from './labels.js';
import { LETTER, answerTo } from './example.js';

const $ = (id) => document.getElementById(id);

const el = {
  input: $('input'),
  startOver: $('start-over'),
  foundCount: $('found-count'),
  found: $('found'),
  term: $('term'),
  ask: $('ask'),
  cleaned: $('cleaned'),
  copyClean: $('copy-clean'),
  cleanNote: $('clean-note'),
  answer: $('answer'),
  exampleAnswer: $('example-answer'),
  restored: $('restored'),
  restoredNote: $('restored-note'),
  copyRestored: $('copy-restored'),
  unknown: $('unknown-note'),
  labelsNote: $('labels-note'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));
const { show: showTermError, clear: clearTermError } = messageBox($('term-error'));
const { show: showCleanError, clear: clearCleanError } = messageBox($('clean-error'));
const { show: showLabelsError, clear: clearLabelsError } = messageBox($('labels-error'));

/** How much of a text is drawn. All of it is searched, replaced and copied. */
const SHOWN = 60000;

/** Labels that have left the page. These never change their meaning. */
let kept = [];
/** Words the visitor added. */
let terms = [];
/** Values the visitor unticked, by id. Everything starts ticked: a label too
 *  many costs nothing, because the answer gets the real word back. */
const spared = new Set();
let rows = [];
let labels = labeller([]);
let output = '';
let restoredText = '';

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: $('file-input'),
  dropzone: $('dropzone'),
  onFiles(files) {
    clearLoadError();
    imports.read(files.slice(0, 1), {
      apply([text]) { el.input.value = text; update(); },
      failed(error) { showLoadError(error.message); },
    });
  },
});
const imports = textImport({
  busy: (count) => picker.busy(readingLabel(count)),
  done: picker.done,
});

let typing = null;
el.input.addEventListener('input', () => {
  imports.invalidate();
  clearLoadError();
  clearTimeout(typing);
  typing = setTimeout(update, 200);
});

$('sample').addEventListener('click', () => {
  imports.invalidate();
  clearLoadError();
  el.input.value = LETTER;
  update();
  el.exampleAnswer.hidden = false;
});

el.startOver.addEventListener('click', () => {
  imports.invalidate();
  kept = [];
  terms = [];
  spared.clear();
  el.input.value = '';
  el.answer.value = '';
  el.term.value = '';
  el.labelsNote.textContent = '';
  el.exampleAnswer.hidden = true;
  for (const clear of [clearLoadError, clearTermError, clearLabelsError]) clear();
  update();
  el.input.focus();
});

/* ------------------------------------------------------------ what was found */

/** The text changed: look again, and then write everything that follows. */
function update() {
  clearTimeout(typing);
  const text = el.input.value;
  rows = scan(text, [...terms.map((value) => ({ kind: 'term', value })), ...kept])
    .sort((a, b) => rank(a.kind) - rank(b.kind));
  labels = labeller(kept, text);
  // Numbered in the order the text uses them, whatever is ticked, so that
  // unticking one does not renumber the rest under the visitor's eyes.
  for (const hit of hitsFor(text, rows)) labels.for(hit.kind, hit.value);
  listFound();
  rewrite();
}

const rank = (kind) => (kind === 'term' ? -1 : KINDS.indexOf(kind));
const ticked = () => rows.filter((row) => !spared.has(row.id));

function listFound() {
  if (!rows.length) {
    el.found.replaceChildren();
    el.foundCount.textContent = el.input.value.trim() ? phrase('found.none') : phrase('found.empty');
    return;
  }
  el.found.replaceChildren(...rows.map(foundRow));
  countFound();
}

function countFound() {
  el.foundCount.textContent = phrase('found.count', {
    ticked: ticked().length.toLocaleString(), total: rows.length.toLocaleString(),
  });
}

function foundRow(row) {
  const item = document.createElement('li');
  const label = document.createElement('label');
  label.className = 'found-row';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = !spared.has(row.id);
  box.addEventListener('change', () => {
    if (box.checked) spared.delete(row.id); else spared.add(row.id);
    countFound();
    rewrite();
  });
  const text = document.createElement('span');
  text.className = 'found-text';
  const value = document.createElement('code');
  value.textContent = row.value.length > 90 ? `${row.value.slice(0, 60)}\u2026${row.value.slice(-12)}` : row.value;
  const becomes = document.createElement('code');
  becomes.className = 'becomes';
  becomes.textContent = labels.for(row.kind, row.value);
  const facts = document.createElement('span');
  facts.className = 'found-facts';
  facts.textContent = phrase(`kind.${row.kind}`) + (row.sure ? '' : ` \u00b7 ${phrase('found.guess')}`);
  text.append(value, becomes, facts);
  if (!row.sure) {
    const around = document.createElement('span');
    around.className = 'found-around';
    const mark = document.createElement('mark');
    mark.textContent = row.value;
    around.append(row.before, mark, row.after);
    text.append(around);
  }
  label.append(box, text);
  item.append(label);
  return item;
}

function addTerm(typed) {
  clearTermError();
  const value = typed.trim();
  if ([...value].length < 2) { showTermError(phrase('term.short')); return false; }
  const known = rows.find((row) => row.value === value);
  if (known) spared.delete(known.id);
  else {
    if (!hitsFor(el.input.value, [{ id: idOf('term', value), kind: 'term', value }]).length) {
      showTermError(phrase('term.missing'));
      return false;
    }
    terms.push(value);
    spared.delete(idOf('term', value));
  }
  update();
  return true;
}

$('add-term').addEventListener('submit', (event) => {
  event.preventDefault();
  if (addTerm(el.term.value)) el.term.value = '';
  el.term.focus();
});

$('take-selection').addEventListener('click', () => {
  const selection = window.getSelection();
  const words = selection && el.cleaned.contains(selection.anchorNode) ? selection.toString() : '';
  clearCleanError();
  if (!words.trim()) { showCleanError(phrase('term.selection')); return; }
  if (!addTerm(words)) { $('term-error').scrollIntoView({ block: 'center' }); }
});

/* --------------------------------------------------------------- the clean text */

function mark(text) {
  const node = document.createElement('mark');
  node.textContent = text;
  return node;
}

/** Characters only, whatever they spell: nothing pasted here becomes markup. */
function draw(node, pieces) {
  const nodes = [];
  let room = SHOWN;
  for (const piece of pieces) {
    if (room <= 0) break;
    const text = piece.text.slice(0, room);
    room -= text.length;
    nodes.push(piece.label ? mark(text) : text);
  }
  if (room <= 0) nodes.push(`\n\u2026 ${phrase('shown.part')}`);
  node.replaceChildren(...nodes);
}

function rewrite() {
  clearCleanError();
  copyClean.invalidate();
  const text = el.input.value;
  const chosen = ticked();
  const { text: cleaned, left } = clean(text, chosen, labels);
  output = cleaned;
  let at = 0;
  const pieces = [];
  for (const hit of hitsFor(text, chosen)) {
    pieces.push({ text: text.slice(at, hit.from) }, { text: labels.for(hit.kind, hit.value), label: true });
    at = hit.to;
  }
  pieces.push({ text: text.slice(at) });
  draw(el.cleaned, pieces);
  // A copy that still holds something ticked is worse than none, because it
  // would be trusted.
  if (left.length) showCleanError(phrase('clean.left', { values: left.slice(0, 5).join(', ') }));
  el.copyClean.disabled = !text.trim() || left.length > 0;
  putBack();
}

/** What is copied: the text, and a line that asks for the labels to be left. */
const outgoing = () => (el.ask.checked && ticked().length ? `${output}\n\n${phrase('ask.line')}` : output);

const copyLabel = el.copyClean.textContent;
const copyClean = clipboardFeedback({
  read: () => ({ text: outgoing() }),
  current: (value) => value.text === outgoing(),
  write(text) {
    // From here on the labels are out in the world and keep their meaning.
    const used = new Set(ticked().map((row) => row.id));
    const known = new Set(kept.map((entry) => idOf(entry.kind, entry.value)));
    kept = [...kept, ...labels.list().filter((entry) => {
      const id = idOf(entry.kind, entry.value);
      return used.has(id) && !known.has(id);
    })];
    return navigator.clipboard.writeText(text);
  },
  done() { el.copyClean.textContent = phrase('copy.done'); el.cleanNote.textContent = phrase('clean.copied'); },
  selected() { selectAll(el.cleaned); el.cleanNote.textContent = phrase('copy.selected'); },
  restore() { el.copyClean.textContent = copyLabel; el.cleanNote.textContent = ''; },
});
el.copyClean.addEventListener('click', () => copyClean.copy());
el.ask.addEventListener('change', () => copyClean.invalidate());

function selectAll(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

/* ---------------------------------------------------------------- the answer */

function putBack() {
  copyRestored.invalidate();
  const answer = el.answer.value;
  const { pieces, restored, unknown } = restore(answer, labels.list());
  restoredText = pieces.map((piece) => piece.text).join('');
  draw(el.restored, pieces);
  const some = answer.trim() !== '';
  el.copyRestored.disabled = !some;
  el.startOver.hidden = !(some || el.input.value || terms.length || kept.length);
  el.restoredNote.textContent = !some ? ''
    : phrase(restored ? 'restored.count' : 'restored.none', { count: restored.toLocaleString() });
  el.unknown.hidden = !unknown.length;
  el.unknown.textContent = unknown.length ? phrase('restored.unknown', { labels: unknown.slice(0, 8).join(', ') }) : '';
}
el.answer.addEventListener('input', putBack);
el.exampleAnswer.addEventListener('click', () => {
  el.answer.value = answerTo((kind, value) => labels.for(kind, value));
  putBack();
});

const copyRestoredLabel = el.copyRestored.textContent;
const copyRestored = clipboardFeedback({
  read: () => ({ text: restoredText }),
  current: (value) => value.text === restoredText,
  write: (text) => navigator.clipboard.writeText(text),
  done() { el.copyRestored.textContent = phrase('copy.done'); },
  selected() { selectAll(el.restored); },
  restore() { el.copyRestored.textContent = copyRestoredLabel; },
});
el.copyRestored.addEventListener('click', () => copyRestored.copy());

/* ------------------------------------------------------------- coming back later */

$('save-labels').addEventListener('click', () => {
  clearLabelsError();
  const known = new Set(kept.map((entry) => idOf(entry.kind, entry.value)));
  const used = new Set(ticked().map((row) => row.id));
  const entries = labels.list().filter((entry) => {
    const id = idOf(entry.kind, entry.value);
    return known.has(id) || used.has(id);
  });
  if (!entries.length) { showLabelsError(phrase('labels.nothing')); return; }
  kept = entries;
  saveBlob(new Blob([writeLabels(entries)], { type: 'application/json' }), 'labels-private.json');
  el.labelsNote.textContent = phrase('labels.saved');
});

$('choose-labels').addEventListener('click', () => $('open-labels').click());
$('open-labels').addEventListener('change', async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  clearLabelsError();
  el.labelsNote.textContent = '';
  try {
    kept = readLabels(await readText(file), kept);
    el.labelsNote.textContent = phrase('labels.opened', { count: kept.length.toLocaleString() });
    update();
  } catch (error) {
    showLabelsError(/^labels\./.test(error.message) ? phrase(error.message) : error.message);
  }
  event.target.value = '';
});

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

update();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

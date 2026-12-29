/** UI wiring and application state. */

import { phrase } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { readText } from './shared/text-import.js';
import { KINDS } from './shared/sensitive-text.js';
import { readSession } from './session.js';
import {
  findPrivate, idOf, leftBehind, redactFile, redactor,
} from './redact.js';
import { toHtml, toMarkdown } from './write.js';
import { makeExample } from './example.js';

const $ = (id) => document.getElementById(id);

const el = {
  fileNote: $('file-note'),
  foundCount: $('found-count'),
  found: $('found'),
  term: $('term'),
  tools: $('show-tools'),
  thinking: $('show-thinking'),
  system: $('show-system'),
  replaced: $('show-replaced'),
  search: $('search'),
  viewCount: $('view-count'),
  conversation: $('conversation'),
  more: $('more'),
  format: $('format'),
  formatNote: $('format-note'),
  unsealField: $('unseal-field'),
  unseal: $('unseal'),
  save: $('download-copy'),
  saveNote: $('save-note'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));
const { show: showTermError, clear: clearTermError } = messageBox($('term-error'));
const { show: showSaveError, clear: clearSaveError } = messageBox($('save-error'));

/** How much is put on the page at once. The session is read whole, searched
 *  whole and saved whole; these only bound how many elements are drawn. */
const PAGE = 60;
const LONG = 4000;
const LISTED = 400;

let session = null;
/** Every value on the list, found or added, with whether it is ticked. */
let rows = [];
let worker = redactor([]);
let limit = PAGE;
let reading = null;

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: $('file-input'),
  dropzone: $('dropzone'),
  onFiles(files) { open(files[0]); },
  example: makeExample,
});

async function open(file) {
  reading?.abort();
  const mine = new AbortController();
  reading = mine;
  clearLoadError();
  clearTermError();
  clearSaveError();
  forget();
  picker.busy(readingLabel(1));
  try {
    const text = await readText(file);
    if (text.trim() === '') throw new Error('read.empty');
    const opened = await readSession(text, mine);
    if (reading !== mine) return;
    el.fileNote.textContent = phrase('read.scanning');
    const found = await findPrivate(opened.lines, mine);
    if (reading !== mine) return;
    session = opened;
    rows = found
      .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.count - a.count)
      .map((row) => ({ ...row, ticked: row.sure }));
    el.fileNote.textContent = phrase('file.note', {
      format: phrase(`format.${opened.format}`),
      messages: opened.entries.length.toLocaleString(),
      other: opened.other.toLocaleString(),
      broken: opened.broken ? phrase('file.broken', { count: opened.broken.toLocaleString() }) : '',
    }).trim();
    picker.arrived();
    listFound();
    changed();
  } catch (error) {
    if (reading !== mine || error?.name === 'AbortError') return;
    const known = /^read\./.test(error?.message ?? '');
    showLoadError(known ? phrase(error.message) : phrase('read.failed', { detail: error?.message ?? error }));
    el.fileNote.textContent = '';
    picker.waiting();
  } finally {
    if (reading === mine) {
      reading = null;
      picker.done();
    }
  }
}

function forget() {
  session = null;
  rows = [];
  worker = redactor([]);
  limit = PAGE;
  el.fileNote.textContent = '';
  el.found.textContent = phrase('found.empty');
  el.foundCount.textContent = '';
  el.conversation.textContent = phrase('view.empty');
  el.viewCount.textContent = '';
  el.more.hidden = true;
  el.saveNote.textContent = '';
}

/* ------------------------------------------------------------ what was found */

/** A tick moved, or a word was added: the replacement is a different one now. */
function changed() {
  worker = redactor(rows.filter((row) => row.ticked));
  el.saveNote.textContent = '';
  clearSaveError();
  el.foundCount.textContent = rows.length ? phrase('found.count', {
    ticked: rows.filter((row) => row.ticked).length.toLocaleString(),
    total: rows.length.toLocaleString(),
  }) : '';
  drawConversation();
}

function listFound() {
  if (!rows.length) {
    const line = document.createElement('p');
    line.className = 'path-note';
    line.textContent = phrase('found.none');
    el.found.replaceChildren(line);
    return;
  }
  const groups = new Map();
  for (const row of rows.slice(0, LISTED)) {
    if (!groups.has(row.kind)) groups.set(row.kind, []);
    groups.get(row.kind).push(row);
  }
  const drawn = Array.from(groups, ([kind, members]) => {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = phrase(`kind.${kind}`);
    group.append(legend, ...members.map(foundRow));
    return group;
  });
  if (rows.length > LISTED) {
    const rest = document.createElement('p');
    rest.className = 'field-note';
    rest.textContent = phrase('found.rest', { count: (rows.length - LISTED).toLocaleString() });
    drawn.push(rest);
  }
  el.found.replaceChildren(...drawn);
}

function foundRow(row) {
  const label = document.createElement('label');
  label.className = 'found-row';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = row.ticked;
  box.addEventListener('change', () => { row.ticked = box.checked; changed(); });

  const text = document.createElement('span');
  text.className = 'found-text';
  const value = document.createElement('code');
  value.textContent = row.value.length > 90 ? `${row.value.slice(0, 60)}\u2026${row.value.slice(-12)}` : row.value;
  const facts = document.createElement('span');
  facts.className = 'found-facts';
  facts.textContent = [
    row.sure ? '' : phrase('found.guess'),
    phrase(row.count === 1 ? 'found.times.one' : 'found.times.many', { count: row.count.toLocaleString() }),
  ].filter(Boolean).join(' \u00b7 ');
  text.append(value, facts);

  // The words either side, which is what tells a guess from a mistake.
  if (row.before || row.after) {
    const around = document.createElement('span');
    around.className = 'found-around';
    const mark = document.createElement('mark');
    mark.textContent = row.value.length > 40 ? '\u2026' : row.value;
    around.append(row.before, mark, row.after);
    text.append(around);
  }
  label.append(box, text);
  return label;
}

function tick(all) {
  for (const row of rows) row.ticked = all;
  listFound();
  changed();
}
$('tick-all').addEventListener('click', () => tick(true));
$('tick-none').addEventListener('click', () => tick(false));

function addTerm(typed) {
  clearTermError();
  if (!session) { showTermError(phrase('term.early')); return false; }
  const value = typed.trim();
  if ([...value].length < 2) { showTermError(phrase('term.short')); return false; }
  const id = idOf('term', value);
  if (rows.some((row) => row.id === id)) return true;
  const probe = redactor([{ id, kind: 'term', value, contextual: false }]);
  let count = 0;
  let first = null;
  for (const line of session.lines) {
    const hits = probe.hits(line.raw);
    count += hits.length;
    first ??= hits.length ? { raw: line.raw, hit: hits[0] } : null;
  }
  if (!count) { showTermError(phrase('term.missing')); return false; }
  rows.unshift({
    id,
    kind: 'term',
    value,
    sure: true,
    contextual: false,
    ticked: true,
    count,
    before: first.raw.slice(Math.max(0, first.hit.from - 40), first.hit.from),
    after: first.raw.slice(first.hit.to, first.hit.to + 40),
  });
  listFound();
  changed();
  return true;
}

$('add-term').addEventListener('submit', (event) => {
  event.preventDefault();
  if (addTerm(el.term.value)) el.term.value = '';
  el.term.focus();
});

$('take-selection').addEventListener('click', () => {
  const selection = window.getSelection();
  const words = selection && el.conversation.contains(selection.anchorNode) ? selection.toString() : '';
  if (!words.trim()) { showTermError(phrase('term.selection')); $('term-error').scrollIntoView({ block: 'center' }); return; }
  if (!addTerm(words)) $('term-error').scrollIntoView({ block: 'center' });
});

/* --------------------------------------------------------- the conversation */

function visible() {
  if (!session) return [];
  const wanted = el.search.value.trim().toLowerCase();
  return session.entries.filter((entry) => {
    if (!el.tools.checked && (entry.kind === 'call' || entry.role === 'tool')) return false;
    if (!el.thinking.checked && entry.kind === 'thinking') return false;
    if (!el.system.checked && entry.role === 'system') return false;
    return !wanted || entry.text.toLowerCase().includes(wanted)
      || (entry.label ?? '').toLowerCase().includes(wanted);
  });
}

function headingOf(entry) {
  if (entry.kind === 'thinking') return phrase('role.thinking');
  if (entry.kind === 'call') return phrase('role.call', { name: entry.label });
  if (entry.role === 'tool' && entry.label) return phrase('role.result', { name: entry.label });
  return phrase(`role.${entry.role}`);
}

function timeOf(entry) {
  const time = entry.time ? new Date(entry.time) : null;
  return time && !Number.isNaN(time.getTime())
    ? time.toLocaleString(document.documentElement.lang || undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
}

function drawConversation() {
  if (!session) return;
  const entries = visible();
  const shown = entries.slice(0, limit);
  el.conversation.replaceChildren(...shown.map(drawEntry));
  if (!shown.length) el.conversation.textContent = phrase('view.none');
  el.viewCount.textContent = phrase('view.count', {
    shown: shown.length.toLocaleString(), total: entries.length.toLocaleString(),
  });
  el.more.hidden = shown.length === entries.length;
}

function drawEntry(entry) {
  const article = document.createElement('article');
  article.className = `turn ${entry.role} ${entry.kind}`;
  const head = document.createElement('h3');
  head.textContent = headingOf(entry);
  const time = document.createElement('time');
  time.textContent = timeOf(entry);
  head.append(time);
  const text = document.createElement('div');
  text.className = 'turn-text';
  // Written as text and never as markup, whatever it says it is.
  if (entry.kind === 'picture') text.textContent = phrase('view.picture');
  else {
    fillText(text, entry.text.slice(0, LONG));
    if (entry.text.length > LONG) {
      const rest = document.createElement('button');
      rest.type = 'button';
      rest.className = 'ghost whole';
      rest.textContent = phrase('view.whole', { count: (entry.text.length - LONG).toLocaleString() });
      rest.addEventListener('click', () => fillText(text, entry.text));
      text.append(rest);
    }
  }
  article.append(head, text);
  return article;
}

function fillText(node, text) {
  const parts = [];
  let at = 0;
  for (const hit of worker.hits(text)) {
    parts.push(text.slice(at, hit.from));
    const mark = document.createElement('mark');
    mark.textContent = el.replaced.checked ? worker.placeholder(hit) : text.slice(hit.from, hit.to);
    parts.push(mark);
    at = hit.to;
  }
  parts.push(text.slice(at));
  node.replaceChildren(...parts);
}

for (const control of [el.tools, el.thinking, el.system, el.replaced]) {
  control.addEventListener('change', () => { limit = PAGE; el.saveNote.textContent = ''; drawConversation(); });
}
let typing = null;
el.search.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => { limit = PAGE; drawConversation(); }, 150);
});
el.more.addEventListener('click', () => { limit += PAGE; drawConversation(); });

/* ---------------------------------------------------------------- the copy */

function sayFormat() {
  const document_ = el.format.value !== 'jsonl';
  el.formatNote.textContent = phrase(document_ ? 'format-note.document' : 'format-note.jsonl');
  el.unsealField.hidden = document_;
  el.saveNote.textContent = '';
}
el.format.addEventListener('change', sayFormat);
el.unseal.addEventListener('change', () => { el.saveNote.textContent = ''; });

const TYPES = {
  jsonl: ['application/x-ndjson', 'session-redacted.jsonl'],
  markdown: ['text/markdown;charset=utf-8', 'session-redacted.md'],
  html: ['text/html;charset=utf-8', 'session-redacted.html'],
};

el.save.addEventListener('click', async () => {
  if (!session) return;
  const mine = session;
  const using = worker;
  const chosen = rows.filter((row) => row.ticked);
  const format = el.format.value;
  clearSaveError();
  el.save.disabled = true;
  el.saveNote.textContent = phrase('save.working');
  try {
    const output = format === 'jsonl'
      ? await redactFile(mine.lines, using, { unseal: el.unseal.checked })
      : writeDocument(format, using);
    if (session !== mine || worker !== using) return;
    // Searched before it is handed over. A copy that still holds something the
    // visitor ticked is worse than no copy, because they would trust it.
    const left = leftBehind(output, chosen);
    if (left.length) {
      el.saveNote.textContent = '';
      showSaveError(phrase('save.left', { values: left.slice(0, 5).join(', ') }));
      return;
    }
    const [type, name] = TYPES[format];
    saveBlob(new Blob([output], { type }), name);
    el.saveNote.textContent = chosen.length
      ? phrase('save.done', { count: chosen.length.toLocaleString() }) : phrase('save.nothing');
  } finally {
    el.save.disabled = false;
  }
});

function writeDocument(format, using) {
  // A search narrows what is on screen for a moment; it is not a decision
  // about the document, and the filters above it are.
  const searching = el.search.value;
  el.search.value = '';
  const items = visible().map((entry) => ({
    heading: using.apply(headingOf(entry)),
    time: timeOf(entry),
    kind: entry.kind,
    text: using.apply(entry.text),
  }));
  el.search.value = searching;
  const words = {
    title: phrase('document.title'),
    picture: phrase('view.picture'),
    lang: document.documentElement.lang || 'en',
  };
  return format === 'html' ? toHtml(items, words) : toMarkdown(items, words);
}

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
sayFormat();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

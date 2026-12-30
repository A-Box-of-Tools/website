/** UI wiring and application state. */

import { phrase, sentences } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { clipboardFeedback } from './shared/clipboard-feedback.js';
import { makeZip } from './shared/zip.js';
import { EncryptedPdfError, NotAPdfError } from './shared/pdf-reader.js';
import { convert } from './read-file.js';
import { makeExample } from './example.js';

const $ = (id) => document.getElementById(id);
const count = (n) => n.toLocaleString();

const el = {
  marks: $('marks'),
  which: $('which'),
  whichRow: $('which-row'),
  summary: $('summary'),
  notes: $('notes'),
  result: $('result'),
  copy: $('copy'),
  save: $('download'),
  saveAll: $('download-all'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};
const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));

/** Shown in the box. The whole text is what is copied and saved. */
const SHOWN = 400000;

/** @type {{file: File, name: string, kind?: string, markdown?: string, notes?: object[], fault?: string}[]} */
let results = [];
let files = [];
let working = null;

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: $('file-input'),
  dropzone: $('dropzone'),
  onFiles(picked) { files = picked; run(); },
  example: makeExample,
});

// Choosing again replaces what was open, so a language switch must not bring the
// earlier files back beside it. See shared/lang-keep.js.
$('file-input').dataset.languageReplace = '1';

// Page marks are the one thing that is decided while reading.
el.marks.addEventListener('change', () => {
  if (results.some((each) => each.kind === 'pdf')) run(el.which.value);
});

async function run(keep = '0') {
  working?.abort();
  const mine = new AbortController();
  working = mine;
  clearLoadError();
  results = [];
  draw();
  picker.busy(readingLabel(files.length));
  const done = [];
  try {
    for (const [at, file] of files.entries()) {
      const where = files.length > 1 ? `${file.name} (${at + 1}/${files.length})` : file.name;
      picker.busy(where);
      const entry = { file, name: file.name.replace(/\.[^.]+$/, '') || file.name };
      try {
        Object.assign(entry, await convert(file, {
          signal: mine.signal,
          marks: el.marks.checked,
          onProgress: (page, of) => { if (working === mine) picker.busy(phrase('read.page', { name: file.name, page: count(page), of: count(of) })); },
        }));
      } catch (error) {
        if (mine.signal.aborted) return;
        entry.fault = reasonFor(error);
      }
      if (mine.signal.aborted) return;
      done.push(entry);
    }
    const faults = done.filter((each) => each.fault);
    results = done.filter((each) => !each.fault);
    if (faults.length) showLoadError(sentences(faults.map((each) => `${each.file.name}: ${each.fault}`)));
    if (!results.length) picker.waiting();
    list(keep);
    draw();
  } finally {
    if (working === mine) { working = null; picker.done(); }
  }
}

function reasonFor(error) {
  if (error instanceof EncryptedPdfError) return phrase('read.locked');
  if (error instanceof NotAPdfError) return phrase('read.damaged');
  if (error?.message === 'zip.locked') return phrase('read.locked');
  if (error?.message === 'zip.big') return phrase('read.big');
  // Anything else a parser says is about bytes the visitor never sees.
  return /^read\./.test(error?.message ?? '') ? phrase(error.message) : phrase('read.damaged');
}

/* ------------------------------------------------------------------ output */

function list(keep) {
  el.which.replaceChildren(...results.map((each, at) => {
    const option = document.createElement('option');
    option.value = String(at);
    option.textContent = each.file.name;
    return option;
  }));
  el.which.value = results[Number(keep)] ? keep : '0';
}
el.which.addEventListener('change', draw);

const chosen = () => results[Number(el.which.value)] ?? null;

function draw() {
  const now = results.length ? chosen() : null;
  const text = now?.markdown ?? '';
  copying.invalidate();
  el.whichRow.hidden = results.length < 2;
  el.saveAll.hidden = results.length < 2;
  el.result.value = text.length > SHOWN ? text.slice(0, SHOWN) : text;
  el.copy.disabled = !text;
  el.save.hidden = !text;
  const words = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{L}\p{N}]+/gu)?.length ?? 0;
  el.summary.textContent = now ? phrase('result.count', { words: count(words), characters: count(text.length) }) : phrase('result.empty');
  el.notes.replaceChildren(...[
    ...(now?.notes ?? []).map((note) => phrase(`note.${note.key}`, { count: count(note.count ?? 0), pages: note.pages && ranges(note.pages) })),
    ...(text.length > SHOWN ? [phrase('note.long')] : []),
  ].map((said) => Object.assign(document.createElement('li'), { textContent: said })));
}

/** 3, 4, 5, 9 as "3–5, 9". */
function ranges(numbers) {
  const runs = [];
  for (const number of numbers) {
    if (runs.at(-1)?.[1] === number - 1) runs.at(-1)[1] = number; else runs.push([number, number]);
  }
  return runs.map(([from, to]) => (from === to ? String(from) : `${from}\u2013${to}`)).join(', ');
}

const copyLabel = el.copy.textContent;
const copying = clipboardFeedback({
  read: () => ({ text: chosen()?.markdown ?? '' }),
  current: (value) => value.text !== '' && value.text === chosen()?.markdown,
  write: (text) => navigator.clipboard.writeText(text),
  done() { el.copy.textContent = phrase('copy.done'); el.copy.dataset.icon = 'check'; },
  selected() { el.result.focus(); el.result.select(); el.copy.textContent = phrase('copy.selected'); delete el.copy.dataset.icon; },
  restore() { el.copy.textContent = copyLabel; el.copy.dataset.icon = 'copy'; },
});
el.copy.addEventListener('click', () => copying.copy());

const asFile = (text) => new Blob([text], { type: 'text/markdown;charset=utf-8' });
el.save.addEventListener('click', () => {
  const now = chosen();
  if (now) saveBlob(asFile(now.markdown), `${now.name}.md`);
});

el.saveAll.addEventListener('click', () => {
  const taken = new Set();
  const entries = results.filter((each) => each.markdown).map((each) => {
    let name = `${each.name}.md`;
    for (let at = 2; taken.has(name.toLowerCase()); at += 1) name = `${each.name}-${at}.md`;
    taken.add(name.toLowerCase());
    return { name, data: new TextEncoder().encode(each.markdown) };
  });
  if (entries.length) saveBlob(makeZip(entries), 'markdown.zip');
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

draw();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

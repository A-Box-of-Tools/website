/** UI wiring and application state. */

import { phrase, fill } from './shared/phrases.js';
import { sizeText } from './shared/format.js';
import { downloadLink } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { editorFeedback, conversionDiagnostics } from './shared/editor-feedback.js';
import { wireFilePicker } from './shared/file-picker.js';
import { textImport } from './shared/text-import.js';
import { CONVERSIONS, conversionById } from './convert.js';
import { SAMPLES } from './samples.js';

const $ = (id) => document.getElementById(id);

const el = {
  dropzone: $('dropzone'),
  fileInput: $('file-input'),
  input: $('input'),
  inputLabel: $('input-label'),
  inputCount: $('input-count'),
  conversion: $('conversion'),
  conversionNote: $('conversion-note'),
  indent: $('indent'),
  sortKeys: $('sort-keys'),
  sample: $('sample'),
  clear: $('clear'),
  error: $('error'),
  loadError: $('load-error'),
  goError: $('go-error'),
  feedback: $('conversion-feedback'),
  output: $('output'),
  resultNote: $('result-note'),
  copy: $('copy'),
  download: $('download'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showError, clear: clearError } = messageBox(el.error, {
  onShow: () => { el.resultNote.textContent = phrase('out.empty'); },
});
// A file that is turned away is said under the drop zone it was given to.
// `error` is in the last step and speaks for the text in the box; a refused
// file reported there was off the bottom of the screen, so the visitor saw the
// drop zone go back to its resting label and nothing else.
const { show: showLoadError, clear: clearLoadError } = messageBox(el.loadError);
const download = downloadLink(el.download);
const feedback = editorFeedback({ input: el.input, go: el.goError, notes: el.feedback, phrase,
  context: () => el.conversion.value });
const humanBytes = (n) => sizeText(n, phrase, { under: 'size.bytes', kb: 1, mb: 2 });

/** The text of the last successful result, for the copy and download buttons. */
let result = null;

/* ---------------------------------------------------------------- the menu */

// Filled from the list the module exports, so a direction that exists is on the
// menu and one that does not cannot be.
for (const conversion of CONVERSIONS) {
  el.conversion.append(new Option(phrase(conversion.name), conversion.id));
}

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: el.fileInput,
  dropzone: el.dropzone,
  onFiles(files) { loadFiles(files); },
});

const imports = textImport({
  busy: () => picker.busy(phrase('read.reading')),
  done: picker.done,
});

async function loadFiles(files) {
  clearTimeout(timer);
  clearResult();
  // Read as text, here, by the browser. There is no other step: the string
  // goes into the box below and never anywhere else.
  await imports.read([files[0]], {
    apply(texts) {
      el.input.value = texts[0];
      updateCounts();
      // A dropped .json is almost never a request to read JSON as if it were
      // YAML, so the direction follows the file rather than leaving the reader
      // to notice that the menu was pointing the other way.
      const name = files[0].name.toLowerCase();
      if (name.endsWith('.json')) el.conversion.value = 'json-yaml';
      else if (name.endsWith('.yaml') || name.endsWith('.yml')) el.conversion.value = 'yaml-json';
      run();
    },
    failed(error) {
      // The box holds what it held before, so the last step is worked out
      // from that again - run() also takes down this line - and then the
      // refusal is written where the file was dropped.
      run();
      showLoadError(phrase('read.failed', { reason: say(error) }));
    },
  });
}

let timer = null;

function schedule() {
  clearTimeout(timer);
  // The visible input has changed; the previous download no longer describes it.
  clearResult();
  // A long wait on a long document, a short one on a short document. The work
  // is local either way; this is only about not re-converting a megabyte
  // between two keystrokes.
  const size = el.input.value.length;
  timer = setTimeout(run, size > 200000 ? 500 : 120);
}

el.input.addEventListener('input', () => {
  imports.invalidate();
  updateCounts();
  schedule();
});

for (const control of [el.conversion, el.indent, el.sortKeys]) {
  control.addEventListener('change', run);
}

el.clear.addEventListener('click', () => {
  imports.invalidate();
  el.input.value = '';
  updateCounts();
  run();
  el.input.focus();
});

el.sample.addEventListener('click', () => {
  imports.invalidate();
  el.input.value = SAMPLES[el.conversion.value].a;
  updateCounts();
  run();
});

function updateCounts() {
  el.inputCount.textContent = describe(el.input.value);
}

function describe(text) {
  if (text === '') return phrase('count.empty');
  const lines = text.split('\n').length;
  // Three phrases folded with a fourth rather than one with commas in it:
  // ja and zh separate a list with a character of their own.
  return [
    phrase(lines === 1 ? 'n.line.one' : 'n.line.many', { n: lines.toLocaleString() }),
    phrase(text.length === 1 ? 'n.character.one' : 'n.character.many',
      { n: text.length.toLocaleString() }),
    humanBytes(byteLength(text)),
  ].reduce((a, b) => phrase('join.comma', { a, b }));
}

const byteLength = (text) => new TextEncoder().encode(text).length;

/* ---------------------------------------------------------------- the work */

function run() {
  clearTimeout(timer);
  clearError();
  clearLoadError();
  clearResult();
  updateOptionVisibility();

  const text = el.input.value;
  // The last step is dimmed until there is something for it to act on, and
  // text arrives here by typing, by pasting and from the example button - none
  // of which go through the file picker, which is where the waking up used to
  // live. Without these two the result rendered underneath a greyed-out card
  // whose Copy and Download buttons could not be pressed.
  if (text.trim() === '') {
    picker.waiting();
    el.resultNote.textContent = phrase('out.nothing');
    return;
  }
  picker.arrived();

  try {
    const conversion = conversionById(el.conversion.value);
    const diagnostics = conversionDiagnostics();
    const out = conversion.run(text, {
      indent: indentString(),
      spaces: el.indent.value === 'tab' ? 2 : Number(el.indent.value),
      sortKeys: el.sortKeys.checked,
      onDiagnostic: diagnostics.record,
    });
    show(out, phrase('note.converted', {
      name: phrase(conversion.name),
      lines: out.split('\n').length - 1,
      size: humanBytes(byteLength(out)),
    }), `converted.${conversion.output}`);
    feedback.conversion(diagnostics.report, { yaml: conversion.id === 'yaml-json' });
  } catch (error) {
    // A parse error is the expected outcome of pasting something broken, and
    // is reported as information rather than as a failure. Anything else is a
    // bug here and goes to the console as well.
    showError(say(error));
    feedback.error(error, { conversion: true });
    if (error?.name !== 'ParseError') console.error(error);
  }
}

/**
 * The controls that only mean something in one direction.
 *
 * Sorting the keys and indenting with a tab are both questions about JSON, so
 * they are taken away rather than disabled when the answer is going the other
 * way: YAML has no sorted form worth offering and cannot be indented with a
 * tab at all, and a control that cannot do anything is worse company than one
 * that is not there. The label above the box moves for the same reason - it is
 * the only thing on screen that says which of the two you are meant to paste.
 */
function updateOptionVisibility() {
  const toJson = conversionById(el.conversion.value).output === 'json';
  el.sortKeys.closest('.field').hidden = !toJson;
  el.indent.querySelector('option[value="tab"]').hidden = !toJson;
  if (!toJson && el.indent.value === 'tab') el.indent.value = '2';
  el.conversionNote.textContent = phrase(conversionById(el.conversion.value).note);
  el.inputLabel.textContent = phrase(toJson ? 'label.yaml' : 'label.json');
  el.input.placeholder = phrase(toJson ? 'placeholder.yaml' : 'placeholder.json');
}

/* -------------------------------------------------------------- the result */

function show(text, note, name) {
  el.output.textContent = text;
  el.resultNote.textContent = note;
  result = { text, name };
  el.copy.disabled = text === '';
  download.offer(text, name);
}

el.copy.addEventListener('click', async () => {
  if (!result) return;
  const copied = result;
  try {
    await navigator.clipboard.writeText(copied.text);
    globalThis.aboxToolComplete?.();
    if (result !== copied) return;
    el.copy.textContent = phrase('copy.copied');
    el.copy.dataset.icon = 'check';
  } catch {
    if (result !== copied) return;
    // Clipboard access can be refused outright, and there is nothing to fix.
    // Selecting the block is a route that always works.
    const range = document.createRange();
    range.selectNodeContents(el.output);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    el.copy.textContent = phrase('copy.selected');
    delete el.copy.dataset.icon;
  }
  setTimeout(() => { if (result === copied) restoreCopy(); }, 2500);
});

function restoreCopy() {
  el.copy.textContent = phrase('copy.copy');
  el.copy.dataset.icon = 'copy';
}

function clearResult() {
  feedback.clear();
  restoreCopy();
  el.output.textContent = '';
  el.copy.disabled = true;
  download.clear();
  result = null;
}

/**
 * Whatever went wrong, as a sentence.
 *
 * A ParseError carries a phrase key, the blanks that fill it, and the line and
 * column it stopped at; those two numbers are a sentence of their own and are
 * put around the reason here rather than inside every parser. A blank can be a
 * {key, values} pair in its own right, so one level of nesting is resolved on
 * the way in.
 *
 * Anything else is the platform talking, and phrase() hands back what it
 * cannot find, so it still reads as itself.
 */
function say(error) {
  if (error?.name === 'ParseError') {
    return phrase('parse.at', {
      reason: phrase(error.reason, fill(error.values)),
      line: error.line,
      column: error.column,
    });
  }
  return error?.message ? phrase(error.message, fill(error.values)) : String(error);
}

/* ----------------------------------------------------------------- wording */

const indentString = () => (el.indent.value === 'tab' ? '\t' : ' '.repeat(Number(el.indent.value)));

/* ------------------------------------------------- privacy panel + offline */

el.privacyToggle.addEventListener('click', () => {
  const open = el.privacyPanel.hidden;
  el.privacyPanel.hidden = !open;
  el.privacyToggle.setAttribute('aria-expanded', String(open));
});

/* -------------------------------------------------------------------- boot */

window.addEventListener('error', (event) => {
  showError(phrase('error.broke', { detail: event.message }));
});
window.addEventListener('unhandledrejection', (event) => {
  showError(phrase('error.broke', { detail: event.reason?.message ?? event.reason }));
});

updateCounts();
run();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

/** UI wiring and application state. */

import { phrase, sentences } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { hasCredentials, kindOf, readNotes } from './marks.js';
import { meaningOf, readStore } from './story.js';
import { verify } from './verify.js';

const $ = (id) => document.getElementById(id);

const el = {
  preview: $('preview'),
  name: $('name'),
  answer: $('answer'),
  verdict: $('verdict'),
  title: $('verdict-title'),
  text: $('verdict-text'),
  reasons: $('reasons'),
  facts: $('facts'),
  listed: $('listed'),
  steps: $('steps'),
  stepsEmpty: $('steps-empty'),
  save: $('save-record'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};
const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));

/** The library holds the file in memory a second time. */
const MOST = 200 * 1024 * 1024;

let current = null;
let shown = '';
let record = null;

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: $('file-input'),
  dropzone: $('dropzone'),
  onFiles([file]) { if (file) check(file); },
  async example() {
    // Loaded on the press. It is 44 KB that most visitors never ask for.
    const { picture } = await import('./example-data.js');
    const bytes = Uint8Array.from(atob(picture), (letter) => letter.charCodeAt(0));
    return [new File([bytes], 'made-up-landscape.jpg', { type: 'image/jpeg' })];
  },
});

async function check(file) {
  const mine = {};
  current = mine;
  clearLoadError();
  clear();
  picker.busy(readingLabel(1));
  try {
    if (file.size > MOST) throw new Error('read.big');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = kindOf(bytes);
    if (!kind) throw new Error('read.notimage');
    let found = { store: null, listed: '' };
    let unreadable = false;
    if (hasCredentials(bytes)) {
      if (current === mine) picker.busy(phrase('read.checking'));
      try {
        found = await verify(bytes, kind);
      } catch (error) {
        if (error.message !== 'verify.unreadable') throw error;
        unreadable = true;
      }
    }
    if (current !== mine) return;
    draw(file, found, unreadable, readNotes(bytes, kind));
  } catch (error) {
    if (current !== mine) return;
    picker.waiting();
    const known = /^(read|verify)\./.test(error?.message ?? '');
    showLoadError(`${file.name}: ${phrase(known ? error.message : 'read.failed')}`);
  } finally {
    if (current === mine) picker.done();
  }
}

/* ------------------------------------------------------------------ output */

function clear() {
  if (shown) URL.revokeObjectURL(shown);
  shown = '';
  record = null;
  el.answer.hidden = true;
  el.preview.hidden = true;
  el.preview.removeAttribute('src');
  el.name.textContent = '';
  el.steps.replaceChildren();
  el.stepsEmpty.hidden = false;
  el.stepsEmpty.textContent = phrase('steps.waiting');
  el.save.hidden = true;
}

const item = (text, tag = 'li') => Object.assign(document.createElement(tag), { textContent: text });

function draw(file, { store, listed }, unreadable, notes) {
  record = store;
  const story = store && readStore(store);
  const state = story?.state ?? (unreadable ? 'unreadable' : notes.online ? 'online' : 'none');

  el.name.textContent = file.name;
  shown = URL.createObjectURL(file);
  el.preview.onload = () => { el.preview.hidden = false; };
  el.preview.src = shown;

  el.verdict.dataset.state = state;
  el.title.textContent = phrase(`verdict.${state}`);
  el.text.textContent = phrase(`verdict.${state}.text`, { who: story?.signer, host: notes.online });
  el.reasons.replaceChildren(...(story?.reasons ?? []).map((reason) => item(phrase(`reason.${reason}`))));

  const facts = [['fact.ai', aiAnswer(story, notes)]];
  if (story) {
    facts.push(
      ['fact.signer', phrase(state === 'trusted' ? 'signer.listed' : 'signer.claimed', { who: story.signer || phrase('fact.missing') })],
      ['fact.time', story.time ? new Date(story.time).toLocaleString(document.documentElement.lang || undefined, { dateStyle: 'long', timeStyle: 'short' }) : phrase('time.none')],
      ['fact.program', story.program || phrase('fact.missing')],
    );
  }
  el.facts.replaceChildren(...facts.flatMap(([label, value]) => [item(phrase(label), 'dt'), item(value, 'dd')]));
  el.listed.hidden = !story;
  el.listed.textContent = story ? phrase('fact.listed', { date: new Date(`${listed}T12:00`).toLocaleDateString(document.documentElement.lang || undefined, { dateStyle: 'long' }) }) : '';

  el.stepsEmpty.hidden = Boolean(story);
  el.stepsEmpty.textContent = phrase('steps.none');
  el.steps.replaceChildren(...(story?.steps ?? []).map(drawStep));
  el.save.hidden = !story;
  el.answer.hidden = false;
}

function aiAnswer(story, notes) {
  if (story?.ai) return sentences([phrase(`ai.${story.ai}`), story.state === 'invalid' && phrase('ai.unproven')]);
  const noted = meaningOf(notes.source);
  if (noted === 'made' || noted === 'part') return phrase('ai.note');
  if (notes.settings) return phrase('ai.settings');
  return phrase('ai.unknown');
}

function drawStep(step) {
  const row = document.createElement('li');
  row.append(item(step.program || phrase('fact.missing'), 'strong'));
  if (step.signer) row.append(item(phrase('step.signer', { who: step.signer }), 'span'));
  const lines = [
    ...step.bare.map((title) => (title ? phrase('step.bare', { name: title }) : phrase('step.bare-unnamed'))),
    ...step.actions.map(({ name, known, ai }) => {
      const said = known ? phrase(`act.${name}`) : name;
      return ai ? phrase(`act.ai-${ai}`, { action: said }) : said;
    }),
  ];
  if (lines.length) {
    const list = document.createElement('ul');
    // An editor writes a line for every stroke of a slider.
    list.append(...[...new Set(lines)].map((line) => item(line)));
    row.append(list);
  }
  return row;
}

el.save.addEventListener('click', () => {
  if (record) saveBlob(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }), 'content-credentials.json');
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

clear();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

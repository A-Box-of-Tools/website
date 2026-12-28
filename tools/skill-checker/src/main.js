/** UI wiring and application state. */

import { phrase, sentences } from './shared/phrases.js';
import { saveBlob } from './shared/download.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { LEVELS, checkFiles } from './check.js';
import { reveal } from './hidden.js';
import { openFiles } from './open.js';
import { makeExample } from './example.js';

const $ = (id) => document.getElementById(id);

const el = {
  paste: $('paste'),
  fileNote: $('file-note'),
  summary: $('summary'),
  finds: $('finds'),
  save: $('download-report'),
  file: $('which-file'),
  viewer: $('viewer'),
  viewNote: $('view-note'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};
const { show: showLoadError, clear: clearLoadError } = messageBox($('load-error'));

/** How many places a group lists before it asks, and lines a file shows. */
const PLACES = 6;
const LINES = 2000;

let result = null;
let working = null;

/* ------------------------------------------------------------------- input */

const picker = wireFilePicker({
  input: $('file-input'),
  dropzone: $('dropzone'),
  onFiles(files) {
    el.paste.value = '';
    check(() => openFiles(files), files.length);
  },
  example: makeExample,
});
// Choosing again replaces what was open, so a language switch must not bring the
// earlier files back beside it. See shared/lang-keep.js.
$('file-input').dataset.languageReplace = '1';

$('check-paste').addEventListener('click', () => {
  if (!el.paste.value.trim()) { showLoadError(phrase('paste.empty')); return; }
  picker.arrived();
  const bytes = new TextEncoder().encode(el.paste.value);
  check(async () => ({ files: [{ path: 'SKILL.md', bytes, size: bytes.length }], skipped: 0 }), 1);
});

async function check(open, count) {
  working?.abort();
  const mine = new AbortController();
  working = mine;
  clearLoadError();
  forget();
  picker.busy(readingLabel(count));
  try {
    const { files, skipped } = await open();
    if (working !== mine) return;
    if (!files.length) throw new Error('read.empty');
    const checked = await checkFiles(files, mine);
    if (working !== mine) return;
    result = checked;
    picker.arrived();
    el.fileNote.textContent = sentences([
      phrase('file.note', {
        skills: checked.skills.length ? checked.skills.map((skill) => skill.name).slice(0, 6).join(', ') : phrase('file.no-skill'),
        files: checked.files.length.toLocaleString(),
      }),
      skipped && phrase('file.skipped', { count: skipped.toLocaleString() }),
    ]);
    drawFinds();
    listFiles();
  } catch (error) {
    if (working !== mine || error?.name === 'AbortError') return;
    const known = /^(?:read|zip)\./.test(error?.message ?? '');
    showLoadError(known ? phrase(error.message) : phrase('read.failed', { detail: error?.message ?? error }));
    picker.waiting();
  } finally {
    if (working === mine) { working = null; picker.done(); }
  }
}

function forget() {
  result = null;
  el.fileNote.textContent = '';
  el.summary.textContent = phrase('finds.empty');
  el.finds.replaceChildren();
  el.save.hidden = true;
  el.file.replaceChildren();
  el.viewer.replaceChildren();
  el.viewNote.textContent = '';
}

/* ---------------------------------------------------------------- the finds */

const node = (tag, className, text) => {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
};

const titleOf = (find) => phrase(`rule.${find.rule}`, find.values);
/** Rules whose title names the thing found are a group for each thing. */
const groupOf = (find) => `${find.rule}\n${titleOf(find)}`;

function grouped() {
  const groups = new Map();
  for (const find of result.finds) {
    const id = groupOf(find);
    if (!groups.has(id)) groups.set(id, { rule: find.rule, level: find.level, title: titleOf(find), finds: [] });
    groups.get(id).finds.push(find);
  }
  return [...groups.values()];
}

function drawFinds() {
  const groups = grouped();
  const count = (level) => result.finds.filter((find) => find.level === level).length;
  el.summary.textContent = result.finds.some((find) => find.level !== 'note')
    ? phrase('finds.count', { first: count('first').toLocaleString(), look: count('look').toLocaleString(), note: count('note').toLocaleString() })
    : phrase('finds.none');
  el.finds.replaceChildren(...LEVELS.flatMap((level) => {
    const members = groups.filter((group) => group.level === level);
    if (!members.length) return [];
    const section = node('section', `level ${level}`);
    section.append(node('h3', '', phrase(`level.${level}`)), ...members.map(drawGroup));
    return [section];
  }));
  if (result.more) el.finds.append(node('p', 'path-note', phrase('finds.more', { count: result.more.toLocaleString() })));
  el.save.hidden = false;
}

function drawGroup(group) {
  const box = node('div', 'group');
  box.append(node('h4', '', group.title), node('p', 'why', phrase(`why.${group.rule}`)));
  const list = node('ul', 'places');
  const draw = (finds) => list.append(...finds.filter((find) => find.path).map(drawPlace));
  draw(group.finds.slice(0, PLACES));
  if (list.children.length) box.append(list);
  if (group.finds.length > PLACES) {
    const more = node('button', 'ghost', phrase('finds.rest', { count: (group.finds.length - PLACES).toLocaleString() }));
    more.type = 'button';
    more.addEventListener('click', () => { draw(group.finds.slice(PLACES)); more.remove(); });
    box.append(more);
  }
  return box;
}

const placeText = (find) => reveal(find.line ? `${find.path}:${find.line}` : find.path);

function drawPlace(find) {
  const item = node('li');
  const go = node('button', 'place', placeText(find));
  go.type = 'button';
  go.addEventListener('click', () => showFile(find.path, find.line || 1, true));
  item.append(go);
  if (find.excerpt) item.append(node('code', 'excerpt', reveal(find.excerpt)));
  if (find.says) item.append(node('p', 'says', phrase('hidden.says', { text: find.says.slice(0, 600) })));
  return item;
}

el.save.addEventListener('click', () => {
  // Markdown, with everything from the skill in code spans: the report is
  // likely to be read by an agent, and must not hand it the attack again.
  const code = (text) => {
    const line = reveal(text).replace(/\s+/g, ' ');
    const fence = '`'.repeat(Math.max(0, ...Array.from(line.matchAll(/`+/g), (run) => run[0].length)) + 1);
    return `${fence} ${line} ${fence}`;
  };
  const out = [`# ${phrase('report.title')}`, '', phrase('report.note'), '', el.fileNote.textContent];
  for (const level of LEVELS) {
    const members = grouped().filter((group) => group.level === level);
    if (!members.length) continue;
    out.push('', `## ${phrase(`level.${level}`)}`);
    for (const group of members) {
      out.push('', `### ${group.title.replace(/[<>`[\]\n]/g, ' ')}`, '', phrase(`why.${group.rule}`), '');
      for (const find of group.finds) {
        if (find.path) out.push(`- ${code(placeText(find))}${find.excerpt ? ` ${code(find.excerpt)}` : ''}`);
      }
    }
  }
  saveBlob(new Blob([`${out.join('\n')}\n`], { type: 'text/markdown;charset=utf-8' }), 'skill-check.md');
});

/* ---------------------------------------------------------------- the files */

function listFiles() {
  el.file.replaceChildren(...result.files.map((file, index) => {
    const option = node('option', '', reveal(file.path));
    option.value = String(index);
    return option;
  }));
  const main = result.skills[0]?.path ?? result.files[0].path;
  showFile(main, 1, false);
}

el.file.addEventListener('change', () => {
  const file = result?.files[Number(el.file.value)];
  if (file) showFile(file.path, 1, false);
});

/** As characters, with the unseen ones spelled out. Nothing is rendered. */
function showFile(path, line, jump) {
  const index = result.files.findIndex((file) => file.path === path);
  const file = result.files[index];
  if (!file) return;
  el.file.value = String(index);
  if (file.text === null) {
    el.viewer.replaceChildren();
    el.viewNote.textContent = phrase('view.unread', { size: file.size.toLocaleString() });
  } else {
    const flagged = new Set(result.finds.filter((find) => find.path === path).map((find) => find.line));
    const lines = file.text.split('\n');
    const from = Math.max(0, Math.min(line - 1 - LINES / 2, lines.length - LINES));
    const shown = lines.slice(from, from + LINES);
    el.viewNote.textContent = lines.length > LINES
      ? phrase('view.part', { from: (from + 1).toLocaleString(), to: (from + shown.length).toLocaleString(), total: lines.length.toLocaleString() })
      : phrase('view.whole', { total: lines.length.toLocaleString() });
    el.viewer.replaceChildren(...shown.map((text, at) => {
      const row = node('div', flagged.has(from + at + 1) ? 'line flagged' : 'line', reveal(text.replace(/\r$/, '').slice(0, 4000)) || ' ');
      row.dataset.line = String(from + at + 1);
      return row;
    }));
  }
  if (!jump) { el.viewer.scrollTop = 0; return; }
  const row = el.viewer.querySelector(`[data-line="${line}"]`);
  el.viewer.closest('.card').scrollIntoView({ block: 'start' });
  if (row) el.viewer.scrollTop = row.offsetTop - el.viewer.offsetTop - 60;
  el.viewer.focus({ preventScroll: true });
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

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

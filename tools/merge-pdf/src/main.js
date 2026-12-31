/** UI wiring and application state. */

import { phrase } from './shared/phrases.js';
import { messageBox } from './shared/message-box.js';
import { readSource } from './assemble.js';
import { bytes, count as countOf, shortName } from './format.js';
import { sizeLabel } from './shared/pdf-pages.js';
import { describeRanges, parseRanges, parseSplit, splitInto } from './plan.js';
import { orderedLoads } from './shared/ordered-loads.js';
import { produce } from './produce.js';
import { wireReorder } from './reorder.js';
import { EncryptedPdfError, NotAPdfError, PdfDocument } from './shared/pdf-reader.js';
import { wireFilePicker, readingLabel } from './shared/file-picker.js';
import { makeExample } from './example.js';

const $ = (id) => document.getElementById(id);

// format.js cannot reach the DOM, so the words come to it. Bound once here
// rather than passed at every call site.
const humanBytes = (n) => bytes(n, phrase);
const count = (n, noun) => countOf(n, noun, phrase);

const el = {
  dropzone: $('dropzone'),
  fileInput: $('file-input'),
  example: $('example-button'),
  loadError: $('load-error'),
  unlockHint: $('unlock-hint'),
  loadNote: $('load-note'),
  sourceList: $('source-list'),

  pagesCard: $('pages-card'),
  countLabel: $('count-label'),
  reverse: $('reverse'),
  rotateAll: $('rotate-all'),
  restore: $('restore'),
  clearAll: $('clear-all'),
  range: $('range'),
  rangeKeep: $('range-keep'),
  rangeDrop: $('range-drop'),
  rangeTurn: $('range-turn'),
  rangeError: $('range-error'),
  pageList: $('page-list'),
  pageStatus: $('page-status'),

  outputCard: $('output-card'),
  splitModes: $('split-modes'),
  splitSize: $('split-size'),
  splitAt: $('split-at'),
  byFilePreset: $('by-file-preset'),
  keepBookmarks: $('keep-bookmarks'),
  outputSummary: $('output-summary'),
  splitError: $('split-error'),

  runCard: $('run-card'),
  run: $('run'),
  cancel: $('cancel'),
  progress: $('progress'),
  progressBar: $('progress-bar'),
  progressLabel: $('progress-label'),
  runError: $('run-error'),
  result: $('result'),
  resultSize: $('result-size'),
  resultSub: $('result-sub'),
  download: $('download'),
  checkLine: $('check-line'),
  resultFacts: $('result-facts'),
  fileList: $('file-list'),

  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showLoadError } = messageBox(el.loadError);
const { show: note } = messageBox(el.loadNote);

/**
 * The files chosen, in the order they were chosen.
 * @type {{source: any, name: string, size: number}[]}
 */
let sources = [];

/**
 * The running order: one entry per page that will be written, which is not the
 * same thing as one per page that was read. A page can appear twice, and a page
 * that was removed has no entry at all.
 * @type {{source: any, index: number, rotate: number}[]}
 */
let entries = [];

let running = null;
/** Object URLs behind the download links, revoked when they are replaced. */
let urls = [];
const pageEntries = new WeakMap();

/* ------------------------------------------------------------------ loading */

const picker = wireFilePicker({
  input: el.fileInput,
  dropzone: el.dropzone,
  onFiles(files) {
    addFiles(files);
  },
  example: makeExample,
});

/**
 * Read the chosen files and put their pages at the end of the running order.
 *
 * Appending rather than replacing is what makes merging work at all: the
 * second file is chosen after the first, often from a different folder, and a
 * picker that started over each time would make the tool useless for the job
 * it is named after.
 */
const imports = orderedLoads({
  async read(file) {
    if (!looksLikePdf(file)) throw new Error('load.notpdf');
    const raw = new Uint8Array(await file.arrayBuffer());
    const doc = await PdfDocument.open(raw);
    const source = readSource(doc, file.name);
    if (!source.pages.length) throw new Error('load.nopages');
    return { source, name: file.name, size: file.size, repaired: doc.repaired };
  },
  complete({ items, errors }) {
    const notes = [];
    for (const item of items) {
      sources.push(item);
      for (let index = 0; index < item.source.pages.length; index += 1) {
        entries.push({ source: item.source, index, rotate: 0 });
      }
      if (item.repaired) notes.push(phrase('load.repaired', { name: item.name }));
    }
    const refused = errors.map(({ value: file, error }) => {
      if (error.message === 'load.notpdf' || error.message === 'load.nopages') {
        return phrase(error.message, { name: file.name });
      }
      if (error instanceof EncryptedPdfError) sayWhereToUnlock(true);
      return phrase('load.failed', { name: file.name, reason: messageFor(error) });
    });
    if (refused.length) showLoadError(refused.join('\n'));
    if (notes.length) note(notes.join(' '));
    render();
  },
  status(pending) {
    if (pending) picker.busy(readingLabel(pending));
    else picker.done();
    renderPlan();
  },
});

function addFiles(files) {
  if (running) return;
  invalidateResult();
  el.loadError.hidden = true;
  el.loadNote.hidden = true;
  sayWhereToUnlock(false);
  imports.add(files);
}

function looksLikePdf(file) {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
}

/**
 * Say where a password can be taken off, when a password is what stopped the
 * file being read.
 *
 * Null-tolerant on purpose. The line is in this tool's body.html and in the
 * translations that have caught up with it; a locale that has not simply goes
 * on showing the refusal by itself, which is what every locale did before. A
 * missing line is a page with one sentence fewer, not a page with an exception
 * thrown on it.
 */
function sayWhereToUnlock(locked) {
  if (el.unlockHint) el.unlockHint.hidden = !locked;
}

/**
 * The reader's own messages are written for the compressor, which is the other
 * tool that uses it. Two of them are worth saying differently here.
 */
function messageFor(error) {
  if (error instanceof EncryptedPdfError) return phrase('read.locked');
  if (error instanceof NotAPdfError) return phrase(error.message);
  if (error?.name === 'AbortError') return phrase('read.cancelled');
  return phrase('read.unreadable',
    { detail: phrase(error?.message ?? String(error), error?.values) });
}

/* ------------------------------------------------------------- the sources */

function renderSources() {
  el.sourceList.hidden = sources.length === 0;
  el.sourceList.replaceChildren(...sources.map((item) => {
    const row = document.createElement('li');
    row.className = 'source-row';

    const main = document.createElement('div');
    main.className = 'source-main';

    const name = document.createElement('strong');
    name.className = 'source-name';
    name.textContent = item.name;
    name.title = item.name;

    const facts = document.createElement('span');
    facts.className = 'source-facts';
    const used = entries.filter((entry) => entry.source === item.source).length;
    const total = item.source.pages.length;
    facts.textContent = phrase(
      used === total ? 'source.facts' : 'source.facts.some',
      { size: humanBytes(item.size), pages: count(total, 'page'), used });

    main.append(name, facts);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'ghost danger';
    remove.textContent = phrase('source.remove.button');
    remove.dataset.icon = 'trash';
    remove.setAttribute('aria-label', phrase('source.remove', { name: item.name }));
    remove.addEventListener('click', () => {
      if (running) return;
      sources = sources.filter((other) => other !== item);
      entries = entries.filter((entry) => entry.source !== item.source);
      render();
    });

    row.append(main, remove);
    return row;
  }));
}

/* --------------------------------------------------------------- the pages */

/**
 * One page, as a tile.
 *
 * There is no picture on it, and that is a decision rather than an omission:
 * drawing a page means a renderer - fonts, shading, blend modes, the lot -
 * which is a megabyte of engine for a thumbnail. What a person reordering
 * pages actually works from is the number, the paper size and which file it
 * came out of, so the tile shows those, at the shape and the rotation the page
 * will have in the finished document.
 */
function buildPageNode(entry, index) {
  const page = entry.source.pages[entry.index];
  const li = document.createElement('li');
  li.className = 'page-item';
  li.dataset.index = String(index);
  pageEntries.set(li, entry);

  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'drag-handle';
  handle.dataset.action = 'drag';
  handle.textContent = '⋮⋮';
  handle.title = phrase('page.drag', { n: index + 1 });
  handle.setAttribute('aria-label', handle.title);

  const shapeWrap = document.createElement('div');
  shapeWrap.className = 'shape-wrap';

  const turned = entry.rotate % 180 !== 0;
  const width = turned ? page.height : page.width;
  const height = turned ? page.width : page.height;

  const shape = document.createElement('div');
  shape.className = 'page-shape';
  shape.style.aspectRatio = `${Math.max(1, width)} / ${Math.max(1, height)}`;

  /*
    The big number is the page's own - the page it was in the file it came out
    of - and not where it currently sits, which is the other way round from how
    this started and is the whole of what was wrong.

    A position cannot move. It is 1, 2, 3 down the list whatever is in the list,
    so a tile dragged three places to the left still read "1" when it landed
    and every number on screen was where it had been a moment before. With no
    thumbnail to go by, the only available reading was that the drag had not
    worked - which is exactly how it was reported. What a page *is* moves with
    it, so that is what the paper now says, and dragging visibly rearranges the
    numbers.

    Where it sits is still worth showing, because the box above takes those
    numbers, so it is the small pill in the corner: a label on the slot rather
    than on the page.
  */
  const number = document.createElement('span');
  number.className = 'page-number';
  number.textContent = String(entry.index + 1);
  number.title = phrase('page.origin', { n: entry.index + 1 });
  shape.append(number);

  const at = document.createElement('span');
  at.className = 'page-at';
  at.textContent = String(index + 1);
  at.title = phrase('page.at', { n: index + 1 });
  shape.append(at);

  if (entry.rotate % 360 !== 0) {
    const turn = document.createElement('span');
    turn.className = 'turn-badge';
    turn.textContent = `${((entry.rotate % 360) + 360) % 360}°`;
    turn.title = phrase('page.turned');
    shape.append(turn);
  }

  shapeWrap.append(shape);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'remove-btn';
  remove.dataset.action = 'remove';
  remove.textContent = '×';
  remove.title = phrase('page.remove', { n: index + 1 });
  remove.setAttribute('aria-label', remove.title);
  remove.addEventListener('click', () => {
    if (running) return;
    entries.splice(index, 1);
    render();
    el.pageStatus.textContent = phrase('page.removed', { name: entry.source.label, page: entry.index + 1, total: entries.length });
  });
  shapeWrap.append(remove);

  const meta = document.createElement('div');
  meta.className = 'page-meta';

  if (sources.length > 1) {
    const from = document.createElement('p');
    from.className = 'page-from';
    from.textContent = shortName(entry.source.label);
    from.title = phrase('page.from',
      { name: entry.source.label, n: entry.index + 1 });
    meta.append(from);
  }

  const dims = document.createElement('p');
  dims.className = 'page-dims';
  dims.textContent = sizeLabel(width, height, phrase);
  meta.append(dims);

  const controls = document.createElement('div');
  controls.className = 'page-controls';
  controls.append(
    tileButton('anticlockwise', '↺', phrase('page.anticlockwise', { n: index + 1 }), false, () => {
      turn(entry, -90);
    }),
    tileButton('clockwise', '↻', phrase('page.clockwise', { n: index + 1 }), false, () => {
      turn(entry, 90);
    }),
    tileButton('earlier', '‹', phrase('page.earlier', { n: index + 1 }), index === 0, () => {
      move(index, index - 1);
    }),
    tileButton('later', '›', phrase('page.later', { n: index + 1 }),
      index === entries.length - 1, () => {
        move(index, index + 1);
      }),
  );
  meta.append(controls);

  li.append(handle, shapeWrap, meta);
  return li;
}

function tileButton(action, glyph, label, disabled, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'tile-btn';
  button.dataset.action = action;
  button.textContent = glyph;
  button.title = label;
  button.setAttribute('aria-label', label);
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  return button;
}

function turn(entry, degrees) {
  if (running) return;
  entry.rotate = (((entry.rotate + degrees) % 360) + 360) % 360;
  render();
  announcePage(entry);
}

function move(from, to) {
  if (running || to < 0 || to >= entries.length) return;
  const [item] = entries.splice(from, 1);
  entries.splice(to, 0, item);
  render();
  announcePage(item);
}

/*
  Wired once, to the list rather than to each tile, because render() throws
  every tile away and builds it again: a listener per node would be reattached
  a hundred times for a hundred-page document and, worse, would be attached to
  a node the drag in progress no longer refers to.
*/
const cancelReorder = wireReorder(el.pageList, {
  item: '.page-item',
  handle: '.drag-handle',
  blocked: () => Boolean(running),
  onMove: move,
});

/* ------------------------------------------------------------ bulk actions */

el.reverse.addEventListener('click', () => {
  if (running) return;
  entries.reverse();
  render();
});

el.rotateAll.addEventListener('click', () => {
  if (running) return;
  for (const entry of entries) entry.rotate = (entry.rotate + 90) % 360;
  render();
});

el.restore.addEventListener('click', () => {
  if (running) return;
  entries = [];
  for (const item of sources) {
    for (let index = 0; index < item.source.pages.length; index += 1) {
      entries.push({ source: item.source, index, rotate: 0 });
    }
  }
  el.range.value = '';
  render();
});

el.clearAll.addEventListener('click', () => {
  if (running) return;
  imports.reset();
  sources = [];
  entries = [];
  el.range.value = '';
  el.pageStatus.textContent = '';
  el.loadError.hidden = true;
  el.loadNote.hidden = true;
  render();
  el.dropzone.focus();
});

el.rangeKeep.addEventListener('click', () => applyRange('keep'));
el.rangeDrop.addEventListener('click', () => applyRange('drop'));
el.rangeTurn.addEventListener('click', () => applyRange('turn'));

/**
 * Do something to the pages named in the box.
 *
 * Nothing at all happens when the box could not be understood, or when it
 * names no pages. A bulk action that half-applied would be the worst kind of
 * bug here, because the thing it damaged is the order somebody has just spent
 * five minutes building by hand.
 */
function applyRange(what) {
  if (running) return;

  const { pages, error } = parseRanges(el.range.value, entries.length, phrase);
  el.rangeError.hidden = !error;
  el.rangeError.textContent = error;
  if (error) return;

  if (!pages.length) {
    el.rangeError.textContent = phrase('range.empty');
    el.rangeError.hidden = false;
    return;
  }

  const chosen = new Set(pages.map((page) => page - 1));

  if (what === 'keep') entries = entries.filter((_, index) => chosen.has(index));
  if (what === 'drop') entries = entries.filter((_, index) => !chosen.has(index));
  if (what === 'turn') {
    for (const index of chosen) {
      const entry = entries[index];
      if (entry) entry.rotate = (entry.rotate + 90) % 360;
    }
  }

  if (what !== 'turn') el.range.value = '';
  render();
}

/* ---------------------------------------------------------------- the plan */

function planChanged() {
  if (running) return;
  invalidateResult();
  renderPlan();
}
el.splitModes.addEventListener('change', planChanged);
for (const input of [el.splitSize, el.splitAt]) {
  input.addEventListener('input', () => {
    if (running) return;
    // Typing in one of the two boxes means that is the mode being asked for.
    const owner = input.closest('.preset')?.querySelector('input[type="radio"]');
    if (owner) owner.checked = true;
    planChanged();
  });
}
el.keepBookmarks.addEventListener('change', planChanged);

function splitMode() {
  return el.splitModes.querySelector('input:checked')?.value ?? 'single';
}

/** The split as `plan.js` wants it, and as the summary line describes it. */
function currentSplit() {
  return parseSplit({ mode: splitMode(), size: el.splitSize.value, at: el.splitAt.value }, entries.length, phrase);
}

function renderPlan() {
  if (running) return;
  const { split, error, field } = currentSplit();
  el.splitError.textContent = error;
  el.splitError.hidden = !error;
  el.splitAt.setAttribute('aria-invalid', String(field === 'at'));
  el.splitSize.setAttribute('aria-invalid', String(field === 'size'));
  el.run.disabled = Boolean(error) || !entries.length || imports.pending > 0;
  if (error) {
    el.outputSummary.textContent = phrase('plan.invalid');
    el.run.textContent = phrase('run.one');
    return;
  }
  const files = splitInto(entries, split).length;
  const from = new Set(entries.map((entry) => entry.source)).size;

  const parts = [
    phrase('plan.from', {
      pages: count(entries.length, 'page'),
      files: count(from, 'file'),
    }),
    files === 1
      ? phrase('plan.one')
      : phrase('plan.many', { files: count(files, 'pdf'), n: files }),
  ];

  // The clauses are run together by a phrase too: a space between two of
  // them is English punctuation and is not how every language does it.
  const summary = phrase('plan.line',
    { parts: parts.reduce((a, b) => phrase('plan.join', { a, b })) });
  const label = files === 1
    ? phrase('run.one')
    : phrase('run.many', { n: files });
  // Blurring a typed split fires change after input already rendered the plan.
  // Replacing the active button's text during that click loses it in WebKit.
  if (el.outputSummary.textContent !== summary) el.outputSummary.textContent = summary;
  if (el.run.textContent !== label) el.run.textContent = label;
}

function announcePage(entry) {
  el.pageStatus.textContent = phrase('page.updated', { name: entry.source.label, page: entry.index + 1,
    position: entries.indexOf(entry) + 1, total: entries.length, rotation: entry.rotate });
}

function restorePageFocus(focus) {
  if (!focus) return;
  const found = entries.indexOf(focus.entry);
  const index = found < 0 ? Math.min(focus.index, entries.length - 1) : found;
  if (index < 0) { el.restore.focus(); return; }
  const tile = el.pageList.children[index];
  let button = tile.querySelector(`[data-action="${focus.action}"]`);
  if (button?.disabled) {
    const opposite = { earlier: 'later', later: 'earlier' }[focus.action];
    button = opposite ? tile.querySelector(`[data-action="${opposite}"]`) : null;
  }
  (button && !button.disabled ? button : tile.querySelector('.drag-handle')).focus();
}

function invalidateResult() {
  el.result.hidden = true;
  releaseDownloads();
}

/* --------------------------------------------------------------- rendering */

function render() {
  const active = document.activeElement;
  const tile = active?.closest('.page-item');
  const focus = tile ? { entry: pageEntries.get(tile), index: Number(tile.dataset.index), action: active.dataset.action } : null;
  invalidateResult();
  // Every tile below is about to be replaced, so a drag still holding one is
  // holding a node that will not be on the page a line from now.
  cancelReorder();
  renderSources();

  const has = entries.length > 0;

  el.countLabel.textContent = has
    ? phrase('list.count', { pages: count(entries.length, 'page') })
    : phrase('list.empty');

  el.byFilePreset.hidden = new Set(entries.map((entry) => entry.source)).size < 2;
  if (el.byFilePreset.hidden && splitMode() === 'file') {
    el.splitModes.querySelector('input[value="single"]').checked = true;
  }

  el.pageList.replaceChildren(...entries.map(buildPageNode));
  renderPlan();
  restorePageFocus(focus);
}

/* ----------------------------------------------------------------- running */

el.run.addEventListener('click', run);
el.cancel.addEventListener('click', () => running?.abort());

async function run() {
  if (!entries.length || running || imports.pending) return;
  const { split, error } = currentSplit();
  if (error) { renderPlan(); el.splitError.scrollIntoView({ block: 'nearest' }); return; }
  const chosen = entries.map((entry) => ({ ...entry }));
  const sourceCount = sources.length;

  running = new AbortController();
  el.run.disabled = true;
  lockEditing(true);
  el.cancel.hidden = false;
  el.result.hidden = true;
  el.runError.hidden = true;
  el.progress.hidden = false;
  setProgress(0, 1, phrase('progress.copying'));
  releaseDownloads();

  let cancelled = false;

  try {
    const result = await produce(chosen, {
      split,
      stem: sources[0]?.name ?? 'document',
      suffix: sources.length > 1 ? 'merged' : 'edited',
      bookmarks: el.keepBookmarks.checked,
    }, {
      signal: running.signal,
      t: phrase,
      onProgress: (done, total, what) => setProgress(done, total, what
        ? phrase('progress.writing', { what })
        : phrase('progress.checking')),
    });
    running.signal.throwIfAborted();
    showResult(result, sourceCount);
  } catch (error) {
    if (error?.name === 'AbortError') {
      cancelled = true;
      el.progressLabel.textContent = phrase('run.cancelled');
    } else {
      el.runError.textContent = phrase('run.failed',
        { detail: phrase(error?.message ?? String(error)) });
      el.runError.hidden = false;
    }
  } finally {
    running = null;
    lockEditing(false);
    renderPlan();
    el.cancel.hidden = true;
    // The bar stays up after a cancel, because it is carrying the only message
    // that says what happened.
    el.progress.hidden = !cancelled;
    if (cancelled) el.progressBar.style.width = '0%';
  }
}

function lockEditing(locked) {
  for (const root of [el.pagesCard, el.outputCard, el.sourceList]) root.inert = locked;
  el.fileInput.disabled = locked;
  if (el.example) el.example.disabled = locked;
  el.dropzone.classList.toggle('busy', locked);
}

let stageText = '';

function setProgress(done, total, stage) {
  if (stage) stageText = stage;
  if (Number.isFinite(done) && total) {
    el.progressBar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
  }
  el.progressLabel.textContent = phrase('progress.at', { stage: stageText });
}

/* ----------------------------------------------------------------- results */

function showResult(result, sourceCount) {
  const total = result.files.reduce((sum, file) => sum + file.size, 0);
  const pages = result.files.reduce((sum, file) => sum + file.pages, 0);

  el.resultSize.textContent = result.files.length === 1
    ? phrase('result.one', { size: humanBytes(total) })
    : phrase('result.many', {
      documents: count(result.files.length, 'document'),
      size: humanBytes(total),
    });
  el.resultSub.textContent = phrase('result.sub', {
    pages: count(pages, 'page'),
    files: count(sourceCount, 'file'),
  });

  el.checkLine.textContent = result.ok
    ? phrase('result.checked')
    : phrase('result.unchecked', { problem: result.problem });
  el.checkLine.className = `check-line ${result.ok ? 'good' : 'bad'}`;

  renderFacts(result);
  renderFiles(result);

  const handed = result.archive ?? { name: result.files[0].name, blob: blobFor(result.files[0]) };
  el.download.href = keepUrl(handed.blob);
  el.download.download = handed.name;
  el.download.onclick = () => { if (!el.download.hidden) globalThis.aboxToolComplete?.(); };
  el.download.textContent = result.archive
    ? phrase('result.zip', { n: result.files.length })
    : phrase('result.download');
  // A file this tool has just said it does not trust should not be one click
  // away from being sent to somebody.
  el.download.hidden = !result.ok;

  el.result.hidden = false;
}

function renderFacts(result) {
  const facts = [...result.notes];
  const fields = result.files.reduce((sum, file) => sum + file.fields, 0);
  const links = result.files.reduce((sum, file) => sum + file.links, 0);

  if (links) {
    facts.push(phrase('facts.links', { links: count(links, 'link') }));
  }
  if (fields) {
    facts.push(phrase('facts.fields', { fields: count(fields, 'field') }));
  }

  facts.push(phrase('facts.dropped'));

  el.resultFacts.replaceChildren(...facts.map((text) => {
    const row = document.createElement('li');
    row.textContent = text;
    return row;
  }));
}

/** The per-file list, which is what makes a split checkable one file at a
 *  time rather than only as an archive. */
function renderFiles(result) {
  el.fileList.hidden = result.files.length < 2;
  if (result.files.length < 2) {
    el.fileList.replaceChildren();
    return;
  }

  el.fileList.replaceChildren(...result.files.map((file) => {
    const row = document.createElement('li');

    const name = document.createElement('span');
    name.className = 'out-name';
    name.textContent = file.name;

    const facts = document.createElement('span');
    facts.className = 'out-facts';
    facts.textContent = phrase('result.facts', {
      pages: count(file.pages, 'page'),
      size: humanBytes(file.size),
    });

    const link = document.createElement('a');
    link.className = 'ghost';
    link.textContent = phrase('result.download');
    link.download = file.name;
    link.addEventListener('click', () => globalThis.aboxToolComplete?.());
    link.href = keepUrl(blobFor(file));
    link.hidden = !file.check.ok;

    const problem = document.createElement('span');
    problem.className = 'out-problem';
    problem.textContent = file.check.ok ? '' : file.check.text;

    row.append(name, facts, problem, link);
    return row;
  }));
}

function blobFor(file) {
  return new Blob([file.data], { type: 'application/pdf' });
}

function keepUrl(blob) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  return url;
}

function releaseDownloads() {
  for (const url of urls) URL.revokeObjectURL(url);
  urls = [];
  el.download.removeAttribute('href');
  el.fileList.replaceChildren();
}

/* ------------------------------------------------------------------- trust */

el.privacyToggle.addEventListener('click', () => {
  const open = el.privacyPanel.hidden;
  el.privacyPanel.hidden = !open;
  el.privacyToggle.setAttribute('aria-expanded', String(open));
});

/* -------------------------------------------------------------------- boot */

// An error thrown after boot would otherwise only reach the console, leaving
// the page looking functional but doing nothing.
window.addEventListener('error', (event) => {
  showLoadError(phrase('error.broke', { detail: event.message }));
});
window.addEventListener('unhandledrejection', (event) => {
  showLoadError(phrase('error.broke', { detail: event.reason?.message ?? event.reason }));
});

render();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

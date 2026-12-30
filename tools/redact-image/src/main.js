/** UI wiring and application state. */

import { phrase } from './shared/phrases.js';
import { messageBox } from './shared/message-box.js';
import { MIN_SIZE, clampRect, coordinateRect } from './regions.js';
import { applyRegions } from './redact.js';
import { Preview } from './preview.js';
import { Stage } from './stage.js';
import {
  chooseFormat, countSummary, describeRegion, outName, riskNote, sizeText,
  stemOf, strengthNote,
} from './files.js';
import { readingLabel, wireFilePicker } from './shared/file-picker.js';
import { makeExample } from './example.js';

const $ = (id) => document.getElementById(id);

const el = {
  dropzone: $('dropzone'),
  fileInput: $('file-input'),
  loaded: $('loaded'),
  loadedName: $('loaded-name'),
  clearImage: $('clear-image'),
  loadError: $('load-error'),

  editEmpty: $('edit-empty'),
  editControls: $('edit-controls'),
  stage: $('stage'),
  stageViewport: $('stage-viewport'),
  zoom: $('zoom'),
  coordinates: $('coordinates'),
  coordinateSelection: $('coordinate-selection'),
  coordinateStatus: $('coordinate-status'),
  coordinateX: $('coordinate-x'),
  coordinateY: $('coordinate-y'),
  coordinateWidth: $('coordinate-width'),
  coordinateHeight: $('coordinate-height'),
  applyCoordinates: $('apply-coordinates'),
  preview: $('preview'),
  styleGroup: $('style-group'),
  strength: $('strength'),
  strengthNote: $('strength-note'),
  addBox: $('add-box'),
  undo: $('undo'),
  clearBoxes: $('clear-boxes'),
  boxSummary: $('box-summary'),
  regionList: $('region-list'),
  riskNote: $('risk-note'),

  format: $('format'),
  qualityRow: $('quality-row'),
  quality: $('quality'),
  qualityValue: $('quality-value'),
  save: $('save'),
  busy: $('busy'),
  result: $('result'),
  resultImage: $('result-image'),
  resultFacts: $('result-facts'),
  download: $('download'),

  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showLoadError, clear: clearLoadError } = messageBox(el.loadError);

/**
 * @typedef {object} Picture
 * @property {File} file
 * @property {ImageBitmap|HTMLImageElement} bitmap
 * @property {number} width
 * @property {number} height
 */

/** @type {Picture|null} One picture at a time: redaction is not a batch job. */
let picture = null;

/** @type {Array<{id: string, x: number, y: number, width: number, height: number, style: string}>} */
let regions = [];

/**
 * Snapshots of `regions`, oldest first.
 *
 * A box drawn over the wrong thing, or dragged off the thing it was covering,
 * is the mistake this tool most needs to be forgiving about - and the one that
 * matters, because the result is a file somebody is about to send. So every
 * gesture that changes a box takes a copy first, and undo puts the last one
 * back. Nothing else in the tool is undoable, because nothing else destroys
 * anything: the picture itself is untouched until the button is pressed.
 */
let history = [];

let selectedId = null;
let style = 'fill';
let counter = 0;
let busy = false;
let resultUrl = null;
let pending = 0;
let revision = 0;
let loadVersion = 0;
let coordinateState;

const preview = new Preview(el.preview);
const stage = new Stage(el.stage, {
  onCreate: (rect) => addRegion(rect),
  onChange: (id, rect) => moveRegion(id, rect),
  onSelect: (id) => select(id),
  onDelete: (id) => removeRegion(id),
  onGestureStart: () => snapshot(),
  regionOf: (id) => regions.find((region) => region.id === id),
  describe: (region, index) => phrase('region.aria', {
    n: index + 1,
    what: describeRegion(region, el.strength.value, phrase),
  }),
});

/* ------------------------------------------------------------- the picture */

/**
 * Decode a file into a bitmap.
 *
 * `createImageBitmap` is the direct route and what every current browser takes.
 * The `<img>` fallback is for older Safari builds where it is missing or
 * refuses a blob; same picture, same pipeline, an object URL in the middle.
 */
async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return { bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Fall through: some builds reject formats their <img> tag accepts.
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('read.nodecode'));
      element.src = url;
    });
    return { bitmap: image, width: image.naturalWidth, height: image.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function load(file) {
  const version = ++loadVersion;
  invalidateResult();
  clearLoadError();
  wired.busy(readingLabel(1));
  try {
    const decoded = await decode(file);
    if (version !== loadVersion) {
      decoded.bitmap.close?.();
      return;
    }
    dropPicture();
    picture = { file, ...decoded };

    el.stage.style.aspectRatio = `${decoded.width} / ${decoded.height}`;
    preview.setSource(decoded.bitmap, decoded);
    stage.setSource(decoded.width, decoded.height);

    regions = [];
    history = [];
    selectedId = null;
    counter = 0;
    resetZoom();

    el.loadedName.textContent = phrase('loaded.name', {
      name: file.name, width: decoded.width, height: decoded.height,
    });
    el.loaded.hidden = false;
    el.editEmpty.hidden = true;
    el.editControls.hidden = false;
    showFormatRow();
    refresh();
  } catch (error) {
    // decode() throws a key; a browser that failed for its own reasons throws
    // a sentence, and phrase() hands back what it does not recognise.
    if (version === loadVersion) {
      showLoadError(phrase('read.failed', { why: phrase(error.message) }));
    }
  } finally {
    if (version === loadVersion) wired.done();
  }
}

/** Let go of the bitmap and of anything made from it. */
function dropPicture() {
  if (picture?.bitmap && typeof picture.bitmap.close === 'function') picture.bitmap.close();
  picture = null;
  invalidateResult();
}

/** An edit retires both the old download and any encode still making it. */
function invalidateResult() {
  revision += 1;
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = null;
  el.result.hidden = true;
  el.resultImage.removeAttribute('src');
  el.download.removeAttribute('href');
  el.download.removeAttribute('download');
}

const wired = wireFilePicker({
  input: el.fileInput,
  dropzone: el.dropzone,
  onFiles(files) {
    if (files.length > 0) load(files[0]);
  },
  example: makeExample,
});

el.clearImage.addEventListener('click', () => {
  loadVersion += 1;
  wired.done();
  dropPicture();
  preview.clear();
  stage.setSource(0, 0);
  resetZoom();
  regions = [];
  history = [];
  selectedId = null;
  el.loaded.hidden = true;
  el.editControls.hidden = true;
  el.editEmpty.hidden = false;
  el.fileInput.value = '';
  refresh();
});

/* --------------------------------------------------------------- the boxes */

const snapshot = () => {
  history.push(regions.map((region) => ({ ...region })));
  if (history.length > 100) history.shift();
};

function addRegion(rect, { focus = false } = {}) {
  // Whether or not the numbers make a box, the new one takes the fields over.
  if (picture) commitDraft();
  invalidateResult();
  snapshot();
  counter += 1;
  const region = { id: `r${counter}`, ...clampRect(rect, picture), style };
  regions.push(region);
  selectedId = region.id;
  refresh();
  if (focus) stage.focus(region.id);
}

function moveRegion(id, rect) {
  const region = regions.find((item) => item.id === id);
  if (!region) return;
  invalidateResult();
  Object.assign(region, rect);
  refresh();
}

function removeRegion(id) {
  invalidateResult();
  regions = regions.filter((region) => region.id !== id);
  if (selectedId === id) selectedId = regions.at(-1)?.id ?? null;
  refresh();
}

function select(id) {
  if (selectedId === id) return;
  commitDraft();
  selectedId = id;
  refresh();
}

function setStyle(next) {
  style = next;
  const region = regions.find((item) => item.id === selectedId);
  if (region && region.style !== next) {
    invalidateResult();
    snapshot();
    region.style = next;
  }
  refresh();
}

/** A box in the middle of the picture, a quarter of its size. The keyboard route in. */
el.addBox.addEventListener('click', () => {
  if (!picture) return;
  const width = Math.max(MIN_SIZE, Math.round(picture.width / 4));
  const height = Math.max(MIN_SIZE, Math.round(picture.height / 6));
  addRegion({
    x: Math.round((picture.width - width) / 2),
    y: Math.round((picture.height - height) / 2),
    width,
    height,
  }, { focus: true });
});

el.undo.addEventListener('click', () => {
  stage.cancelGesture();
  const previous = history.pop();
  if (!previous) return;
  invalidateResult();
  regions = previous;
  if (!regions.some((region) => region.id === selectedId)) selectedId = regions.at(-1)?.id ?? null;
  refresh();
});

el.clearBoxes.addEventListener('click', () => {
  stage.cancelGesture();
  if (regions.length === 0) return;
  invalidateResult();
  snapshot();
  regions = [];
  selectedId = null;
  refresh();
});

el.styleGroup.addEventListener('change', (event) => {
  if (event.target.name === 'style') setStyle(event.target.value);
});

el.strength.addEventListener('change', () => { invalidateResult(); refresh(); });

/* ------------------------------------------------------- precise positioning */

const coordinateFields = {
  x: el.coordinateX, y: el.coordinateY,
  width: el.coordinateWidth, height: el.coordinateHeight,
};

// Only a geometry or selection change replaces a draft. Style changes and
// preview redraws must not reset a native input while somebody is typing.
function renderCoordinates() {
  const region = regions.find((item) => item.id === selectedId);
  const key = region ? [region.id, regions.indexOf(region), region.x, region.y, region.width, region.height].join(':') : null;
  if (coordinateState === key) return;
  coordinateState = key;
  el.coordinates.disabled = !region;
  el.coordinateSelection.textContent = region
    ? phrase('coordinates.selection', { n: regions.indexOf(region) + 1 }) : phrase('coordinates.empty');
  el.coordinateStatus.textContent = '';
  for (const [name, field] of Object.entries(coordinateFields)) {
    field.value = region ? region[name] : '';
  }
}

/** Put the typed numbers on the selected box. False when they are not a box. */
function applyDraft() {
  const region = regions.find((item) => item.id === selectedId);
  if (!picture || !region) return true;
  const values = Object.fromEntries(Object.entries(coordinateFields)
    .map(([name, field]) => [name, field.valueAsNumber]));
  const { rect, error } = coordinateRect(values, picture);
  if (error) {
    el.coordinateStatus.textContent = phrase(error);
    return false;
  }
  if (Object.keys(rect).some((name) => region[name] !== rect[name])) {
    snapshot();
    moveRegion(region.id, rect);
  }
  // A clamped draft can describe the existing box; still show the rectangle
  // that will be saved, without inventing an undo step or retiring its file.
  for (const [name, field] of Object.entries(coordinateFields)) field.value = rect[name];
  el.coordinateStatus.textContent = phrase('coordinates.applied', rect);
  return true;
}

/**
 * The same for numbers nobody pressed Apply on, before anything that would
 * leave them behind. The fields show where the box is meant to be, and a save
 * that ignored them covered the old place, said it had worked, and handed over
 * a picture with the part somebody meant to hide still in it.
 *
 * @returns {boolean} false when the numbers cannot be a box, which the status
 *   line under them then says
 */
function commitDraft() {
  const region = regions.find((item) => item.id === selectedId);
  const typed = region && Object.entries(coordinateFields)
    .find(([name, field]) => field.value !== String(region[name]));
  if (!typed) return true;
  if (applyDraft()) return true;
  typed[1].focus();
  return false;
}

el.applyCoordinates.addEventListener('click', () => {
  stage.cancelGesture();
  applyDraft();
});

for (const field of Object.values(coordinateFields)) {
  field.addEventListener('input', () => { el.coordinateStatus.textContent = ''; });
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    el.applyCoordinates.click();
  });
}

function resetZoom() {
  stage.cancelGesture();
  el.zoom.value = '1';
  el.stage.style.width = '100%';
  el.stageViewport.scrollLeft = 0;
  el.stageViewport.scrollTop = 0;
}

el.zoom.addEventListener('change', () => {
  stage.cancelGesture();
  const zoom = Number(el.zoom.value);
  el.stage.style.width = `${zoom * 100}%`;
  const region = regions.find((item) => item.id === selectedId);
  // Keep the selected box in the viewport without moving focus off the menu
  // or scrolling the surrounding page. Coordinates remain source pixels.
  el.stageViewport.scrollLeft = region && picture
    ? el.stage.clientWidth * (region.x + region.width / 2) / picture.width - el.stageViewport.clientWidth / 2 : 0;
  el.stageViewport.scrollTop = region && picture
    ? el.stage.clientHeight * (region.y + region.height / 2) / picture.height - el.stageViewport.clientHeight / 2 : 0;
});

// Drawing deliberately owns touch gestures, so native swipe scrolling over
// the picture is unavailable. These buttons keep a zoomed phone view reachable.
for (const [direction, dx, dy] of [['left', -1, 0], ['up', 0, -1], ['down', 0, 1], ['right', 1, 0]]) {
  $(`pan-${direction}`).addEventListener('click', () => {
    stage.cancelGesture();
    el.stageViewport.scrollLeft += dx * el.stageViewport.clientWidth * 0.7;
    el.stageViewport.scrollTop += dy * el.stageViewport.clientHeight * 0.7;
  });
}

/* ------------------------------------------------------------- redrawing */

/**
 * Repaint everything that depends on the boxes.
 *
 * The canvas redraw is held to one a frame. A pointer can report a hundred
 * moves a second and each redraw is a full copy of the preview plus the blurs
 * on it, so without this the queue grows faster than it drains and the outline
 * slides away from the pointer.
 */
function refresh() {
  stage.render(regions, selectedId);
  renderList();
  renderCoordinates();

  if (!pending) {
    pending = requestAnimationFrame(() => {
      pending = 0;
      preview.draw(regions, el.strength.value);
    });
  }

  el.undo.disabled = history.length === 0;
  el.clearBoxes.disabled = regions.length === 0;
  el.save.disabled = !picture || busy;
  el.strengthNote.textContent = strengthNote(el.strength.value, phrase);
}

function renderList() {
  const strength = el.strength.value;
  el.boxSummary.textContent = countSummary(regions, phrase);

  const risk = riskNote(regions, strength, phrase);
  el.riskNote.textContent = risk ?? '';
  el.riskNote.hidden = risk === null;

  el.regionList.replaceChildren(...regions.map((region, index) => {
    const row = document.createElement('li');
    row.className = `region-row${region.id === selectedId ? ' selected' : ''}`;

    const tag = document.createElement('span');
    tag.className = 'region-tag';
    tag.textContent = String(index + 1);

    const text = document.createElement('button');
    text.type = 'button';
    text.className = 'region-text';
    text.textContent = describeRegion(region, strength, phrase);
    text.addEventListener('click', () => {
      select(region.id);
      stage.focus(region.id);
    });

    const choice = document.createElement('select');
    choice.className = 'region-style';
    choice.setAttribute('aria-label', phrase('region.choice', { n: index + 1 }));
    for (const value of ['fill', 'pixelate', 'blur']) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = phrase(`choice.${value}`);
      option.selected = region.style === value;
      choice.append(option);
    }
    choice.addEventListener('change', () => {
      invalidateResult();
      snapshot();
      region.style = choice.value;
      refresh();
    });

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'ghost danger region-remove';
    remove.textContent = phrase('region.remove');
    remove.dataset.icon = 'trash';
    remove.addEventListener('click', () => {
      snapshot();
      removeRegion(region.id);
    });

    row.append(tag, text, choice, remove);
    return row;
  }));
}

/* -------------------------------------------------------------- the output */

/**
 * The quality slider only exists for the formats that have one.
 *
 * It moves on its own when "auto" is chosen and a file is loaded, because auto
 * means JPEG for a photograph and PNG for everything else - so which of the two
 * a picture is deciding the row is the honest behaviour rather than a surprise.
 */
function showFormatRow() {
  el.qualityRow.hidden = !chooseFormat(el.format.value, picture?.file.type ?? '').lossy;
}

el.format.addEventListener('change', () => { invalidateResult(); showFormatRow(); });

el.quality.addEventListener('input', () => {
  invalidateResult();
  el.qualityValue.textContent = `${el.quality.value}%`;
});

el.save.addEventListener('click', () => save());

/**
 * Redact the picture at its own size, and hand back the file.
 *
 * This is the only place the full-resolution pixels are touched, and it is one
 * pass: decode to a canvas, rewrite the boxes, encode. The canvas is thrown
 * away immediately afterwards, and what is left is a blob whose bytes went
 * through `applyRegions` - there is no version of the picture in this page with
 * the boxes as a separate layer, because no such version is ever made.
 */
async function save() {
  if (!picture || busy || !commitDraft()) return;
  busy = true;
  invalidateResult();
  const version = revision;
  const saved = {
    picture: { ...picture },
    regions: regions.map((region) => ({ ...region })),
    strength: el.strength.value,
  };
  const format = chooseFormat(el.format.value, saved.picture.file.type);
  const quality = format.lossy ? Number(el.quality.value) / 100 : undefined;
  el.save.disabled = true;
  el.busy.hidden = false;

  // Editing stays available while the encoder works. Its completion belongs
  // to this revision only: a new box must never be described as applied to
  // bytes that were already handed to the encoder.
  await new Promise((resolve) => setTimeout(resolve, 0));

  let canvas;
  try {
    if (version !== revision) return;
    canvas = document.createElement('canvas');
    canvas.width = saved.picture.width;
    canvas.height = saved.picture.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    // JPEG has no alpha channel. A transparent PNG drawn onto an unpainted
    // canvas and written as JPEG comes back with black where the transparency
    // was, which on this page reads as a redaction that was never asked for.
    if (format.mime === 'image/jpeg') {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(saved.picture.bitmap, 0, 0);

    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    applyRegions(pixels, saved.regions, saved.strength);
    context.putImageData(pixels, 0, 0);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (made) => (made ? resolve(made) : reject(new Error('write.noencode'))),
        format.mime,
        quality,
      );
    });

    if (version === revision) showResult(blob, format, saved);
  } catch (error) {
    if (version === revision) {
      showLoadError(phrase('write.failed', { why: phrase(error.message) }));
    }
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    busy = false;
    el.busy.hidden = true;
    el.save.disabled = !picture;
  }
}

/**
 * Show the finished file.
 *
 * The picture on screen is the blob itself, decoded again by the browser - not
 * the canvas it came from. So what is being looked at is the file that is about
 * to be downloaded, and if anything had survived the redaction it would be
 * visible here.
 */
function showResult(blob, format, { picture, regions }) {
  if (resultUrl) URL.revokeObjectURL(resultUrl);
  resultUrl = URL.createObjectURL(blob);

  const name = outName(stemOf(picture.file.name), format);
  el.resultImage.src = resultUrl;
  el.resultImage.alt = phrase('result.alt',
    { width: picture.width, height: picture.height });
  el.download.href = resultUrl;
  el.download.download = name;
  el.download.onclick = () => globalThis.aboxToolComplete?.();

  const facts = [
    phrase('result.file', {
      name,
      size: sizeText(blob.size, phrase),
      width: picture.width,
      height: picture.height,
    }),
    countSummary(regions, phrase) || phrase('result.nothing'),
    phrase('result.clean'),
  ];
  el.resultFacts.replaceChildren(...facts.map((line) => {
    const item = document.createElement('li');
    item.textContent = line;
    return item;
  }));

  el.result.hidden = false;
}

/* ------------------------------------------------------------------ errors */

/* ------------------------------------------------- privacy panel + offline */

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

refresh();
showFormatRow();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

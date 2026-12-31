/** UI wiring and application state. */

import { phrase, fill } from './shared/phrases.js';
import { decoderConfig, averageFps } from './shared/webcodecs.js';
import { sizeText, durationText } from './shared/format.js';
import { openInPlayer } from './shared/media.js';
import { wireMuteButton } from './shared/mute-button.js';
import { messageBox } from './shared/message-box.js';
import { wireFilePicker } from './shared/file-picker.js';
import { demux, UnsupportedFile, UnsupportedTimeline } from './shared/mp4-reader.js';
import { wireVisibleCopy } from './shared/visible-copy-ui.js';
import { cropExact, grabFrame } from './transcode.js';
import { cropByRecording } from './record.js';
import { Cropper } from './shared/cropper.js';
import { hasWebCodecs, hasMediaRecorder, canDecode } from './shared/video-support.js';
import { makeExample } from './example.js';

/**
 * A reader refusal, in the reader's language. The demuxer is copied byte for
 * byte into fifteen languages, so what it hands back is a phrase key and its
 * values; `absent` is the sentence for the file that was never given to it at
 * all - the browser's own player took it instead.
 */
function why(fallback, absent) {
  return phrase(fallback?.key ?? absent, fallback?.values);
}

const $ = (id) => document.getElementById(id);

const el = {
  dropzone: $('dropzone'),
  fileInput: $('file-input'),
  source: $('source'),
  srcName: $('src-name'),
  srcSize: $('src-size'),
  srcFrame: $('src-frame'),
  srcLength: $('src-length'),
  srcCodec: $('src-codec'),
  srcAudio: $('src-audio'),
  pathNote: $('path-note'),
  cropCard: $('crop-card'),
  stage: $('stage'),
  preview: $('preview'),
  still: $('still'),
  stageBusy: $('stage-busy'),
  stageNote: $('stage-note'),
  transport: $('transport'),
  stepBack: $('step-back'),
  play: $('play'),
  mute: $('mute'),
  stepOn: $('step-on'),
  scrub: $('scrub'),
  atTime: $('at-time'),
  atLength: $('at-length'),
  aspectRow: document.querySelector('.aspect-row'),
  swapAspect: $('swap-aspect'),
  cropX: $('crop-x'),
  cropY: $('crop-y'),
  cropW: $('crop-w'),
  cropH: $('crop-h'),
  cropMax: $('crop-max'),
  cropCentre: $('crop-centre'),
  cropReset: $('crop-reset'),
  exportCard: $('export-card'),
  format: $('format'),
  formatNote: $('format-note'),
  quality: $('quality'),
  keepAudio: $('keep-audio'),
  audioNote: $('audio-note'),
  sumSize: $('sum-size'),
  sumKept: $('sum-kept'),
  sumLength: $('sum-length'),
  sumPath: $('sum-path'),
  exportBtn: $('export'),
  cancelBtn: $('cancel'),
  progress: $('progress'),
  progressBar: $('progress-bar'),
  progressLabel: $('progress-label'),
  error: $('error'),
  loadError: $('load-error'),
  result: $('result'),
  resultVideo: $('result-video'),
  resultInfo: $('result-info'),
  download: $('download'),
  privacyToggle: $('privacy-toggle'),
  privacyPanel: $('privacy-panel'),
};

const { show: showError, clear: clearError } = messageBox(el.error);
// A file that is turned away is said under the drop zone it was given to.
// `error` is in the last step, beside the button that saves, and a refusal put
// there was off the bottom of the screen: the visitor saw the drop zone go
// back to its resting label and nothing else.
const { show: showLoadError, clear: clearLoadError } = messageBox(el.loadError);
const visibleCopy = wireVisibleCopy({ error: el.loadError, input: el.fileInput });
const formatBytes = (n) => sizeText(n, phrase, { kb: 0, mb: 1, gb: 'size.gb' });
const formatDuration = (seconds) => durationText(seconds, phrase);

/** @type {File|null} */
let file = null;
let objectUrl = null;
/** What demux() found, or null if this file is for the recording path. */
let media = null;
/** Why the exact path is unavailable, in words, or null. */
let fallbackReason = null;
let source = { width: 0, height: 0 };
let duration = 0;
let fps = 30;
let canCropExactly = false;
let canRecord = false;
/** Whether the picture on the stage is the player's, or a decoded still. */
let playable = false;
let playing = false;
/** Where in the clip the stage is showing, in seconds. */
let position = 0;
/** The moment the still path has been asked for, and the one it has drawn. */
let wantedTime = -1;
let shownTime = -1;
/** Only this request may draw or clear the decoded-still busy indicator. */
let stillRequest = null;
/** Retired on release as well as replacement, including a failed load. */
let loadId = 0;
let loading = false;
let ready = false;
let exporting = false;
let abortController = null;
let lastResultUrl = null;

const cropper = new Cropper(el.stage, {
  onChange: onCropChanged,
  label: phrase('crop.aria'),
  // Large enough that a mis-drag cannot produce a two-pixel video, and even
  // on every side, because H.264 will not store an odd frame.
  minSize: 16,
  evenSizes: true,
});

/* ------------------------------------------------------------------ adding */

// The drop zone and the picker: shared, because every tool here needs the
// same one. src/shared/file-picker.js, copied in from shared/js/ by the
// build. The resting label comes off the markup, so it is written once,
// in this tool.toml, rather than here as well.
const picker = wireFilePicker({
  input: el.fileInput,
  dropzone: el.dropzone,
  onFiles(files) {
    const [file] = files;
    if (file) loadFile(file);
  },
  example: makeExample,
});

/* ------------------------------------------------------------------ loading */

async function loadFile(picked) {
  if (!picked || exporting) return;

  clearError();
  clearLoadError();
  visibleCopy.clear();
  releaseFile();
  const mine = loadId;
  loading = true;
  file = picked;
  picker.busy(phrase('step.reading'));

  try {
    objectUrl = URL.createObjectURL(picked);
    const played = await openInPlayer(el.preview, objectUrl);
    if (mine !== loadId) return;

    let found = null;
    let refused = null;
    try {
      found = await demux(picked);
    } catch (error) {
      if (mine !== loadId) return;
      if (error instanceof UnsupportedTimeline) throw error;
      refused = error instanceof UnsupportedFile
        ? { key: error.reason, values: error.values }
        : { key: error.message || 'read.unreadable' };
    }
    if (mine !== loadId) return;

    let decodable = false;
    if (found && hasWebCodecs()) {
      decodable = await canDecode(decoderConfig(found.video));
      if (mine !== loadId) return;
      if (!decodable) {
        refused = { key: 'read.nodecoder', values: { codec: found.video.codec } };
      }
    } else if (found && !hasWebCodecs()) {
      refused = { key: 'read.nowebcodecs' };
    }

    // The player is what the crop is lined up against. A disagreement about
    // rotation must therefore stand down the exact path rather than guess.
    if (decodable && played.ok
      && (played.width !== found.video.displayWidth || played.height !== found.video.displayHeight)) {
      decodable = false;
      refused = { key: 'read.turned' };
    }

    const recordable = played.ok && hasMediaRecorder();
    if (!decodable && !recordable) {
      showLoadError(played.ok
        ? phrase('open.norecord')
        : phrase('open.failed', { reason: why(refused, 'read.notplayed') }));
      resetView();
      return;
    }

    // Installing these together prevents controls from combining the new
    // player's file with the previous reader's dimensions or path choice.
    media = found;
    fallbackReason = refused;
    canCropExactly = decodable;
    canRecord = recordable;
    source = decodable
      ? { width: found.video.displayWidth, height: found.video.displayHeight }
      : { width: played.width, height: played.height };
    duration = played.duration || (found ? found.duration : 0);
    fps = found ? averageFps(found.video) : 30;
    playable = played.ok;
    loading = false;
    ready = true;

    showPreview();
    setUpTransport();
    goTo(0);
    describeSource(played);

    cropper.setSource(source.width, source.height);
    setAspect('free', el.aspectRow.querySelector('[data-aspect="free"]'));
    updateFormatOptions();
    updateSummary();
    setSourceControls(true);
  } catch (error) {
    if (mine !== loadId) return;
    console.error(error);
    // The leaf modules throw keys; browser failures can be their own sentence.
    showLoadError(error?.message
      ? phrase(error.message, fill(error.values)) : phrase('open.notopened'));
    visibleCopy.offer(picked, error);
    resetView();
  } finally {
    if (mine === loadId) picker.done();
  }
}

/**
 * The preview is the played file where the browser will play it, and frames
 * decoded by WebCodecs where it will not - which is how an iPhone HEVC clip
 * still gets a picture to line the crop box up against in a browser that has no
 * licence to play one.
 */
function showPreview() {
  el.stage.style.aspectRatio = `${source.width} / ${source.height}`;
  // Height is capped through the width, so the stage keeps the video's exact
  // shape - see the note on .stage in styles.css.
  el.stage.style.maxWidth = `calc(62vh * ${source.width / source.height})`;

  el.preview.hidden = !playable;
  el.still.hidden = true;
  el.stageNote.hidden = playable;

  if (!playable) {
    el.stageNote.textContent = phrase('preview.still');
  }
}

function describeSource(played) {
  el.source.hidden = false;
  el.srcName.textContent = file.name;
  el.srcSize.textContent = formatBytes(file.size);
  el.srcFrame.textContent = phrase('size.plain',
    { width: source.width, height: source.height });
  el.srcLength.textContent = duration ? formatDuration(duration) : phrase('len.unknown');

  if (media) {
    el.srcCodec.textContent = media.video.rotation
      ? phrase('src.codec.turned', {
        codec: media.video.codec,
        entry: media.video.entryType,
        degrees: media.video.rotation,
      })
      : phrase('src.codec', { codec: media.video.codec, entry: media.video.entryType });
    el.srcAudio.textContent = media.audio
      ? phrase(media.audio.channels === 1 ? 'src.audio.one' : 'src.audio.many', {
        entry: media.audio.entryType,
        n: media.audio.channels,
        rate: Math.round(media.audio.sampleRate),
      })
      : phrase('src.audio.none');
  } else {
    el.srcCodec.textContent = phrase(played.ok ? 'src.byplayer' : 'src.unknown');
    el.srcAudio.textContent = phrase('src.audio.whatever');
  }

  el.pathNote.hidden = canCropExactly;
  if (!canCropExactly) {
    el.pathNote.textContent = phrase('path.record', {
      reason: why(fallbackReason, 'read.layout'),
    });
  }
}

function releaseFile() {
  loadId += 1;
  stillRequest?.controller.abort();
  stillRequest = null;
  loading = false;
  ready = false;
  playing = false;
  playable = false;
  el.preview.pause();
  el.play.dataset.icon = 'play';
  el.play.setAttribute('aria-label', phrase('play.play'));
  position = 0;
  wantedTime = -1;
  shownTime = -1;
  source = { width: 0, height: 0 };
  duration = 0;
  fps = 30;
  canCropExactly = false;
  canRecord = false;
  fallbackReason = null;
  el.source.hidden = true;
  el.pathNote.hidden = true;
  el.transport.hidden = true;
  el.preview.hidden = true;
  el.still.hidden = true;
  el.stageBusy.hidden = true;
  el.stageNote.hidden = true;
  if (objectUrl) {
    el.preview.removeAttribute('src');
    el.preview.load();
    URL.revokeObjectURL(objectUrl);
    objectUrl = null;
  }
  media = null;
  file = null;
  setSourceControls(false);
  clearResult();
}

function resetView() {
  releaseFile();
  picker.done();
  picker.waiting();
}

function setSourceControls(enabled) {
  el.cropCard.inert = !enabled;
  el.exportCard.inert = !enabled;
  el.exportBtn.disabled = !enabled;
  cropper.setEnabled(enabled);
  setTransportEnabled(enabled);
}

function clearResult() {
  el.result.hidden = true;
  el.resultVideo.pause();
  el.resultVideo.removeAttribute('src');
  el.resultVideo.load();
  el.download.removeAttribute('href');
  if (lastResultUrl) URL.revokeObjectURL(lastResultUrl);
  lastResultUrl = null;
}

/* ------------------------------------------------- moving through the clip */

/*
 * The stage shows one moment of the clip, and this row is how that moment is
 * chosen. It replaces the player's own controls, which used to sit inside the
 * picture, over the bottom edge of the very rectangle being dragged.
 *
 * Both preview paths answer the same three calls. Where the browser plays the
 * file, moving is a seek; where it does not, it is another frame decoded by
 * WebCodecs, which is slower and so collapses repeated requests rather than
 * queueing them.
 */

/** The button's resting title, kept so an unplayable file can borrow it back. */
const playTitle = el.play.title;

function setUpTransport() {
  el.transport.hidden = false;
  el.scrub.min = '0';
  // Counted in milliseconds and stepped by one frame, so the arrow keys on the
  // slider move through the clip exactly as the buttons beside it do. A clip
  // whose frame rate wanders gets the average, which is close enough for
  // lining a box up and is not what the encoder is told.
  el.scrub.max = String(Math.max(1, Math.round(duration * 1000)));
  el.scrub.step = String(Math.max(1, Math.round(1000 / (fps || 30))));
  el.scrub.value = '0';
  el.scrub.disabled = !duration;
  el.mute.disabled = !playable;
  el.play.disabled = !playable;
  el.play.title = playable ? playTitle : phrase('play.cannot');
  el.atLength.textContent = duration ? `/ ${clockTime(duration)}` : '';
}

/** Show the clip at `seconds`, wherever the picture is coming from. */
function goTo(seconds) {
  if (!ready || loading) return;
  position = Math.max(0, Math.min(seconds, duration || seconds));
  el.scrub.value = String(Math.round(position * 1000));
  el.atTime.textContent = clockTime(position);
  if (playable) el.preview.currentTime = position;
  else drawStill(position);
}

/** One frame on or back, at the clip's average rate. */
function step(frames) {
  if (!ready || loading || exporting) return;
  pause();
  goTo(position + frames / (fps || 30));
}

function play() {
  if (!ready || loading || exporting || !playable || playing) return;
  playing = true;
  el.play.dataset.icon = 'pause';
  el.play.setAttribute('aria-label', phrase('play.pause'));
  const mine = loadId;
  el.preview.play().catch(() => { if (mine === loadId) pause(); });
  follow(mine);
}

function pause() {
  if (!playing) return;
  playing = false;
  el.play.dataset.icon = 'play';
  el.play.setAttribute('aria-label', phrase('play.play'));
  el.preview.pause();
  // Snap to where it actually stopped, so the numbers agree with the picture.
  goTo(el.preview.currentTime);
}

/** Keep the slider and the clock in step while it plays. */
function follow(mine) {
  if (!playing || mine !== loadId) return;
  position = el.preview.currentTime;
  el.scrub.value = String(Math.round(position * 1000));
  el.atTime.textContent = clockTime(position);
  requestAnimationFrame(() => follow(mine));
}

/**
 * Draw the frame at `seconds` onto the stage canvas.
 *
 * Requests collapse rather than queue: dragging the slider asks for a hundred
 * frames and the only one worth having is the last. Decoding starts at the
 * keyframe before the moment asked for, so how long it takes depends on the
 * file rather than on how far the slider moved - hence the note over the
 * picture once it has been more than a moment.
 */
async function drawStill(seconds) {
  if (!ready || loading || playable || !media || !file) return;
  wantedTime = seconds;
  if (stillRequest?.loadId === loadId) return;

  const request = { loadId, controller: new AbortController() };
  const ownerFile = file;
  const ownerMedia = media;
  stillRequest = request;
  const current = () => stillRequest === request && request.loadId === loadId;
  try {
    while (current() && ready && wantedTime !== shownTime) {
      const target = wantedTime;
      const slow = setTimeout(() => {
        if (current()) el.stageBusy.hidden = false;
      }, 120);
      try {
        const canvas = await grabFrame({
          file: ownerFile, media: ownerMedia, atSeconds: target,
          signal: request.controller.signal,
        });
        if (!current() || wantedTime !== target) continue;
        el.still.width = canvas.width;
        el.still.height = canvas.height;
        el.still.getContext('2d').drawImage(canvas, 0, 0);
        el.still.hidden = false;
        shownTime = target;
      } finally {
        clearTimeout(slow);
        if (current()) el.stageBusy.hidden = true;
      }
    }
  } catch (error) {
    if (!current() || request.controller.signal.aborted) return;
    el.still.hidden = true;
    el.stageNote.textContent = phrase('preview.none',
      { why: phrase(error.message, fill(error.values)) });
  } finally {
    // Another source can have its own decoder while this one closes. Its
    // request and busy indicator belong to it, including during cancellation.
    if (current()) {
      stillRequest = null;
      el.stageBusy.hidden = true;
    }
  }
}

el.play.addEventListener('click', () => (playing ? pause() : play()));
wireMuteButton({ button: el.mute, video: el.preview });
el.stepBack.addEventListener('click', () => step(-1));
el.stepOn.addEventListener('click', () => step(1));

el.scrub.addEventListener('input', () => {
  pause();
  goTo(Number(el.scrub.value) / 1000);
});

// A player stops for reasons of its own as well as ours: the clip ends, the
// browser stops video in a background tab to save power, a headset button gets
// pressed. Following the element rather than only our own button is what keeps
// the label, the slider and the clock honest when that happens. pause() clears
// `playing` before it touches the element, so this cannot loop.
el.preview.addEventListener('pause', () => { if (el.preview.paused) pause(); });
el.preview.addEventListener('ended', () => { if (el.preview.ended) pause(); });

/* --------------------------------------------------------------- the crop */

/** The aspect currently locked, as width/height, or null for free. */
let aspect = null;

/** The box before the field being typed in was touched. */
let settled = null;

/** The field being typed in, while a keystroke is moving the box. */
let typing = null;

function onCropChanged(rect) {
  if (!ready || loading || exporting) return;
  if (!typing) settled = { ...rect };
  for (const [field, value] of [
    [el.cropX, rect.x], [el.cropY, rect.y], [el.cropW, rect.width], [el.cropH, rect.height],
  ]) {
    // Rewriting the field somebody is in the middle of would turn the 6 that
    // begins 600 into the smallest crop there is.
    if (field !== typing) field.value = String(value);
  }
  el.cropX.max = String(Math.max(0, source.width - rect.width));
  el.cropY.max = String(Math.max(0, source.height - rect.height));
  el.cropW.max = String(source.width);
  el.cropH.max = String(source.height);
  updateSummary();
}

function setAspect(value, button) {
  if (!ready || loading || exporting) return;
  for (const other of el.aspectRow.querySelectorAll('[data-aspect]')) {
    other.classList.toggle('active', other === button);
  }

  if (value === 'free') aspect = null;
  else if (value === 'source') aspect = source.width / source.height;
  else {
    const [w, h] = value.split(':').map(Number);
    aspect = w / h;
  }

  cropper.setAspect(aspect);
}

el.aspectRow.addEventListener('click', (event) => {
  const button = event.target.closest('[data-aspect]');
  if (button) setAspect(button.dataset.aspect, button);
});

el.swapAspect.addEventListener('click', () => {
  if (!ready || loading || exporting || !aspect) return;
  aspect = 1 / aspect;
  cropper.setAspect(aspect);
});

el.cropMax.addEventListener('click', () => {
  if (ready && !loading && !exporting) cropper.maximize();
});
el.cropCentre.addEventListener('click', () => {
  if (ready && !loading && !exporting) cropper.centre();
});
el.cropReset.addEventListener('click', () => {
  if (!ready || loading || exporting) return;
  setAspect('free', el.aspectRow.querySelector('[data-aspect="free"]'));
  cropper.reset();
});

/**
 * Put a typed number on the box, at each keystroke and again when it is done.
 *
 * It used to wait until the field was left. The summary above the Crop button
 * then changed height at the very moment the button was pressed, the button
 * moved out from under the pointer between the press and the release, and the
 * browser counted that as no click at all: the first press after typing a size
 * did nothing. Keeping up with the typing means there is nothing left to move.
 *
 * Each keystroke starts again from the box as it was before the typing, so a
 * number that passes through 1920 on its way to 192 does not leave the box
 * pushed against the edge.
 */
function applyTyped(input, finished) {
  if (!ready || loading || exporting || !settled) return;
  if (!finished && !(input.value !== '' && Number.isFinite(input.valueAsNumber))) return;
  const typed = Number(input.value) || 0;
  // A typed box is taken literally, so any locked shape is let go rather than
  // quietly overruling what was typed - and the buttons say so, instead of
  // going on claiming a lock the box no longer keeps.
  // Letting go reports the box again, which must not put the old number back
  // over the one just typed.
  typing = input;
  if (aspect && (input === el.cropW || input === el.cropH)) {
    setAspect('free', el.aspectRow.querySelector('[data-aspect="free"]'));
  }
  const rect = { ...settled };
  if (input === el.cropX) rect.x = typed;
  if (input === el.cropY) rect.y = typed;
  if (input === el.cropW) rect.width = typed || 16;
  if (input === el.cropH) rect.height = typed || 16;
  typing = finished ? null : input;
  cropper.setRect(rect);
  typing = null;
}

for (const input of [el.cropX, el.cropY, el.cropW, el.cropH]) {
  input.addEventListener('input', () => applyTyped(input, false));
  input.addEventListener('change', () => applyTyped(input, true));
}

/* ------------------------------------------------------------- the output */

function usingExact() {
  return el.format.value === 'mp4' && canCropExactly;
}

function updateFormatOptions() {
  const mp4 = el.format.querySelector('option[value="mp4"]');
  const webm = el.format.querySelector('option[value="webm"]');

  mp4.disabled = !canCropExactly;
  webm.disabled = !canRecord;
  // Chosen afresh for every file rather than carried over from the last one: a
  // clip that had to be recorded because it was a WebM should not leave the
  // next MP4 being recorded too.
  el.format.value = canCropExactly ? 'mp4' : 'webm';

  updateFormatNote();
}

function updateFormatNote() {
  if (!ready || loading || exporting) return;
  el.formatNote.textContent = phrase(usingExact() ? 'note.exact' : 'note.record');
  el.audioNote.textContent = phrase(usingExact() ? 'note.audio.exact'
    : 'note.audio.record');

  updateSummary();
}

el.format.addEventListener('change', updateFormatNote);
el.quality.addEventListener('change', updateSummary);
el.keepAudio.addEventListener('change', updateSummary);

function updateSummary() {
  const rect = cropper.rect;
  if (!ready || loading || exporting || !source.width) return;

  el.sumSize.textContent = phrase('size.from', {
    width: rect.width,
    height: rect.height,
    fromWidth: source.width,
    fromHeight: source.height,
  });

  const kept = (rect.width * rect.height) / (source.width * source.height);
  el.sumKept.textContent = kept >= 0.999
    ? phrase('kept.whole')
    : phrase('kept.part', { percent: Math.round(kept * 100) });

  el.sumLength.textContent = duration ? formatDuration(duration) : phrase('len.unknown');
  // Three whole sentences rather than one with the container in a blank:
  // where the name of the format falls in the line is the language's call.
  el.sumPath.textContent = phrase(usingExact() ? 'out.exact'
    : (el.format.value === 'webm' ? 'out.record.webm' : 'out.record.mp4'));
}

/* ------------------------------------------------------------------ export */

function setProgress({ phase, done, total, realtime }) {
  const fraction = total > 0 ? Math.min(1, done / total) : 0;
  el.progressBar.style.width = `${(fraction * 100).toFixed(1)}%`;

  if (phase === 'preparing') {
    el.progressLabel.textContent = phrase('step.preparing');
  } else if (phase === 'finishing') {
    el.progressLabel.textContent = phrase('step.finishing');
  } else if (realtime) {
    el.progressLabel.textContent = phrase('step.realtime', {
      done: formatDuration(done),
      total: formatDuration(total),
      percent: Math.round(fraction * 100),
    });
  } else {
    el.progressLabel.textContent = phrase('step.frame', {
      done: done.toLocaleString(),
      total: total.toLocaleString(),
      percent: Math.round(fraction * 100),
    });
  }
}

function outputFilename(extension) {
  const base = (file?.name ?? 'video').replace(/\.[^.]+$/, '');
  return `${base}-cropped.${extension}`;
}

/** A moment in the clip, written the way a person reads it. */
function clockTime(seconds) {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

async function runExport() {
  if (exporting || loading || !ready || !file || (!canCropExactly && !canRecord)) return;

  const crop = cropper.rect;
  if (crop.width < 16 || crop.height < 16) {
    showError(phrase('crop.toosmall'));
    return;
  }

  clearError();
  exporting = true;
  abortController = new AbortController();

  el.exportBtn.disabled = true;
  el.cancelBtn.hidden = false;
  el.progress.hidden = false;
  el.result.hidden = true;
  cropper.setEnabled(false);
  el.cropCard.inert = true;
  pause();
  setTransportEnabled(false);
  setProgress({ phase: 'preparing', done: 0, total: 1 });

  const quality = el.quality.value;
  const keepAudio = el.keepAudio.checked;

  try {
    const result = usingExact()
      ? await cropExact({
        file, media, crop, quality, keepAudio,
        onProgress: setProgress, signal: abortController.signal,
      })
      : await cropByRecording({
        src: objectUrl, crop, quality, keepAudio, fps,
        onProgress: setProgress, signal: abortController.signal,
      });

    // The recorder hands back keys; the separator between two sentences is a
    // phrase too, because not every language puts a space after a full stop.
    if (result.warnings?.length) {
      showError(result.warnings.map((key) => phrase(key))
        .reduce((a, b) => phrase('join.sentences', { a, b })));
    }

    if (lastResultUrl) URL.revokeObjectURL(lastResultUrl);
    lastResultUrl = URL.createObjectURL(result.blob);

    el.resultVideo.src = lastResultUrl;
    el.download.href = lastResultUrl;
    el.download.download = outputFilename(result.extension);
    el.download.onclick = () => globalThis.aboxToolComplete?.();
    el.resultInfo.textContent = [
      result.extension.toUpperCase(),
      phrase('size.plain', { width: crop.width, height: crop.height }),
      formatBytes(result.blob.size),
      result.codec,
    ].reduce((a, b) => phrase('join.dot', { a, b }));
    el.result.hidden = false;
    el.progress.hidden = true;
    el.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    el.progress.hidden = true;
    if (error?.name !== 'AbortError') {
      showError(error?.message
        ? phrase(error.message, fill(error.values)) : phrase('export.failed'));
      console.error(error);
    }
  } finally {
    exporting = false;
    abortController = null;
    el.cancelBtn.hidden = true;
    const enabled = ready && !loading;
    el.exportBtn.disabled = !enabled;
    el.cropCard.inert = !enabled;
    cropper.setEnabled(enabled);
    setTransportEnabled(enabled);
    onCropChanged(cropper.rect);
  }
}

/** The transport is left alone while a crop runs, along with the box itself. */
function setTransportEnabled(enabled) {
  for (const control of [el.play, el.stepBack, el.stepOn, el.scrub]) {
    control.disabled = !enabled;
  }
  if (enabled) {
    el.play.disabled = !playable;
    el.scrub.disabled = !duration;
  }
}

el.exportBtn.addEventListener('click', runExport);
el.cancelBtn.addEventListener('click', () => abortController?.abort());

window.addEventListener('beforeunload', (event) => {
  if (!exporting) return;
  event.preventDefault();
  event.returnValue = ''; // still required by some browsers to trigger the prompt
});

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

if (!hasWebCodecs() && !hasMediaRecorder()) {
  showError(phrase('nocodec.page'));
}

setSourceControls(false);
picker.waiting();

// Reached only if every step above ran without throwing.
document.getElementById('boot-warning')?.remove();

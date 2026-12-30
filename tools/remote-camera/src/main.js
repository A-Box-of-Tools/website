import { phrase, ltr } from './shared/phrases.js';
import { makeQr } from './shared/qr.js';
import { watchDiscovery } from './shared/peer-discovery.js';
import { rendezvousEndpoint } from './shared/peer-endpoint.js';
import { observeForeground } from './shared/foreground-recovery.js';
import { createDiagnostics } from './shared/connection-diagnostics.js';
import { CameraCapture } from './capture.js';
import { CameraSession } from './session.js';
import { alertCapabilities, COOLDOWN_MS, ViewerAlerts } from './alerts.js';
import { pictureWatch } from './picture.js';
import { TOOL, makeCode, normalize, parseCode, viewerLink } from './protocol.js';
import { readTransport } from './shared/peer-transport.js';
import { bindTransportControl } from './shared/peer-transport-ui.js';
import { createDiscoveryGroupControl, appendConnectionIcons } from './shared/peer-discovery-ui.js';
import { AdmissionGrants } from './shared/peer-admission.js';
import { createChime } from './shared/chime.js';
import { createAdmissionControl, createJoinPhrase } from './shared/peer-admission-ui.js';
import { createRequestSignal } from './shared/peer-request-signal.js';

const $ = (id) => document.getElementById(id);
let invalidInvitationTransport = false;
const transportControl = bindTransportControl({ onChange: () => { invalidInvitationTransport = false; renderInvitationType(); } });
// A code that arrives with its route - an invitation link, or a camera picked
// from Available connections - holds the switch on that route until the code
// is edited. The switch sits in the camera card, so without the hold it could
// contradict what Connect is about to use, and Connect would quietly undo it.
function selectTransport(value, held = true) {
  transportControl.hold(null);
  invalidInvitationTransport = !transportControl.set(value);
  if (held && !invalidInvitationTransport) transportControl.hold(transportControl.value(), phrase('transport.note.invitation'));
  renderInvitationType();
  if (invalidInvitationTransport) showStatus('transport.invalid', 'viewer');
}
function releaseTransport() {
  transportControl.hold(null);
  invalidInvitationTransport = false;
  renderInvitationType();
}
function renderInvitationType() {
  const indicator = $('viewer-connection-type');
  indicator.replaceChildren();
  if (!invalidInvitationTransport) appendConnectionIcons(indicator, { transport: transportControl.value(), locked: false, approval: 'optional' });
}
const diagnostics = createDiagnostics({
  version: new URL(import.meta.url).searchParams.get('v'),
  userAgent: navigator.userAgent,
});
let mode = 'camera';
let activeRole = null;
let epoch = 0;
let wake = null;
let wakePending = false;
let detailsTimer = null;
let discovery = null;
let discoveryState = 'connecting';
let foundCameras = [];
let hostCode = null;
let devicesRevision = 0;
let viewerAlerts = null;
let alertsRevision = 0;
let alertsTimer = null;
let alertsAttempts = 0;
let alertCount = 0;
let alertMarkTimer = null;
let viewerStatusKey = null;
let pictureStalled = false;
const picture = pictureWatch();
// A call from across the room rather than the QR reader's "yes": lower, so
// that a laptop's speakers and older ears both carry it, and long enough to
// reach somebody who was not waiting for it. It is felt twice for the same
// reason.
const chime = createChime({
  notes: [{ hertz: 880, starts: 0, lasts: 0.16 }, { hertz: 1175, starts: 0.19, lasts: 0.26 }],
  buzz: [120, 80, 120],
});
let viewerAudioTrack = null;
let viewerWantsAudio = true;
let viewerAudioBlocked = false;
let playbackRevision = 0;
let viewerSoundSupported = false;
let cameraIntent = null;
let cameraResumeNeeded = false;
let cameraAudioResumeNeeded = false;
let cameraResuming = false;
let cameraStarting = false;
let resumeOnVisible = false;
let pageSuspended = false;
const groupControl = createDiscoveryGroupControl({ root: document, onChange() {
  discovery?.close();
  discovery = null;
  foundCameras = [];
  discoveryState = 'connecting';
  $('viewer-code').value = '';
  selectTransport('direct', false);
  showStatus('viewer.ready', 'viewer');
  renderDiscovery();
  startDiscovery();
} });
let pendingApprovalRequests = new Map();
// A camera is often left beside what it is watching, with nobody at its page:
// the tab's title and the mark on the list are for whoever comes back to it.
// It is handed no chime. A sound from this device could wake the child it is
// pointed at, and with the microphone on it would go out to the viewers.
const requestSignal = createRequestSignal({ panel: $('camera-approval') });
let approvalDialogPeer = null;
let approvalDialogRevision = 0;
let reportAction = 0;
const watchedTracks = new WeakSet();
const capture = new CameraCapture({ getUserMedia: (constraints) => {
  // Exclusive-camera retries can outlive the gesture that opened them.
  if (document.hidden || pageSuspended) throw new DOMException('', 'AbortError');
  return navigator.mediaDevices.getUserMedia(constraints);
} });

const warning = (key) => /failed|invalid|unsupported|denied|missing|busy|not-found|taken|stalled/.test(key);
function showStatus(key, role = mode) {
  const element = $(role === 'camera' ? 'camera-status' : 'viewer-status');
  if (role !== 'camera') viewerStatusKey = key;
  element.textContent = phrase(key);
  element.classList.toggle('warn', warning(key));
}

function idleCamera() {
  closeApprovalDialog();
  pendingApprovalRequests.clear();
  requestSignal.clear();
  cameraResumeNeeded = false;
  cameraAudioResumeNeeded = false;
  cameraResuming = false;
  cameraStarting = false;
  resumeOnVisible = false;
  $('camera-start').disabled = false;
  $('camera-start').hidden = false;
  $('camera-start').textContent = phrase('camera.start');
  $('camera-name').disabled = false;
  $('camera-suggest').disabled = false;
  $('camera-discoverable').disabled = false;
  $('camera-audio').disabled = false;
  $('camera-audio-status').textContent = '';
  $('camera-bandwidth-status').textContent = '';
  $('camera-bandwidth-status').classList.remove('warn');
  $('camera-viewers').hidden = true;
  $('camera-viewer-count').textContent = '';
  $('camera-viewer-list').replaceChildren();
  $('camera-stop').hidden = true;
  $('camera-invite').hidden = true;
  $('camera-approval').hidden = true;
  $('camera-preview-panel').hidden = true;
  $('camera-preview').srcObject = null;
  $('camera-link').value = '';
  $('camera-code').textContent = '';
  $('camera-requests').replaceChildren();
  $('copy-status').textContent = '';
  $('camera-publication-status').textContent = '';
  $('camera-device-field').hidden = true;
  $('camera-device').disabled = true;
  $('camera-device').replaceChildren();
  $('camera-switch-status').textContent = '';
  devicesRevision += 1;
  hostCode = null;
  renderDiscovery();
}

function idleViewer() {
  if (document.fullscreenElement === $('viewer-video-frame')) document.exitFullscreen().catch(() => {});
  resetViewerAlerts();
  picture.reset();
  pictureStalled = false;
  $('viewer-picture-mark').hidden = true;
  $('viewer-connect').disabled = false;
  $('viewer-connect').hidden = false;
  $('viewer-code').disabled = false;
  $('viewer-name').disabled = false;
  $('viewer-stop').hidden = true;
  $('viewer-video-panel').hidden = true;
  $('remote-video').srcObject = null;
  $('remote-video').muted = true;
  viewerAudioTrack = null;
  viewerWantsAudio = true;
  viewerAudioBlocked = false;
  playbackRevision += 1;
  $('viewer-listen').hidden = true;
  $('viewer-listen').setAttribute('aria-pressed', 'false');
  $('viewer-listen').textContent = phrase('viewer.listen');
  $('viewer-listen').dataset.icon = 'volume-x';
  $('viewer-audio-status').textContent = '';
  $('viewer-play').hidden = true;
}

function clearDetails() {
  clearInterval(detailsTimer);
  detailsTimer = null;
  transportControl.route(null);
  $('details-route').textContent = phrase('details.idle');
  $('details-frames').hidden = true;
}

function releaseWake() {
  const lock = wake;
  wake = null;
  lock?.release().catch(() => {});
}

// The camera stays on for hours, so who may watch can change while it is.
const admission = createAdmissionControl({ tool: 'remote-camera', onChange() {
  const requireApproval = admission.mode() !== 'all';
  if (cameraIntent) {
    cameraIntent.requireApproval = requireApproval;
    void admission.open(cameraIntent.code);
  }
  session.setApprovalRequired(requireApproval);
} });
let joining = null;
const joinPhrase = createJoinPhrase({ tool: 'remote-camera', code: () => joining, send: (proof) => session.prove(proof) });

const session = new CameraSession({
  diagnostics,
  visible: () => !document.hidden && !pageSuspended,
  onSignaling() {
    if (session.signalingLost) {
      discovery?.unpublish();
      showStatus(session.signalingRetry ? 'connection.reconnecting' : 'connection.unavailable', session.role);
    } else if (cameraResumeNeeded && session.role === 'camera') showStatus('camera.paused', 'camera');
    if (cameraIntent) renderCameraRecovery();
  },
  onState(key, role) {
    if (!role) return;
    joinPhrase.show({ idle: activeRole === null, asking: activeRole === 'viewer' && key === 'viewer.waiting' });
    const awaitingPairing = session.signalingLost && ['camera.waiting', 'camera.open-waiting', 'camera.streaming', 'connection.starting'].includes(key);
    showStatus(awaitingPairing ? session.signalingRetry ? 'connection.reconnecting' : 'connection.unavailable' : key, role);
    if (session.role === null) {
      const retain = role === 'camera' && cameraIntent !== null
        && ['connection.server-failed', 'connection.ended', 'camera.switch-ended', 'camera.ended', 'camera.paused'].includes(key);
      closeStopDialog();
      closeApprovalDialog();
      requestSignal.clear();
      discovery?.unpublish();
      epoch += 1;
      clearDetails();
      if (role === 'camera') {
        cameraStarting = false;
        capture.stop(); releaseWake();
        $('camera-preview').srcObject = null;
        $('camera-preview-panel').hidden = true;
        if (retain) {
          cameraResumeNeeded = true;
          cameraResuming = false;
          resumeOnVisible = document.hidden || pageSuspended;
          showCameraIdentity(cameraIntent.code);
          renderCameraRecovery();
          showStatus('camera.resume-needed', 'camera');
        } else { cameraIntent?.approvalGrants.clear(); cameraIntent = null; idleCamera(); }
      }
      else idleViewer();
      showActiveRole(retain ? 'camera' : null);
    } else if (role === 'camera' && key === 'camera.paused') {
      cameraResumeNeeded = true;
      renderCameraRecovery();
    }
  },
  onRequests(requests) {
    const fresh = requests.filter((request) => !request.autoAccept && !pendingApprovalRequests.has(request.id));
    pendingApprovalRequests = new Map(requests.map((request) => [request.id, request]));
    // Only the ones somebody has to decide. A viewer held back while the camera
    // is switched, and let in again without a decision, is not waiting on the owner.
    requestSignal.update(requests.filter((request) => !request.autoAccept).map((request) => request.id));
    const focused = document.activeElement?.dataset;
    $('camera-requests').replaceChildren();
    $('camera-approval').hidden = requests.length === 0;
    for (const request of requests) {
      const row = document.createElement('div');
      row.className = 'camera-request';
      const note = document.createElement('p');
      note.textContent = request.note || phrase('camera.unnamed');
      for (const [action, key] of [['approve', 'camera.approve'], ['deny', 'camera.deny']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = phrase(key);
        button.dataset.action = action;
        button.dataset.peer = request.id;
        button.disabled = approvalBlocked();
        if (action === 'deny') button.className = 'ghost';
        button.addEventListener('click', () => {
          decideViewerRequest(action, request.id);
        });
        row.append(button);
      }
      row.prepend(note);
      $('camera-requests').append(row);
      if (focused?.peer === request.id && !$('camera-request-dialog').open) {
        for (const button of row.querySelectorAll('button')) {
          if (button.dataset.action === focused.action) button.focus();
        }
      }
    }
    if (approvalDialogPeer !== null && !pendingApprovalRequests.has(approvalDialogPeer)) closeApprovalDialog({ restoreFocus: true });
    syncApprovalButtons();
    if (fresh.length) showApprovalRequest(fresh[0]);
  },
  onViewers(viewers) {
    $('camera-viewers').hidden = viewers.length === 0;
    $('camera-viewer-count').textContent = phrase('camera.viewer-count', {
      count: ltr(viewers.length.toLocaleString(document.documentElement.lang)),
      limit: ltr(session.maxViewers.toLocaleString(document.documentElement.lang)),
    });
    const focused = document.activeElement?.dataset;
    $('camera-viewer-list').replaceChildren();
    for (const viewer of viewers) {
      const row = document.createElement('div');
      row.className = 'camera-request';
      row.dataset.peer = viewer.id;
      const label = document.createElement('p');
      label.textContent = viewer.note || phrase('camera.unnamed');
      const state = document.createElement('span');
      state.className = 'field-note';
      state.textContent = phrase(viewer.streaming ? 'camera.viewer-watching' : 'camera.viewer-preparing');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ghost danger';
      button.dataset.action = 'disconnect';
      button.dataset.peer = viewer.id;
      button.textContent = phrase('camera.disconnect-viewer');
      button.addEventListener('click', () => {
        session.disconnectViewer(viewer.id);
        $('camera-stop').focus();
      });
      row.append(label, state, button);
      $('camera-viewer-list').append(row);
      if (focused?.action === 'disconnect' && focused.peer === viewer.id) button.focus();
    }
  },
  onBandwidth(key) {
    $('camera-bandwidth-status').textContent = key ? phrase(key) : '';
    $('camera-bandwidth-status').classList.toggle('warn', key === 'camera.bandwidth-unsupported');
  },
  onStream(stream) {
    const previous = $('remote-video').srcObject;
    if (previous !== stream) $('remote-video').srcObject = stream;
    const hasVideo = stream?.getVideoTracks().some((track) => track.readyState === 'live');
    $('viewer-video-panel').hidden = !hasVideo;
    if (stream) {
      updateViewerAudio();
      viewerAlerts?.attach(stream);
      if (hasVideo) { refreshViewerAlerts(); playVideo(); }
    } else resetViewerAlerts();
  },
  onDiscovery(publication) {
    if (!publication) { discovery?.unpublish(); return; }
    const { code, lease } = publication;
    if (hostCode === code && $('camera-discoverable').checked) discovery?.publish(code, lease);
  },
});

function renderDiscovery() {
  const cameras = foundCameras.filter(({ code }) => code !== hostCode);
  $('discovery-status').textContent = phrase(discoveryState === 'ready'
    ? cameras.length ? 'discovery.ready' : 'discovery.empty' : `discovery.${discoveryState}`);
  $('discovery-list').replaceChildren();
  for (const { code, transport } of cameras) {
    const row = document.createElement('li');
    row.className = 'paired-nearby-row';
    const name = document.createElement('code');
    name.textContent = code;
    name.dir = 'ltr';
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.className = 'ghost';
    choose.textContent = phrase('discovery.join');
    choose.setAttribute('aria-label', phrase(transport === 'relay' ? 'discovery.join-relay' : 'discovery.join-direct', { code: ltr(code) }));
    choose.disabled = Boolean(activeRole) || pageSuspended;
    choose.addEventListener('click', () => {
      if (activeRole || pageSuspended || !foundCameras.some(camera => camera.code === code && camera.transport === transport)) return;
      selectTransport(transport ?? 'direct');
      fillViewerCode(code);
      void connectViewer();
    });
    row.append(name);
    appendConnectionIcons(row, { transport: transport ?? 'direct', locked: false, approval: 'optional' });
    row.append(choose);
    $('discovery-list').append(row);
  }
}

function startDiscovery() {
  if (discovery || pageSuspended) return;
  discovery = watchDiscovery(`${rendezvousEndpoint()}/discover?tool=${TOOL}`, {
    list(list) { foundCameras = list; renderDiscovery(); },
    status(state) { discoveryState = state; renderDiscovery(); },
    publication(state) {
      $('camera-publication-status').textContent = state ? phrase(`discovery.${state}`) : '';
    },
  }, { group: groupControl.code() });
}

function stop(key = 'connection.stopped') {
  // Explicit Stop and navigation retire recovery before asynchronous cleanup.
  cameraIntent?.approvalGrants.clear();
  cameraIntent = null;
  admission.close();
  joining = null;
  resumeOnVisible = false;
  closeStopDialog();
  closeApprovalDialog();
  epoch += 1;
  discovery?.unpublish();
  session.stop(key);
  capture.stop();
  releaseWake();
  idleCamera();
  idleViewer();
  clearDetails();
  showStatus('camera.ready', 'camera');
  showStatus('viewer.ready', 'viewer');
  showStatus(key);
  showActiveRole(null);
}

function closeStopDialog() {
  const dialog = $('camera-stop-dialog');
  if (dialog.open) dialog.close('cancel');
}

function approvalBlocked() {
  return Boolean(session.cameraChange) || capture.switching || cameraResumeNeeded || cameraResuming;
}

function syncApprovalButtons() {
  const disabled = approvalBlocked() || !pendingApprovalRequests.has(approvalDialogPeer);
  $('camera-request-approve').disabled = disabled;
  $('camera-request-deny').disabled = disabled;
}

function closeApprovalDialog({ restoreFocus = false } = {}) {
  const dialog = $('camera-request-dialog');
  const revision = ++approvalDialogRevision, peer = approvalDialogPeer;
  approvalDialogPeer = null;
  if (!dialog.open) return;
  dialog.close();
  if (!restoreFocus || peer === null) return;
  queueMicrotask(() => {
    if (revision !== approvalDialogRevision || dialog.open || $('camera-stop-dialog').open
        || activeRole !== 'camera' || document.hidden || pageSuspended) return;
    const buttons = [...$('camera-requests').querySelectorAll('button')];
    const target = buttons.find((button) => button.dataset.peer === peer && button.dataset.action === 'approve' && !button.disabled)
      ?? buttons.find((button) => !button.disabled) ?? $('camera-stop');
    if (!target.hidden) target.focus();
  });
}

function showApprovalRequest(request) {
  const dialog = $('camera-request-dialog');
  if (!admission.popup() || dialog.open || $('camera-stop-dialog').open || session.role !== 'camera'
      || document.hidden || pageSuspended || typeof dialog.showModal !== 'function') return;
  approvalDialogRevision += 1;
  approvalDialogPeer = request.id;
  $('camera-request-note').textContent = request.note || phrase('camera.unnamed');
  syncApprovalButtons();
  try { dialog.showModal(); }
  catch { approvalDialogPeer = null; return; }
  $('camera-request-later').focus();
}

function decideViewerRequest(action, id) {
  if (approvalBlocked() || !pendingApprovalRequests.has(id)) return;
  if (approvalDialogPeer === id) closeApprovalDialog({ restoreFocus: true });
  if (action === 'approve' && !session.approve(id)) showStatus(session.approvalError || 'connection.busy', 'camera');
  else if (action === 'deny') session.deny(id);
}

function stopCamera() {
  stop();
  $('camera-start').focus();
}

function requestCameraStop() {
  closeApprovalDialog();
  if (!session.hasViewers) return stopCamera();
  const dialog = $('camera-stop-dialog');
  dialog.showModal();
}

function showActiveRole(role) {
  activeRole = role;
  transportControl.lock(role !== null);
  groupControl.lock(role !== null);
  $('camera-panel').hidden = role === 'viewer';
  $('viewer-panel').hidden = role === 'camera';
  $('camera-discovery').hidden = role === 'viewer';
  $('discovery-list').hidden = role !== null;
  $('discovery-refresh').hidden = role !== null;
  $('discovery-status').hidden = role !== null;
  joinPhrase.show({ idle: role === null });
  if (role) $('camera-workspace').dataset.active = role;
  else delete $('camera-workspace').dataset.active;
}

function fillViewerCode(code) {
  if (activeRole) stop();
  mode = 'viewer';
  $('viewer-code').value = code;
  showStatus('viewer.ready', 'viewer');
  $('viewer-code').focus();
}

function qr(link) {
  try {
    const symbol = makeQr(link, { level: 'M' });
    const canvas = $('camera-qr');
    const scale = 5;
    canvas.width = canvas.height = (symbol.size + 8) * scale;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#000';
    for (let y = 0; y < symbol.size; y += 1) {
      for (let x = 0; x < symbol.size; x += 1) {
        if (symbol.modules[y * symbol.size + x]) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale);
      }
    }
    canvas.hidden = false;
  } catch {
    $('camera-qr').hidden = true;
    $('copy-status').textContent = phrase('qr.unavailable');
  }
}

async function updateDetails() {
  const current = epoch;
  const result = await session.inspect().catch(() => null);
  if (current !== epoch) return;
  if (!result) {
    transportControl.route('unknown');
    $('details-route').textContent = phrase('details.idle');
    $('details-frames').hidden = true;
    return;
  }
  transportControl.route(result.route);
  $('details-route').textContent = phrase(result.route === 'direct' ? 'details.direct' : result.route === 'relay' ? 'transport.route.relay' : 'transport.route.unknown');
  $('details-frames').hidden = mode !== 'viewer';
  $('details-frames').textContent = phrase('details.frames', { count: ltr(result.frames.toLocaleString(document.documentElement.lang)) });
  if (session.role === 'viewer') watchPicture(result.frames);
}

/** The viewer's line while video plays: receiving, unless the picture has stopped. */
function showReceiving() {
  showStatus(pictureStalled ? 'viewer.stalled' : 'viewer.receiving', 'viewer');
}

/**
 * Say so when the picture stops arriving, and again when it comes back.
 *
 * picture.js has why this has to be worked out rather than heard. The mark is
 * on the video because that is what a viewer in full screen can see. The line
 * above it changes only between its two sentences about the picture: one
 * about a lost introduction service, or playback the browser paused, is
 * saying something else and keeps its place.
 */
function watchPicture(frames) {
  // A hidden page may not be decoding at all, and nobody is reading the line.
  // Taking no reading is what makes the next one late, which starts the wait
  // again.
  if (document.hidden || pageSuspended) return;
  const change = picture.read(frames, performance.now());
  if (!change) return;
  pictureStalled = change === 'stalled';
  $('viewer-picture-mark').hidden = !pictureStalled;
  if (viewerStatusKey === (pictureStalled ? 'viewer.receiving' : 'viewer.stalled')) showReceiving();
}

function watchDetails() {
  clearInterval(detailsTimer);
  detailsTimer = setInterval(updateDetails, 1000);
  updateDetails();
}

function connectionReport() {
  // A requested snapshot stays selectable while live diagnostics continue.
  const text = JSON.stringify({ ...diagnostics.report(), tool: 'remote-camera' }, null, 2);
  if (!$('connection-report-field').hidden) $('connection-report').value = text;
  return text;
}

function selectConnectionReport(text, key) {
  $('connection-details').open = true;
  $('connection-report-field').hidden = false;
  $('connection-report').value = text;
  $('connection-report').focus();
  $('connection-report').select();
  $('connection-report-status').textContent = phrase(key);
}

async function keepAwake(current) {
  if (document.hidden || pageSuspended || wakePending || wake && !wake.released) return;
  wakePending = true;
  try {
    const lock = await navigator.wakeLock?.request('screen');
    if (!lock) return;
    if (current !== epoch || session.role !== 'camera' || document.hidden || pageSuspended) await lock.release();
    else wake = lock;
  } catch {}
  finally { wakePending = false; }
}

function captureError(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'camera.denied';
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'camera.missing';
  if (error?.message?.startsWith('camera.') || error?.message?.startsWith('connection.') || error?.message?.startsWith('transport.')) return error.message;
  return 'camera.busy';
}

function resetViewerAlerts() {
  alertsRevision += 1;
  clearTimeout(alertsTimer);
  alertsTimer = null;
  alertsAttempts = 0;
  viewerSoundSupported = false;
  viewerAlerts?.disconnect();
  viewerAlerts = null;
  clearAlertMark();
  $('viewer-alert-options').hidden = true;
  $('viewer-motion-alert').checked = false;
  $('viewer-sound-alert').checked = false;
  $('viewer-alert-status').textContent = '';
  $('viewer-alert-status').classList.remove('warn');
}

function updateViewerAudio() {
  const video = $('remote-video');
  const track = video.srcObject?.getAudioTracks().find((item) => item.readyState === 'live');
  if (track && track !== viewerAudioTrack) {
    track.addEventListener('ended', () => {
      if (video.srcObject?.getAudioTracks().includes(track)) updateViewerAudio();
    });
  }
  viewerAudioTrack = track ?? null;
  $('viewer-listen').hidden = !track;
  video.muted = !track || !viewerWantsAudio || viewerAudioBlocked;
  const listening = Boolean(track) && !video.muted;
  $('viewer-listen').setAttribute('aria-pressed', String(listening));
  $('viewer-listen').textContent = phrase(listening ? 'viewer.mute' : 'viewer.listen');
  $('viewer-listen').dataset.icon = listening ? 'volume-2' : 'volume-x';
  $('viewer-audio-status').textContent = phrase(track ? listening ? 'viewer.audio-listening' : viewerAudioBlocked ? 'viewer.audio-blocked' : 'viewer.audio-available' : 'viewer.audio-none');
  $('viewer-audio-status').classList.toggle('warn', Boolean(track) && viewerAudioBlocked);
  $('viewer-sound-alert').disabled = !viewerSoundSupported || (!track && !$('viewer-sound-alert').checked);
}

async function listenToAudio() {
  const video = $('remote-video');
  if (!viewerAudioTrack || activeRole !== 'viewer') return;
  viewerWantsAudio = video.muted;
  viewerAudioBlocked = false;
  playbackRevision += 1;
  updateViewerAudio();
  if (viewerWantsAudio) await playVideo();
}

async function refreshViewerAlerts() {
  const stream = $('remote-video').srcObject;
  if (!stream?.getVideoTracks().some((track) => track.readyState === 'live') || activeRole !== 'viewer') return;
  if (viewerAlerts) return;
  const current = epoch, revision = ++alertsRevision;
  const capabilities = await alertCapabilities().catch(() => ({ supported: false }));
  if (current !== epoch || revision !== alertsRevision || $('remote-video').srcObject !== stream) return;
  if (!capabilities.supported) {
    // A fresh visit may not have activated its tool worker when media arrives.
    // Retry briefly without leaving serviceWorker.ready pending indefinitely.
    if (globalThis.Notification?.requestPermission && ++alertsAttempts < 4) {
      clearTimeout(alertsTimer);
      alertsTimer = setTimeout(refreshViewerAlerts, 1000);
    }
    return;
  }
  const monitor = new ViewerAlerts({
    video: $('remote-video'), registration: capabilities.registration,
    title: phrase('alerts.title'), motionBody: phrase('alerts.motion-body'), soundBody: phrase('alerts.sound-body'),
    onStatus(key) {
      if (current !== epoch || viewerAlerts !== monitor) return;
      if (key === 'alerts.motion' || key === 'alerts.sound') { markAlert(key); return; }
      $('viewer-alert-status').textContent = phrase(key);
      $('viewer-alert-status').classList.toggle('warn', key === 'alerts.denied' || key === 'alerts.failed');
      if (key === 'alerts.denied' || key === 'alerts.failed') {
        $('viewer-motion-alert').checked = false;
        $('viewer-sound-alert').checked = false;
      }
      // Off, refused or broken: nothing is watching, so nothing on the
      // picture goes on looking as if something were.
      if (key === 'alerts.off' || key === 'alerts.denied' || key === 'alerts.failed') clearAlertMark();
    },
  });
  viewerAlerts = monitor;
  viewerSoundSupported = capabilities.sound;
  monitor.attach(stream);
  $('viewer-sound-option').hidden = !capabilities.sound;
  $('viewer-motion-alert').disabled = !capabilities.motion;
  $('viewer-sound-alert').disabled = !viewerAudioTrack || !capabilities.sound;
  $('viewer-alert-options').hidden = false;
  $('viewer-alert-status').textContent = phrase('alerts.off');
}

/**
 * One alert, said where somebody is looking and where somebody is listening.
 *
 * It used to be one sentence in small grey type under the checkboxes, the
 * same sentence every time, so a second alert changed nothing anybody could
 * see and the line could not tell a minute ago from an hour ago. It also said
 * a notification had been sent, which the page cannot know: the browser only
 * accepts the request, and a system on Do Not Disturb shows nothing.
 *
 * So the line carries the time and a count, which also makes it a different
 * sentence each time for a screen reader to speak. The video carries the same
 * thing as a mark, because the video is what is being watched and the frame
 * is the element that goes full screen. And the page sounds, if it may: a
 * viewer who enabled alerts has usually stopped looking.
 *
 * The mark is lit for as long as the gap alerts.js keeps between two alerts,
 * so that activity that goes on stays lit and nothing flickers. After that it
 * stays as a small note of when the last one was.
 */
function markAlert(key) {
  const lang = document.documentElement.lang;
  const time = ltr(new Intl.DateTimeFormat(lang, { timeStyle: 'medium' }).format(new Date()));
  alertCount += 1;
  const line = $('viewer-alert-status'), mark = $('viewer-alert-mark'), frame = $('viewer-video-frame');
  line.textContent = phrase(key, { time, count: ltr(alertCount.toLocaleString(lang)) });
  line.classList.remove('warn');
  mark.textContent = phrase(key === 'alerts.motion' ? 'alerts.mark-motion' : 'alerts.mark-sound', { time });
  mark.hidden = false;
  mark.classList.add('fresh');
  // Taken off and put back with a layout between, or an alert that lands on a
  // frame that is still lit would not draw its outline arriving again.
  frame.classList.remove('alerting');
  void frame.offsetWidth;
  frame.classList.add('alerting');
  clearTimeout(alertMarkTimer);
  alertMarkTimer = setTimeout(settleAlertMark, COOLDOWN_MS);
  if ($('viewer-alert-chime').checked) chime.play();
}

function settleAlertMark() {
  clearTimeout(alertMarkTimer);
  alertMarkTimer = null;
  $('viewer-alert-mark').classList.remove('fresh');
  $('viewer-video-frame').classList.remove('alerting');
}

function clearAlertMark() {
  settleAlertMark();
  $('viewer-alert-mark').hidden = true;
  $('viewer-alert-mark').textContent = '';
  alertCount = 0;
  chime.release();
}

const chimeWanted = () => activeRole === 'viewer' && Boolean(viewerAlerts) && $('viewer-alert-chime').checked
  && ($('viewer-motion-alert').checked || $('viewer-sound-alert').checked);

function armChime() {
  if (chimeWanted()) chime.arm();
  else chime.release();
}

function changeViewerAlerts() {
  if (!viewerAlerts || activeRole !== 'viewer') return;
  const options = { motion: $('viewer-motion-alert').checked, sound: $('viewer-sound-alert').checked };
  // Here, inside the tap that ticked the box, or the first alert is silent:
  // shared/js/chime.js has why a sound has to be asked for this early.
  armChime();
  updateViewerAudio();
  if (!options.motion && !options.sound) viewerAlerts.disable();
  else viewerAlerts.enable(options).catch(() => {});
}

function showCameraStream(stream, current) {
  $('camera-preview').srcObject = stream;
  $('camera-preview-panel').hidden = false;
  $('camera-preview').play().catch(() => {});
  const audio = cameraAudioTrack(stream);
  if (cameraIntent?.audio && (!audio || audio.muted)) cameraAudioResumeNeeded = true;
  if (cameraAudioResumeNeeded && audio) audio.enabled = false;
  updateCameraAudio();
  for (const track of stream.getTracks()) {
    if (track.kind === 'video' && cameraIntent) cameraIntent.deviceId = track.getSettings?.().deviceId || cameraIntent.deviceId;
    if (watchedTracks.has(track)) continue;
    watchedTracks.add(track);
    // The microphone can belong to several successive camera streams. One
    // observer follows its current capture instead of retaining old streams.
    const valid = () => cameraIntent && capture.stream?.getTracks().includes(track);
    const interrupted = () => {
      if (!valid()) return;
      if (track.kind === 'audio') {
        track.enabled = false;
        cameraAudioResumeNeeded = true;
        resumeOnVisible ||= document.hidden || pageSuspended;
        updateCameraAudio();
        renderCameraRecovery();
      } else if (!capture.switching) pauseCameraCapture();
    };
    track.addEventListener('ended', interrupted);
    track.addEventListener('mute', interrupted);
    track.addEventListener('unmute', () => {
      if (!valid() || track.readyState !== 'live') return;
      if (track.kind === 'audio') updateCameraAudio();
      else {
        cameraResumeNeeded = false;
        session.state(session.hostState());
        if (!document.hidden) keepAwake(epoch);
      }
      renderCameraRecovery();
    });
  }
}

function cameraAudioTrack(stream = capture.stream) {
  return stream?.getAudioTracks().find((track) => track.readyState === 'live');
}

function updateCameraAudio() {
  const audio = cameraAudioTrack();
  $('camera-audio-status').textContent = !cameraIntent?.audio ? ''
    : phrase(cameraAudioResumeNeeded || !audio || audio.muted || !audio.enabled ? 'camera.audio-paused' : 'camera.audio-on');
}

function showCameraIdentity(code) {
  hostCode = code;
  const link = viewerLink(location.href, code, cameraIntent?.transport ?? session.transport);
  $('camera-link').value = link;
  $('camera-code').textContent = code;
  $('camera-invite').hidden = false;
  qr(link);
  renderDiscovery();
}

function renderCameraRecovery() {
  syncApprovalButtons();
  if (!cameraIntent) return;
  updateCameraAudio();
  const pairing = session.role === 'camera' && session.signalingLost;
  $('camera-start').hidden = !cameraResumeNeeded && !cameraAudioResumeNeeded && !cameraResuming && !pairing;
  $('camera-start').disabled = cameraResuming || Boolean(session.signalingRetry) || document.hidden || pageSuspended;
  $('camera-start').textContent = phrase(cameraResuming ? 'camera.resuming' : cameraResumeNeeded ? 'camera.resume'
    : cameraAudioResumeNeeded ? 'camera.resume-audio' : session.signalingRetry ? 'connection.reconnecting' : 'connection.resume');
  $('camera-stop').hidden = false;
  $('camera-name').value = cameraIntent.code;
  $('camera-name').disabled = true;
  $('camera-suggest').disabled = true;
  $('camera-discoverable').disabled = true;
  $('camera-audio').disabled = true;
  $('camera-device').disabled = cameraResuming || cameraResumeNeeded || capture.switching;
  session.requests();
}

function pauseCameraCapture() {
  if (!cameraIntent) return;
  cameraResumeNeeded = true;
  resumeOnVisible = document.hidden || pageSuspended;
  releaseWake();
  if (!capture.stream?.getVideoTracks().some((track) => track.readyState === 'live')) {
    $('camera-preview').srcObject = null;
    $('camera-preview-panel').hidden = true;
  }
  renderCameraRecovery();
  showStatus('camera.paused', 'camera');
}

function suspendCameraResources() {
  if (!cameraIntent) return;
  cameraAudioResumeNeeded = cameraIntent.audio;
  closeStopDialog();
  closeApprovalDialog();
  epoch += 1;
  discovery?.unpublish();
  session.stop('camera.paused');
  capture.stop();
  releaseWake();
  $('camera-preview').srcObject = null;
  $('camera-preview-panel').hidden = true;
  cameraStarting = false;
  cameraResuming = false;
  cameraResumeNeeded = true;
  resumeOnVisible = true;
  showCameraIdentity(cameraIntent.code);
  renderCameraRecovery();
  showStatus('camera.paused', 'camera');
}

async function resumeCamera({ manual = true } = {}) {
  if (!cameraIntent || cameraStarting || cameraResuming || capture.switching || document.hidden || pageSuspended) return;
  const previousAudio = cameraAudioTrack();
  const healthyVideo = capture.stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted);
  const resumeAudio = manual && !cameraResumeNeeded && cameraAudioResumeNeeded;
  if (!cameraResumeNeeded && session.role === 'camera' && healthyVideo
      && (!cameraIntent.audio || previousAudio)) {
    if (resumeAudio && previousAudio && !previousAudio.muted) {
      previousAudio.enabled = true;
      cameraAudioResumeNeeded = false;
      updateCameraAudio();
    }
    renderCameraRecovery();
    await session.restoreSignaling({ manual });
    return;
  }
  const identity = cameraIntent, current = ++epoch;
  cameraResuming = true;
  cameraResumeNeeded = false;
  resumeOnVisible = false;
  renderCameraRecovery();
  showStatus('camera.resuming', 'camera');
  let change = null;
  try {
    let stream;
    const constraints = { video: identity.deviceId ? { deviceId: { exact: identity.deviceId } } : true, audio: identity.audio };
    const prepareAudio = (candidate) => {
      const audio = cameraAudioTrack(candidate);
      if (audio && (audio !== previousAudio || audio.muted || cameraAudioResumeNeeded)) {
        audio.enabled = false;
        cameraAudioResumeNeeded = true;
      }
    };
    if (session.role === 'camera') {
      change = session.prepareCameraChange({ preserveOnFailure: true });
      if (capture.stream) stream = await capture.switchDevice(identity.deviceId || '', async (candidate) => {
        if (current !== epoch || cameraIntent !== identity || document.hidden || pageSuspended) return false;
        prepareAudio(candidate);
        return change.commit(candidate);
      }, { audio: identity.audio });
      else {
        stream = await capture.start(constraints);
        if (current !== epoch || cameraIntent !== identity || stream === null) return;
        if (document.hidden || pageSuspended) { suspendCameraResources(); return; }
        prepareAudio(stream);
        if (!await change.commit(stream)) { capture.stop(); return; }
      }
    } else {
      stream = await capture.start(constraints);
      if (current !== epoch || cameraIntent !== identity || stream === null) return;
      if (document.hidden || pageSuspended) { suspendCameraResources(); return; }
      prepareAudio(stream);
      await session.startHost(stream, identity.code, identity);
    }
    if (current !== epoch || cameraIntent !== identity) return;
    if (stream === null) {
      cameraResumeNeeded = !capture.stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted);
      if (cameraResumeNeeded) showStatus('camera.resume-needed', 'camera');
      updateCameraAudio();
      return;
    }
    if (document.hidden || pageSuspended) {
      suspendCameraResources();
      return;
    }
    const audio = cameraAudioTrack(stream);
    if (resumeAudio && audio && !audio.muted) {
      audio.enabled = true;
      cameraAudioResumeNeeded = false;
    }
    showCameraStream(stream, current);
    showCameraIdentity(identity.code);
    cameraResumeNeeded = stream.getVideoTracks().some((track) => track.muted || track.readyState !== 'live');
    if (cameraResumeNeeded) showStatus('camera.paused', 'camera');
    else session.state(session.hostState());
    watchDetails();
    keepAwake(current);
    await refreshCameras();
  } catch {
    if (current !== epoch || cameraIntent !== identity) return;
    const restored = capture.stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted);
    cameraResumeNeeded = !restored;
    if (restored && session.role === 'camera') {
      session.state(session.hostState());
      keepAwake(current);
    } else showStatus('camera.resume-needed', 'camera');
  } finally {
    change?.cancel();
    if (current === epoch && cameraIntent === identity) {
      cameraResuming = false;
      cameraResumeNeeded = session.role !== 'camera'
        || !capture.stream?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted);
      if (identity.audio && !cameraAudioTrack()) cameraAudioResumeNeeded = true;
      if (capture.stream?.getVideoTracks().some((track) => track.readyState === 'live')) showCameraStream(capture.stream, current);
      updateCameraAudio();
      renderCameraRecovery();
    }
  }
}

function visibleCamera() {
  if (document.hidden || pageSuspended) return;
  discovery?.refresh();
  if (session.role === 'camera') void session.restoreSignaling();
  if (!cameraIntent) {
    if (session.role === 'viewer' && $('remote-video').srcObject) void playVideo();
    return;
  }
  const track = capture.stream?.getVideoTracks().find((item) => item.readyState === 'live');
  const audioEnded = cameraIntent.audio && !cameraAudioTrack();
  if (resumeOnVisible && (!track || session.role !== 'camera' || audioEnded)) {
    void resumeCamera({ manual: false });
  } else if (session.role === 'camera' && track && !track.muted) {
    cameraResumeNeeded = false;
    resumeOnVisible = false;
    renderCameraRecovery();
    $('camera-preview').play().catch(() => {});
    keepAwake(epoch);
  } else renderCameraRecovery();
}

async function refreshCameras() {
  if (session.role !== 'camera' || capture.switching || !capture.stream || !navigator.mediaDevices?.enumerateDevices) return;
  const current = epoch, revision = ++devicesRevision, stream = capture.stream;
  let devices;
  try { devices = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput' && device.deviceId); }
  catch { return; }
  if (current !== epoch || revision !== devicesRevision || capture.stream !== stream || capture.switching) return;
  const selected = stream.getVideoTracks()[0]?.getSettings?.().deviceId;
  const select = $('camera-device');
  select.replaceChildren();
  if (!devices.some((device) => device.deviceId === selected)) {
    const option = document.createElement('option');
    option.value = ''; option.disabled = true; option.selected = true;
    option.textContent = phrase('camera.current-device');
    select.append(option);
  }
  devices.forEach((device, index) => {
    const option = document.createElement('option');
    option.value = device.deviceId;
    option.textContent = device.label || phrase('camera.device-label', { number: ltr((index + 1).toLocaleString(document.documentElement.lang)) });
    select.append(option);
  });
  if (devices.some((device) => device.deviceId === selected)) select.value = selected;
  $('camera-device-field').hidden = devices.length < 2;
  select.disabled = cameraResuming || cameraResumeNeeded || capture.switching;
}

async function switchCamera() {
  if (document.hidden || pageSuspended) return;
  const deviceId = $('camera-device').value;
  if (!deviceId || session.role !== 'camera' || session.cameraChange || capture.switching || !capture.stream) return;
  if (capture.stream.getVideoTracks()[0]?.getSettings?.().deviceId === deviceId) return;
  const current = epoch;
  const operation = session.prepareCameraChange();
  syncApprovalButtons();
  $('camera-device').disabled = true;
  $('camera-switch-status').textContent = phrase('camera.switching');
  $('camera-switch-status').classList.remove('warn');
  try {
    const stream = await capture.switchDevice(deviceId, operation.commit);
    if (current !== epoch || stream === null) return;
    showCameraStream(stream, current);
    $('camera-switch-status').textContent = phrase('camera.switched');
  } catch {
    if (current !== epoch) return;
    if (capture.stream?.getVideoTracks().some((track) => track.readyState === 'live')) {
      showCameraStream(capture.stream, current);
      $('camera-switch-status').textContent = phrase('camera.switch-failed');
      $('camera-switch-status').classList.add('warn');
    } else stop('camera.switch-ended');
  } finally {
    operation.cancel();
    syncApprovalButtons();
    if (current === epoch && session.role === 'camera') {
      session.requests();
      $('camera-device').disabled = false;
      await refreshCameras();
    }
  }
}

async function startCamera() {
  if (cameraIntent) return resumeCamera();
  if (document.hidden || pageSuspended) return;
  const code = normalize($('camera-name').value);
  if (!code) return showStatus('code.name-invalid', 'camera');
  if (!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia) return showStatus('camera.unsupported', 'camera');
  if (!globalThis.RTCPeerConnection) return showStatus('connection.unsupported', 'camera');
  if (!transportControl.value() || invalidInvitationTransport) return showStatus('transport.invalid', 'camera');
  if (!admission.check()) return;
  stop();
  mode = 'camera';
  cameraIntent = { code, discoverable: $('camera-discoverable').checked,
    approvalGrants: new AdmissionGrants(),
    discoveryGroup: groupControl.id(),
    transport: transportControl.value(),
    requireApproval: admission.mode() !== 'all', admits: admission.admits, deviceId: null,
    audio: $('camera-audio').checked, videoBudget: Number($('camera-bandwidth').value) };
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  showActiveRole('camera');
  const current = ++epoch;
  cameraStarting = true;
  $('camera-start').disabled = true;
  $('camera-start').hidden = true;
  $('camera-name').value = code;
  $('camera-name').disabled = true;
  $('camera-suggest').disabled = true;
  $('camera-discoverable').disabled = true;
  $('camera-audio').disabled = true;
  $('camera-stop').hidden = false;
  $('camera-stop').focus();
  showStatus('camera.permission', 'camera');
  try {
    const stream = await capture.start({ video: true, audio: cameraIntent.audio });
    if (current !== epoch || stream === null) return;
    if (document.hidden || pageSuspended) { suspendCameraResources(); return; }
    showCameraStream(stream, current);
    hostCode = code;
    if ($('camera-discoverable').checked) $('camera-publication-status').textContent = phrase('discovery.not-published');
    renderDiscovery();
    await admission.open(code);
    if (current !== epoch) return;
    await session.startHost(stream, code, cameraIntent);
    if (current !== epoch) return;
    showCameraIdentity(code);
    watchDetails();
    keepAwake(current);
    refreshCameras();
    if (stream.getVideoTracks().some((track) => track.muted)) pauseCameraCapture();
    else renderCameraRecovery();
  } catch (error) {
    if (current === epoch) stop(captureError(error));
  } finally {
    if (current === epoch) cameraStarting = false;
  }
}

async function connectViewer() {
  if (activeRole) return;
  const input = $('viewer-code').value.trim();
  if (/^https?:\/\//i.test(input)) {
    const invited = readTransport(input);
    if (!invited) return showStatus('transport.invalid', 'viewer');
    // A pasted invitation must display its route before a second explicit
    // action starts pairing, even when input events were not delivered.
    if (invited !== transportControl.value()) {
      selectTransport(invited);
      $('viewer-connect').focus();
      return;
    }
  }
  const code = parseCode($('viewer-code').value);
  if (!code) return showStatus('code.invalid', 'viewer');
  if (!globalThis.isSecureContext || !globalThis.RTCPeerConnection) return showStatus('connection.unsupported', 'viewer');
  const transport = transportControl.value();
  if (!transport || invalidInvitationTransport) return showStatus('transport.invalid', 'viewer');
  stop();
  mode = 'viewer';
  showActiveRole('viewer');
  const current = ++epoch;
  $('viewer-code').value = code;
  $('viewer-code').disabled = true;
  $('viewer-name').disabled = true;
  $('viewer-connect').disabled = true;
  $('viewer-connect').hidden = true;
  $('viewer-stop').hidden = false;
  $('viewer-stop').focus();
  history.replaceState(null, '', viewerLink(location.href, code, transport));
  joining = code;
  try {
    const proof = await joinPhrase.proof(code);
    if (current !== epoch) return;
    await session.connect(code, $('viewer-name').value, { transport, proof });
    if (current === epoch) watchDetails();
  } catch (error) {
    if (current === epoch) stop(error?.message ?? 'connection.server-failed');
  }
}

async function playVideo(retryAudio = false) {
  const video = $('remote-video'), stream = video.srcObject;
  if (!stream || activeRole !== 'viewer') return;
  const current = epoch, revision = ++playbackRevision;
  const valid = () => current === epoch && revision === playbackRevision && video.srcObject === stream && activeRole === 'viewer';
  if (retryAudio && viewerWantsAudio) viewerAudioBlocked = false;
  updateViewerAudio();
  try {
    await video.play();
    if (!valid()) return;
    $('viewer-play').hidden = true;
    globalThis.aboxToolComplete?.();
    showReceiving();
  } catch {
    if (!valid()) return;
    if (viewerAudioTrack && !video.muted) {
      // Delayed approval can outlive the viewer's playback gesture. Keep the
      // video running silently, with one explicit action to retry audio.
      viewerAudioBlocked = true;
      updateViewerAudio();
      try {
        await video.play();
        if (!valid()) return;
        $('viewer-play').hidden = true;
        showReceiving();
        return;
      } catch { if (!valid()) return; }
    }
    $('viewer-play').hidden = false;
    showStatus('viewer.play', 'viewer');
  }
}

function updateFullscreenControl() {
  const full = document.fullscreenElement === $('viewer-video-frame');
  $('viewer-fullscreen').setAttribute('aria-pressed', String(full));
  $('viewer-fullscreen').textContent = phrase(full ? 'viewer.fullscreen-exit' : 'viewer.fullscreen');
  $('viewer-fullscreen').dataset.icon = full ? 'minimize' : 'maximize';
}

$('camera-start').addEventListener('click', startCamera);
$('camera-device').addEventListener('change', switchCamera);
$('camera-bandwidth').addEventListener('change', () => {
  if (cameraIntent) cameraIntent.videoBudget = Number($('camera-bandwidth').value);
  if (session.role === 'camera') session.setVideoBudget(Number($('camera-bandwidth').value));
});
navigator.mediaDevices?.addEventListener?.('devicechange', refreshCameras);
$('camera-suggest').addEventListener('click', () => { $('camera-name').value = makeCode(); });
$('camera-name').addEventListener('change', () => { $('camera-name').value = normalize($('camera-name').value); });
$('discovery-refresh').addEventListener('click', () => discovery?.refresh());
$('camera-stop').addEventListener('click', requestCameraStop);
$('camera-stop-confirm').addEventListener('click', () => {
  if (activeRole === 'camera') stopCamera();
});
$('camera-request-later').addEventListener('click', () => closeApprovalDialog({ restoreFocus: true }));
$('camera-request-approve').addEventListener('click', () => decideViewerRequest('approve', approvalDialogPeer));
$('camera-request-deny').addEventListener('click', () => decideViewerRequest('deny', approvalDialogPeer));
$('camera-request-dialog').addEventListener('cancel', (event) => {
  event.preventDefault();
  closeApprovalDialog({ restoreFocus: true });
});
$('viewer-connect').addEventListener('click', connectViewer);
$('viewer-code').addEventListener('input', () => {
  if (activeRole) return;
  const value = $('viewer-code').value.trim();
  if (/^https?:\/\//i.test(value)) selectTransport(readTransport(value));
  else releaseTransport();
});
$('viewer-stop').addEventListener('click', () => { stop(); $('viewer-connect').focus(); });
$('viewer-play').addEventListener('click', () => playVideo(true));
$('viewer-listen').addEventListener('click', listenToAudio);
$('viewer-motion-alert').addEventListener('change', changeViewerAlerts);
$('viewer-sound-alert').addEventListener('change', changeViewerAlerts);
$('viewer-alert-chime').addEventListener('change', armChime);
// A context can be suspended again after it was armed - by a permission sheet
// over the page, by a phone call - and is only let back from a gesture. The
// tap that ticked the box has been spent by then; any later one will do.
document.addEventListener('pointerdown', () => { if (chimeWanted()) chime.arm(); }, { passive: true });
navigator.serviceWorker?.addEventListener('controllerchange', refreshViewerAlerts);
$('viewer-fullscreen').addEventListener('click', async () => {
  const frame = $('viewer-video-frame'), video = $('remote-video');
  if (activeRole !== 'viewer' || $('viewer-video-panel').hidden) return;
  const current = epoch;
  try {
    if (document.fullscreenElement === frame) await document.exitFullscreen();
    else if (frame.requestFullscreen) await frame.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else throw new Error();
    if (current !== epoch && document.fullscreenElement === frame) await document.exitFullscreen();
  }
  catch { if (current === epoch) showStatus('viewer.fullscreen-failed', 'viewer'); }
});
document.addEventListener('fullscreenchange', updateFullscreenControl);
$('camera-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('camera-link').value);
    $('copy-status').textContent = phrase('copy.done');
  } catch {
    $('camera-link').focus();
    $('camera-link').select();
    $('copy-status').textContent = phrase('copy.manual');
  }
});
$('connection-copy').addEventListener('click', async () => {
  const action = ++reportAction, text = connectionReport();
  try {
    await navigator.clipboard.writeText(text);
    if (action === reportAction) $('connection-report-status').textContent = phrase('report.copied');
  } catch {
    if (action === reportAction) selectConnectionReport(text, 'report.manual');
  }
});
$('connection-download').addEventListener('click', () => {
  reportAction += 1;
  const text = connectionReport();
  let url = null, anchor = null;
  try {
    url = URL.createObjectURL(new Blob([text + '\n'], { type: 'application/json' }));
    anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'remote-camera-connection-report.json';
    anchor.hidden = true;
    document.body.append(anchor);
    anchor.click();
    $('connection-report-status').textContent = phrase('report.downloaded');
  } catch {
    selectConnectionReport(text, 'report.download-failed');
  } finally {
    anchor?.remove();
    if (url) setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
});
observeForeground({
  foreground: visibleCamera,
  hidden() {
    closeApprovalDialog();
    releaseWake();
    if (cameraIntent && (cameraStarting || cameraResuming || capture.switching)) suspendCameraResources();
    else if (cameraIntent) resumeOnVisible = true;
  },
  suspend(event) {
    closeApprovalDialog();
    pageSuspended = true;
    if (event.persisted && cameraIntent) suspendCameraResources();
    else stop();
    discovery?.close(); discovery = null;
  },
  restore() {
    pageSuspended = false;
    if (!discovery) startDiscovery();
  },
});
window.addEventListener('hashchange', () => {
  const code = parseCode(location.hash);
  if (code) { fillViewerCode(code); selectTransport(readTransport(location.href)); }
});
$('privacy-toggle').addEventListener('click', () => {
  const panel = $('privacy-panel');
  const open = panel.hidden;
  panel.hidden = !open;
  $('privacy-toggle').setAttribute('aria-expanded', String(open));
});
const code = parseCode(location.hash);
$('camera-name').value = makeCode();
showActiveRole(null);
if (code) { fillViewerCode(code); selectTransport(readTransport(location.href)); }
startDiscovery();
renderInvitationType();

// The frame keeps its warning until every control has been initialised.
$('boot-warning')?.remove();

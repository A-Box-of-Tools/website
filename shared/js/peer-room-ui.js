/**
 * The pairing half of a page built on peer-room.js: start, join, the QR code,
 * requests, connected devices, nearby connections, and coming back after a
 * lost connection. The markup is partials/paired-room.html and every word is
 * [ui.tool] or the tool's own [room] table.
 *
 * A tool is told when a device is linked and when it is gone. It never sees a
 * request, because nothing a tool does should depend on one.
 */
import { RoomSession } from './peer-room.js';
import { phrase } from './phrases.js';
import { makeQr } from './qr.js';
import { clipboardFeedback } from './clipboard-feedback.js';
import { watchDiscovery } from './peer-discovery.js';
import { rendezvousEndpoint } from './peer-endpoint.js';
import { createDiscoveryGroupControl, appendConnectionIcons } from './peer-discovery-ui.js';
import { createApprovalList } from './peer-approval-ui.js';
import { createRequestSignal, KNOCK } from './peer-request-signal.js';
import { createChime } from './chime.js';
import { createAdmissionControl, createJoinPhrase } from './peer-admission-ui.js';

const $ = (id) => document.getElementById(id);
const REJOIN = [1000, 2000, 4000, 8000, 15000];
// A room can be missing for a moment while its host takes it back.
const LOST = new Set(['connection.lost', 'connection.server-failed', 'connection.direct-failed']);
const AWAY = new Set(['connection.not-found', 'connection.ended', 'connection.busy']);
const ERRORS = new Set(['connection.server-failed', 'connection.not-found', 'connection.taken', 'connection.busy',
  'connection.ended', 'connection.invalid', 'connection.direct-failed', 'connection.lost', 'guest.denied', 'code.invalid', 'approval.limit']);

function drawQr(canvas, text) {
  const qr = makeQr(text, { level: 'M' }, phrase);
  const quiet = 4, scale = 6, side = (qr.size + quiet * 2) * scale;
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d');
  // Black on white in either theme: a phone reads the contrast, not the page.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, side, side);
  context.fillStyle = '#000';
  for (let y = 0; y < qr.size; y += 1) for (let x = 0; x < qr.size; x += 1) {
    if (qr.modules[y * qr.size + x]) context.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
  }
}

/**
 * @param {object} options  tool, prefix, maxGuests and media as RoomSession
 *   takes them, its onMessage, onLane and onTrack, and:
 * @param {(role: 'host'|'guest') => (void|Promise<void>)} [options.prepare]
 *   runs inside the click, before anything connects. Throwing stops the start;
 *   an error with a `phrase` says why
 * @param {(link: object) => void} [options.onLink]
 * @param {(link: object) => void} [options.onUnlink]
 * @param {(role: 'host'|'guest'|null) => void} [options.onRole]
 */
export function createRoom({ tool, prefix, maxGuests, media, prepare = () => {}, onLink = () => {}, onUnlink = () => {},
  onRole = () => {}, onMessage, onLane, onTrack }) {
  const canConnect = globalThis.isSecureContext && typeof globalThis.RTCPeerConnection === 'function';
  let role = null, revision = 0, suspended = false, invitation = '';
  let discovery = null, publication = null, shares = [], discoveryState = 'idle', browsing = false;
  let comeback = null, arrived = false, joined = { code: '', note: '', proof: null }, waiting = false, wake = null;

  function status(id, key, values) {
    $(id).textContent = key ? phrase(`room.${key}`, values) : '';
    $(id).dataset.error = String(ERRORS.has(key));
  }
  const roleStatus = (key, which = role) => status(which === 'host' ? 'room-host-status' : 'room-guest-status', key);
  const known = (key) => (ERRORS.has(key) ? key : 'connection.server-failed');

  const signal = createRequestSignal({ panel: $('room-requests'), sound: { chime: createChime(KNOCK), toggle: $('pairing-request-sound') } });
  const approvals = createApprovalList({
    list: $('room-request-list'), section: $('room-requests'), template: $('pairing-request-row'), dialog: $('pairing-request-dialog'),
    signal, popup: () => admission.popup(), isActive: () => role === 'host' && !suspended,
    onApprove: (id) => session.approve(id), onDeny: (id) => session.deny(id), focusFallback: () => $('room-host-stop'),
  });
  const group = createDiscoveryGroupControl({ onChange() { closeDiscovery(); browsing = true; watch(); render(); } });

  const admission = createAdmissionControl({ tool, onChange: () => render() });
  const joinPhrase = createJoinPhrase({ tool, code: () => (role === 'guest' ? joined.code : null),
    send(proof) { joined.proof = proof; session.prove(proof); } });

  const session = new RoomSession({
    tool, prefix, maxGuests, media, onMessage, onLane, onTrack,
    onState(key, which) {
      if (!role || which !== role) return;
      if (role === 'guest' && !session.role) {
        if (key === 'connection.stopped') return;
        // Leaving mid-connection is a loss. Being turned away, or told the
        // host has finished, is an answer, and asking again would be rude.
        if (comeback && (LOST.has(key) || comeback.tries > 0 && AWAY.has(key))) again();
        else stop(key);
        return;
      }
      if (role === 'host' && !session.role) { stop(key); return; }
      roleStatus(key);
      waiting = key === 'guest.waiting';
      showJoinPhrase();
    },
    onRequests: (rows) => approvals.update(rows.map(({ id, note }) => ({ id, name: note || phrase('room.unnamed') }))),
    onMembers: renderMembers,
    onDiscovery(value) { publication = value; publish(); },
    onLink(link) {
      if (role === 'guest') { clearTimeout(comeback?.timer); comeback = { tries: 0, timer: null, waiting: false }; }
      if (link.host) $('room').dataset.linked = 'true';
      keepAwake();
      render();
      onLink(link);
      // On a phone the thing to do next is a screen below what was just pressed.
      if (link.host && !arrived) $('room').scrollIntoView({ block: 'start' });
      arrived = arrived || link.host;
    },
    onUnlink(link) {
      delete $('room').dataset.linked;
      onUnlink(link);
      render();
    },
  });

  // A phone that slept, or changed access point, comes back by itself: the
  // person joined and has not left. Approval is the host's to have remembered.
  function again() {
    if (comeback.tries >= REJOIN.length) { stop('connection.lost'); return; }
    comeback.waiting = true;
    roleStatus('guest.reconnecting');
    render();
    clearTimeout(comeback.timer);
    if (document.hidden) return;
    const owner = revision;
    comeback.timer = setTimeout(() => {
      if (owner !== revision || role !== 'guest' || document.hidden) return;
      comeback.tries += 1;
      comeback.waiting = false;
      session.connect(joined.code, joined.note, joined.proof).catch(() => {});
    }, REJOIN[comeback.tries]);
  }

  async function keepAwake() {
    if (!navigator.wakeLock || document.hidden || !role || wake) return;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!role) { void lock.release(); return; }
      wake = lock;
      lock.addEventListener('release', () => { if (wake === lock) wake = null; });
    } catch { /* A low battery refuses this. The connection does not need it. */ }
  }

  function renderMembers(members) {
    const list = $('room-members');
    const focused = document.activeElement?.dataset.member;
    list.replaceChildren(...members.map(({ id, note, linked }) => {
      const item = document.createElement('li');
      item.className = 'paired-nearby-row';
      const name = document.createElement('span');
      name.textContent = note || phrase('room.unnamed');
      if (!linked) name.textContent += ` (${phrase('room.member.connecting')})`;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ghost';
      button.dataset.member = id;
      button.textContent = phrase('room.member.disconnect');
      button.setAttribute('aria-label', phrase('room.member.disconnect-name', { name: note || phrase('room.unnamed') }));
      button.addEventListener('click', () => session.disconnect(id));
      item.append(name, button);
      return item;
    }));
    $('room-members-panel').hidden = members.length === 0;
    if (focused) [...list.querySelectorAll('button')].find((button) => button.dataset.member === focused)?.focus({ preventScroll: true });
    // The code has done its job once the last place is taken.
    $('room-invitation').hidden = !invitation || members.length >= maxGuests;
  }

  // Nearby connections ---------------------------------------------------

  function renderNearby() {
    const list = $('room-nearby-list');
    const focused = document.activeElement?.dataset.code;
    list.replaceChildren();
    for (const share of shares) {
      const code = session.codes.parse(share.code);
      if (!code || code !== share.code || share.transport === 'relay' || (code === session.code && role === 'host')) continue;
      const item = document.createElement('li');
      item.className = 'paired-nearby-row';
      const label = document.createElement('code');
      label.textContent = code;
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.code = code;
      button.textContent = phrase('room.join');
      button.setAttribute('aria-label', phrase('room.join-code', { code }));
      button.disabled = Boolean(role);
      button.addEventListener('click', () => { $('room-code').value = code; void join(); });
      item.append(label);
      appendConnectionIcons(item, { transport: 'direct', approval: 'optional' });
      item.append(button);
      list.append(item);
    }
    status('room-nearby-status', discoveryState === 'ready' ? `discovery.${list.children.length ? 'found' : 'empty'}` : `discovery.${discoveryState}`);
    if (focused) [...list.querySelectorAll('button')].find((button) => button.dataset.code === focused)?.focus({ preventScroll: true });
  }
  function watch() {
    if (discovery || suspended || !canConnect) return;
    discovery = watchDiscovery(`${rendezvousEndpoint()}/discover?tool=${tool}`, {
      list(rows) { shares = rows; renderNearby(); },
      status(state) { discoveryState = state; renderNearby(); },
      publication(state) { status('room-listing-status', state ? `discovery.${state}` : ''); },
    }, { group: group.code() });
  }
  function closeDiscovery() {
    discovery?.unpublish();
    discovery?.close();
    discovery = null;
    browsing = false;
    shares = [];
    discoveryState = 'idle';
    renderNearby();
  }
  function publish() {
    if (!publication || role !== 'host' || !$('room-discoverable').checked || suspended) { discovery?.unpublish(); return; }
    watch();
    discovery?.publish(publication.code, publication.lease);
  }

  // Starting, joining, stopping ------------------------------------------

  const copy = clipboardFeedback({
    read: () => ({ text: invitation }),
    current: (value) => role === 'host' && Boolean(value.text) && value.text === invitation,
    write: (value) => navigator.clipboard.writeText(value),
    done: () => status('room-copy-status', 'copied'),
    selected: () => { $('room-link').focus(); $('room-link').select(); status('room-copy-status', 'copy-manual'); },
    restore: () => { $('room-copy-status').textContent = ''; },
  });

  function stop(key = 'connection.stopped') {
    const previous = role;
    revision += 1;
    clearTimeout(comeback?.timer);
    comeback = null;
    arrived = false;
    role = null;
    invitation = '';
    publication = null;
    approvals.clear();
    closeDiscovery();
    copy.invalidate();
    session.stop();
    admission.close();
    waiting = false;
    void wake?.release().catch(() => {});
    wake = null;
    $('room-link').value = '';
    renderMembers([]);
    render();
    if (!previous) return;
    roleStatus(key, previous);
    onRole(null);
  }

  // Everything the browser ties to a tap - a camera, a sound - is asked for in
  // `prepare`, before the first await that would spend the tap.
  async function begin(which, run) {
    if (role || !canConnect) return;
    stop();
    const owner = revision;
    role = which;
    if (which === 'host') signal.arm();
    render();
    try {
      await prepare(which);
      if (owner !== revision) return;
      onRole(which);
      await run(owner);
    } catch (error) {
      if (owner !== revision || role !== which) return;
      stop(known(error?.message));
      if (error?.phrase) {
        const line = $(which === 'host' ? 'room-host-status' : 'room-guest-status');
        line.textContent = phrase(error.phrase, error.values);
        line.dataset.error = 'true';
      }
    }
  }
  const host = () => (role || !admission.check() ? undefined : begin('host', async (owner) => {
    const code = session.codes.make();
    await admission.open(code);
    if (owner !== revision) return;
    if ($('room-discoverable').checked) status('room-listing-status', 'discovery.not-published');
    await session.startHost(code, { discoverable: $('room-discoverable').checked, discoveryGroup: group.id(),
      requireApproval: admission.mode() !== 'all', admits: admission.admits });
    if (owner !== revision) return;
    invitation = session.codes.link(location.href, code);
    $('room-link').value = invitation;
    drawQr($('room-qr'), invitation);
    renderMembers([]);
    render();
  }));
  function join() {
    const code = session.codes.parse($('room-code').value);
    if (!code) { status('room-guest-status', 'code.invalid'); $('room-code').focus(); return undefined; }
    if (role) return undefined;
    $('room-code').value = code;
    joined = { code, note: $('room-note').value.trim(), proof: null };
    return begin('guest', async (owner) => {
      const proof = await joinPhrase.proof(code);
      if (owner !== revision) return;
      joined.proof = proof;
      await session.connect(code, joined.note, proof);
    });
  }

  const showJoinPhrase = () => joinPhrase.show({ idle: !role, asking: role === 'guest' && waiting });

  function render() {
    const hosting = role === 'host', guest = role === 'guest';
    $('room').dataset.role = role ?? '';
    group.lock(Boolean(role));
    signal.host(hosting && admission.mode() !== 'all');
    showJoinPhrase();
    $('room-find').hidden = browsing;
    $('room-find').disabled = !canConnect;
    $('room-nearby-panel').hidden = !browsing;
    $('room-host-start').hidden = hosting;
    $('room-host-start').disabled = Boolean(role) || !canConnect;
    $('room-host-options').hidden = hosting;
    $('room-host-stop').hidden = !hosting;
    $('room-listing-status').hidden = !hosting || !$('room-discoverable').checked;
    $('room-guest-fields').hidden = guest;
    $('room-guest-start').hidden = guest;
    $('room-guest-start').disabled = Boolean(role) || !canConnect;
    $('room-guest-stop').hidden = !guest;
    $('room-invitation').hidden = !invitation || session.members.length >= maxGuests;
    const invited = location.hash.length > 1 && location.hash !== '#main';
    $('room-nearby').hidden = Boolean(role) || invited;
    $('room-host-panel').hidden = guest || (invited && !hosting);
    $('room-guest-panel').hidden = hosting;
    $('room-show-host').hidden = !invited || Boolean(role);
    $('room-setup').classList.toggle('room-single', Boolean(role) || invited);
    renderNearby();
  }

  function showInvitation() {
    const hash = location.hash.slice(1);
    if (hash && hash !== 'main') {
      const code = session.codes.parse(hash);
      $('room-code').value = code ?? '';
      status('room-guest-status', code ? 'guest.ready' : 'code.invalid');
    }
    render();
  }

  $('room-host-start').addEventListener('click', host);
  $('room-host-stop').addEventListener('click', () => stop('host.stopped'));
  $('room-guest-start').addEventListener('click', join);
  $('room-guest-stop').addEventListener('click', () => stop());
  $('room-copy').addEventListener('click', () => copy.copy());
  $('room-find').addEventListener('click', () => { browsing = true; watch(); render(); });
  $('room-refresh').addEventListener('click', () => discovery?.refresh());
  $('room-close').addEventListener('click', () => { closeDiscovery(); render(); $('room-find').focus(); });
  for (const id of ['room-code', 'room-note', 'join-phrase']) {
    $(id).addEventListener('keydown', (event) => { if (event.key === 'Enter' && !role) { event.preventDefault(); void join(); } });
  }
  $('room-show-host').addEventListener('click', () => {
    history.replaceState(null, '', location.pathname + location.search);
    $('room-code').value = '';
    status('room-guest-status', 'guest.idle');
    render();
    $('room-host-start').focus();
  });
  window.addEventListener('hashchange', (event) => {
    // The skip link moves focus; it is not an invitation and ends nothing.
    if (location.hash === '#main') {
      history.replaceState(null, '', event.oldURL);
      $('main').tabIndex = -1;
      $('main').focus();
      return;
    }
    stop();
    showInvitation();
  });
  window.addEventListener('pagehide', () => { suspended = true; stop(); });
  window.addEventListener('pageshow', () => { suspended = false; render(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { approvals.close(false); return; }
    if (comeback?.waiting) again();
    if (role) void keepAwake();
  });
  // A translated page keeps the invitation. It asks to join again, because
  // leaving this page ends its connection.
  const alternates = new Set([...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((item) => new URL(item.href).pathname));
  addEventListener('click', (event) => {
    const anchor = event.target.closest('a[href]');
    if (!anchor || anchor.origin !== location.origin || !alternates.has(anchor.pathname)) return;
    const code = session.codes.parse(location.hash.slice(1));
    if (code) anchor.href = session.codes.link(anchor.href, code);
  }, true);
  $('privacy-toggle').addEventListener('click', () => {
    const panel = $('privacy-panel');
    panel.hidden = !panel.hidden;
    $('privacy-toggle').setAttribute('aria-expanded', String(!panel.hidden));
  });

  status('room-host-status', canConnect ? 'host.idle' : 'connection.unsupported');
  status('room-guest-status', canConnect ? 'guest.idle' : 'connection.unsupported');
  showInvitation();
  document.getElementById('boot-warning')?.remove();

  return {
    session, stop,
    get role() { return role; },
    /** Every admitted device: the guests on a host, the host on a guest. */
    links: () => [...session.peers.values()].filter((entry) => entry.admitted).map((entry) => entry.link),
    broadcast(data, except = null) {
      for (const entry of session.peers.values()) if (entry.admitted && entry.link !== except) entry.link.send(data);
    },
  };
}

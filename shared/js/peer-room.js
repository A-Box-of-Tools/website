/**
 * One host and the devices that join it, for the tools that connect devices
 * on a shared network.
 *
 * The older paired tools each carry a session of their own, because each was
 * written round one thing: a picture, a voice, a folder. This is the part
 * that is the same for everything after them - an introduction, an encrypted
 * control channel, a request, the host's approval - and then it steps aside.
 * A tool is handed a link per admitted device and says what it likes over it:
 * small messages, lanes for files, and tracks where the tool asked for media.
 *
 * Three decisions are worth knowing before changing anything here.
 *
 * Direct is the only route. Only host candidates are offered or accepted and
 * there is no relay, so a failed connection never widens into another kind.
 *
 * Nothing but the request crosses before approval. A frame of any other type
 * from a device that has not been admitted ends that device's connection.
 *
 * Once a device is admitted it no longer needs the introduction. Media is
 * negotiated over the encrypted control channel, so an internet interruption
 * costs new devices the way in and leaves connected ones alone. The host keeps
 * trying to take its room back meanwhile, and proves the name is its own.
 */
import { transportUrl, peerConfiguration, transportCandidate, transportDescription } from './peer-transport.js';
import { PairingSocket } from './peer-pairing.js';
import { createChannelGreeting } from './peer-greeting.js';
import { rendezvousEndpoint } from './peer-endpoint.js';
import { groupUrl } from './discovery-group.js';
import { AdmissionGrants, createAdmissionCache, validAdmissionToken, validProof } from './peer-admission.js';
import { answerHostProve, createHostClaim, holderUrl } from './peer-host-claim.js';

const ROUTE = 'direct';
const TIMEOUT = 20000;
const MAX_PENDING = 6;
const MAX_CONTROL = 65536;
const RETRIES = [2000, 4000, 8000, 15000, 30000];
const LANE = /^[a-z][a-z0-9:.-]{0,79}$/i;
const TYPES = new Set(['hello', 'request', 'approved', 'approval-ack', 'denied', 'busy', 'ended', 'leave', 'sdp', 'ice', 'app']);
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

export function roomCodes(prefix) {
  const pattern = new RegExp(`^${prefix}-[a-z2-7]{16}$`);
  return {
    pattern,
    make(random = globalThis.crypto) {
      const bytes = random.getRandomValues(new Uint8Array(16));
      return `${prefix}-${Array.from(bytes, (byte) => ALPHABET[byte & 31]).join('')}`;
    },
    parse(value) {
      if (typeof value !== 'string' || value.length > 2048) return null;
      let code = value.trim();
      if (/^https?:\/\//i.test(code)) {
        try { code = new URL(code).hash.slice(1); } catch { return null; }
      }
      code = code.replace(/^#/, '').toLowerCase();
      return pattern.test(code) ? code : null;
    },
    link(href, code) {
      if (!pattern.test(code)) throw new Error('code.invalid');
      const url = new URL(href);
      url.search = '';
      url.hash = code;
      return url.href;
    },
  };
}

export function controlFrame(text, protocol) {
  if (typeof text !== 'string' || text.length > MAX_CONTROL) return null;
  let value;
  try { value = JSON.parse(text); } catch { return null; }
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.protocol !== protocol || !TYPES.has(value.type)) return null;
  if (value.type === 'request' && (typeof value.note !== 'string' || value.note.length > 80)) return null;
  if (value.token !== undefined && (!['request', 'approved'].includes(value.type) || !validAdmissionToken(value.token))) return null;
  if (value.proof !== undefined && (value.type !== 'request' || !validProof(value.proof))) return null;
  if (value.type === 'app' && (value.data === null || typeof value.data !== 'object' || Array.isArray(value.data))) return null;
  return value;
}

export class RoomSession {
  constructor({
    tool, prefix, maxGuests = 1, media = false,
    PeerConnection = globalThis.RTCPeerConnection, Socket = globalThis.WebSocket,
    onState = () => {}, onRequests = () => {}, onMembers = () => {}, onDiscovery = () => {},
    onLink = () => {}, onUnlink = () => {}, onMessage = () => {}, onLane = () => {}, onTrack = () => {},
    admissions = createAdmissionCache(), hostClaim = createHostClaim(), later = setTimeout,
  }) {
    Object.assign(this, { tool, maxGuests, media, PeerConnection, Socket, onState, onRequests, onMembers, onDiscovery,
      onLink, onUnlink, onMessage, onLane, onTrack, admissions, later });
    this.protocol = `${tool}-v1`;
    this.channelName = `${tool}-control`;
    this.codes = roomCodes(prefix);
    this.hostClaim = null;
    // Settled long before anybody can press Start. Without WebCrypto the room
    // is hosted as an older page hosts it, with nothing proving its name.
    Promise.resolve(hostClaim).then((claim) => { this.hostClaim = claim; }, () => {});
    this.grants = new AdmissionGrants();
    this.requireApproval = true;
    this.revision = 0;
    this.admits = () => false;
    this.proof = null;
    this.role = null;
    this.code = null;
    this.note = '';
    this.discoverable = false;
    this.discoveryGroup = null;
    this.pairing = null;
    this.peers = new Map();
    this.cancelOpen = null;
    this.retry = 0;
    this.retryTimer = null;
  }

  state(key) { this.onState(key, this.role); }
  get members() { return [...this.peers.values()].filter((entry) => entry.approved); }
  get full() { return this.members.length >= this.maxGuests; }
  hostState() {
    if (this.role === 'host' && !this.pairing && this.retryTimer !== null) return 'host.reconnecting';
    return this.members.some((entry) => entry.admitted) ? 'host.linked' : 'host.waiting';
  }

  requests() {
    this.onRequests([...this.peers.values()].filter((entry) => entry.pending).map(({ id, note }) => ({ id, note })));
  }
  roster() {
    if (this.role === 'host') this.onMembers(this.members.map(({ id, note, admitted }) => ({ id, note, linked: Boolean(admitted) })));
  }

  async startHost(code, { discoverable = false, discoveryGroup = null, requireApproval = true, admits = () => false } = {}) {
    this.stop();
    this.role = 'host';
    this.requireApproval = requireApproval !== false;
    this.admits = admits;
    this.discoverable = discoverable === true;
    this.discoveryGroup = discoveryGroup;
    return this.open(code);
  }

  async connect(code, note, proof = null) {
    this.stop();
    this.role = 'guest';
    this.proof = proof;
    this.note = String(note ?? '').trim().slice(0, 80);
    return this.open(code);
  }

  open(code, recovering = false) {
    if (!this.codes.pattern.test(code)) { this.stop('code.invalid'); return Promise.reject(new Error('code.invalid')); }
    this.code = code;
    if (!recovering) this.state('connection.starting');
    const revision = this.revision;
    return new Promise((resolve, reject) => {
      let settled = false, ready = false, confirmed = false, socket;
      const hosting = this.role === 'host';
      const offered = hosting && this.discoverable;
      const base = `${rendezvousEndpoint()}/ws/${code}?role=${hosting ? 'host' : 'viewer'}&tool=${this.tool}${offered ? '&local=1&discover=1' : ''}`;
      try {
        socket = new this.Socket(holderUrl(groupUrl(transportUrl(base, ROUTE), offered ? this.discoveryGroup : null), hosting ? this.hostClaim : null));
      } catch { this.stop('connection.server-failed'); reject(new Error('connection.server-failed')); return; }
      let pairing;
      const current = () => this.revision === revision && this.pairing === pairing;
      pairing = this.pairing = new PairingSocket(socket, { current });
      const finish = () => {
        if (settled || !current() || (hosting && !confirmed)) return;
        settled = true;
        pairing.clear('opening');
        this.cancelOpen = null;
        this.retry = 0;
        this.state(hosting ? this.hostState() : 'connection.connecting');
        resolve();
      };
      const fail = (key) => {
        if (!current()) return;
        const pending = !settled;
        settled = true;
        this.cancelOpen = null;
        // Admitted devices do not hang on this socket. Losing it closes the
        // door to new ones, and the host goes on asking for it back.
        if (hosting && (recovering || this.members.some((entry) => entry.admitted))
            && !['connection.invalid', 'connection.taken'].includes(key)) this.lostIntroduction();
        else this.stop(key);
        if (pending) reject(new Error(key));
      };
      this.cancelOpen = () => { if (!settled) { settled = true; reject(new Error('connection.stopped')); } };
      pairing.after('opening', TIMEOUT, () => fail('connection.server-failed'));
      pairing.listen({
        open: () => {
          if (!pairing.send('ping')) return fail('connection.server-failed');
          pairing.every('heartbeat', 25000, () => {
            if (!pairing.probe({ timeout: 10000, onTimeout: () => fail('connection.server-failed') })) fail('connection.server-failed');
          });
        },
        error: () => fail('connection.server-failed'),
        close: (event) => fail(({ 4404: 'connection.not-found', 4409: 'connection.taken', 4429: 'connection.busy',
          4410: 'connection.ended', 4412: 'connection.invalid', 4413: 'connection.invalid' })[event.code] ?? 'connection.server-failed'),
        message: (event) => {
          if (event.data === 'pong') { confirmed = true; if (hosting) finish(); return; }
          if (typeof event.data !== 'string' || event.data.length > MAX_CONTROL) return fail('connection.invalid');
          let message;
          try { message = JSON.parse(event.data); } catch { return fail('connection.invalid'); }
          if (!message || typeof message !== 'object' || Array.isArray(message)) return fail('connection.invalid');
          if (answerHostProve(message, hosting ? this.hostClaim : null, (frame) => pairing.send(frame))) return;
          // Just ahead of the close with 4410, which Chromium holds for up to two seconds.
          if (message.type === 'host-gone') return fail('connection.ended');
          if (message.type === 'ready' && !hosting && !ready) {
            ready = true;
            finish();
            this.dial();
            return;
          }
          try { this.signalling(message); } catch { fail('connection.server-failed'); }
        },
      });
    });
  }

  lostIntroduction() {
    const pairing = this.pairing;
    this.pairing = null;
    pairing?.close();
    this.onDiscovery(null);
    // A device still being introduced has an address only the lost room knew.
    for (const entry of [...this.peers.values()]) if (!entry.admitted) this.removePeer(entry.id);
    const revision = this.revision;
    clearTimeout(this.retryTimer);
    const wait = RETRIES[Math.min(this.retry, RETRIES.length - 1)];
    this.retry += 1;
    this.retryTimer = this.later(() => {
      this.retryTimer = null;
      if (this.revision !== revision || this.role !== 'host' || this.pairing) return;
      this.open(this.code, true).catch(() => {});
    }, wait);
    this.state('host.reconnecting');
  }

  send(data, id = null) {
    if (!this.pairing?.send(id === null ? { data } : { to: id, data })) throw new Error('connection.server-failed');
  }

  dial() {
    try {
      this.newPeer('host');
      this.send({ protocol: this.protocol, dial: true });
    } catch { this.stop('connection.direct-failed'); }
  }

  signalling(message) {
    if (message.type === 'host-ready') {
      const publication = message.discovery;
      if (this.role === 'host' && this.discoverable && publication?.tool === this.tool && publication.code === this.code
          && typeof publication.lease === 'string' && /^[a-z0-9-]{16,128}$/i.test(publication.lease)) {
        this.onDiscovery({ code: publication.code, lease: publication.lease });
      }
      return;
    }
    if (this.role === 'host' && message.type === 'leave') {
      if (!this.peers.get(message.id)?.admitted) this.removePeer(message.id);
      return;
    }
    if (message.type !== 'signal') return;
    const id = this.role === 'host' ? message.from : 'host';
    if (typeof id !== 'string' || (this.role === 'host' && !/^v:[a-z0-9-]{1,64}$/i.test(id))) return;
    const data = message.data;
    if (data?.protocol !== this.protocol) {
      const entry = this.peers.get(id);
      if (entry) this.peerFailed(entry, 'connection.invalid');
      return;
    }
    if (data.dial === true && this.role === 'host') {
      if (this.peers.has(id)) return;
      if ([...this.peers.values()].filter((entry) => !entry.approved).length >= MAX_PENDING) {
        this.send({ protocol: this.protocol, refused: 'busy' }, id);
        return;
      }
      const entry = this.newPeer(id);
      this.channel(entry, entry.pc.createDataChannel(this.channelName));
      this.queue(entry, () => this.offer(entry));
      return;
    }
    if (data.refused === 'busy' && this.role === 'guest') { this.stop('connection.busy'); return; }
    const entry = this.peers.get(id);
    if (!entry || entry.admitted) return;
    this.queue(entry, () => this.introduce(entry, data));
  }

  async introduce(entry, data) {
    if (data.description !== undefined) {
      const expected = this.role === 'host' ? 'answer' : 'offer';
      const description = this.description(data.description, false);
      if (description.type !== expected || (expected === 'answer' && !entry.awaitingAnswer)) throw new Error('connection.invalid');
      await entry.pc.setRemoteDescription(description);
      for (const candidate of entry.candidates.splice(0)) {
        if (!this.current(entry)) return;
        await entry.pc.addIceCandidate(candidate);
      }
      if (!this.current(entry)) return;
      if (expected === 'answer') { entry.awaitingAnswer = false; return; }
      await entry.pc.setLocalDescription(transportDescription(await entry.pc.createAnswer(), ROUTE));
      if (this.current(entry)) this.signal(entry, { description: transportDescription(entry.pc.localDescription, ROUTE) });
    } else if (data.candidate !== undefined) await this.candidate(entry, data.candidate);
  }

  description(value, media) {
    if (!['offer', 'answer'].includes(value?.type) || typeof value.sdp !== 'string' || value.sdp.length > 60000
        || !value.sdp.startsWith('v=0') || (!media && /^m=(?:audio|video)\s/m.test(value.sdp))) throw new Error('connection.invalid');
    return transportDescription(value, ROUTE);
  }

  async candidate(entry, candidate) {
    if (typeof candidate?.candidate !== 'string' || candidate.candidate.length > 2048) throw new Error('connection.invalid');
    if (!transportCandidate(candidate, ROUTE)) return;
    if (entry.pc.remoteDescription) await entry.pc.addIceCandidate(candidate);
    else if (entry.candidates.length < 64) entry.candidates.push(candidate);
    else throw new Error('connection.invalid');
  }

  current(entry) { return this.peers.get(entry.id) === entry && entry.revision === this.revision; }

  newPeer(id) {
    const pc = new this.PeerConnection({ ...peerConfiguration(ROUTE), bundlePolicy: 'max-bundle' });
    const entry = { id, pc, revision: this.revision, queue: Promise.resolve(), queued: 0, candidates: [], timers: new Map(),
      note: '', approved: false, pending: false, admitted: false };
    this.peers.set(id, entry);
    this.deadline(entry, 'connect', TIMEOUT, () => this.peerFailed(entry));
    pc.addEventListener('icecandidate', (event) => {
      if (!this.current(entry) || !event.candidate) return;
      try {
        const candidate = event.candidate.toJSON();
        if (transportCandidate(candidate, ROUTE)) this.signal(entry, { candidate });
      } catch { if (!entry.admitted) this.peerFailed(entry); }
    });
    pc.addEventListener('negotiationneeded', () => {
      if (this.current(entry) && entry.admitted) this.queue(entry, () => this.renegotiate(entry));
    });
    pc.addEventListener('datachannel', ({ channel }) => {
      if (!this.current(entry)) { channel.close(); return; }
      if (this.role === 'guest' && !entry.dc && channel.label === this.channelName) { this.channel(entry, channel); return; }
      if (entry.admitted && LANE.test(channel.label)) { this.onLane(entry.link, channel); return; }
      channel.close();
      this.peerFailed(entry, 'connection.invalid');
    });
    pc.addEventListener('track', (event) => {
      if (this.current(entry) && entry.admitted && this.media) { this.onTrack(entry.link, event); return; }
      event.track.stop();
      if (this.current(entry)) this.peerFailed(entry, 'connection.invalid');
    });
    pc.addEventListener('connectionstatechange', () => {
      if (!this.current(entry)) return;
      const lost = entry.admitted ? 'connection.lost' : 'connection.direct-failed';
      if (pc.connectionState === 'connected') this.clear(entry, 'disconnect');
      else if (pc.connectionState === 'disconnected') this.deadline(entry, 'disconnect', 8000, () => this.peerFailed(entry, lost));
      else if (['failed', 'closed'].includes(pc.connectionState)) this.peerFailed(entry, lost);
    });
    return entry;
  }

  // Signals for one device run in order. Two running at once would interleave
  // a description with the candidates that belong to it.
  queue(entry, work) {
    if (!this.current(entry)) return;
    if (entry.queued >= 256) { this.peerFailed(entry, 'connection.invalid'); return; }
    entry.queued += 1;
    entry.queue = entry.queue.then(() => this.current(entry) ? work() : undefined).catch(() => {
      if (this.current(entry)) this.peerFailed(entry, 'connection.invalid');
    }).finally(() => { entry.queued -= 1; });
  }

  signal(entry, data) {
    if (entry.admitted) this.control(entry, data.description ? 'sdp' : 'ice', data);
    else this.send({ protocol: this.protocol, ...data }, this.role === 'host' ? entry.id : null);
  }

  async offer(entry) {
    await entry.pc.setLocalDescription(transportDescription(await entry.pc.createOffer(), ROUTE));
    if (!this.current(entry)) return;
    entry.awaitingAnswer = true;
    this.signal(entry, { description: transportDescription(entry.pc.localDescription, ROUTE) });
  }

  // Either side may add a track once admitted. When both offer at once the
  // host's offer stands and the guest rolls its own back, then makes it again.
  async renegotiate(entry) {
    if (entry.pc.signalingState !== 'stable') return;
    await entry.pc.setLocalDescription(await entry.pc.createOffer());
    if (this.current(entry)) this.signal(entry, { description: transportDescription(entry.pc.localDescription, ROUTE) });
  }

  async negotiate(entry, value) {
    const description = this.description(value, this.media);
    const { pc } = entry;
    if (description.type === 'answer') {
      if (pc.signalingState === 'have-local-offer') await pc.setRemoteDescription(description);
      return;
    }
    const collided = pc.signalingState !== 'stable';
    if (collided && this.role === 'host') return;
    if (collided) await pc.setLocalDescription({ type: 'rollback' });
    await pc.setRemoteDescription(description);
    await pc.setLocalDescription(await pc.createAnswer());
    if (this.current(entry)) this.signal(entry, { description: transportDescription(pc.localDescription, ROUTE) });
  }

  control(entry, type, values = {}) {
    if (entry.dc?.readyState !== 'open') throw new Error('connection.direct-failed');
    entry.dc.send(JSON.stringify({ protocol: this.protocol, type, ...values }));
  }

  channel(entry, channel) {
    entry.dc = channel;
    const greeting = createChannelGreeting({
      current: () => this.current(entry),
      send: () => this.control(entry, 'hello'),
      failed: () => this.peerFailed(entry),
    });
    const gone = () => { if (this.current(entry)) this.peerFailed(entry, entry.admitted ? 'connection.lost' : 'connection.direct-failed'); };
    channel.addEventListener('open', () => greeting.open());
    channel.addEventListener('close', gone);
    // Chromium reports the other page closing as an error, ahead of the close event.
    channel.addEventListener('error', gone);
    channel.addEventListener('message', (event) => {
      if (!this.current(entry)) return;
      // A frame can arrive before this side's open callback, and this side's
      // hello has to come before any answer to it.
      if (!greeting.open()) return;
      const message = controlFrame(event.data, this.protocol);
      if (!message) return this.peerFailed(entry, 'connection.invalid');
      try { this.receive(entry, message, greeting); } catch { this.peerFailed(entry); }
    });
    if (channel.readyState === 'open') greeting.open();
  }

  receive(entry, message, greeting) {
    const hosting = this.role === 'host';
    if (message.type === 'hello') {
      if (!greeting.receive()) return;
      entry.hello = true;
      this.clear(entry, 'connect');
      if (hosting) { this.deadline(entry, 'request', TIMEOUT, () => this.peerFailed(entry)); return; }
      this.request(entry);
      this.state('guest.waiting');
      return;
    }
    if (!entry.hello) return this.peerFailed(entry, 'connection.invalid');
    if (entry.admitted) {
      if (message.type === 'app') return this.onMessage(entry.link, message.data);
      if (message.type === 'sdp') return this.queue(entry, () => this.negotiate(entry, message.description));
      // An offer that lost a collision leaves candidates nobody can place.
      if (message.type === 'ice') return this.queue(entry, () => this.candidate(entry, message.candidate).catch(() => {}));
      if (message.type === 'leave' && hosting) return this.removePeer(entry.id);
    }
    if (hosting && message.type === 'request' && !entry.approved) {
      if (entry.refused) return;
      if (entry.pending) {
        // The passphrase can be entered while the request is already waiting.
        if (message.proof && this.admits(message.proof)) this.approve(entry.id);
        return;
      }
      this.clear(entry, 'request');
      entry.note = message.note;
      entry.token = message.token;
      entry.pending = true;
      const known = this.grants.has(message.token);
      // A device coming back replaces the connection it lost, which this side
      // may not have noticed yet. One that is still connected is another tab.
      if (known) for (const old of this.members) if (old.token === entry.token && old.pc.connectionState !== 'connected') this.removePeer(old.id);
      if (!known && this.requireApproval && !this.admits(message.proof)) { this.requests(); return; }
      if (!this.approve(entry.id)) this.deny(entry.id, 'busy');
    } else if (hosting && message.type === 'approval-ack' && entry.approved) {
      if (entry.admitted) return;
      this.clear(entry, 'approval');
      this.admit(entry);
    } else if (!hosting && message.type === 'approved') {
      if (entry.approved) return;
      entry.approved = true;
      if (message.token) this.admissions.save(this.tool, this.code, ROUTE, message.token);
      this.control(entry, 'approval-ack');
      this.admit(entry);
      // Everything from here travels between the devices, so this side's place
      // in the introduction can be given back.
      const pairing = this.pairing;
      this.pairing = null;
      pairing?.close();
    } else if (!hosting && message.type === 'denied') this.stop('guest.denied');
    else if (!hosting && message.type === 'busy') this.stop('connection.busy');
    else if (!hosting && message.type === 'ended') this.stop('connection.ended');
    else this.peerFailed(entry, 'connection.invalid');
  }

  request(entry) {
    const token = this.admissions.read(this.tool, this.code, ROUTE);
    this.control(entry, 'request', { note: this.note, ...(token ? { token } : {}), ...(this.proof ? { proof: this.proof } : {}) });
  }

  /** On a device whose request is waiting: ask again, this time with the passphrase. */
  prove(proof) {
    if (this.role !== 'guest') return;
    this.proof = proof;
    for (const entry of this.peers.values()) if (entry.hello && !entry.approved) this.request(entry);
  }

  admit(entry) {
    entry.admitted = true;
    const live = () => this.current(entry) && entry.admitted;
    entry.link = {
      id: entry.id,
      note: entry.note,
      host: this.role === 'guest',
      pc: entry.pc,
      live,
      send: (data) => {
        if (!live()) return false;
        try { this.control(entry, 'app', { data }); return true; } catch { return false; }
      },
      buffered: () => entry.dc.bufferedAmount,
      lane: (label, options = { ordered: true }) => entry.pc.createDataChannel(label, options),
    };
    this.state(this.role === 'host' ? this.hostState() : 'guest.linked');
    this.roster();
    this.onLink(entry.link);
  }

  approve(id) {
    const entry = this.peers.get(id);
    if (this.role !== 'host' || !entry?.pending || this.full) return false;
    const token = this.grants.issue(entry.token);
    if (!token && this.requireApproval) { this.state('approval.limit'); return false; }
    entry.pending = false;
    entry.approved = true;
    entry.token = token;
    try { this.control(entry, 'approved', token ? { token } : {}); } catch { this.peerFailed(entry); return false; }
    this.deadline(entry, 'approval', TIMEOUT, () => this.peerFailed(entry));
    this.requests();
    this.roster();
    return true;
  }

  deny(id, reason = 'denied') {
    const entry = this.peers.get(id);
    if (this.role !== 'host' || !entry || entry.approved) return false;
    if (reason === 'denied') this.grants.revoke(entry.token);
    try { this.control(entry, reason); } catch {}
    entry.refused = true;
    entry.pending = false;
    this.requests();
    this.deadline(entry, 'denied', 250, () => this.removePeer(id));
    return true;
  }

  disconnect(id) {
    const entry = this.peers.get(id);
    if (this.role !== 'host' || !entry?.approved) return false;
    this.grants.revoke(entry.token);
    try { this.control(entry, 'ended'); } catch {}
    this.removePeer(id, 250);
    return true;
  }

  clear(entry, name) { clearTimeout(entry.timers.get(name)); entry.timers.delete(name); }
  deadline(entry, name, delay, callback) {
    this.clear(entry, name);
    entry.timers.set(name, setTimeout(() => {
      entry.timers.delete(name);
      if (this.current(entry)) callback();
    }, delay));
  }

  peerFailed(entry, key = 'connection.direct-failed') {
    if (!this.current(entry)) return;
    if (this.role === 'guest') this.stop(key);
    else this.removePeer(entry.id);
  }

  // `linger` lets a last frame leave before the connection under it closes.
  removePeer(id, linger = 0) {
    const entry = this.peers.get(id);
    if (!entry) return;
    this.peers.delete(id);
    const { admitted } = entry;
    entry.admitted = false;
    for (const timer of entry.timers.values()) clearTimeout(timer);
    entry.timers.clear();
    if (linger) setTimeout(() => entry.pc.close(), linger);
    else entry.pc.close();
    if (admitted) this.onUnlink(entry.link);
    if (this.role !== 'host') return;
    this.requests();
    this.roster();
    this.state(this.hostState());
  }

  stop(key = 'connection.stopped') {
    const { role, pairing } = this;
    const farewell = role === 'host' ? 'ended' : 'leave';
    let said = false;
    for (const entry of this.peers.values()) {
      if (role === 'host' || entry.admitted) try { this.control(entry, farewell); said = true; } catch {}
    }
    // Retire asynchronous work before closing anything that can emit events.
    this.revision += 1;
    this.role = null;
    this.code = null;
    this.discoverable = false;
    this.discoveryGroup = null;
    this.grants.clear();
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.retry = 0;
    this.cancelOpen?.();
    this.cancelOpen = null;
    this.pairing = null;
    for (const id of [...this.peers.keys()]) this.removePeer(id, said ? 250 : 0);
    pairing?.close();
    if (role === 'host') this.onDiscovery(null);
    if (role) this.onState(key, role);
  }
}

/**
 * Discovery advertisements belong to a live Room lease, not to a browser's
 * claim that it hosts a code. Runtime-shaped sockets and contexts exercise
 * hibernation, private binding calls, and withdrawals racing an async check.
 * Storage is deliberately unavailable: a future write must fail these cases.
 */

import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import worker, { Broadcast, Discovery, Inbox, Room } from '../../workers/rendezvous/worker.js';
import { DISCOVERY_SCOPE_HEADER } from '../../workers/rendezvous/discovery.js';
import { completeRefusal } from '../../workers/rendezvous/refusal.js';
import { broadcastCode } from '../../workers/rendezvous/broadcast.js';
import { groupIdentifier } from '../../shared/js/discovery-group.js';

const NativeResponse = globalThis.Response;
const nativePair = globalThis.WebSocketPair;
const nativeAutoPair = globalThis.WebSocketRequestResponsePair;
const SCOPE = 'a'.repeat(64);
const OTHER_SCOPE = 'b'.repeat(64);

class Socket {
  constructor() { this.readyState = 0; this.messages = []; this.attachment = null; this.tags = []; }
  accept() { this.readyState = 1; }
  close(code, reason) { this.readyState = 3; this.closed = { code, reason }; }
  send(message) {
    if (this.readyState !== 1 || this.failSend) throw new Error('closed socket');
    this.messages.push(JSON.parse(message));
  }
  serializeAttachment(value) { this.attachment = structuredClone(value); }
  deserializeAttachment() { return structuredClone(this.attachment); }
}

class Context {
  constructor() { this.sockets = []; this.tasks = []; }
  get storage() { throw new Error('discovery must not write storage'); }
  setWebSocketAutoResponse(pair) { this.autoResponse = pair; }
  acceptWebSocket(ws, tags) { ws.accept(); ws.tags = tags; this.sockets.push(ws); }
  getWebSockets(tag) { return this.sockets.filter((ws) => ws.readyState === 1 && (tag === undefined || ws.tags.includes(tag))); }
  waitUntil(promise) { this.tasks.push(promise); }
  async flush() { await Promise.all(this.tasks); this.tasks = []; }
}

before(() => {
  // Node reserves 101 for its transport; Workers adds the webSocket member.
  // Keeping every ordinary Response native still tests the actual HTTP gates.
  globalThis.Response = class extends NativeResponse {
    constructor(body, init) {
      if (init?.status === 101) {
        super(null, { status: 200 });
        Object.defineProperty(this, 'status', { value: 101 });
        this.webSocket = init.webSocket;
      } else super(body, init);
    }
  };
  globalThis.WebSocketPair = class {
    constructor() {
      const client = new Socket();
      const server = new Socket();
      client.peer = server;
      return { 0: client, 1: server };
    }
  };
  globalThis.WebSocketRequestResponsePair = class {
    constructor(request, response) { this.request = request; this.response = response; }
  };
});

after(() => {
  globalThis.Response = NativeResponse;
  if (nativePair === undefined) delete globalThis.WebSocketPair;
  else globalThis.WebSocketPair = nativePair;
  if (nativeAutoPair === undefined) delete globalThis.WebSocketRequestResponsePair;
  else globalThis.WebSocketRequestResponsePair = nativeAutoPair;
});

function system() {
  const rooms = new Map();
  const voiceRooms = new Map();
  const discoveries = new Map();
  const calls = [];
  const env = {
    LIMIT: { limit: async () => ({ success: true }) },
    ROOMS: {
      idFromName: (code) => code,
      get: (code) => ({ fetch: async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        calls.push({ target: 'room', code, request: request.clone() });
        return room(code).instance.fetch(request);
      } }),
    },
    DISCOVERY: {
      idFromName: (scope) => scope,
      get: (scope) => ({ fetch: async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        calls.push({ target: 'discovery', scope, request: request.clone() });
        return discovery(scope).instance.fetch(request);
      } }),
    },
  };
  for (const [binding, Type] of [['BROADCASTS', Broadcast], ['INBOXES', Inbox]]) {
    env[binding] = {
      idFromName: (code) => code,
      get: (code) => ({ fetch: async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        calls.push({ target: binding, code, request: request.clone() });
        return voice(binding, code, Type).instance.fetch(request);
      } }),
    };
  }
  function voice(binding, code, Type = binding === 'BROADCASTS' ? Broadcast : Inbox) {
    const id = binding + ':' + code;
    if (!voiceRooms.has(id)) { const ctx = new Context(); voiceRooms.set(id, { ctx, instance: new Type(ctx, env) }); }
    return voiceRooms.get(id);
  }
  function room(code) {
    if (!rooms.has(code)) { const ctx = new Context(); rooms.set(code, { ctx, instance: new Room(ctx, env) }); }
    return rooms.get(code);
  }
  function discovery(scope = SCOPE) {
    if (!discoveries.has(scope)) { const ctx = new Context(); discoveries.set(scope, { ctx, instance: new Discovery(ctx, env) }); }
    return discoveries.get(scope);
  }
  return { env, room, voice, discovery, calls };
}

async function host(s, code = 'brave-otter-42', scope = SCOPE, flags = '&local=1&discover=1') {
  const response = await s.room(code).instance.fetch(new Request(`https://room.internal/ws/${code}?role=host${flags}`, {
    headers: { Upgrade: 'websocket', [DISCOVERY_SCOPE_HEADER]: scope },
  }));
  assert.equal(response.status, 101);
  return response.webSocket.peer;
}

async function observer(s, scope = SCOPE) {
  const response = await s.discovery(scope).instance.fetch(new Request('https://discovery.internal/discover', {
    headers: { Upgrade: 'websocket', [DISCOVERY_SCOPE_HEADER]: scope },
  }));
  assert.equal(response.status, 101);
  return response.webSocket.peer;
}

const publication = (host) => host.messages.find((message) => message.type === 'host-ready').discovery;
const shares = (ws) => ws.messages.at(-1);
const publish = (s, ws, value, scope = SCOPE) => s.discovery(scope).instance.webSocketMessage(ws, JSON.stringify({ publish: value }));
const check = (s, code, claim) => s.room(code).instance.fetch(new Request('https://room.internal/_discovery/check', {
  method: 'POST', body: JSON.stringify(claim),
}));
const withdraw = (s, claim, scope = SCOPE) => s.discovery(scope).instance.fetch(new Request('https://discovery.internal/_discovery/withdraw', {
  method: 'POST', body: JSON.stringify(claim),
}));

function edgeRequest(path, address, extra = {}) {
  const headers = new Headers({ Upgrade: 'websocket', Origin: 'https://abox.tools', ...extra });
  if (address !== null) headers.set('CF-Connecting-IP', address);
  return new Request(`https://rendezvous.abox.tools${path}`, { headers });
}

async function edgeSocket(s, path, address, extra) {
  const response = await worker.fetch(edgeRequest(path, address, extra), s.env);
  assert.equal(response.status, 101);
  return response.webSocket.peer;
}

test('a page that closes first is answered', async () => {
  const s = system(), leaving = await observer(s), watching = await observer(s);
  s.discovery().instance.webSocketClose(leaving);
  assert.deepEqual(leaving.closed, { code: undefined, reason: undefined });
  assert.equal(watching.readyState, 1);
});

test('different IPv6 devices on one /64 find a live lease through the public Worker', async () => {
  const s = system();
  const address = '2606:4700:4700:ab::1111';
  const offered = await edgeSocket(s, '/ws/ipv6-room?role=host&local=1&discover=1', address);
  const publisher = await edgeSocket(s, '/discover', address);
  const scope = publisher.deserializeAttachment().scope;
  assert.equal(offered.deserializeAttachment().scope, scope);
  await publish(s, publisher, publication(offered), scope);
  const nearby = await edgeSocket(s, '/discover', '2606:4700:4700:AB:9876:5432:abcd:ef01', {
    Origin: 'https://ABOX.tools:443',
  });
  assert.equal(nearby.deserializeAttachment().scope, scope);
  assert.deepEqual(shares(nearby).list, [{ code: 'ipv6-room', local: true }]);
  const adjacent = await edgeSocket(s, '/discover', '2606:4700:4700:ac::1111');
  assert.notEqual(adjacent.deserializeAttachment().scope, scope);
  assert.deepEqual(shares(adjacent).list, []);
  const expanded = await edgeSocket(s, '/discover', '2606:4700:4700:00ab:0000:0000:0000:2222');
  assert.equal(expanded.deserializeAttachment().scope, scope);
  assert.deepEqual(shares(expanded).list, [{ code: 'ipv6-room', local: true }]);
  // Prefix matching changes only the list. A live Room still authorizes
  // the publication, and host closure still removes it from every observer.
  offered.close(1000, 'done');
  s.room('ipv6-room').instance.webSocketClose(offered);
  await s.room('ipv6-room').ctx.flush();
  assert.deepEqual(shares(nearby).list, []);
  assert.deepEqual(shares(expanded).list, []);
});

test('IPv6 prefix matching retains the page-origin and Room lease boundaries', async () => {
  const s = system();
  const offered = await edgeSocket(s, '/ws/origin-room?role=host&local=1&discover=1', '2606:4700::1234');
  const publisher = await edgeSocket(s, '/discover', '2606:4700:0:0:0:0:0:5678');
  const scope = publisher.deserializeAttachment().scope;
  await publish(s, publisher, publication(offered), scope);
  const preview = await edgeSocket(s, '/discover', '2606:4700::9abc', {
    Origin: 'https://pr-1.abox-preview.pages.dev',
  });
  const previewScope = preview.deserializeAttachment().scope;
  assert.notEqual(previewScope, scope);
  assert.deepEqual(shares(preview).list, []);
  await publish(s, preview, publication(offered), previewScope);
  assert.deepEqual(shares(preview).list, []);
  assert.deepEqual(shares(publisher).list, [{ code: 'origin-room', local: true }]);
  assert.equal((await worker.fetch(edgeRequest('/discover', '2606:4700::1111', {
    Origin: 'https://example.com',
  }), s.env)).status, 403);
});

test('IPv4 discovery keeps its exact address and original hash input', async () => {
  const s = system();
  const observer = await edgeSocket(s, '/discover', '1.2.3.4', {
    'CF-Connecting-IPv6': '2606:4700::1111',
  });
  const bytes = new TextEncoder().encode('https://abox.tools\n1.2.3.4');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const expected = [...digest].map((n) => n.toString(16).padStart(2, '0')).join('');
  assert.equal(observer.deserializeAttachment().scope, expected);
  const adjacent = await edgeSocket(s, '/discover', '1.2.3.5');
  const ipv6 = await edgeSocket(s, '/discover', '2606:4700::1111');
  assert.notEqual(adjacent.deserializeAttachment().scope, expected);
  assert.notEqual(ipv6.deserializeAttachment().scope, expected);
});

test('camera and text rooms can share a name while their discovery leases stay separate', async () => {
  const s = system(), address = '1.2.3.4';
  const text = await edgeSocket(s, '/ws/kitchen?role=host&local=1&discover=1', address);
  const camera = await edgeSocket(s, '/ws/kitchen?role=host&local=1&discover=1&tool=remote-camera', address);
  const textList = await edgeSocket(s, '/discover', address);
  const cameraList = await edgeSocket(s, '/discover?tool=remote-camera', address);
  const textScope = textList.deserializeAttachment().scope;
  const cameraScope = cameraList.deserializeAttachment().scope;
  assert.notEqual(cameraScope, textScope);
  assert.equal(publication(camera).tool, 'remote-camera');
  await publish(s, textList, publication(text), textScope);
  await publish(s, cameraList, publication(text), cameraScope);
  assert.deepEqual(shares(cameraList).list, []);
  await publish(s, cameraList, publication(camera), cameraScope);
  assert.deepEqual(shares(cameraList), { type: 'shares', tool: 'remote-camera', list: [{ code: 'kitchen', local: true }] });
  assert.deepEqual(shares(textList), { type: 'shares', list: [{ code: 'kitchen', local: true }] });
  assert.equal((await check(s, 'remote-camera:kitchen', { ...publication(camera), scope: cameraScope, tool: 'share-text' })).status, 403);
  await withdraw(s, { ...publication(camera), tool: 'share-text' }, cameraScope);
  assert.equal(shares(cameraList).list.length, 1);
  camera.close(1000, 'done');
  s.room('remote-camera:kitchen').instance.webSocketClose(camera);
  await s.room('remote-camera:kitchen').ctx.flush();
  assert.deepEqual(shares(cameraList).list, []);
  assert.equal(shares(textList).list.length, 1);
});

test('tab video signaling never reaches a same-code text or camera host', async () => {
  const s = system(), address = '1.2.3.4';
  const code = 'tab-same-code';
  const text = await edgeSocket(s, `/ws/${code}?role=host`, address);
  const camera = await edgeSocket(s, `/ws/${code}?role=host&tool=remote-camera`, address);
  const tab = await edgeSocket(s, `/ws/${code}?role=host&tool=share-tab`, address);
  const viewer = await edgeSocket(s, `/ws/${code}?role=viewer&tool=share-tab`, address);
  const room = s.room(`share-tab:${code}`).instance;
  const data = { protocol: 'share-tab-v1', dial: true };
  room.webSocketMessage(viewer, JSON.stringify({ data }));
  assert.deepEqual(tab.messages.at(-1), { type: 'signal', from: viewer.deserializeAttachment().id, data });
  assert.deepEqual(text.messages, []);
  assert.deepEqual(camera.messages, []);
  room.webSocketMessage(tab, JSON.stringify({ to: viewer.deserializeAttachment().id, data: { answer: 'tab-only' } }));
  assert.deepEqual(viewer.messages.at(-1), { type: 'signal', data: { answer: 'tab-only' } });
  const collision = await edgeSocket(s, `/ws/${code}?role=host&tool=share-tab`, address);
  assert.equal(collision.closed.code, 4409);
  assert.equal(text.readyState, 1);
  assert.equal(camera.readyState, 1);
});

test('a tab room has no discoverable lease unless the host explicitly opts in to both local flags', async () => {
  const s = system(), address = '1.2.3.4';
  const listed = await edgeSocket(s, '/discover?tool=share-tab', address);
  const scope = listed.deserializeAttachment().scope;
  const textList = await edgeSocket(s, '/discover', address);
  const cameraList = await edgeSocket(s, '/discover?tool=remote-camera', address);
  for (const [code, flags] of [['tab-ordinary', ''], ['tab-local-only', '&local=1'], ['tab-discover-only', '&discover=1']]) {
    const tab = await edgeSocket(s, `/ws/${code}?role=host&tool=share-tab${flags}`, address);
    assert.deepEqual(tab.messages, [], code);
    const attachment = tab.deserializeAttachment();
    assert.equal(attachment.role, 'host');
    assert.equal(attachment.tool, 'share-tab');
    assert.equal(attachment.transport, 'direct');
    assert.equal(attachment.transportPinned, false);
    assert.equal(attachment.local, flags.includes('local=1'));
    assert.match(attachment.generation, /^[a-f0-9-]{36}$/);
    const claim = { code, lease: 'x'.repeat(36), tool: 'share-tab', scope };
    assert.equal((await check(s, `share-tab:${code}`, claim)).status, 403);
    await publish(s, listed, claim, scope);
    assert.deepEqual(shares(listed).list, []);
  }
  const optedIn = await edgeSocket(s, '/ws/tab-offered?role=host&tool=share-tab&local=1&discover=1', address);
  const claim = publication(optedIn);
  assert.equal(claim.tool, 'share-tab');
  await publish(s, listed, claim, scope);
  assert.deepEqual(shares(listed), { type: 'shares', tool: 'share-tab', list: [{ code: 'tab-offered', local: true }] });
  await publish(s, textList, claim, textList.deserializeAttachment().scope);
  await publish(s, cameraList, claim, cameraList.deserializeAttachment().scope);
  assert.deepEqual(shares(textList).list, []);
  assert.deepEqual(shares(cameraList).list, []);
});

test('a folder-sync room lists only in its own directory and is refused a relay', async () => {
  const s = system(), address = '1.2.3.4';
  const listed = await edgeSocket(s, '/discover?tool=folder-sync', address);
  const scope = listed.deserializeAttachment().scope;
  const tabList = await edgeSocket(s, '/discover?tool=share-tab', address);
  const textList = await edgeSocket(s, '/discover', address);
  const offered = await edgeSocket(s, '/ws/sync-offered?role=host&tool=folder-sync&transport=direct&local=1&discover=1', address);
  assert.equal(offered.deserializeAttachment().tool, 'folder-sync');
  const claim = publication(offered);
  assert.equal(claim.tool, 'folder-sync');
  await publish(s, listed, claim, scope);
  assert.deepEqual(shares(listed), { type: 'shares', tool: 'folder-sync', list: [{ code: 'sync-offered', local: true }] });
  await publish(s, tabList, claim, tabList.deserializeAttachment().scope);
  await publish(s, textList, claim, textList.deserializeAttachment().scope);
  assert.deepEqual(shares(tabList).list, []);
  assert.deepEqual(shares(textList).list, []);
  // Direct only: no deployment setting can hand this tool relay credentials.
  const relayed = await edgeSocket(s, '/ws/sync-relayed?role=host&tool=folder-sync&transport=relay', address);
  assert.equal(relayed.closed.code, 4413);
  s.env.RELAY_TOOLS = 'share-text,folder-sync';
  const allowed = await edgeSocket(s, '/ws/sync-allowed?role=host&tool=folder-sync&transport=relay', address);
  assert.equal(allowed.closed.code, 4413);
});

test('each tool on peer-room.js has rooms and a list of its own and is refused a relay', async () => {
  for (const tool of ['barcode-to-computer', 'camera-monitor', 'device-speed-test', 'presentation-remote', 'remote-shutter',
    'scan-to-computer', 'shared-whiteboard', 'synced-playback', 'wifi-chat']) {
    const s = system(), address = '1.2.3.4';
    const listed = await edgeSocket(s, `/discover?tool=${tool}`, address);
    const offered = await edgeSocket(s, `/ws/offered?role=host&tool=${tool}&transport=direct&local=1&discover=1`, address);
    await publish(s, listed, publication(offered), listed.deserializeAttachment().scope);
    assert.deepEqual(shares(listed), { type: 'shares', tool, list: [{ code: 'offered', local: true }] });
    s.env.RELAY_TOOLS = `share-text,${tool}`;
    const relayed = await edgeSocket(s, `/ws/relayed?role=host&tool=${tool}&transport=relay`, address);
    assert.equal(relayed.closed.code, 4413);
  }
});

test('only cached non-local text rooms retain the viewer-only once-per-socket relay fallback', async () => {
  for (const tool of ['share-text', 'remote-camera', 'share-tab']) {
    const s = system(), address = '1.2.3.4';
    const code = 'relay-check';
    const host = await edgeSocket(s, `/ws/${code}?role=host&tool=${tool}`, address);
    const viewer = await edgeSocket(s, `/ws/${code}?role=viewer&tool=${tool}`, address);
    const key = tool === 'share-text' ? code : `${tool}:${code}`;
    const room = s.room(key);
    const relayed = [];
    const answer = { type: 'relay', iceServers: null };
    room.instance.relay = async (socket) => { relayed.push(socket); socket.send(JSON.stringify(answer)); };
    await room.instance.webSocketMessage(host, JSON.stringify({ relay: true }));
    assert.equal(relayed.length, 0, tool);
    const hostMessages = host.messages.length;
    await room.instance.webSocketMessage(viewer, JSON.stringify({ relay: true }));
    if (tool !== 'share-text') {
      assert.deepEqual(relayed, [], tool);
      assert.equal(host.messages.length, hostMessages);
      continue;
    }
    assert.deepEqual(relayed, [viewer]);
    assert.deepEqual(viewer.messages.at(-1), answer);
    assert.equal(host.messages.length, hostMessages);
    assert.equal(viewer.deserializeAttachment().relayed, true);
    room.instance = new Room(room.ctx, s.env);
    room.instance.relay = async (socket) => { relayed.push(socket); };
    await room.instance.webSocketMessage(viewer, JSON.stringify({ relay: true }));
    assert.equal(relayed.length, 1, tool);
    const data = { candidate: 'opaque-setup' };
    room.instance.webSocketMessage(viewer, JSON.stringify({ data }));
    assert.deepEqual(host.messages.at(-1), { type: 'signal', from: viewer.deserializeAttachment().id, data });
  }
});

test('unknown tool namespaces never reach a room or discovery object', async () => {
  const s = system();
  for (const tool of ['', 'unknown', 'REMOTE-CAMERA', 'SHARE-TAB']) {
    for (const path of ['/discover', '/ws/kitchen?role=host']) {
      const separator = path.includes('?') ? '&' : '?';
      assert.equal((await worker.fetch(edgeRequest(`${path}${separator}tool=${tool}`, '1.2.3.4'), s.env)).status, 400);
    }
  }
  assert.equal(s.calls.length, 0);
});

test('Room pins the host transport and rejects incompatible or malformed invitations', async () => {
  const s = system(), address = '1.2.3.4';
  for (const tool of ['share-text', 'share-tab', 'remote-camera']) {
    const suffix = `&tool=${tool}`;
    const owner = await edgeSocket(s, `/ws/policy?role=host&transport=relay${suffix}`, address);
    assert.equal(owner.messages[0].transport, 'relay');
    for (const mode of ['', '&transport=direct']) {
      const refused = await edgeSocket(s, `/ws/policy?role=viewer${mode}${suffix}`, address);
      assert.equal(refused.closed.code, 4412);
    }
    const accepted = await edgeSocket(s, `/ws/policy?role=viewer&transport=relay${suffix}`, address);
    assert.equal(accepted.messages.at(-1).transport, 'relay');
    const key = tool === 'share-text' ? 'policy' : `${tool}:policy`;
    const room = s.room(key);
    room.instance = new Room(room.ctx, s.env);
    for (const socket of [owner, accepted]) {
      await room.instance.webSocketMessage(socket, JSON.stringify({ type: 'relay-request', id: 'test-1' }));
      assert.deepEqual(socket.messages.at(-1), { type: 'relay-credentials', id: 'test-1', error: 'unavailable' });
    }
  }
  for (const query of ['transport=RELAY', 'transport=', 'transport=relay&transport=direct']) {
    assert.equal((await worker.fetch(edgeRequest(`/ws/invalid?role=host&${query}`, address), s.env)).status, 400);
  }
});

test('explicit Direct never grants modern or legacy relay credentials', async () => {
  const s = system(), address = '1.2.3.4';
  for (const flags of ['&transport=direct', '&local=1']) {
    const code = flags.includes('local') ? 'local-policy' : 'direct-policy';
    const owner = await edgeSocket(s, `/ws/${code}?role=host${flags}`, address);
    const viewer = await edgeSocket(s, `/ws/${code}?role=viewer`, address);
    const room = s.room(code).instance;
    room.relay = () => { throw new Error('Direct must not request credentials'); };
    for (const socket of [owner, viewer]) {
      await room.webSocketMessage(socket, JSON.stringify({ type: 'relay-request', id: 'denied' }));
      assert.equal(socket.messages.at(-1).error, 'forbidden');
    }
    await room.webSocketMessage(viewer, JSON.stringify({ relay: true }));
    assert.equal(viewer.deserializeAttachment().relayed, undefined);
  }
});

test('relay admission honors per-service enablement and the concurrent viewer cap', async () => {
  const s = system(), address = '1.2.3.4';
  s.env.RELAY_TOOLS = 'share-text';
  const disabled = await edgeSocket(s, '/ws/no-relay?role=host&tool=share-tab&transport=relay', address);
  assert.equal(disabled.closed.code, 4413);
  s.env.RELAY_MAX_PEERS = '1';
  await edgeSocket(s, '/ws/capped?role=host&transport=relay', address);
  const first = await edgeSocket(s, '/ws/capped?role=viewer&transport=relay', address);
  assert.equal(first.readyState, 1);
  const second = await edgeSocket(s, '/ws/capped?role=viewer&transport=relay', address);
  assert.equal(second.closed.code, 4429);
});

test('nearby transport comes from the live host, never a publisher claim', async () => {
  const s = system();
  const direct = await host(s, 'direct');
  const relay = await host(s, 'relay', SCOPE, '&local=1&discover=1&transport=relay');
  const publisher = await observer(s);
  await publish(s, publisher, { ...publication(direct), transport: 'relay' });
  assert.deepEqual(shares(publisher).list, [{ code: 'direct', local: true }]);
  await publish(s, publisher, { ...publication(relay), transport: 'direct' });
  assert.deepEqual(shares(publisher).list, [{ code: 'relay', local: true, transport: 'relay' }]);
  s.discovery().instance = new Discovery(s.discovery().ctx, s.env);
  await s.discovery().instance.webSocketMessage(publisher, JSON.stringify({ refresh: true }));
  assert.deepEqual(shares(publisher).list, [{ code: 'relay', local: true, transport: 'relay' }]);
});

test('Cloudflare Pseudo IPv4 overwrite mode joins the preserved public IPv6 /64', async () => {
  const s = system();
  const offered = await edgeSocket(s, '/ws/pseudo-room?role=host&local=1&discover=1', '240.16.0.1', {
    'CF-Connecting-IPv6': '2606:4700:4700:ab::1111',
  });
  const publisher = await edgeSocket(s, '/discover', '250.32.0.2', {
    'CF-Connecting-IPv6': '2606:4700:4700:00ab:9876:5432:abcd:ef01',
  });
  const scope = publisher.deserializeAttachment().scope;
  assert.equal(offered.deserializeAttachment().scope, scope);
  await publish(s, publisher, publication(offered), scope);
  const nearby = await edgeSocket(s, '/discover', '2606:4700:4700:ab::2222');
  assert.equal(nearby.deserializeAttachment().scope, scope);
  assert.deepEqual(shares(nearby).list, [{ code: 'pseudo-room', local: true }]);
});

test('an alternate IPv6 header cannot repair an absent or invalid edge address', async () => {
  const s = system();
  for (const address of [null, '', 'not-an-ip', '1.2.3.999', '001.2.3.4',
    '10.1.2.3', '224.0.0.1', '239.1.2.3', '240.999.0.1']) {
    const response = await worker.fetch(edgeRequest('/discover', address, {
      'CF-Connecting-IPv6': '2606:4700::1111',
    }), s.env);
    assert.equal(response.status, 403, String(address));
  }
  for (const alternate of ['', '1.2.3.4', 'fc00::1', 'fe80::1', '2001:db8::1',
    '2a06:98c0:3600::103', 'not-an-ip', '2606:4700::1111,2606:4700::2222']) {
    const response = await worker.fetch(edgeRequest('/discover', '240.16.0.1', {
      'CF-Connecting-IPv6': alternate,
    }), s.env);
    assert.equal(response.status, 403, alternate);
  }
  assert.equal((await worker.fetch(edgeRequest('/discover', '240.16.0.1'), s.env)).status, 403);
  for (const address of ['2606:4700::1111', '2a06:98c0:3600::103', '240.16.0.1']) {
    assert.equal((await worker.fetch(edgeRequest('/discover', address, {
      'CF-Connecting-IPv6': '2606:4700::1111', 'CF-Worker': 'example.com',
    }), s.env)).status, 403, address);
  }
  assert.equal(s.calls.length, 0);
});

test('only an explicitly discoverable local host receives a server-issued lease', async () => {
  const s = system();
  const offered = await host(s);
  const claim = publication(offered);
  assert.equal(claim.code, 'brave-otter-42');
  assert.match(claim.lease, /^[a-f0-9-]{36}$/);
  assert.deepEqual(Object.keys(claim).sort(), ['code', 'lease']);
  assert.equal(offered.deserializeAttachment().scope, SCOPE);
  for (const [code, flags] of [['ordinary', ''], ['local-only', '&local=1'], ['direct-discover', '&discover=1']]) {
    const plain = await host(s, code, SCOPE, flags);
    assert.deepEqual(plain.messages, []);
    const attachment = plain.deserializeAttachment();
    assert.equal(attachment.role, 'host');
    assert.equal(attachment.transport, 'direct');
    assert.equal(attachment.local, flags.includes('local=1'));
    assert.equal(attachment.lease, undefined);
    assert.equal((await check(s, code, { code, lease: claim.lease, scope: SCOPE })).status, 403);
  }
  const unscoped = await s.room('unscoped').instance.fetch(new Request('https://room.internal/ws/unscoped?role=host&local=1&discover=1'));
  assert.equal(unscoped.status, 101);
  assert.deepEqual(unscoped.webSocket.peer.messages, []);
  assert.equal(unscoped.webSocket.peer.deserializeAttachment().role, 'host');
  assert.equal(unscoped.webSocket.peer.deserializeAttachment().lease, undefined);
  const collision = completeRefusal(await s.room(claim.code).instance.fetch(new Request(`https://room.internal/ws/${claim.code}?role=host&local=1&discover=1`, {
    headers: { [DISCOVERY_SCOPE_HEADER]: SCOPE },
  })));
  assert.equal(collision.webSocket.peer.closed.code, 4409);
});

test('Room authenticates the live lease, exact code, exact scope, and host flags', async () => {
  const s = system();
  const live = await host(s);
  const claim = { ...publication(live), scope: SCOPE };
  assert.equal((await check(s, claim.code, claim)).status, 204);
  assert.equal((await check(s, claim.code, { ...claim, code: 'another' })).status, 403);
  assert.equal((await check(s, claim.code, { ...claim, lease: 'x'.repeat(36) })).status, 403);
  assert.equal((await check(s, claim.code, { ...claim, scope: OTHER_SCOPE })).status, 403);
  assert.equal((await check(s, claim.code, { ...claim, lease: '' })).status, 400);
  live.close(1000, 'gone');
  assert.equal((await check(s, claim.code, claim)).status, 403);
  assert.equal((await s.room(claim.code).instance.fetch(new Request('https://room.internal/_discovery/check'))).status, 404);
  assert.equal((await s.room(claim.code).instance.fetch(new Request('https://room.internal/_discovery/check', { method: 'POST', body: '{' }))).status, 400);
});

test('an observer publishes only a real lease and snapshots contain only the room code and local flag', async () => {
  const s = system();
  const live = await host(s);
  const sender = await observer(s);
  const viewer = await observer(s);
  assert.deepEqual(shares(viewer), { type: 'shares', list: [] });
  await publish(s, sender, { code: 'phantom', lease: 'x'.repeat(36) });
  assert.deepEqual(shares(viewer).list, []);
  await publish(s, sender, { ...publication(live), lease: 'x'.repeat(36) });
  assert.deepEqual(shares(viewer).list, []);
  await publish(s, sender, { ...publication(live), scope: OTHER_SCOPE, name: 'not advertised', size: 100 });
  assert.deepEqual(shares(viewer), { type: 'shares', list: [{ code: 'brave-otter-42', local: true }] });
  assert.deepEqual(Object.keys(sender.deserializeAttachment().publication).sort(), ['code', 'lease', 'verified']);
  const checks = s.calls.filter((call) => call.target === 'room' && new URL(call.request.url).pathname === '/_discovery/check');
  assert.ok(checks.length >= 3);
  for (const call of checks) {
    assert.equal(new URL(call.request.url).search, '');
    assert.equal(call.request.url.includes(publication(live).lease), false);
  }
  assert.equal((await checks.at(-1).request.json()).scope, SCOPE);
  const stranger = await observer(s, OTHER_SCOPE);
  await publish(s, stranger, publication(live), OTHER_SCOPE);
  assert.deepEqual(shares(stranger).list, []);
});

test('duplicate publications list one code and unpublishing removes only that observer lease', async () => {
  const s = system();
  const live = await host(s);
  const first = await observer(s);
  const second = await observer(s);
  await publish(s, first, publication(live));
  await publish(s, second, publication(live));
  assert.equal(shares(second).list.length, 1);
  await publish(s, first, null);
  assert.equal(shares(second).list.length, 1);
  await publish(s, second, null);
  assert.deepEqual(shares(second).list, []);
});

test('hibernation retains verified lists and keepalives entirely through attachments', async () => {
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const watching = await observer(s);
  await publish(s, publisher, publication(live));
  const state = s.discovery();
  state.instance = new Discovery(state.ctx, s.env);
  const room = s.room('brave-otter-42');
  room.instance = new Room(room.ctx, s.env);
  const joined = await observer(s);
  assert.deepEqual(shares(joined).list, [{ code: 'brave-otter-42', local: true }]);
  assert.equal(state.ctx.autoResponse.request, 'ping');
  assert.equal(state.ctx.autoResponse.response, 'pong');
  assert.equal(room.ctx.autoResponse.request, 'ping');
  assert.equal(room.ctx.autoResponse.response, 'pong');
  const messages = watching.messages.length;
  await state.instance.webSocketMessage(watching, 'ping');
  assert.equal(watching.messages.length, messages);
  await publish(s, publisher, null);
  assert.deepEqual(shares(watching).list, []);
});

test('closing the live host authoritatively removes advertisements without a browser unpublish', async () => {
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const watching = await observer(s);
  await publish(s, publisher, publication(live));
  live.close(1000, 'gone');
  const room = s.room('brave-otter-42');
  room.instance.webSocketClose(live);
  await room.ctx.flush();
  assert.deepEqual(shares(watching).list, []);
  assert.equal(publisher.deserializeAttachment().publication, null);
  const withdrawals = s.calls.filter((call) => call.target === 'discovery');
  assert.equal(withdrawals.length, 1);
  assert.equal(new URL(withdrawals[0].request.url).search, '');
  room.instance.webSocketError(live);
  await room.ctx.flush();
  assert.equal(s.calls.filter((call) => call.target === 'discovery').length, 1);
  const fresh = await host(s);
  assert.notEqual(publication(fresh).lease, publication(live).lease);
  await publish(s, publisher, publication(live));
  assert.deepEqual(shares(watching).list, []);
});

function holdRoomCheck(s) {
  const get = s.env.ROOMS.get;
  let release;
  let reached;
  const checked = new Promise((resolve) => { reached = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  s.env.ROOMS.get = (code) => ({ fetch: async (input, init) => {
    const response = await get(code).fetch(input, init);
    reached();
    await held;
    return response;
  } });
  return { checked, release };
}

test('a host withdrawal cancels a pending verified result before it can advertise', async () => {
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const watching = await observer(s);
  const held = holdRoomCheck(s);
  const pending = publish(s, publisher, publication(live));
  await held.checked;
  assert.equal(publisher.deserializeAttachment().publication.verified, false);
  assert.deepEqual(shares(watching).list, []);
  live.close(1000, 'gone');
  const room = s.room('brave-otter-42');
  room.instance.webSocketClose(live);
  await room.ctx.flush();
  assert.equal(publisher.deserializeAttachment().publication, null);
  held.release();
  await pending;
  assert.deepEqual(shares(watching).list, []);
});

test('unpublish, socket close, and socket error cancel an in-flight lease check', async () => {
  for (const action of ['unpublish', 'close', 'error']) {
    const s = system();
    const live = await host(s);
    const publisher = await observer(s);
    const watching = await observer(s);
    const held = holdRoomCheck(s);
    const pending = publish(s, publisher, publication(live));
    await held.checked;
    if (action === 'unpublish') await publish(s, publisher, null);
    else {
      publisher.close(1000, action);
      s.discovery().instance[action === 'close' ? 'webSocketClose' : 'webSocketError'](publisher);
    }
    held.release();
    await pending;
    assert.deepEqual(shares(watching).list, [], action);
    assert.equal(publisher.deserializeAttachment()?.publication ?? null, null);
  }
});

test('a later publish wins over a stale check even when both leases remain valid', async () => {
  const s = system();
  const first = await host(s, 'first');
  const second = await host(s, 'second');
  const publisher = await observer(s);
  const watching = await observer(s);
  const originalGet = s.env.ROOMS.get;
  const held = holdRoomCheck(s);
  const pending = publish(s, publisher, publication(first));
  await held.checked;
  s.env.ROOMS.get = originalGet;
  await publish(s, publisher, publication(second));
  held.release();
  await pending;
  assert.deepEqual(shares(watching).list, [{ code: 'second', local: true }]);
});

test('observer closure and failed sends remove verified publications for other observers', async () => {
  for (const action of ['close', 'error', 'send']) {
    const s = system();
    const live = await host(s);
    const publisher = await observer(s);
    const watching = await observer(s);
    await publish(s, publisher, publication(live));
    if (action === 'send') { publisher.failSend = true; s.discovery().instance.broadcast(); }
    else {
      publisher.close(1000, action);
      s.discovery().instance[action === 'close' ? 'webSocketClose' : 'webSocketError'](publisher);
    }
    assert.equal(publisher.deserializeAttachment(), null);
    assert.deepEqual(shares(watching).list, [], action);
  }
});

test('withdrawal of an old lease cannot remove a newly hosted instance of the same code', async () => {
  const s = system();
  const old = await host(s);
  const oldClaim = publication(old);
  old.close(1000, 'gone');
  s.room(oldClaim.code).instance.webSocketClose(old);
  await s.room(oldClaim.code).ctx.flush();
  const fresh = await host(s);
  const publisher = await observer(s);
  await publish(s, publisher, publication(fresh));
  await withdraw(s, oldClaim);
  assert.deepEqual(shares(publisher).list, [{ code: oldClaim.code, local: true }]);
});

test('manual refresh revalidates unique leases and repairs a missed host withdrawal', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const duplicate = await observer(s);
  const watching = await observer(s);
  await publish(s, publisher, publication(live));
  await publish(s, duplicate, publication(live));
  const before = s.calls.length;
  await s.discovery().instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
  assert.equal(s.calls.length - before, 1);
  assert.equal(shares(watching).list.length, 1);
  // A binding failure could lose Room's withdrawal; refresh must consult
  // the live socket again rather than trusting its old verified attachment.
  live.close(1000, 'gone');
  now += 10000;
  await s.discovery().instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
  assert.deepEqual(shares(watching).list, []);
  assert.equal(publisher.deserializeAttachment().publication, null);
  assert.equal(duplicate.deserializeAttachment().publication, null);
});

test('a directory rechecks its leases once per interval and answers the rest from its list', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const watching = await observer(s);
  await publish(s, publisher, publication(live));
  const refresh = () => s.discovery().instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
  const before = s.calls.length;
  await refresh();
  assert.equal(s.calls.length - before, 1);
  const heard = watching.messages.length, others = publisher.messages.length;
  live.close(1000, 'gone');
  for (let i = 0; i < 5; i += 1) { now += 1000; await refresh(); }
  assert.equal(s.calls.length - before, 1, 'no further check inside the interval');
  assert.equal(watching.messages.length, heard + 5, 'whoever asks still hears the list');
  assert.equal(publisher.messages.length, others, 'and nobody else is sent it again');
  assert.deepEqual(shares(watching).list, [{ code: 'brave-otter-42', local: true }]);
  now += 5000;
  await refresh();
  assert.equal(s.calls.length - before, 2);
  assert.deepEqual(shares(watching).list, []);
});

test('a refresh while a recheck is in flight starts no other, and both askers hear the list', async () => {
  const s = system();
  const live = await host(s);
  const publisher = await observer(s);
  const first = await observer(s);
  const second = await observer(s);
  await publish(s, publisher, publication(live));
  const originalGet = s.env.ROOMS.get;
  const held = holdRoomCheck(s);
  const before = s.calls.length;
  const pending = s.discovery().instance.webSocketMessage(first, JSON.stringify({ refresh: true }));
  await held.checked;
  await s.discovery().instance.webSocketMessage(second, JSON.stringify({ refresh: true }));
  assert.equal(s.calls.length - before, 1);
  assert.deepEqual(shares(second).list, [{ code: 'brave-otter-42', local: true }]);
  s.env.ROOMS.get = originalGet;
  held.release();
  await pending;
  assert.deepEqual(shares(first).list, [{ code: 'brave-otter-42', local: true }]);
});

test('the interval governs rechecks, not a new publication or another directory', async () => {
  const s = system();
  const watching = await observer(s);
  await s.discovery().instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
  const live = await host(s);
  const publisher = await observer(s);
  await publish(s, publisher, publication(live));
  assert.deepEqual(shares(watching).list, [{ code: 'brave-otter-42', local: true }], 'a new listing is checked and shown at once');
  const elsewhere = await host(s, 'other-room', OTHER_SCOPE);
  const neighbour = await observer(s, OTHER_SCOPE);
  await publish(s, neighbour, publication(elsewhere), OTHER_SCOPE);
  elsewhere.close(1000, 'gone');
  await s.discovery(OTHER_SCOPE).instance.webSocketMessage(neighbour, JSON.stringify({ refresh: true }));
  assert.deepEqual(shares(neighbour).list, [], 'each directory keeps its own time');
});

test('a stale refresh result cannot remove a newly verified lease', async () => {
  const s = system();
  const old = await host(s);
  const publisher = await observer(s);
  const watching = await observer(s);
  await publish(s, publisher, publication(old));
  old.close(1000, 'gone');
  const originalGet = s.env.ROOMS.get;
  const held = holdRoomCheck(s);
  const pending = s.discovery().instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
  await held.checked;
  const fresh = await host(s);
  s.env.ROOMS.get = originalGet;
  await publish(s, publisher, publication(fresh));
  held.release();
  await pending;
  assert.equal(publisher.deserializeAttachment().publication.lease, publication(fresh).lease);
  assert.deepEqual(shares(watching).list, [{ code: 'brave-otter-42', local: true }]);
});

test('discovery bounds observers, listed shares, messages, and updates per socket', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), seated = [];
  for (let i = 0; i < 64; i += 1) seated.push(await observer(s));
  const excess = await observer(s);
  assert.equal(excess.readyState, 1);
  assert.equal(seated[0].closed.code, 4429);
  assert.equal(s.discovery().instance.observers().length, 64);
  const listSystem = system();
  const watching = await observer(listSystem);
  for (let i = 0; i < 33; i += 1) {
    const live = await host(listSystem, `room-${i}`);
    const publisher = await observer(listSystem);
    await publish(listSystem, publisher, publication(live));
  }
  assert.equal(shares(watching).list.length, 32);
  const before = listSystem.calls.length;
  const instance = listSystem.discovery().instance;
  for (const message of [new ArrayBuffer(1), 'x'.repeat(513), '{', 'null', '[]',
    JSON.stringify({ publish: { code: '', lease: 'x'.repeat(36) } }),
    JSON.stringify({ publish: { code: 'room-0', lease: '' } })]) await instance.webSocketMessage(watching, message);
  assert.equal(listSystem.calls.length, before);
  assert.equal(watching.deserializeAttachment().updates, 0);
  // Slowly enough for the rolling window: this is the per-connection allowance.
  for (let i = 0; i < 120; i += 1) {
    if (i % 100 === 0) now += 10000;
    await publish(listSystem, watching, null);
  }
  assert.equal(watching.readyState, 1);
  await publish(listSystem, watching, null);
  assert.equal(watching.closed.code, 4429);
  assert.equal(watching.closed.reason, 'too-many-updates');
  assert.equal(watching.deserializeAttachment(), null);
});

test('a discovery socket over its frame window is closed, whatever it sent', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  for (const frame of ['{}', '{"unknown":true}', 'not json', '[]', 'null', 'x'.repeat(513), new ArrayBuffer(1),
    JSON.stringify({ publish: { code: '', lease: '' } })]) {
    const s = system(), watching = await observer(s), { instance } = s.discovery();
    for (let i = 0; i < 120; i += 1) await instance.webSocketMessage(watching, frame);
    assert.equal(watching.readyState, 1, String(frame).slice(0, 20));
    await instance.webSocketMessage(watching, frame);
    assert.equal(watching.closed?.code, 4429, String(frame).slice(0, 20));
    assert.equal(watching.closed.reason, 'too-many-frames');
    assert.equal(watching.deserializeAttachment(), null);
    now += 10000;
  }
  const s = system(), steady = await observer(s), { instance } = s.discovery();
  for (let round = 0; round < 3; round += 1) {
    for (let i = 0; i < 120; i += 1) await instance.webSocketMessage(steady, '{}');
    now += 10000;
  }
  assert.equal(steady.readyState, 1, 'the window rolls');
  assert.equal(steady.deserializeAttachment().updates, 0, 'and ignored frames still spend no update');
  for (let i = 0; i < 500; i += 1) await instance.webSocketMessage(steady, 'ping');
  assert.equal(steady.readyState, 1, 'keepalives are not frames');
  // Attachments written by the previous deployment have neither field.
  const { window: unusedWindow, frames: unusedFrames, ...older } = steady.deserializeAttachment();
  steady.serializeAttachment(older);
  await instance.webSocketMessage(steady, '{}');
  assert.equal(steady.deserializeAttachment().frames, 1);
});

test('public requests cannot forge a Room lease or reach binding-only control paths', async () => {
  const s = system();
  for (const path of ['/_discovery/check', '/_discovery/withdraw']) {
    assert.equal((await worker.fetch(new Request(`https://rendezvous.example${path}`, {
      method: 'POST', headers: { Origin: 'https://abox.tools', 'CF-Connecting-IP': '1.2.3.4' },
      body: JSON.stringify({ code: 'brave-otter-42', lease: 'x'.repeat(36), scope: SCOPE }),
    }), s.env)).status, 404);
  }
  assert.deepEqual(s.calls, []);
});

const GROUP_CODE = 'A'.repeat(26);
const OTHER_GROUP_CODE = 'B'.repeat(26);
const PRIVATE_TOOLS = ['share-text', 'share-tab', 'remote-camera', 'walkie-talkie', 'voice-oncall'];

async function privateObserver(s, group, { tool = 'share-text', address = '8.8.8.8', extra, authenticate = true } = {}) {
  const id = await groupIdentifier(group);
  const ws = await edgeSocket(s, `/discover?tool=${tool}&group=${id}`, address, extra);
  const scope = ws.deserializeAttachment().scope;
  assert.deepEqual(ws.messages, []);
  if (authenticate) await s.discovery(scope).instance.webSocketMessage(ws, JSON.stringify({ group }));
  return { ws, scope, id };
}

async function privateHost(s, tool, id, { transport = 'direct', suffix = 'a' } = {}) {
  if (!['walkie-talkie', 'voice-oncall'].includes(tool)) {
    const code = `private-${tool}-${suffix}`;
    const ws = await edgeSocket(s,
      `/ws/${code}?role=host&local=1&discover=1&tool=${tool}&transport=${transport}&group=${id}`, '1.2.3.4');
    return { ws, claim: publication(ws), state: s.room(tool === 'share-text' ? code : tool + ':' + code) };
  }
  const key = suffix.toUpperCase().repeat(43), listenKey = 'L'.repeat(43), code = await broadcastCode(key);
  const binding = tool === 'walkie-talkie' ? 'BROADCASTS' : 'INBOXES';
  const path = tool === 'walkie-talkie' ? 'broadcast' : 'inbox';
  const ws = await edgeSocket(s, `/${path}/${code}?group=${id}`, '1.2.3.4');
  const state = s.voice(binding, code);
  await state.instance.webSocketMessage(ws, JSON.stringify({ type: 'auth', role: 'host', key, transport,
    roomName: 'Private room', ...(tool === 'walkie-talkie' ? { listenKey, discover: true } : { passwordProof: 'P'.repeat(43) }) }));
  const lease = publication(ws);
  return { ws, state, claim: { code, lease: lease.lease, ...(tool === 'walkie-talkie' ? { listenKey } : {}) } };
}

test('all five tools discover private live hosts across addresses without publishing to the network directory', async () => {
  const id = await groupIdentifier(GROUP_CODE);
  for (const tool of PRIVATE_TOOLS) {
    const s = system();
    const host = await privateHost(s, tool, id);
    const publisher = await privateObserver(s, GROUP_CODE, { tool, address: '1.2.3.4' });
    const watching = await privateObserver(s, GROUP_CODE, { tool, address: '2606:4700::1234' });
    const network = await edgeSocket(s, `/discover?tool=${tool}`, '1.2.3.4');
    assert.equal(publisher.scope, watching.scope, tool);
    assert.equal(host.ws.deserializeAttachment().scope, publisher.scope, tool);
    await publish(s, publisher.ws, host.claim, publisher.scope);
    assert.equal(shares(watching.ws).group, id);
    assert.equal(shares(watching.ws).list.length, 1, tool);
    assert.equal(shares(watching.ws).list[0].code, host.claim.code);
    if (tool === 'voice-oncall') assert.equal(shares(watching.ws).list[0].locked, true);
    assert.deepEqual(shares(network).list, []);
    const networkScope = network.deserializeAttachment().scope;
    await publish(s, network, host.claim, networkScope);
    assert.deepEqual(shares(network).list, []);
    const serialized = JSON.stringify([publisher.ws.deserializeAttachment(), host.ws.deserializeAttachment(), shares(watching.ws)]);
    assert.equal(serialized.includes(GROUP_CODE), false, tool);
    assert.equal(s.calls.some(call => call.request.url.includes(GROUP_CODE)), false);
    host.ws.close(1000, 'done');
    host.state.instance.webSocketClose(host.ws);
    await host.state.ctx.flush();
    assert.deepEqual(shares(watching.ws).list, [], tool);
  }
});

test('private groups list Direct and Cloud relay together with trusted access metadata', async () => {
  const id = await groupIdentifier(GROUP_CODE);
  for (const tool of PRIVATE_TOOLS) {
    const s = system();
    s.env.TURN_KEY_ID = 'test-key'; s.env.TURN_KEY_TOKEN = 'test-token';
    const direct = await privateHost(s, tool, id);
    const relay = await privateHost(s, tool, id, { transport: 'relay', suffix: 'b' });
    const first = await privateObserver(s, GROUP_CODE, { tool });
    const second = await privateObserver(s, GROUP_CODE, { tool, address: '9.9.9.9' });
    await publish(s, first.ws, direct.claim, first.scope);
    await publish(s, second.ws, relay.claim, second.scope);
    const entries = shares(first.ws).list;
    assert.equal(entries.length, 2, tool);
    assert.equal(entries.find(entry => entry.code === direct.claim.code).transport, undefined);
    assert.equal(entries.find(entry => entry.code === relay.claim.code).transport, 'relay');
    if (tool === 'voice-oncall') assert.ok(entries.every(entry => entry.locked === true));
  }
});

test('private Share Text may advertise ordinary Direct without broadening its network discovery policy', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const host = await edgeSocket(s, `/ws/ordinary-private?role=host&discover=1&transport=direct&group=${id}`, '1.2.3.4');
  assert.equal(host.deserializeAttachment().local, false);
  const owner = await privateObserver(s, GROUP_CODE);
  await publish(s, owner.ws, publication(host), owner.scope);
  assert.deepEqual(shares(owner.ws).list, [{ code: 'ordinary-private', local: false }]);
  await s.discovery(owner.scope).instance.webSocketMessage(owner.ws, JSON.stringify({ refresh: true }));
  assert.deepEqual(shares(owner.ws).list, [{ code: 'ordinary-private', local: false }]);
  const network = await edgeSocket(s, '/discover', '1.2.3.4');
  await publish(s, network, publication(host), network.deserializeAttachment().scope);
  assert.deepEqual(shares(network).list, []);
  const networkHost = await edgeSocket(s, '/ws/ordinary-network?role=host&discover=1&transport=direct', '1.2.3.4');
  assert.deepEqual(networkHost.messages, []);
  for (const tool of ['share-tab', 'remote-camera']) {
    const unoffered = await edgeSocket(s, `/ws/unoffered?role=host&discover=1&tool=${tool}&group=${id}`, '1.2.3.4');
    assert.deepEqual(unoffered.messages, []);
  }
  host.close(1000, 'done');
  s.room('ordinary-private').instance.webSocketClose(host);
  await s.room('ordinary-private').ctx.flush();
  assert.deepEqual(shares(owner.ws).list, []);
});

test('a private directory never sends entries to an unauthenticated observer or accepts its publish and refresh', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const host = await privateHost(s, 'share-text', id);
  const publisher = await privateObserver(s, GROUP_CODE);
  const silent = await privateObserver(s, GROUP_CODE, { authenticate: false });
  await publish(s, publisher.ws, host.claim, publisher.scope);
  assert.deepEqual(silent.ws.messages, []);
  const before = s.calls.length;
  for (const frame of [{ publish: host.claim }, { refresh: true }]) {
    const pending = await privateObserver(s, GROUP_CODE, { authenticate: false });
    const prior = s.calls.length;
    await s.discovery(pending.scope).instance.webSocketMessage(pending.ws, JSON.stringify(frame));
    assert.equal(pending.ws.closed.code, 4403);
    assert.equal(pending.ws.deserializeAttachment(), null);
    assert.deepEqual(pending.ws.messages, []);
    assert.equal(s.calls.length, prior);
  }
  assert.ok(s.calls.length > before); // Only the two public observer handshakes were forwarded.
  assert.equal(shares(publisher.ws).list.length, 1);
});

test('wrong, malformed, duplicate, and expired private group proofs fail closed', async t => {
  const s = system();
  for (const frame of ['{', 'null', '[]', new ArrayBuffer(1), 'x'.repeat(513),
    JSON.stringify({ group: OTHER_GROUP_CODE }), JSON.stringify({ group: GROUP_CODE.toLowerCase() }),
    JSON.stringify({ group: GROUP_CODE, refresh: true }), JSON.stringify({ group: 'short' })]) {
    const pending = await privateObserver(s, GROUP_CODE, { authenticate: false });
    await s.discovery(pending.scope).instance.webSocketMessage(pending.ws, frame);
    assert.equal(pending.ws.closed.code, 4403);
    assert.equal(pending.ws.deserializeAttachment(), null);
    assert.deepEqual(pending.ws.messages, []);
  }
  const accepted = await privateObserver(s, GROUP_CODE);
  await s.discovery(accepted.scope).instance.webSocketMessage(accepted.ws, JSON.stringify({ group: GROUP_CODE }));
  assert.equal(accepted.ws.closed.code, 4403);
  const pending = await privateObserver(s, GROUP_CODE, { authenticate: false });
  const deadline = pending.ws.deserializeAttachment().deadline;
  t.mock.method(Date, 'now', () => deadline + 1);
  await s.discovery(pending.scope).instance.webSocketMessage(pending.ws, JSON.stringify({ group: GROUP_CODE }));
  assert.equal(pending.ws.closed.code, 4408);
  assert.deepEqual(pending.ws.messages, []);
});

test('private scope separates codes, origins and tools even when the caller knows a valid live lease', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const host = await privateHost(s, 'share-text', id);
  const owner = await privateObserver(s, GROUP_CODE);
  await publish(s, owner.ws, host.claim, owner.scope);
  for (const [code, options] of [[OTHER_GROUP_CODE, {}],
    [GROUP_CODE, { extra: { Origin: 'https://pr-1.abox-preview.pages.dev' } }],
    [GROUP_CODE, { tool: 'remote-camera' }]]) {
    const stranger = await privateObserver(s, code, options);
    assert.notEqual(stranger.scope, owner.scope);
    await publish(s, stranger.ws, host.claim, stranger.scope);
    assert.deepEqual(shares(stranger.ws).list, []);
  }
  const spoof = await privateObserver(s, OTHER_GROUP_CODE, { extra: { [DISCOVERY_SCOPE_HEADER]: owner.scope } });
  assert.notEqual(spoof.scope, owner.scope);
  assert.deepEqual(shares(spoof.ws).list, []);
  assert.equal(shares(owner.ws).list.length, 1);
});

// A dual-stack browser chooses the IP version per connection, so one page's room
// socket and its directory can arrive over different versions, each with its own scope.
async function networkHost(s, tool, address, code = `both-${tool}`) {
  if (!['walkie-talkie', 'voice-oncall'].includes(tool)) {
    const ws = await edgeSocket(s, `/ws/${code}?role=host&local=1&discover=1&tool=${tool}`, address);
    return { ws, claim: publication(ws), state: s.room(tool === 'share-text' ? code : tool + ':' + code) };
  }
  const key = 'N'.repeat(43), listenKey = 'L'.repeat(43), digest = await broadcastCode(key);
  const binding = tool === 'walkie-talkie' ? 'BROADCASTS' : 'INBOXES';
  const ws = await edgeSocket(s, `/${tool === 'walkie-talkie' ? 'broadcast' : 'inbox'}/${digest}`, address);
  const state = s.voice(binding, digest);
  await state.instance.webSocketMessage(ws, JSON.stringify({ type: 'auth', role: 'host', key, roomName: 'Both versions',
    ...(tool === 'walkie-talkie' ? { listenKey, discover: true } : { passwordProof: null }) }));
  return { ws, state, claim: { code: digest, lease: publication(ws).lease, ...(tool === 'walkie-talkie' ? { listenKey } : {}) } };
}

test('a page whose room and directory reach the Worker over different IP versions lists its own share', async () => {
  for (const [room, page, nearby] of [
    [['1.2.3.4'], ['2606:4700:4700:ab::1111'], ['2606:4700:4700:ab::2222']],
    [['2606:4700:4700:ab::1111'], ['1.2.3.4'], ['1.2.3.4']],
    [['1.2.3.4'], ['240.16.0.1', { 'CF-Connecting-IPv6': '2606:4700:4700:ab::1111' }], ['2606:4700:4700:ab::2222']],
  ]) {
    const s = system(), name = page[0];
    const host = await edgeSocket(s, '/ws/both-versions?role=host&local=1&discover=1', ...room);
    const watching = await edgeSocket(s, '/discover', ...page);
    const scope = watching.deserializeAttachment().scope;
    assert.notEqual(host.deserializeAttachment().scope, scope, name);
    await publish(s, watching, publication(host), scope);
    assert.deepEqual(shares(watching).list, [{ code: 'both-versions', local: true }], name);
    const neighbour = await edgeSocket(s, '/discover', ...nearby);
    assert.deepEqual(shares(neighbour).list, [{ code: 'both-versions', local: true }], name);
    await s.discovery(scope).instance.webSocketMessage(watching, JSON.stringify({ refresh: true }));
    assert.deepEqual(shares(neighbour).list, [{ code: 'both-versions', local: true }], name);
    // The page says nothing: the room's own close takes the listing from that directory.
    host.close(1000, 'done');
    s.room('both-versions').instance.webSocketClose(host);
    await s.room('both-versions').ctx.flush();
    assert.deepEqual(shares(neighbour).list, [], name);
    assert.equal(watching.deserializeAttachment().publication, null, name);
  }
});

test('every tool lists its own share across IP versions and withdraws it there', async () => {
  for (const tool of PRIVATE_TOOLS) {
    const s = system();
    const host = await networkHost(s, tool, '1.2.3.4');
    const page = await edgeSocket(s, `/discover?tool=${tool}`, '2606:4700:4700:ab::1111');
    const scope = page.deserializeAttachment().scope;
    assert.notEqual(host.ws.deserializeAttachment().scope, scope, tool);
    await publish(s, page, host.claim, scope);
    assert.equal(shares(page).list.length, 1, tool);
    assert.equal(shares(page).list[0].code, host.claim.code, tool);
    host.ws.close(1000, 'done');
    host.state.instance.webSocketClose(host.ws);
    await host.state.ctx.flush();
    assert.deepEqual(shares(page).list, [], tool);
  }
});

test('outside its own scope a lease reaches only its page directory over the other IP version', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const host = await edgeSocket(s, '/ws/one-page?role=host&local=1&discover=1', '1.2.3.4');
  for (const [address, extra] of [['1.2.3.5', {}], ['2606:4700::1111', { Origin: 'https://pr-1.abox-preview.pages.dev' }]]) {
    const stranger = await edgeSocket(s, '/discover', address, extra);
    await publish(s, stranger, publication(host), stranger.deserializeAttachment().scope);
    assert.deepEqual(shares(stranger).list, [], address);
  }
  const unplaced = await observer(s, OTHER_SCOPE);
  await publish(s, unplaced, publication(host), OTHER_SCOPE);
  assert.deepEqual(shares(unplaced).list, []);
  // A private group has no network part, so neither side of one has another version.
  const grouped = await privateHost(s, 'share-text', id);
  const network = await edgeSocket(s, '/discover', '2606:4700::2222');
  await publish(s, network, grouped.claim, network.deserializeAttachment().scope);
  assert.deepEqual(shares(network).list, []);
  const member = await privateObserver(s, GROUP_CODE, { address: '2606:4700::3333' });
  await publish(s, member.ws, publication(host), member.scope);
  assert.deepEqual(shares(member.ws).list, []);
});

test('a room keeps one directory over the other IP version and withdraws its lease from each it named', async () => {
  const s = system();
  const host = await edgeSocket(s, '/ws/shape-check?role=host&local=1&discover=1', '1.2.3.4');
  const own = host.deserializeAttachment().scope, third = 'c'.repeat(64);
  const claim = { ...publication(host), scope: OTHER_SCOPE }, other = { origin: 'https://abox.tools', family: 6 };
  assert.equal((await check(s, 'shape-check', claim)).status, 403);
  assert.equal((await check(s, 'shape-check', { ...claim, network: other })).status, 204);
  assert.equal((await check(s, 'shape-check', { ...claim, network: { ...other, family: 4 } })).status, 403);
  assert.equal((await check(s, 'shape-check', { ...claim, network: { ...other, origin: 'http://localhost:8000' } })).status, 403);
  for (const network of [null, {}, [], { ...other, family: '6' }, { ...other, origin: 'https://example.com' }, { ...other, port: 443 }]) {
    assert.equal((await check(s, 'shape-check', { ...claim, network })).status, 400, JSON.stringify(network));
  }
  const withdrawn = () => s.calls.filter((call) => call.target === 'discovery'
    && new URL(call.request.url).pathname === '/_discovery/withdraw').map((call) => call.scope);
  assert.deepEqual(withdrawn(), []);
  // A newer directory takes the place of the last, which is told to let the lease go.
  assert.equal((await check(s, 'shape-check', { ...claim, scope: third, network: other })).status, 204);
  await s.room('shape-check').ctx.flush();
  assert.deepEqual(withdrawn(), [OTHER_SCOPE]);
  host.close(1000, 'done');
  s.room('shape-check').instance.webSocketClose(host);
  await s.room('shape-check').ctx.flush();
  assert.deepEqual(withdrawn(), [OTHER_SCOPE, own, third]);
});

test('private discovery needs an allowed origin and group proof but does not require a public address match', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const first = await privateObserver(s, GROUP_CODE);
  const withoutAddress = await privateObserver(s, GROUP_CODE, { address: null });
  const proxyAddress = await privateObserver(s, GROUP_CODE, { address: '10.0.0.1' });
  assert.equal(withoutAddress.scope, first.scope);
  assert.equal(proxyAddress.scope, first.scope);
  assert.equal((await worker.fetch(edgeRequest('/discover', null), s.env)).status, 403);
  for (const extra of [{ Origin: 'https://example.com' }, { 'CF-Worker': 'example.com' }]) {
    assert.equal((await worker.fetch(edgeRequest('/discover?group=' + id, '1.2.3.4', extra), s.env)).status, 403);
  }
});

test('malformed and duplicate group URL parameters are rejected on every public pairing route', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  for (const path of ['/discover', '/ws/test?role=host&local=1&discover=1',
    '/broadcast/' + 'a'.repeat(64), '/inbox/' + 'b'.repeat(64)]) {
    for (const query of ['group=', 'group=short', 'group=' + GROUP_CODE, `group=${id}&group=${id}`]) {
      const result = await worker.fetch(edgeRequest(path + (path.includes('?') ? '&' : '?') + query, '1.2.3.4'), s.env);
      assert.equal(result.status, 400, path + ':' + query);
    }
  }
  assert.deepEqual(s.calls, []);
});

test('private group authorization survives hibernation without persisting the code or accepting late publications', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const host = await privateHost(s, 'share-text', id);
  const owner = await privateObserver(s, GROUP_CODE);
  const state = s.discovery(owner.scope);
  state.instance = new Discovery(state.ctx, s.env);
  const watching = await privateObserver(s, GROUP_CODE, { address: '9.9.9.9' });
  const held = holdRoomCheck(s);
  const pending = publish(s, owner.ws, host.claim, owner.scope);
  await held.checked;
  host.ws.close(1000, 'gone');
  host.state.instance.webSocketClose(host.ws);
  await host.state.ctx.flush();
  held.release(); await pending;
  assert.deepEqual(shares(watching.ws).list, []);
  assert.equal(owner.ws.deserializeAttachment().authenticated, true);
  assert.equal(owner.ws.deserializeAttachment().publication, null);
  assert.equal(JSON.stringify(owner.ws.deserializeAttachment()).includes(GROUP_CODE), false);
});

test('private directories bound pending proofs and expire them before admitting more observers', async t => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  let deadline;
  for (let i = 0; i < 4; i++) {
    const pending = await privateObserver(s, GROUP_CODE, { authenticate: false });
    deadline = pending.ws.deserializeAttachment().deadline;
  }
  const full = await edgeSocket(s, '/discover?group=' + id, '8.8.8.8');
  assert.equal(full.closed.code, 4429);
  t.mock.method(Date, 'now', () => deadline + 1);
  const fresh = await privateObserver(s, GROUP_CODE);
  assert.equal(fresh.ws.deserializeAttachment().authenticated, true);
  assert.deepEqual(shares(fresh.ws).list, []);
});

test('closing a private observer or repeating its proof cancels an in-flight authentication', async t => {
  const s = system();
  const first = await privateObserver(s, GROUP_CODE, { authenticate: false });
  const second = await privateObserver(s, GROUP_CODE, { authenticate: false });
  const original = crypto.subtle.digest.bind(crypto.subtle), releases = [];
  t.mock.method(crypto.subtle, 'digest', async (...args) => {
    const result = await original(...args);
    await new Promise(resolve => releases.push(resolve));
    return result;
  });
  const one = s.discovery(first.scope).instance.webSocketMessage(first.ws, JSON.stringify({ group: GROUP_CODE }));
  const two = s.discovery(second.scope).instance.webSocketMessage(second.ws, JSON.stringify({ group: GROUP_CODE }));
  first.ws.close(1000, 'left');
  s.discovery(first.scope).instance.webSocketClose(first.ws);
  await s.discovery(second.scope).instance.webSocketMessage(second.ws, JSON.stringify({ group: GROUP_CODE }));
  assert.equal(second.ws.closed.code, 4403);
  // Both digest results remain pending while the socket attachments retire.
  while (releases.length < 2) await new Promise(resolve => setImmediate(resolve));
  for (const release of releases) release();
  await Promise.all([one, two]);
  assert.equal(first.ws.deserializeAttachment(), null);
  assert.equal(second.ws.deserializeAttachment(), null);
  assert.deepEqual(first.ws.messages, []);
  assert.deepEqual(second.ws.messages, []);
});

test('a private directory gives each address its own pending allowance', async () => {
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const from = (address) => edgeSocket(s, `/discover?group=${id}`, address);
  for (let i = 0; i < 4; i += 1) assert.equal((await from('198.51.100.1')).readyState, 1);
  const refused = await from('198.51.100.1');
  assert.equal(refused.closed.code, 4429);
  assert.deepEqual(refused.tags, [], 'no object holds it');
  assert.equal(refused.deserializeAttachment(), null);
  // Rotating inside a /64 is still one address, and the neighbouring /64 is not.
  for (let i = 1; i <= 4; i += 1) assert.equal((await from(`2606:4700:4700:ab::${i}`)).readyState, 1);
  assert.equal((await from('2606:4700:4700:ab:9876:5432:abcd:ef01')).closed.code, 4429);
  assert.equal((await from('2606:4700:4700:ac::1')).readyState, 1);
  const member = await privateObserver(s, GROUP_CODE, { address: '203.0.113.9' });
  assert.equal(shares(member.ws).group, id, 'a member elsewhere is seated and reads the list');
  assert.equal(JSON.stringify(member.ws.deserializeAttachment()).includes('source'), false, 'nothing about the address outlives the proof');
  const attachments = JSON.stringify(s.discovery(member.scope).ctx.sockets.map((ws) => ws.deserializeAttachment()));
  for (const address of ['198.51.100.1', '2606:4700', '203.0.113.9']) assert.equal(attachments.includes(address), false, address);
});

test('the address digest changes with the directory, so nobody is recognisable across groups', async () => {
  const s = system(), address = '198.51.100.7';
  const one = (await privateObserver(s, GROUP_CODE, { address, authenticate: false })).ws.deserializeAttachment().source;
  const other = (await privateObserver(s, OTHER_GROUP_CODE, { address, authenticate: false })).ws.deserializeAttachment().source;
  const again = (await privateObserver(s, GROUP_CODE, { address, authenticate: false })).ws.deserializeAttachment().source;
  assert.match(one, /^[a-f0-9]{64}$/);
  assert.notEqual(one, other);
  assert.equal(one, again);
});

test('a private directory at its pending ceiling closes its longest wait, never the newcomer', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), silent = [];
  for (let address = 1; address <= 8; address += 1) {
    for (let i = 0; i < 4; i += 1) {
      now += 1;
      silent.push((await privateObserver(s, GROUP_CODE, { address: `198.51.100.${address}`, authenticate: false })).ws);
    }
  }
  assert.ok(silent.every((ws) => ws.readyState === 1));
  const member = await privateObserver(s, GROUP_CODE, { address: '203.0.113.9' });
  assert.deepEqual(silent[0].closed, { code: 4429, reason: 'full' });
  assert.equal(silent[0].deserializeAttachment(), null);
  assert.ok(silent.slice(1).every((ws) => ws.readyState === 1));
  assert.deepEqual(shares(member.ws).list, []);
});

test('a pending socket takes no seat, and only a proof can free one', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), members = [];
  for (let i = 0; i < 64; i += 1) { now += 1; members.push((await privateObserver(s, GROUP_CODE)).ws); }
  now += 1;
  const { ws: silent, scope } = await privateObserver(s, GROUP_CODE, { address: '198.51.100.1', authenticate: false });
  assert.equal(silent.readyState, 1, 'a full directory still hears a proof');
  const { ws: wrong } = await privateObserver(s, GROUP_CODE, { address: '198.51.100.2', authenticate: false });
  await s.discovery(scope).instance.webSocketMessage(wrong, JSON.stringify({ group: OTHER_GROUP_CODE }));
  assert.equal(wrong.closed.code, 4403);
  assert.ok(members.every((ws) => ws.readyState === 1), 'neither waiting nor failing costs a member anything');
  await s.discovery(scope).instance.webSocketMessage(silent, JSON.stringify({ group: GROUP_CODE }));
  assert.equal(silent.deserializeAttachment().authenticated, true);
  assert.deepEqual(members[0].closed, { code: 4429, reason: 'full' });
  assert.ok(members.slice(1).every((ws) => ws.readyState === 1));
});

test('a proof still digesting cannot seat a socket the queue has given up', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), id = await groupIdentifier(GROUP_CODE);
  const first = await privateObserver(s, GROUP_CODE, { address: '198.51.100.1', authenticate: false });
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let reached, release;
  const started = new Promise((resolve) => { reached = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  t.mock.method(crypto.subtle, 'digest', async (algorithm, input) => {
    if (new TextDecoder().decode(input).includes(GROUP_CODE)) { reached(); await held; }
    return digest(algorithm, input);
  });
  const proving = s.discovery(first.scope).instance.webSocketMessage(first.ws, JSON.stringify({ group: GROUP_CODE }));
  await started;
  for (let address = 2; address <= 9; address += 1) {
    for (let i = 0; i < 4; i += 1) { now += 1; await edgeSocket(s, `/discover?group=${id}`, `198.51.100.${address}`); }
  }
  assert.equal(first.ws.closed?.code, 4429);
  release();
  await proving;
  assert.equal(first.ws.deserializeAttachment(), null);
  assert.deepEqual(first.ws.messages, []);
});

test('a full directory seats the newcomer and gives up its longest watcher, never a listing', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), live = await host(s), publisher = await observer(s), watching = [];
  await publish(s, publisher, publication(live));
  for (let i = 0; i < 63; i += 1) { now += 1; watching.push(await observer(s)); }
  const heard = watching[1].messages.length;
  now += 1;
  const newcomer = await observer(s);
  assert.deepEqual(shares(newcomer).list, [{ code: 'brave-otter-42', local: true }], 'a newcomer reads the list at once');
  assert.equal(publisher.readyState, 1, 'the oldest socket of all holds the listing');
  assert.deepEqual(watching[0].closed, { code: 4429, reason: 'full' });
  assert.equal(watching[0].deserializeAttachment(), null);
  assert.ok(watching.slice(1).every((ws) => ws.readyState === 1));
  assert.equal(watching[1].messages.length, heard, 'the list did not change, so nobody hears about it');
  assert.equal(s.discovery().instance.observers().length, 64);
});

test('seats in a full network directory turn over, and a late host is listed', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), address = '1.2.3.4', earlier = [];
  const open = () => { now += 1; return edgeSocket(s, '/discover', address); };
  for (let i = 0; i < 64; i += 1) earlier.push(await open());
  const later = await open();
  const scope = later.deserializeAttachment().scope;
  assert.deepEqual(shares(later).list, []);
  assert.equal(earlier[0].closed.code, 4429);
  const offered = await edgeSocket(s, '/ws/late-room?role=host&local=1&discover=1', address);
  const sharing = await open();
  await publish(s, sharing, publication(offered), scope);
  assert.deepEqual(shares(later).list, [{ code: 'late-room', local: true }], 'a host arriving at a full directory is listed');
  // Every older watcher goes first.
  for (let i = 0; i < 62; i += 1) await open();
  assert.equal(later.readyState, 1);
  const next = await open();
  assert.equal(later.closed.code, 4429);
  assert.equal(sharing.readyState, 1);
  assert.deepEqual(shares(next).list, [{ code: 'late-room', local: true }]);
});

test('a listed code keeps one seat however many sockets publish it', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), claim = publication(await host(s)), sockets = [];
  for (let i = 0; i < 64; i += 1) {
    now += 1;
    const ws = await observer(s);
    await publish(s, ws, claim);
    sockets.push(ws);
  }
  for (let i = 0; i < 63; i += 1) { now += 1; await observer(s); }
  const left = sockets.filter((ws) => ws.readyState === 1);
  assert.equal(left.length, 1);
  assert.deepEqual(shares(left[0]).list, [{ code: 'brave-otter-42', local: true }]);
});

test('listings can hold no more than half the seats', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), listed = [], watching = [];
  for (let i = 0; i < 32; i += 1) {
    now += 1;
    const ws = await observer(s);
    await publish(s, ws, publication(await host(s, `room-${i}`)));
    listed.push(ws);
  }
  for (let i = 0; i < 32; i += 1) { now += 1; watching.push(await observer(s)); }
  let newest;
  for (let i = 0; i < 40; i += 1) { now += 1; newest = await observer(s); }
  assert.ok(listed.every((ws) => ws.readyState === 1));
  assert.ok(watching.every((ws) => ws.closed?.code === 4429));
  assert.equal(shares(newest).list.length, 32);
  assert.equal(s.discovery().instance.observers().length, 64);
});

test('who has watched longest comes from the attachments, so hibernation cannot lose it', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), seated = [];
  for (let i = 0; i < 64; i += 1) { now += 1; seated.push(await observer(s)); }
  const state = s.discovery();
  state.instance = new Discovery(state.ctx, s.env);
  state.ctx.sockets.reverse();
  now += 1;
  await observer(s);
  assert.equal(seated[0].closed?.code, 4429);
  assert.ok(seated.slice(1).every((ws) => ws.readyState === 1));
  // An attachment written by the previous deployment has no such field.
  const { since: unusedSince, ...older } = seated[40].deserializeAttachment();
  seated[40].serializeAttachment(older);
  now += 1;
  await observer(s);
  assert.equal(seated[40].closed?.code, 4429);
  assert.equal(seated[1].readyState, 1);
});

test('giving up a watcher cancels the publication it had in flight', async (t) => {
  let now = 1000000;
  t.mock.method(Date, 'now', () => now);
  const s = system(), live = await host(s), publisher = await observer(s);
  for (let i = 0; i < 63; i += 1) { now += 1; await observer(s); }
  const held = holdRoomCheck(s);
  const pending = publish(s, publisher, publication(live));
  await held.checked;
  const newcomer = await observer(s);
  assert.equal(publisher.closed?.code, 4429);
  held.release();
  await pending;
  assert.equal(publisher.deserializeAttachment(), null);
  assert.deepEqual(shares(newcomer).list, []);
});

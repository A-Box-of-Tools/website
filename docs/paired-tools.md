# Pairing tools through shared parts

Share Text & Files, Folder Sync, Share a Browser Tab, Local Walkie-Talkie, Voice Oncall and Remote
Camera use the same pairing primitives. They live under `shared/js/`, have no dependencies,
and are copied into each tool by `js_parts`, so every built tool remains a
complete folder with versioned imports and its own service-worker cache.

Those six each carry a session of their own. Nine later tools share one, the
[room layer](#the-room-layer), and a new Direct-only tool should start there.
Where the sections below say "all six", they mean the first six.

## A common starting point

Each tool names the `paired-tools` CSS part and starts with an Available connections
`data-pairing-nearby` card, before its `data-pairing-setup` controls. The shared
`partials/paired-network.html` help is translated through `ui.tool` and explains
Wi-Fi, phone hotspots, the internet requirement for discovery and
pairing, and device isolation. This is setup guidance, not a claim that a web
page can enable a hotspot or that every hotspot permits direct connections.

Browsing available entries never starts pairing or requests media. Each row
provides Join, which starts that tool's connection request using the displayed
route. Share Text opens a reader in another tab with a one-use consent record,
so an unsent draft is retained without requiring another Connect action.
Ordinary copied invitations keep their existing consent flow. Joining does not
bypass host approval, passwords or explicit microphone transmission. An active
session cannot be replaced by joining another entry.

The visual order does not alter when discovery is permitted: Share Tab and
Folder Sync still require Find connections or an explicit private-group
selection; the other four tools retain their automatic directory browsing. Host discoverability
defaults and approval rules remain tool-specific and are stated on each page.
All six tools use internet introductions for pairing. Direct is the default;
Cloud relay is an explicit alternative chosen before hosting and carried by
the invitation, in every tool but Folder Sync, which offers Direct alone: a
relay there would forward whole folders through a metered service. The joining browser displays the host's route before its explicit
Connect, Join or Request action. Direct Walkie-Talkie invitations retain their
existing automatic receive-only join. Changing a live route requires ending that
session and creating a new invitation. A saved
page cache does not replace the introduction service. A healthy direct session
may outlive a brief internet interruption, but new peers and recovery still
depend on the service. Local reachability and the tools' existing approval,
password and media boundaries remain separate requirements.

## Connection choices

Tools that offer the relay declare `supports_relay = true`, include `partials/paired-transport.html`
beside their host Start action and ship `peer-transport` and `peer-transport-ui`.
What each choice means sits behind an
[information mark](adding-a-tool.md#an-information-mark) beside the switch, which
`peer-transport-ui` rewrites as the choice changes. The host control locks while a session or recoverable identity is active and
shows the chosen type as a read-only badge in place of its toggle. Ending the
session restores the toggle. The badge describes the choice, while the separate
route output reports the observed connection. Changing a choice must not trigger
pairing or capture. Joining controls show
accessible route and access icons from the selected entry or invitation; there
is no route filter or viewer override in the discovery list.
`bindTransportControl()` exposes `value`, `set`, `lock`, `route` and `destroy`.
Invalid invitation modes fail closed; missing modes select Direct for legacy
links. New links and room URLs pin `transport=direct|relay`. Discovery metadata
comes from the authoritative host mode rather than a viewer's preference.

`peer-transport.js` owns mode parsing, URL encoding, strict candidate and SDP
filtering, selected-route statistics and `RelayCredentials`. Direct uses
host-only candidates in the camera, tab and voice tools. Share Text also offers
ordinary Direct with public STUN discovery, while its Local network setting
restricts Direct to host candidates. No Direct configuration accepts relay
candidates or falls back automatically.

Cloud relay requests short-lived TURN credentials over the admitted room socket,
uses `iceTransportPolicy: 'relay'` and accepts relay candidates only. No credential
is embedded in a page or invitation. Adapters must prepare credentials before
peer creation, continue processing credential replies while awaiting offers,
and release pending capture on terminal preparation failure. Renewal updates
peer configuration and queues a controlled ICE restart without overlapping
an unanswered offer. A viewer’s renewal asks its host offerer for a restart.
Voice replaces peers through its authenticated generation protocol while
reusing capture and retaining mute and transmission choices. Stop retires pending requests and renewal timers.
Relay peers cannot be retained indefinitely after their room identity is lost:
recovery creates fresh peers and preserves each tool's admission rules.

Some WebKit releases reject valid TURN transport queries ([upstream fix](https://commits.webkit.org/319365@main)).
The shared configuration probes that parser once, without real credentials,
an offer or a candidate pool. Only that specific rejection selects issued
TLS endpoints with the redundant TCP query removed. It never changes a plain
TURN TCP endpoint into UDP, invents an endpoint, or enables Direct fallback;
renewal applies the same capability result to the fresh credentials.

Route labels come from the selected candidate pair, never merely from the
selected option. An unavailable route remains unverified. The relay forwards
encrypted content but sees connection addresses, timing and traffic volume;
it requires internet throughout. A managed device or firewall can still block
it. Neither a relay choice nor foreground recovery grants capture, approval,
password admission or microphone transmission.

## Private groups and discovery icons

All six tools use `partials/paired-discovery-group.html` with
`peer-discovery-ui.js`, `peer-discovery.js` and the pure
`discovery-group.js` protocol. The shared UI offers a generated group code,
entry of an existing code, copying and return to local-network discovery.
Its strings and icon legend live in `ui.tool`; its SVG route and access
icons have accessible names and tooltips rather than relying on colour.
The list includes both Direct and Cloud relay entries. Password, no-password
and host-approval icons describe each tool's real access rules. Only Voice
Oncall supplies an authoritative password-required flag; a tool with optional
private approval must say that approval may be required.

The code contains 130 random bits. Its domain-separated SHA-256 digest can
enter room and discovery URLs; the code itself enters only the first encrypted
discovery frame. A private directory sends no list until it verifies that
proof. The client requires the same public identifier and tool in the first
snapshot before accepting entries or publishing. Local-network discovery keeps
its previous protocol, including origin and tool separation. A private
directory uses the code instead of the public network address and never also
publishes into the network list.

Changing scope clears stale entries, retires the previous observer and resets
selection. Scope is locked while hosting or a recoverable identity remains
active, because a live host lease belongs to exactly one directory. Only a
current, verified lease can be published; Stop, a lost host and late callbacks
retain the shared withdrawal rules. Group codes stay in the current document
only, with remembered controls disabled. They do not enter invitation links,
reports, browser storage or Worker message logs. The service still sees the
code transiently during verification, and ordinary scripts in the page can
read its fields.

A group changes who can discover a session, not its transport or access
policy. Direct remains the default. Cloud relay is the practical host choice
across networks; neither a group nor a discovery result proves that a Direct
route will work. Existing approvals, passwords and explicit media actions
remain separate requirements. Deploy the Worker update before using this
protocol; an old Worker must cause a visible group-discovery failure.

## Shared pairing primitives

`peer-pairing.js` owns a signaling socket's
callbacks and timers. `foreground-recovery.js` observes page lifecycle events
and supplies an optional bounded retry controller. `peer-network.js` already
owns ICE configuration and local candidate/SDP filtering; `peer-discovery.js`
and `room-names.js` supply the existing discovery and room-name primitives.
Both voice tools also share their authenticated protocol in `voice-session.js`.

Camera and Tab use `peer-greeting.js` for their encrypted control-channel
greeting. A browser can discard a frame arriving before its channel opens, so
each side repeats its hello once after hearing its peer, before requesting
approval. `createChannelGreeting({ current, send, failed })` bounds initial
and reply sends and checks ownership after each send. The adapter calls `open()`
on channel open and before handling incoming frames, validates a remote hello,
then continues only when `receive()` returns true. Duplicate hellos, a failed
send and retired sessions cannot repeat the exchange. The helper owns neither
protocol validation nor approval, timeouts or media.

Share Text already answers a reader hello with its current introduction, so it
does not need this symmetric greeting helper. The voice tools exchange admission
over their authenticated signaling socket rather than a data-channel greeting.

## Choosing the pairing service

Add `"peer-endpoint"` to the tool's `js_parts` and use `rendezvousEndpoint()`
for both discovery and session sockets. It selects the separate development
service, `wss://rendezvous-dev.abox.tools`, on localhost, 127.0.0.1 and HTTPS
`abox-preview.pages.dev` or its subdomains. Other page addresses, including
production and unknown or malformed addresses, use
`wss://rendezvous.abox.tools`. The choice comes only from the page address;
query strings and invitation fragments cannot choose a server.

Both WSS origins belong in the tool's `connect-src` policy. A development
outage remains a development outage: there is no fallback to production.
Consequently local builds and preview deployments need the development
worker and pair only with pages selecting that same service. This separates
rooms, discovery and runtime bindings from the live worker.

## Holding a room's name

Share Text, Share a Browser Tab and Remote Camera name their rooms in words people
can say aloud, so unlike a voice room's address the name cannot carry a credential.
Add `"peer-host-claim"` to `js_parts`, create one claim when the page loads, pass the
host's socket URL through `holderUrl()` and hand each frame to `answerHostProve()`
before anything that can queue it. The URL carries only a digest. The key behind it
stays in the page unless the rendezvous asks for it, which it does only when that
digest already holds the room and this socket is its replacement.

## Owning an introduction

Add `"peer-pairing"` to a tool's `js_parts`, then import `PairingSocket` from
`./shared/peer-pairing.js`. Wrap the socket the tool creates for its own
endpoint. Pass a `current` predicate that checks the active session and the
identity of that socket. The wrapper checks it before dispatching events,
sending frames or running a timer; `close()` permanently retires the wrapper
before clearing its handlers and timers. An old socket cannot acquire the
authority of its replacement.

`listen({ open, message, close, error })` installs guarded callbacks. Messages
remain raw events: authentication, frame limits, parsing, ordering and terminal
controls belong to the protocol adapter. Opening a WebSocket is never proof
that a participant has authenticated or that a viewer has been approved.

`send(frame)` sends strings unchanged and serializes objects as JSON. It returns
false for a retired socket, a socket that is not open, a full configured buffer,
or a failed send. `maxBuffered` is optional, and `onSendError` lets an adapter
report or recover from a thrown send. Callers must handle a false return when
their protocol requires delivery.

`after(name, delay, callback)` and `every(name, delay, callback)` own named
deadlines and recurring work. Replacing or clearing a timer invalidates even a
callback already queued by the browser. `clear(name)` cancels that work.
`probe({ timeout, onTimeout, accept })` sends one ping and waits for an accepted
raw message. Its default acceptance rule is the exact string `pong`; repeated
probes share the pending deadline. Accepted messages still reach the adapter.
`cancelProbe()` cancels the pending probe. These helpers do not choose retry
timing or tear down healthy WebRTC peers when introductions disappear.

## Returning to a page

Add `"foreground-recovery"` to `js_parts` and import `observeForeground`.
It routes visibility, pageshow, online, pagehide and blur events to the
callbacks a tool supplies. Visible/online/pageshow events coalesce into one
foreground callback in a microtask, with visibility checked again on delivery.
Hidden and suspended pages invalidate pending work; pagehide holds foreground
callbacks until pageshow. The optional restore callback runs before foreground
recovery, so an adapter can restore its own suspended state first. The returned
disposer removes listeners and invalidates queued callbacks.

The observer does not call recovery at registration. A tool's Start or Connect
action remains the only source of new session intent. The foreground callback
must check that intent before probing, reconnecting or replacing media. A
hidden callback may release a held Talk button without stopping healthy
hands-free audio. Media permissions, track replacement, mute state and explicit
Stop remain the tool's responsibility.

The separate `foregroundRecovery(retry, options)` helper is Share Text's bounded
retry scheduler. It exposes `start`, `ready`, `pause`, `foreground`, `stop` and
`active`; its caller supplies the eligibility check, delay, limit and exhausted
callback. `start` requires existing consent, `ready` requires the tool's actual
introduction, and `stop` invalidates queued retries. This controller is optional:
camera and voice keep their established retry schedules and readiness rules.

## Joining and approval

Every available connection has a Join action which adopts the advertised route.
Browsing remains passive. Share Text opens a fresh reader tab so current drafts
and files are not lost; peer-join.js carries a one-use, short-lived consent record
bound to that exact invitation and route. Ordinary links never gain this consent.

peer-approval-ui.js supplies a shared request popup and optional pending list.
Review later and Escape dismiss the popup without deciding. A host who chose the
passphrase gets no popup at all: requests without it wait in the list. Callbacks recheck
current requests and active host state; Stop, departure and suspension invalidate
stale decisions. Camera retains its existing equivalent approval controller.
The inline list uses `data-pairing-requests` and the shared
`paired-host-requests` treatment. It sits next to the host's operating controls,
before invitations and video previews. Share Text puts it above the editor so
the host can keep writing while reviewing requests. Empty lists take no space;
long lists stay in normal page flow rather than covering Stop controls.

`peer-request-signal.js` says a request has arrived where the popup cannot. The
popup opens only on a page that is in front, so a request received by a page in
the background used to add a row to the list and nothing else. The signal is
handed the ids still waiting each time the list changes, by the shared popup or
by Camera's own controller, and keeps three things. The tab's title carries the
count, in the words of the list's heading, for as long as anything waits. A list
that received a request while its page was hidden is brought into view and
marked once when the host returns, without taking focus. And in Tab,
Walkie-Talkie and Oncall a new request plays two falling notes from the shared
`chime`, armed in the click that starts hosting, at most once every few seconds
and once for each request. `partials/paired-request-sound.html` is the switch
for that sound: it is on the page only during a session that requires approval,
and only "off" is remembered. Text and Camera hand the signal no chime. A camera
is often left beside what it watches, and with its microphone on the notes would
reach the viewers. None of this needs a permission or opens a connection, and no
system notification is sent. A request received while hidden still opens no
popup on return.

One browser rule changes what "in front" means for Tab. While a tab capture is
running, Chrome and Edge report the capturing page as visible even from a
background tab, so Tab's popup does open there, unseen, and is waiting when the
host returns. The title and the sound are what reach that host meanwhile; the
mark on return is for the pages a browser really hides.

The host chooses who may join before it starts: be asked about each device, let
in devices that know a passphrase, or let everyone in. All fifteen paired tools
use the same two partials, `paired-admission.html` for the host and
`paired-join-phrase.html` for a joining device, and the same two modules.
`peer-admission-ui.js` runs the fields. `AdmissionPolicy` in `peer-admission.js`
answers one question, whether to admit without asking, and a no is never a
refusal: the request goes to the host as it always did. Asking is the default
on every visit, because neither the choice nor the phrase is remembered by the
site. The voice tools keep both in the host tab's session storage, beside the
channel key, so that a reload brings back the same channel. Camera alone lets
the choice change while it runs, for new requests.

The passphrase itself is never sent. A joining device sends a proof: 200,000
rounds of PBKDF2 over the phrase, salted with the tool and the room code. In
the direct tools it travels inside the `request` on the encrypted channel. The
voice tools decide on admission before there is such a channel, so there it
crosses the rendezvous, which passes it to the host and keeps nothing. After
ten wrong proofs the phrase opens nothing for the rest of the session, and the
page says so beside the requests. A device can also enter the phrase while its
request is already waiting, which is what someone does who joined from
Available connections. A page from before this choice ignores the proof and
asks its host.

Approval belongs to a host session, not one transport connection. For Text,
Tab and Camera, `peer-admission.js` issues unguessable receipts from the live
host and remembers them in the joining browser, scoped to tool, room and route.
Receipts travel only through the encrypted peer control channel; they never
enter invitations, discovery, signaling or reports. A returning browser still
chooses Join or Connect, but a valid receipt skips a second host decision.
Camera and Tab still wait for the viewer's acknowledgement before attaching
media. Removal revokes the receipt; ending the host session clears every grant,
including when a new host reuses the same link name. Each host remembers up to
256 grants without evicting earlier approvals; a full grant set refuses another
approval until a grant is revoked or the host starts a new session. The browser
cache retains the 64 most recently saved tool/room/route receipts across these
three tools, with open-page memory when storage is unavailable. Cache eviction,
clearing site data or using a different browser can require approval again.

Both voice tools default to approval for new hosts. The Worker pins that policy,
blocks pending peers from signaling and TURN credentials, and remembers a bounded
approved roster on open socket attachments for same-identity recovery.
`voice-identity.js` keeps up to 64 recently used tool/room/route personal keys
across both voice tools for a later explicit rejoin. Cache eviction or clearing
site data can require approval again; the invitation key alone never proves a
prior approval. The ten-grant
roster does not evict departed participants. When full, another approval requires
a removal or a new host session. Oncall removal revokes the grant; End clears
all approval anchors. If all sockets disappear, the ephemeral Worker state is
gone and a newly created room requires approval again. A caller microphone is
acquired only after authoritative admission. End/Leave stays final for automatic
recovery; remembering an identity does not reconnect by itself.

## The room layer

`peer-room.js` is one host and the devices that join it: the introduction, an
encrypted control channel, a request, the host's approval, reconnection and the
way back in for a device already approved. `peer-room-ui.js` is the page's half
and `partials/paired-room.html` its markup. Scan to Computer, Barcode to
Computer, Wi-Fi Chat Room, Remote Shutter, Camera Monitor, Presentation Remote,
Shared Whiteboard, Synced Playback and Device Speed Test are built on it.

A tool declares a `[room]` table in its `tool.toml`, which holds the words that
are its own: what starting and joining are called here. Everything else on the
panel is `room_*` in `[ui.tool]`, so it is translated once for all of them. The
build refuses a table with a key missing.

What the layer decides, so that a tool cannot get it wrong:

- Direct is the only route. Only host candidates are offered or accepted, and a
  failure never widens into a relay.
- The request is the only message that crosses before approval. Any other type
  from a device that has not been admitted ends its connection.
- An admitted device no longer needs the introduction. Media is negotiated over
  the encrypted control channel, so losing the internet costs new devices the
  way in and leaves connected ones alone.
- Approval is on unless the host turns it off for a session. Listing in
  Available connections is off unless the host turns it on.

What stays with the tool is what an admitted device may ask for. Each keeps that
in one function that names every message it answers, such as `obey()` in the
Remote Shutter, and ignores the rest. A guest is somebody else's browser: check
the shape and the size of what it sends, and never act on its word about who
sent something.

`peer-files.js` sends files over lanes of their own beside the control channel,
with a size limit, back-pressure and a question first where a tool wants one.

To add a tool: put its slug in `TOOLS` in `workers/rendezvous/discovery.js` and
deploy that Worker before the page is published, name it in the footer list in
`og-image.ps1` and in `test_saved_pairing_pages_do_not_promise_pairing_without_internet`,
and add it to the Privacy page's section on the direct-only tools in every language.

Three traps. A section whose class contains `card` has its notes folded behind an
information mark, so a warning that must stay in view uses `path-note` or
`empty-note`. Phones refuse sound and full screen until somebody touches the page,
so the control that joins should also be the one that unlocks them. And a page a
phone has put in the background stops: say so, rather than work round it.

## What each adapter retains

| Tool | Pairing and recovery decisions |
|---|---|
| Share Text & Files | Row Join opens a separate reader with one-use code/route-bound consent; ordinary links retain explicit Connect, pinned Direct/Cloud relay with Local network within Direct, private admission tokens, reader mode and partial-file retirement. Reader recovery is ready after the private/text introduction; socket open alone does not reset its retry budget. |
| Local Walkie-Talkie | Host/listener credentials, room generations, receive-only listeners, pinned Direct/Cloud relay, default-on host approval and explicit Talk. |
| Voice Oncall | Host/caller credentials, password checks, default-on host approval before capture, generations, moderation, a receive-only host and explicit Talk. |
| Remote Camera | Per-viewer approval and acknowledgement, media readiness, viewer limits, same-link recovery, admitted-pong checks and atomic camera/microphone replacement. |
| Folder Sync | Admission before either folder is described, asked for by default, Direct only with host candidates, opt-in code-only discovery like Share a Browser Tab, and one partner at a time. Listings, fingerprints and files use the admitted peer connection: a control channel, plus one `folder-sync-files:<run>` lane per run and direction, so a cancelled run's frames die with its lane. Either side may start a run; the other checks every action against its own listing and mode. A lost partner aborts the run, and the host keeps waiting for the next. |
| Share a Browser Tab | A click and browser-tab-only capture, internet introductions with opt-in code/mode discovery, Direct or explicit Cloud relay, and admission, asked for by default, and acknowledgement before video. Discovery opens only after an opted-in host starts or a viewer chooses Find nearby tabs; Join on a result starts the viewer request without an extra selection. One viewer can watch. An ended track requires a new picker choice; returning cannot recapture. |

Recovery must not widen a transport policy, re-enable a microphone, lose an
approval requirement or restore a session the user ended. The socket and
lifecycle parts never request devices, save session intent, or choose a
server. `peer-endpoint.js` makes only the fixed environment choice described
above. The socket and lifecycle primitives require no worker protocol changes; the
Cloud relay credential and mode policy requires the updated Worker.

## Connection reports

`connection-diagnostics.js` supplies the bounded in-tab collector used by
Remote Camera. Add `"connection-diagnostics"` to `js_parts`, import
`createDiagnostics`, and pass the instance to the protocol adapter. A built
module's `?v=` hash identifies the tool version; browser identification is
reduced from `navigator.userAgent` to allowlisted family/version/platform
fields. An exported Camera report also contains the static tool slug
`remote-camera`.

Adapters record stage keys, connection states, relative timings, aggregate
candidate and transport counts, and allowlisted error operation/name keys.
Do not retain addresses, raw candidates or SDP, room names or credentials,
viewer notes, content/media, raw user agents or exception messages. Attempts,
events and errors are bounded. Finishing an attempt removes its listeners and
sampling timer while retaining its summary, so failure and explicit Stop do
not erase useful evidence or authorize recovery.

The Camera UI creates JSON only when the user requests Copy connection report
or Download JSON. Clipboard/download failure reveals a labelled readonly field
for manual selection. Reports remain in memory until the tab reloads and are
never uploaded or saved automatically. Collect reports from both devices to
compare progress; their states alone do not establish a network or browser
cause. Diagnostic sampling and export must never change admission, candidate
policy, media state or session lifetime.

The shared unit tests exercise socket retirement, timers, probes and page
lifecycle coalescing. Existing session tests and browser QA exercise each
adapter's permissions, direct connections and recovery. A browser can still
suspend a locked phone; sharing this code makes recovery consistent but does
not change the operating system's background execution policy.

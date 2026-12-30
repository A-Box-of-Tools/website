# Remote Camera

The shared Direct / Cloud relay switch sits beside the host's Start control,
with Direct initially selected. Viewers use the route in the invitation or
listing and see read-only route and access icons beside Connect. Choosing a
route alone never connects or captures. Actual route status remains visible
outside setup panels that disappear after connecting. One switch serves both
cards, so while a code that arrived with its route is in the viewer box, the
host's switch is held on that route, disabled, with its tooltip saying to clear
the code; editing the code releases it. Without the hold, moving the switch
contradicted the invitation and Connect quietly undid it.

Cameras appear in Available connections at the top of the idle page, above sharing and manual
connection, with the shared Wi-Fi and hotspot guidance. Join on a listed camera
starts pairing using the route shown on that row and any optional viewer note. Start
or Connect focuses its active section until Stop or a failure returns
to the idle page. A viewer link only fills and focuses the code field; it does
not start pairing or ask for camera permission. Starting the source clears a
viewer fragment so the URL no longer suggests a different camera.

One browser opens a camera and accepts up to eight viewers. Approval is on by default;
turning it off accepts new requests through the same encrypted acknowledgement
flow. Video and enabled audio are added only after that acknowledgement; the initial WebRTC offer has a control channel and no
media. The viewer note, hello and approval travel that encrypted channel.
This makes approval a transport boundary rather than a hidden video element.

The shared `peer-greeting.js` repeats each peer's hello once after receiving the
other peer's first hello, before the viewer requests approval. A browser can discard an early frame while
its channel is still connecting, even on an ordered channel. This bounded echo
repairs that startup race without a timer or a repeated approval request.
Duplicate hellos are ignored; controls received before a valid hello remain
invalid, and media still waits for approval and its acknowledgement.

A new manual request opens a native review dialog while the camera page is
visible. Review later receives initial focus; it and Escape close the dialog
without approving or denying anything. The same request stays in Viewer
requests, whose per-viewer actions remain authoritative. Each new pending
request is offered once: arrivals while a dialog is open stay in the list
without replacing its current request or reopening it after dismissal. A new
arrival can open a dialog once the page is idle again.
Requests received while hidden or while Stop confirmation is open remain in
the list without opening a popup on return. The note is rendered
with `textContent`, never HTML. Approval and denial use the same session APIs
and camera-change/recovery guards as the list. Request withdrawal closes its
dialog; hiding the page, pagehide, Stop and Stop confirmation also dismiss it
without granting approval. The two dialogs never overlap.

What a hidden camera page does say comes from `peer-request-signal.js`. The
number of requests waiting on a decision is put in the tab's title, and when
the owner returns to a page that received one while hidden, the list is brought
into view and marked once. No popup opens, as above, and a request being
accepted automatically is not counted. The camera is handed no chime, unlike
Tab and the voice tools: this device is often left beside what it is watching,
where a sound could wake the child it is pointed at, and with the microphone on
it would be sent to the viewers.

The inline request panel sits beside Start/Stop and the live status, before
the camera preview and invitation. An approved viewer receives a private
session receipt from `peer-admission.js`. The same browser can explicitly
reconnect without another decision while this camera session is active.
The receipt is scoped to the room and route and travels only through the
encrypted control channel. A returning viewer still acknowledges acceptance
before tracks are attached. Remove revokes its receipt, and Stop clears all
grants even when the host starts again with the same link name. Foreground
recovery retains the current session's grants; a reload creates no new host.
The host keeps up to 256 grants without evicting departed viewers. When full,
it refuses another approval until removal or a new camera session frees
capacity. The browser cache holds 64 recent tool/room/route receipts across
Text, Tab and Camera; an evicted receipt requires approval again. Live viewer
limits still apply independently of remembered approvals.

The tool uses the existing rendezvous at `wss://rendezvous.abox.tools`.
`src/session.js` names that origin. Start and Connect each open one socket;
opening a viewer fragment only selects the form. The page also opens a
discovery socket using the shared `peer-discovery` part. Hosts are listed by
default, with a link-only switch; publication requires the room's live lease
and an explicit `remote-camera` namespace acknowledgement. Discovery groups
public IPv4 addresses or IPv6 /64 networks and page origins, as Share Text does.
The shared `peer-discovery-ui` control can instead create or apply a private
group code. `discovery-group` derives the directory identifier and
`peer-discovery` authenticates the directory socket with the code. A private
listing is separate from the network list and can be found across networks.
Both Direct and Cloud relay entries appear with shared route and access icons.
Camera has no password, and its approval icon explains that the host can require
approval or accept automatically; discovery does not claim a verified policy.
The host room URL carries only the derived group identifier. Viewer links
carry neither identifier nor group code. The group stays locked throughout
capture, pairing and recovery. Changing it closes the previous directory,
clears the selected camera and opens the new list. The in-memory camera intent
retains its group through foreground recovery; a reload restores neither a
group nor a camera host, so a private session cannot become publicly listed.
Browsing listed names never opens a peer connection. Join starts a viewing
request, including network-address exchange and the source's approval policy;
it never requests capture on the viewing device. Opening a viewer link still
waits for Connect. Discovery choices are ignored while a session is active. The room
socket remains open during the session. A lost room socket no longer closes an already
approved, connected peer with live video and an open encrypted control channel.
The source retries its invitation with the same code after 2, 4, 8, 15 and 30
seconds, with each handshake bounded at 20 seconds and confirmed by a pong.
Recovery republishes a fresh discovery lease. Unfinished peers are closed;
the viewer never rejoins the room under a new identity. If retries fail, an
established view continues, but new invitations need Restore pairing. An idle
source with no established peer ends after the retry budget is exhausted.
The worker sees descriptions, candidates, room code, addresses and timing,
never media or the viewer note. Cloudflare keeps seven-day metadata logs.

Direct is the default. Both peers configure `iceServers: []`, and the shared
`peer-transport` part delegates host-only filtering to `peer-network`. A VPN,
public interface or OS route can still influence host routing; this policy
does not prove that every byte stays inside a physical Wi-Fi network.

Cloud relay is an explicit alternative, fixed for the session. The shared
control appears beside Start, and is locked while starting,
connected or holding a recoverable camera identity. Links and QR codes carry
`transport=direct|relay`; discovery carries the host's authoritative choice.
Opening or pasting a link selects the mode but never opens a room or requests
capture. The viewer explicitly chooses Connect, or Join on a discovery row,
after seeing the route icons. A plain code uses the currently indicated mode.
The worker rejects a mismatched mode with 4412; no client silently changes it.

After its room socket opens, each relay participant requests short-lived TURN
credentials through `RelayCredentials`. Ordinary room messages wait until
credentials arrive; no peer can be created with empty relay configuration.
Cloud relay forces `iceTransportPolicy: 'relay'`, filters both SDP and trickled
candidates to relay addresses, and never falls back to Direct. Credential
failure ends the session and releases capture. Renewal updates peer configuration
and queues a host ICE restart after any outstanding answer; viewers wait for
that offer. Stop retires pending requests, renewal timers and late responses.
The route badge uses selected candidate-pair statistics, not the selected label.
When a relay room socket is lost, its peers are retired because they cannot
renew credentials or exchange another ICE restart under the old room identity.
The host retries the same invitation while healthy capture remains available;
viewers explicitly reconnect and pass the current approval policy again.
Direct peers retain their existing best-effort continuity behavior.
The relay sees addresses, timing and traffic volume while forwarding encrypted
media and control traffic. It requires internet throughout and can still be
blocked by a managed device. The introduction service never carries media.

Random suggestions are `cam-` followed by twelve uniformly sampled base32
characters, with 60 random bits. A custom name uses the same normalization
and 64-character alphabet as Share Text, supplied by `room-names`. Room and
discovery requests use `tool=remote-camera`, keeping equal names in the two
tools independent. Deploy the updated worker before relying on discovery;
an older worker leaves discovery unavailable and direct links usable. Both
camera tabs must reload after the namespace update. The protocol marker `remote-camera-v1` distinguishes the
tool from text sharing. The source holds at most four unfinished peer connections
alongside up to eight accepted viewers. Each viewer is approved independently. Notes are bounded to 80 characters and rendered with
`textContent`; signal queues and messages are bounded too.

Capture defaults to `{video: true, audio: false}` so the browser chooses its camera.
The source may opt into microphone audio before starting. That choice requests
`audio: true`; it is locked while sharing, and Stop releases both track kinds. `CameraCapture` invalidates pending
permission requests on Stop; a late successful grant has every track closed.
After permission, enumerateDevices exposes a selector when several video
devices exist. Camera switching holds new approvals and video acknowledgements
until the selected capture is ready, replaces every active video sender track without
renegotiating, and keeps the invitation, discovery lease and peer connections.
Replacement waits for all senders; a failure rolls surviving senders back before
the capture is adopted. A departing viewer does not cancel a switch for the others.
A live microphone track is carried into each video replacement and rollback.
Video-only acquisition and replacement cleanup leave that microphone running.
If native capture interrupts the microphone, it is disabled until the owner
chooses Resume microphone. Ended opted-in audio can be reacquired alongside
video and replace every existing audio sender without granting audio to older
video-only peers. Automatic recovery adopts the new microphone disabled;
healthy background audio and ordinary camera switching keep the live mic.
Stop invalidates pending microphone recovery as well as video acquisition.
The old video stays alive until adoption where hardware permits. Exclusive
devices release that video and retry once; a failed retry attempts to restore the old
device. Stop invalidates both acquisition and replacement, including late
streams. A failure with no usable camera ends the invitation.

The choice of who can join applies to new requests. Waiting manual requests never
inherit automatic acceptance, and an accepted viewer remains connected when
the setting changes. Each accepted slot is reserved synchronously before its
acknowledgement; the separate four-pending cap and busy refusals remain in place.
Viewer Disconnect and a host's Disconnect this viewer action close only that
peer. Removing one viewer leaves the shared capture and other peers running.
Ordinary tab hiding keeps a healthy capture, peer connection and room socket.
The browser can still mute or end a camera when a phone locks, and may suspend
network traffic and JavaScript too; the page cannot guarantee background video.
Temporary track mute keeps the pairing and waits for native unmute. An ended
track keeps the chosen code, camera device and approval settings; on returning
the page attempts one recovery, replacing every accepted viewer's sender track
without changing its approval. Resume camera offers a gesture after a failed
attempt. No new camera request starts while the page is hidden, and a pending
request is invalidated if the page hides before it completes.

BFcache page suspension releases capture and peers but retains the chosen
camera identity for visible recovery. A healthy viewer can keep playing while
its tab is hidden; returning retries native playback and retains the existing
Play live video fallback. Losing only introductions preserves an already
approved, negotiated video connection and its source capture. Room's host-gone
and viewer-leave signals describe socket loss, not direct-peer termination.
Foreground host recovery reopens the same named room without rebuilding media;
only one attempt runs at a time, with five bounded automatic retries before the
Restore pairing action is required. A service pong confirms recovery, because
refused WebSocket upgrades also produce an open event. A still-connected viewer
does not silently join another host. Newly connected viewers need fresh
approval; viewer notes are never treated as admission credentials.

Source Stop sends the existing direct ended control before closing capture,
peers and sockets. Navigation and page close also release resources. Initial
pairing failure still releases capture and offers Resume camera with the same
chosen identity. Relay credential errors end that identity rather than silently
retrying through a different mode. Recovery preserves its selected mode.

Manual Source Stop asks for confirmation while any viewer peer is
attached, including before its approval request arrives. Keep sharing or Escape
leaves capture, invitation and connections intact. The native dialog does not
block lifecycle handling: suspension and page close cancel it and clean up
immediately. Viewer Disconnect closes its own peer
while the source retains preview.
A best-effort screen wake lock is released when hidden or on cleanup, including
a late grant, and is requested again only for a visible active camera.

Camera access requires trusted HTTPS and user permission. Video uses native
WebRTC encryption, with no recording feature. This provides a browser view,
not an OS webcam for meeting apps. Both pages must remain open; background
capture depends on the source browser and operating system. A viewer can
independently capture their screen.

## Multiple viewers and bandwidth

The host chooses a shared video budget of 1, 2, 4, 6 or 10 Mbps, defaulting to
6 Mbps. `src/bandwidth.js` divides it across accepted reservations, with a
1.5 Mbps ceiling per video sender. The browser's congestion control can reduce
the actual rate further. This is a video ceiling, not a measurement of total
Wi-Fi capacity; microphone traffic and network overhead are additional.
At 1 Mbps, four new viewers may be accepted; the higher choices allow eight.
Lowering a budget does not remove existing viewers, but new admissions wait
until the accepted count falls below its resulting limit.

New senders start with a capped encoding after their own acceptance ACK.
Existing senders are rebalanced before a new video starts. Sender parameter
updates are serialized and stale peers are ignored. Unsupported bitrate limits
leave native congestion control in place and produce an explicit host status;
the selected shared ceiling is not promised on that browser. No connection
speed test or extra network request is introduced by bandwidth adaptation. The
[WebRTC encoding parameters](https://www.w3.org/TR/webrtc/#dom-rtcrtpencodingparameters-maxbitrate)
define that ceiling excluding transport overhead and permit lower rates.

The host lists accepted viewers and can disconnect them independently. Test
several native peers at once, separate ACK timing, per-sender caps, a budget
change, one viewer leaving, introduction recovery and a camera switch across
all viewers. One peer failure must not stop another accepted view.

## Audio and viewer alerts

New viewers advertise `receiveAudio: true` in their existing hello. Hosts send
enabled audio only to such viewers after acceptance is acknowledged, so older
video-only tabs keep working. Received video and audio share one stable stream;
audio arrival or loss does not restart video. The local source preview stays
muted. The viewer tries audible playback automatically when a live audio track
arrives, falling back to muted video when the browser requires a gesture.
Unmute audio retries playback; a deliberate Mute is kept through camera
switches and stream updates. Playback promises are invalidated by a newer
choice or Disconnect. Sound detection always analyzes the received track
independently of the video's playback mute.

Mute, Unmute and Full screen sit on the video frame. Fullscreen targets the
frame so the controls remain reachable, with native video fullscreen as a
fallback on browsers that expose only that API. Viewer name, connection,
playback and notification descriptions use the same accessible help tooltips
as the host controls.

`src/alerts.js` checks notification support and an active registration at the
exact tool scope without waiting indefinitely for `serviceWorker.ready`. It
uses service-worker notifications, including on browsers that cannot construct
`Notification` directly. Permission is requested only when the viewer enables
an alert. Motion compares small grayscale frames; sound analyzes received audio
through a Web Audio analyzer with no speaker output. Sustained thresholds,
hysteresis, cold baselines and a shared cooldown reduce repeat notices. Neither
detector records or sends data. Disconnect invalidates pending permission work,
closes its audio context, clears timers and closes only its own notifications.
These notices contain generic activity text, never frames, audio or room names.

An alert is shown on the page as well as sent to the system, because the
notification is the half the page cannot vouch for: the browser only accepts
the request, and a system on Do Not Disturb shows nothing. `main.js` writes the
time and a count into the line under the checkboxes, which also makes each
alert a different sentence for a screen reader, and puts the same thing on the
video as a mark with an amber outline. Both are inside `#viewer-video-frame`,
the element that goes full screen; the native video fullscreen an iPhone falls
back to cannot show them. The mark is lit for the cooldown `alerts.js`
exports, so activity that goes on stays lit, and then remains as a small note
of the last alert until alerts are turned off or the viewer disconnects. The
count starts again whenever alerts go from off to on. Activity inside the
cooldown still shows nothing, by design.

Each alert also plays two notes and a vibration through the shared `chime`
part, unless Beep on this device is unticked. Its audio context is separate
from the analyser's, which still has no speaker output, and is started inside
the tap that ticks a checkbox. The choice lasts as long as the page and is
stored nowhere. A silenced device stays silent, so the sound is never the only
signal.

The system notification keeps one tag per alert cycle, so a later alert
replaces the earlier one instead of piling up, and sets `renotify`. Without it
Chromium on Windows suppresses the popup while the earlier notice is still in
the notification centre, and only the first alert of a session reached anybody
who had not dismissed it.

`src/picture.js` decides whether the picture is still arriving. A camera its
browser has paused leaves the peer connection up, and the video element fires
nothing, so the viewer used to read "Receiving encrypted live video" over a
frame that was minutes old. The frames-decoded count `updateDetails()` already
reads once a second feeds a watch that reports a stop after five seconds
without a new frame, and the first frame after one. The viewer's status line
then changes between `viewer.receiving` and `viewer.stalled`, and the video
carries Picture paused. No reading is taken while the page is hidden, and the
first one after a gap only restarts the wait, so returning to the tab cannot
show a warning that is withdrawn a second later. The camera does not announce
a pause itself because an older viewer page treats a control message it does
not know as a broken connection.

The viewer page must remain open and runnable. Browser freezing, device sleep,
lighting changes and threshold choices can miss activity or trigger false
alerts; this is not a safety monitor. Notification controls remain hidden when
unsupported; sound controls also require Web Audio. iOS notification support
may require a Home Screen app. Browser behavior follows
[MDN notifications](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification),
[WebKit Home Screen support](https://webkit.org/blog/13878/), and
[the browser page lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api).

The tracked Permissions-Policy now allows same-origin microphone requests for
preview hosts. GitHub Pages ignores `_headers`: before releasing this feature,
apply the matching `microphone=(self)` directive to the existing Cloudflare
response-header rule. This PR does not change the live account rule.

## Connection reports

Connection details and troubleshooting offers Copy connection report and
Download JSON on both devices. After a failed attempt, collect a report from
each tab before reloading. Stop and failure retain the bounded report in
memory; subsequent attempts append evidence without reopening a session.
Clipboard refusal reveals a labelled readonly JSON field, focuses it and
selects its content for manual copying. A failed download uses the same
fallback. JSON is serialized only on an explicit copy/download action, so
live events never replace a selected report.

`main.js` passes the shared `createDiagnostics` collector to `CameraSession`.
Exported reports identify the tool with the static `remote-camera` slug and
take their tool version from the built module's `?v=` hash. The shared part
retains only allowlisted browser/platform versions, relative timings,
connection stages and states, aggregate candidate/transport counts, and safe
error names and operation keys. It excludes raw user agents, addresses,
candidate strings, SDP, pairing codes, viewer notes, media and exception
messages. Its attempt/event/error limits bound retained evidence. It uses no
storage, automatic upload or additional network request; only the user's
copy/download action exports the report. The report describes where an
attempt reached, not a proven cause such as Wi-Fi isolation.

## Checking a change

Host setup descriptions use inline help beside the link name, approval choice
and microphone choice. They are the site's shared
[information mark](../../docs/adding-a-tool.md#an-information-mark), which brings
hover, keyboard focus, touch pinning, Escape and outside-click dismissal. The
approval explanation still updates with the chosen policy inside its tooltip.
Check viewer tooltips with keyboard, hover and taps too. With an accepted live
view, close the room sockets and confirm that media keeps advancing, the source
republishes after recovery, camera switching still works and Stop releases all
resources. Before approval or live video, transport failure must still close
the unfinished attempt. Confirm sound notices while playback is muted, and
muted video plus an Unmute control after an audible autoplay rejection.

For alerts, trigger motion twice more than ten seconds apart and once inside
the gap. Each of the two must light the mark and the outline, change the time
and the count, beep, and ask for a notification with the same tag and
`renotify`; the one inside the gap must change nothing. Check the mark in full
screen, that it settles after ten seconds, that Beep on this device silences
only the sound, and that turning both alerts off or disconnecting clears it.
Then stop the camera's frames without closing its connection: after about five
seconds the viewer must say the picture has stopped, on the line and on the
video, and take it back when frames return. A canvas stream that is no longer
repainted does this on one computer; a locked phone does it for real.

Check that a new request focuses Review later, dismissal and Escape preserve
the pending request without media, and another arrival cannot replace an open
dialog. Approve and deny from both the dialog and request list; withdraw the
current request and stop or hide the source while reviewing it. Confirm that
Stop confirmation and approval never overlap. After connection failure and
after Stop, copy and download reports from both devices. Deny clipboard access
and verify the labelled JSON fallback stays selectable. Report exports must
exclude the actual code, viewer note, network addresses and raw error text.

Build the scoped page with `python build.py --only remote-camera --locale en
--quiet`, then use the built page. A complete check joins a second browser,
observes zero senders before approval, denies a request, approves a fresh
request and observes video frames advancing. Confirm that Stop releases all
tracks and clears the viewer, and that a late camera grant after Stop closes.
Check that manual Stop asks while a viewer is connecting, waiting for approval
or watching; Keep sharing and Escape preserve the same invitation and stream.
Hide the source while the confirmation is open and verify that the existing
capture and pairing are retained. Check native track mute and unmute, ended
capture followed by visible recovery, and a failed recovery followed by Resume
camera. The code, chosen camera and live viewer approval must remain unchanged
when the original peer survives. Stop during a pending recovery must close a
late grant and prevent every later visibility event from reopening capture.
With no viewer, Stop ends sharing directly.

The website's capture, protocol and session tests run in CI. Functional browser
coverage lives in the sibling `A-Box-of-Tools/qa` repository. Do not run the
website suites locally; reproduce a named failure only after CI reports it.

Check both connection modes. Direct must never request relay credentials.
Cloud relay must wait for credentials, show a verified relay route, and retain
the same approval, acknowledgement, audio and Stop boundaries. Check a refused
credential request, a stopped request followed by a late reply, mismatched
invitation modes and renewal during an outstanding media answer. None may
fall back to Direct or reacquire capture after Stop.

For acceptance use two physical devices and test camera permissions, QR/link
pairing, browser camera selection, mid-share camera switching, both approval
modes, custom names, discovery and link-only mode, app switching, device sleep and the actual
network. Two browser processes on one computer verify transport and UI but
do not establish that a particular phone or Wi-Fi network supports it.

The guide is `/guides/watch-camera-from-another-device/`.

## The shared pairing library

Socket ownership, guarded callbacks, heartbeat timers and page lifecycle events
come from `shared/js/peer-pairing.js` and `shared/js/foreground-recovery.js`.
[The pairing library guide](../../docs/paired-tools.md) describes their contract
and how another tool can use them. This tool still owns its protocol, consent,
credentials, approval and media policy; a foreground event cannot grant any of
those permissions or undo an explicit Stop.

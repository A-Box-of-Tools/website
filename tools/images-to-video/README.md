# Images to Video

*Turn a folder of images into a video.*  ·  lives at `/images-to-video/`  ·  [all tools](../)  ·  [how the site is built](../../README.md)

The first tool in the box. Everything below is specific to it.

AVIF still images use the browser's decoder. The shared image list admits a
recognized extension when the operating system supplies no useful MIME type,
then skips pictures that cannot be decoded. They become slideshow frames in
the selected video output; the tool does not write AVIF files.

---

## How the privacy claim holds up

The point of this app is that it is *checkable*, not that it is promised.

> **This changed when advertising was added.** `connect-src` used to be `'none'`,
> which made uploading impossible rather than merely absent - the browser enforced
> it, and no bug or later edit could get around it. Ad code has to reach Google, so
> that absolute form is gone. What is in the table is what is true now. Reinstating
> `connect-src 'none'` means removing the ads, and vice versa.

| Claim | How you verify it |
|---|---|
| Your images have nowhere to be uploaded **to** | The page names every address it may contact, from the one list in `config/site.toml`, and not one of them belongs to this site. There is no endpoint here that your files could be collected at |
| The encoder sends no image data | Read `src/encoder.js` and `src/compose.js`. The codec check loads a same-origin worker and passes only codec settings; images and frames stay in the page |
| Nothing is sent during an export | Open DevTools, Network tab, create a video. No request carries image data |
| Google is never handed an image | Read `analytics.js` - it counts page visits and the first useful tool result with only the fixed tool slug; optional feedback is separate. Neither event receives a file, thumbnail, name, dimension or other input or output detail |
| It works with no network at all | Load once, disconnect, reload. Everything except web-address loading still works; the ads simply do not appear |

### The one exception: "Add from a web address"

This feature contacts the address you paste, and **that server sees your IP address**
and which image you asked for. It is the only outbound traffic the app can produce,
and it only ever happens for addresses you type in yourself.

It is built so that opening this door does not weaken the rest:

- It uses `<img crossorigin="anonymous">`, **not** `fetch`. Only `img-src` is opened
  up in the CSP for this; `connect-src` does not name the address you paste.
- That distinction is the whole design: images can come **in**, data cannot go **out**.
  The only `connect-src` entries are Google's ad endpoints, which the ad script alone
  talks to.
- The image is copied into a local blob the moment it arrives, so the address is never
  requested again — not for the preview, not for the export.
- `referrerPolicy="no-referrer"` means the remote server is not told where you came from.
- Every outside origin contacted is listed in the app's own privacy panel.

Verified by running a second server on another port and watching its request log: the
image request arrived, and a `sendBeacon` and `WebSocket` attempt to the same server
produced no request at all.

Note that most sites do **not** send the CORS header this requires, so many addresses
will fail. That is reported with a clear message rather than breaking later at export.
Remote images are re-encoded as JPEG (quality 0.95) when copied locally.

The privacy panel in the app reports how many resources the page has loaded and
whether any of them were third-party, read live from the Performance API.

Encoding happens in `VideoEncoder` (hardware-accelerated where available) and the
resulting file is handed straight to a download link as an in-memory `Blob`.

---

## Ordering images

Each image has a `⋮⋮` grip handle. Drag it and a glowing bar shows exactly where the
image will land — which side of a tile you are hovering decides whether it drops
before or after, so the gesture reads as "it goes *here*" rather than "it swaps with
this one". The dragged tile dims while it moves.

The `‹` `›` buttons do the same thing one step at a time and work by keyboard.
`Sort by name` uses natural ordering, so `frame2` comes before `frame10`.

## List views

Four ways to see the queue, switched from the toolbar:

| View | Shows |
|---|---|
| **Large** | Big thumbnails in a grid — the default |
| **Small** | Dense thumbnail grid, no labels, for long sequences |
| **List** | One row each: thumbnail, name, duration |
| **Details** | Adds pixel dimensions, file size, and the source host for downloaded images |

Switching views is pure CSS over identical markup, so it never rebuilds state or
disturbs the order.

## Timing: frames or seconds

Each image is held for **1 frame by default**, so the frame rate alone sets the
speed — 24 stills at 24 fps is exactly one second. That is what an image sequence
from a camera or a render usually wants.

Switch the unit next to "Hold every image for" to **seconds** for a conventional
slideshow, where each image gets a wall-clock duration independent of frame rate.
Per-image values can be overridden individually on each tile either way, and both
values are remembered when you switch units, so nothing you typed is lost.

| Unit | 24 images | at 24 fps | at 12 fps |
|---|---|---|---|
| 1 frame each | 24 frames | 1.0s | 2.0s |
| 3 seconds each | 1728 frames | 72.0s | 72.0s |

## Settings worth explaining

**Resolution → "Match highest resolution"** (the default) takes the *widest width*
and the *tallest height* found across your images, treating each axis separately.
With a 1600×1200 landscape and a 1200×1600 portrait, the output is 1600×1600, so
neither image is scaled down. Choosing a single "largest" image instead would have
shrunk the other one. Presets and a custom width/height are also available, and odd
numbers round to even because H.264 requires it.

One frame can hold at most 36,864 blocks of 16×16 pixels, about 9.4 megapixels,
which is H.264 level 5.2 and the most browsers encode. A larger size is brought down
to that in the same shape, and so is a side over 7680 px. The note under the setting
gives the size and says why. A 12-megapixel phone photo is over the limit: 4032×3024
comes out at about 3500×2630. Without the limit the default settings failed on
ordinary phone photos.

**Frame rate** offers presets from 12 to 60 fps plus a custom field accepting
1–120 fps. Values outside that range are clamped rather than rejected. Rates that
do not divide the muxer's 90000 timescale evenly (7, 48, …) are exact in practice —
measured drift is under a millisecond over a three-second video.

For a slideshow of still images, a low frame rate is usually the right call: 12 fps
looks identical to 60 fps and encodes five times faster.

## How it works

```
File  →  createImageBitmap  →  <canvas>  →  VideoFrame  →  VideoEncoder (H.264)
                                                                 ↓
                                          MP4 muxer  ←  EncodedVideoChunk
                                                ↓
                                          Blob → download
```

| File | Role |
|---|---|
| `tool.toml` | The page's words, metadata and FAQ; the page itself is generated from them |
| `body.html` | The `<main>` of the page — the interface, and only that |
| `styles.css` | The rules only this tool needs, appended to the shared frame |
| `src/main.js` | UI state, event wiring, export orchestration |
| `src/images.js` | Import, decode, thumbnails, ordering |
| `src/compose.js` | Canvas compositing — fit modes, output sizing |
| `src/encoder.js` | WebCodecs encode loop (primary path) |
| `src/shared/mp4-muxer.js` | ISO-BMFF muxer, written by hand — no dependency; shared with `/timelapse-video/` |
| `src/recorder.js` | MediaRecorder → WebM (fallback path) |
| `src/remote.js` | Downloading images from web addresses into local blobs |
| `src/support.js` | Codec and API feature detection |
| `src/shared/codec-support.js` and `codec-support-worker.js` | The ordered encoder capability check, isolated from the page and bounded by a parent timer |

`index.html`, `sw.js` and `analytics.js` are generated; the CSP comes from
`config/site.toml`, and the frame from `templates/tool.html`.

### Two export paths

**MP4 via WebCodecs** — the default. Encodes faster than real time (roughly 3–5× on a
typical laptop), with exact frame timing, so "3 seconds" is exactly 3 seconds. Requires
`VideoEncoder`: Chrome and Edge 94+, Safari 16.4+, and recent Firefox.

**WebM via MediaRecorder** — the fallback, used automatically when WebCodecs is missing.
Works almost everywhere, but records in real time (a two-minute slideshow takes two
minutes) and needs the tab to stay visible, because browsers pause canvas capture in
background tabs. The app warns you if the tab was hidden mid-recording.

Before encoding MP4, the support helper sends the ordered H.264 configurations
to a fresh same-origin worker. The page owns a two-second deadline and
terminates the worker after its answer or failure. A timer beside the native
query was not enough: a query that blocks its JavaScript thread also prevents
that timer from firing. The worker receives configuration values, not image
data, and ships in the tool's versioned offline cache.

If the worker cannot start, cannot answer, or finds no supported configuration,
the attempt ends with the existing MP4 refusal and restores the export controls.
It never repeats the query on the main thread or remembers the failure as a
permanent capability result. The user can retry, reduce the output size, or
choose WebM when the browser can record it; a failed MP4 check does not silently
change the requested output format.

This boundary protects the page from a stuck worker script. It cannot recover
a native hang or crash of the process shared by the worker and page. A cold
Linux WebKit encoder query reproduced that broader failure (#317), while
initializing the media backend on the page first let the same worker query
finish. For browsers reporting Linux, Apple's vendor string and a WebKit user
agent without Chromium or Firefox tokens, the helper first calls `canPlayType`
on a detached video element. It loads no source and starts no playback. The
playback answer is ignored, including an empty string: only the worker decides
whether the requested encoder configuration is supported.

Missing or throwing initialization APIs use the existing refusal and remain
retryable. Initialization counts against the same two-second deadline; if it
returns after that deadline, no worker starts. A timer cannot interrupt a
synchronous native initialization hang, so this workaround does not promise
process isolation. Apple Safari and Chromium keep their existing worker path.
Browser identity strings can be overridden; they identify this compatibility
workaround, not a guarantee about the host OS or codec support.

A successful capability check does not guarantee that a supported encoder
will complete a later export. Native encoder failures still use the export's
existing error handling.

### About the MP4 muxer

`src/shared/mp4-muxer.js` — `shared/js/mp4-muxer.js`, copied in by the build and
shared with the time-lapse maker — writes the container by hand because there
is no bundler to pull in a library: the build assembles pages and minifies
them, and never adds code that was not written here. It is deliberately narrow:

- one H.264 video track, no audio
- samples in presentation order, no B-frames, so no `ctts` box is needed
- all samples in a single `mdat` chunk
- `moov` written *before* `mdat` (faststart), so the file plays without seeking to the end
- 32-bit offsets, which caps output at 4 GB — the app raises a clear error past that

Adding audio, or transitions that need reordered frames, would mean extending it.

---

## Limitations

- **No audio track.** Would require extending the muxer with a second track.
- **No transitions.** Every image is a hard cut. Crossfades are possible — the compositor
  already draws to a canvas per frame — but each transition frame has to be encoded
  individually rather than reusing a static canvas.
- **Very large batches** are bounded by encode time rather than memory: full-size bitmaps
  are decoded one at a time and released immediately, so only thumbnails are held.
- **HEIC images** are not decodable by most browsers. They are skipped with a message.
- Output is capped at 4 GB, and at whatever resolution the browser's encoder will accept
  (checked at runtime via `VideoEncoder.isConfigSupported`).

The WebM clock uses the resolved hold duration directly, including one-frame
holds shorter than 100 ms. A delayed decode may miss its own display interval,
but the recorder always requests the image needed by the current clock rather
than waiting for a skipped image before it can advance. At most two full-size
decodes run together, the shown picture stays until its replacement is ready,
and skipped or late bitmaps are closed even after cancellation. Native browser
checks inspect the recorded duration and colour changes; pure boundary and
skipped-clock cases live in `tests/js/images-to-video-recording.test.js`.

The keyboard reorder controls restore focus to the moved image. Reaching either
edge focuses the opposite direction so the same image remains reachable.

The generated player has a translated accessible name so assistive technology
identifies the finished video alongside its native playback controls.

The last step waits, dimmed, until images arrive. The shared picker wakes it
the moment a file is dropped or chosen. An image fetched from a web address
never passes through the picker, so `main.js` wakes the step for that route
itself, and only once the list has grown. Nothing puts the step back to waiting
afterwards, neither "Remove all" nor a refused import: a video made before the
list was emptied still sits in that card, beside the link that downloads it.

There are two message lines, each in the step it speaks for. `#load-error` in
the first step says what went wrong with something that was just added, a file
that could not be read or an address that was refused; `#error` in the last
speaks for the export. They were one line in the last step until that proved to
be the wrong place for the first step's messages. An inert card is both dimmed
and kept from assistive technology, so the reason a first import was refused
could be neither read nor announced, and a refusal is the usual answer, because
most sites send no CORS header. An error nothing caught is said under the
progress bar while a video is being made, and otherwise in the first step, the
one card that is never dimmed.

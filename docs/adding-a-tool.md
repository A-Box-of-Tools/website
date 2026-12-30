# Adding a tool

Tools that pair browsers through the shared `peer-network` part automatically
show a version beside their heading. It combines the site's git-derived release
with the tool's JavaScript fingerprint, so two cached or preview builds can be
compared even before the next release. The fingerprint is the same across
languages and identifies code rather than translated copy. A tool using another
pairing transport sets `requires_pairing = true` in its `tool.toml` to get the
same display. No hand-maintained version number is needed.

[← README](../README.md)

1. Make `tools/<slug>/` with five things: `tool.toml`, `body.html` (the `<main>`
   of the page, and only that), `styles.css` (the rules only this tool needs),
   `src/*.js` including a `main.js`, and `og.png`. Copying the nearest existing
   tool and editing it is the fastest way in — `tool.toml` is commented
   throughout, and every key in it is required, so nothing can be silently
   forgotten. The `<main>` opens as `<main id="main">` — the skip link on every
   page points at that id — and every control, canvas and bare `<video>` in the
   body needs a name a screen reader can say;
   `tests/python/test_accessibility.py` spells out the rules and fails the
   suite on a body that breaks one.
2. Add the slug to the `order` of the matching `[[hub.categories]]` in
   `config/site.toml`, and set the same category id in the tool's `category`.
   The card on the hub, the sitemap entry, the structured data and the handful
   of other tools every tool page links to all follow from that; there is no
   second place to remember. See
   [Why tool pages link to each other](guides.md#why-tool-pages-link-to-each-other).
3. Run `python build.py`. If the tool is missing something, the build says so
   and writes nothing.
4. If it belongs to a category that does not exist yet, add a
   `[[hub.categories]]` table and move that name out of `config/planned.toml`.
5. Set `roadmap_group` to one of the groups in `config/planned.toml`, so the
   tool crosses from the planned half of that group to the built half. A tool
   without one fails the build rather than quietly going missing.
6. If the tool was itself on the roadmap, take its line out of
   `config/planned.toml` **and** out of every `locales/*/planned.toml`. Those
   item lists are plain strings with nothing to name them by, so they are
   merged by position: a locale list longer than the English one is a hard
   failure, and a line removed at the wrong index silently moves every
   translation after it onto the wrong entry.
7. Draw the share card and the app icons: `.\og-image.ps1 -Only <slug>`. It
   reads the heading from `name`, the subtitle from `og_card` and the icons from
   `icon`, all in your `tool.toml`, so there is no list to add yourself to. The
   build refuses a tool missing any of the three files, because its page claims
   the card in `og:image` and its manifest claims the icons, whether or not they
   are there. Run it without `-Only` and it redraws every tool, which is worth
   avoiding: the mark is rasterised through a headless Edge that flakes about
   once a run.
8. Write it a guide. See [The guides](guides.md) — one folder under
   `pages/guides/`, and the link between the two pages is a single `tool` key.
9. Write `tools/<slug>/README.md`: how the tool works and why it works that way,
   for somebody reading the code rather than using the page. The build refuses
   to finish without one. **Neither this file nor the repository README is one
   of the places to edit.** They cover the site and the build; a tool documents
   itself, in its own folder, and the index at [`tools/`](../tools/) is generated.

   You do **not** have to touch the footer, the sitemap, or the other pages. The
   footer's tool list is derived from `tools/` in the order the hub shows them,
   so a new tool appears in the footer of every page - hub, tool and legal - as
   soon as it exists.

   Before adding a *new* name to the planned list, put it through
   [What can be built here](what-can-be-built-here.md) first. That section is
   where the ruled-out ones, and the reasons they were ruled out, live.

The frame — the header, the pledge, the live network check, the privacy panel,
the FAQ layout, the footer, the Content-Security-Policy, the service worker,
the analytics bootstrap — you get for free and should not reimplement. What a
tool writes for itself is its interface (`body.html`), its own rules
(`styles.css`), its own code (`src/`), its own words (`tool.toml`), and its own
documentation (`README.md`).

## Where a tool's documentation lives

In the tool's own folder, as `tools/<slug>/README.md`, beside the code it
describes. The build refuses to finish without one.

This file, and the repository README it was split from, cover the site and the
build: how a page is generated, what the Content-Security-Policy is for, how
the deploy works. Neither is where a tool is explained, and shipping a tool
should never mean editing them. The index at [`tools/`](../tools/) is generated
by `build.py` from the tool configs, in the order the hub shows them, so the
list of tools cannot fall behind the folders that exist either.

That index is the one file the build writes back into the repository rather than
into `dist/`, and it is only rewritten when it would actually change, so an
ordinary build does not dirty the working tree.

## Shared parts

A component more than one tool needs, and that no tool should own, lives under
`shared/` and is named in the tool's `tool.toml`:

| Part | Named in | Becomes |
|---|---|---|
| `shared/css/file-list.css` | `css_parts = ["file-list"]` | appended to the tool's stylesheet |
| `shared/css/results.css` | `css_parts = ["results"]` | the source panel, the summary rows, the result and its meta line, the results list; put before the tool's own rules, so a tool that wants one of them different keeps its own |
| `shared/css/form.css` | `css_parts = ["form"]` | the controls' vocabulary: fields and their notes, the settings grid they sit in, the inline pair, the card lede, the big button, option rows, the options box, the run and export rows, number fields |
| `shared/css/checks.css` | `css_parts = ["checks"]` | a checkbox row, in both its shapes: a bold title with a dim note beneath, or a few words on one line |
| `shared/css/chips.css` | `css_parts = ["chips"]` | a row of small buttons for choosing one of a few — a speed, a shape — with the chosen one lit by `.active` or `aria-pressed` |
| `shared/css/notes.css` | `css_parts = ["notes"]` | the error line, and the note that says which path a file took |
| `shared/css/panes.css` | `css_parts = ["panes"]` | the two text panes of a formatter page and the head above each |
| `shared/css/modes.css` | `css_parts = ["modes"]` | a choice between two ways of working, as radio rows with a title and an explanation |
| `shared/css/cropper.css` | `css_parts = ["cropper"]` | the crop box `cropper.js` draws: the box, the dimmed surround, the handles, the size label |
| `shared/css/corner-handles.css` | `css_parts = ["corner-handles"]` | the stage a photograph is drawn on and the four corner grips and outline `corner-handles.js` puts over it |
| `shared/js/corner-handles.js` | `js_parts = ["corner-handles"]` | four corners over a photograph, dragged or moved from the keyboard, reported in the photograph's own pixels; the caller holds the corners |
| `shared/js/document-warp.js` | `js_parts = ["document-warp", "document-geometry"]` | a quadrilateral taken out of a photograph and resampled flat at a given size; imports `document-geometry` |
| `shared/js/connection-diagnostics.js` | `js_parts = ["connection-diagnostics"]` | bounded, redacted connection reports shared by text sharing and Remote Camera; captures states and counters without addresses, credentials or content |
| `shared/js/peer-pairing.js` | `js_parts = ["peer-pairing"]` | owned signaling sockets, guarded sends, deadlines, heartbeats and probes; [paired tool adapters](paired-tools.md) keep their own protocol and permissions |
| `shared/js/peer-request-signal.js` | `js_parts = ["peer-request-signal"]` | what a host is told about a join request while the popup is not in front: a count in the tab's title, a mark on the list on returning, and a sound with its switch for a tool that also names `chime` and includes `paired-request-sound.html`; fed by `peer-approval-ui` or by a tool's own approval controller |
| `shared/js/peer-room.js` | `js_parts = ["peer-room", …]` | one host and the devices that join it, Direct only, with approval and reconnection; the [room layer](paired-tools.md#the-room-layer) that a new tool connecting devices should start from. `peer-room-ui` is its panel, with `partials/paired-room.html` and a `[room]` table in `tool.toml` |
| `shared/js/peer-files.js` | `js_parts = ["peer-files"]` | files over lanes of their own beside a `peer-room` link, with a size limit and back-pressure |
| `shared/js/peer-greeting.js` | `js_parts = ["peer-greeting"]` | bounded initial and reply greetings for Camera and Tab control channels; adapters retain validation, approval and media decisions |
| `shared/js/discovery-group.js` | `js_parts = ["discovery-group"]` | random private-group codes, normalization and public identifiers shared by pages and the rendezvous |
| `shared/js/peer-discovery-ui.js` | `js_parts = ["peer-discovery-ui", "discovery-group"]` | private-group controls and accessible route/access icons; use with `paired-discovery-group.html`, `paired-tools` CSS and the authenticated `peer-discovery` observer |
| `shared/js/foreground-recovery.js` | `js_parts = ["foreground-recovery"]` | coalesced page lifecycle callbacks and an opt-in bounded retry controller; neither grants consent nor starts media |
| `shared/js/ordered-loads.js` | `js_parts = ["ordered-loads"]` | sequential batches for an append workflow; Reset retires pending reads and starts a fresh queue; optional `discard` releases resource-owning values that never reach `complete` |
| `shared/js/file-picker.js` | `js_parts = ["file-picker"]` | copied to `<tool>/src/shared/` |
| `shared/js/image-batch.js` | `js_parts = ["image-batch", "image-convert"]` | sequential native image conversion with captured jobs, per-file failures and cooperative cancellation; imports `image-convert` |
| `shared/js/image-list.js` | `js_parts = ["image-list"]` | a list of pictures to work through in order: decoded once for a thumbnail and their size, sorted, reordered, re-decoded one at a time |
| `templates/partials/file-picker.html` | `{% include %}` in `body.html` | the drop-zone markup |
| `shared/js/url-import.js` + its CSS | `[picker.urls]` | the "add from a web address" panel |
| `shared/js/agent-tools.js` | `js_parts = ["agent-tools"]` | one thing the page can do, offered to an agent in the browser through WebMCP. It is given the agent's own input only, never what the visitor has on the page; see "Tools an agent can call" in [deploying.md](deploying.md) |
| `shared/js/zip.js` | `js_parts = ["zip"]` | the stored-only archive writer |
| `shared/js/zip-read.js` | `js_parts = ["zip-read"]` | the archive reader: the list of files, and the bytes of one within its stated size |
| `shared/js/crc32.js` | `js_parts = ["crc32"]` | the CRC the ZIP and PNG writers need |
| `shared/js/diff.js` | `js_parts = ["diff"]` | the shortest edit between two sequences: lines, words, or rows of pixels |
| `shared/js/md5.js` | `js_parts = ["md5", "hash-blocks"]` | MD5, which `crypto.subtle` does not implement: the checksum tool prints one because half the download pages on the internet still do, and the PDF unlocker derives a document's key through one; imports `hash-blocks` |
| `shared/js/hash-blocks.js` | `js_parts = ["hash-blocks"]` | the block filling, padding and length counting every hash function does identically; `md5` imports it, and the checksum tool's three SHA implementations reach it from `src/` |
| `shared/js/pdf-objects.js` | `js_parts = ["pdf-objects"]` | the PDF object grammar |
| `shared/js/pdf-reader.js` | `js_parts = ["pdf-reader"]` | opening a PDF somebody else wrote. An encrypted one is refused &mdash; unless the caller hands `open` an `unlock` function, which only `/unlock-pdf/` and `/protect-pdf/` do; the reader knows how to *apply* a cipher and holds none of its own |
| `shared/js/pdf-crypt.js` | `js_parts = ["pdf-crypt", "aes", "rc4", "pdf-permissions", "md5", "hash-blocks"]` | the standard security handler in both directions: a password to a key for the reader's `unlock`, and an `/Encrypt` dictionary with a cipher for the writer's `security`; imports the two ciphers, the permissions table and MD5 |
| `shared/js/aes.js`, `shared/js/rc4.js` | `js_parts = ["aes", "rc4"]` | the two ciphers, written out rather than taken from `crypto.subtle`, which is asynchronous and always pads; `pdf-crypt` says why |
| `shared/js/pdf-permissions.js` | `js_parts = ["pdf-permissions"]` | `/P` as the list of things a document asks readers to refuse |
| `shared/js/pdf-filters.js` | `js_parts = ["pdf-filters"]` | the stream filters, deflate included |
| `shared/js/pdf-writer.js` | `js_parts = ["pdf-writer"]` | writing a PDF back out; encrypted to match a `security` from `pdf-crypt`, when one is passed |
| `shared/js/pdf-pages.js` | `js_parts = ["pdf-pages"]` | every page in reading order with its box, its rotation and the four entries it inherits from the nodes above it; the merger's walk, which the watermark tool places its stamp by |
| `shared/js/pdf-content.js` | `js_parts = ["pdf-content"]` | a page's drawing instructions, read as operators and written back |
| `shared/js/pdf-base14.js` | `js_parts = ["pdf-base14"]` | the widths and encodings of the fourteen fonts every reader is assumed to have |
| `shared/js/pdf-strings.js` | `js_parts = ["pdf-strings"]` | a text string as characters, and back again |
| `shared/js/pdf-fonts.js` | `js_parts = ["pdf-fonts"]` | a page's fonts: which bytes are which characters, and how wide each one is; imports `pdf-base14` and `pdf-content` |
| `shared/js/pdf-text.js` | `js_parts = ["pdf-text"]` | where every word on a page is — the text in reading order, and for each character the glyph that drew it and where on the paper it landed; imports `pdf-content`, `pdf-fonts` and `pdf-strings` |
| `shared/js/pdf-layout.js` | `js_parts = ["pdf-layout"]` | a page's lines as pieces with gaps between them, and the page split into the regions a reader sees; imports `pdf-text` |
| `shared/js/pdf-tables.js` | `js_parts = ["pdf-tables"]` | which of those lines make a table, where its columns are, and which cell each piece lands in; imports `pdf-layout` and `table-values` |
| `shared/js/table-values.js` | `js_parts = ["table-values"]` | dates and amounts as a printed table writes them, with the day-or-month and comma-or-point questions settled for a document as a whole |
| `shared/js/mp4-reader.js` | `js_parts = ["mp4-reader"]` | the MP4/MOV reader: every sample, where it is and when it shows |
| `shared/js/visible-copy-ui.js` + its CSS | `js_parts = ["visible-copy-ui", "visible-copy", "picture-budget", …]`, `css_parts = ["visible-copy"]` | one button in place of the reader's refusal of an edited file: makes a copy with only what a player shows and hands it to the tool. Brings its own markup and phrases; every tool that calls `demux` on a visitor's file should have it |
| `shared/js/mute-button.js` | `js_parts = ["mute-button"]` | a mute button for a player drawn without the browser's own controls; put `{% include "partials/mute-button.html" %}` in its transport. A `<video controls>` already has one |
| `shared/js/picture-budget.js` | `js_parts = ["picture-budget"]` | the size and bitrate a re-encoded picture gets |
| `shared/js/mp4-boxes.js` | `js_parts = ["mp4-boxes"]` | the bytes an MP4 is built out of: big-endian integers, four-character types, a box round a payload; both writers import it |
| `shared/js/mp4-writer.js` | `js_parts = ["mp4-writer"]` | the MP4 writer for tracks being copied: two tracks, interleaved, sample entries as bytes; imports `mp4-boxes` |
| `shared/js/mp4-muxer.js` | `js_parts = ["mp4-muxer"]` | the MP4 writer for one H.264 track an encoder just produced; imports `mp4-boxes` |
| `shared/js/gif-working-budget.js` | `js_parts = ["gif-working-budget"]` | opt-in safe RGBA logical-screen arithmetic; consumers choose their retained copies, extra buffers and estimated byte ceiling |
| `shared/js/webcodecs.js` | `js_parts = ["webcodecs"]` | a decoder's configuration, a track's frame rate, microseconds, and the wait that keeps a feed loop behind the codecs |
| `shared/js/errors.js` | `js_parts = ["errors"]` | the cancellation every page ignores by name, and `said`, the error whose message is a phrase key |
| `shared/js/cooperative-work.js` | `js_parts = ["cooperative-work", "errors"]` | a work checkpoint yields real browser turns so long jobs can report progress and respond to Cancel; imports `errors` |
| `shared/js/segments.js` | `js_parts = ["segments"]` | in-and-out points marked while something plays, and the text file they are saved as; the tool passes its own shortest segment |
| `shared/js/timeline.js` | `js_parts = ["timeline"]` | the bar with every segment drawn on it; a subclass draws what lies underneath and says where a mark lands; imports `format` |
| `shared/js/audio-decode.js` | `js_parts = ["audio-decode"]` | the browser's own decoder, asked for the audio track and nothing else |
| `shared/js/samplerate.js` | `js_parts = ["samplerate"]` | the sample rate sniffed out of a file's header before it is decoded; `audio-decode` imports it |
| `shared/js/wav.js` | `js_parts = ["wav"]` | the WAV writer: a header in front of the samples |
| `shared/js/wav-async.js` | `js_parts = ["wav-async", "wav", "cooperative-work", "errors"]` | opt-in WAV packing shares the synchronous writer’s header and samples while yielding for progress and Cancel; imports `wav` and `cooperative-work`, which imports `errors` |
| `shared/js/aac.js` | `js_parts = ["aac"]` | an AAC track's description, read out of an `mp4a` sample entry and written round a new one; imports `mp4-boxes` |
| `shared/js/parse-errors.js` | `js_parts = ["parse-errors"]` | the `ParseError` every text parser throws, with a line, a column and a phrase key; each `parse-*` part below imports it |
| `shared/js/parse-json.js` | `js_parts = ["parse-json"]` | JSON read into the tree every text parser speaks, and printed back |
| `shared/js/parse-yaml.js` | `js_parts = ["parse-yaml"]` | YAML 1.2, in the half of it a converter needs |
| `shared/js/parse-xml.js` | `js_parts = ["parse-xml"]` | XML and HTML, one parser with two rulebooks |
| `shared/js/qr-tables.js` | `js_parts = ["qr-tables"]` | the QR specification's tables and the arithmetic around them, for the writer and the reader alike |
| `shared/js/pdf-page-writer.js` | `js_parts = ["pdf-page-writer"]` | a PDF writer for putting pictures on pages; not the quartet's rewriter |
| `shared/js/video-support.js` | `js_parts = ["video-support", "codec-support", "codec-support-worker"]` | what this browser will decode, encode and record; video encoder candidates are checked in the worker |
| `shared/js/codec-support.js` | `js_parts = ["codec-support", "codec-support-worker"]` | `firstSupported` checks an ordered configuration list in a disposable worker with a parent deadline; `askSupported` retains the promise deadline used by decoder and audio checks |
| `shared/js/codec-support-worker.js` | `js_parts = ["codec-support-worker"]` | the same-origin dedicated worker launched by `firstSupported`; receives a codec class name and configurations, never a file or frame |
| `shared/js/frame-canvas.js` | `js_parts = ["frame-canvas"]` | the canvas a video's frames are drawn into at the output size, turned the way the file asks; `readBack` for a tool that reads the pixels out again |
| `shared/js/format.js` | `js_parts = ["format"]` | sizes, durations and the m:ss.mmm clock as words, in the tiers and decimals the tool names |
| `shared/js/svg-text.js` | `js_parts = ["svg-text"]` | BOM/declaration-aware SVG text detection; consumers that promise byte preservation keep the original bytes for output |
| `shared/js/sensitive-text.js` | `js_parts = ["sensitive-text", "check-digits"]` | keys, passwords, numbers and personal details in a text, each marked as recognised or guessed, and the numbered labels written in their place |
| `shared/js/check-digits.js` | `js_parts = ["check-digits"]` | the arithmetic behind a card number, an IBAN and a Chinese identity number |
| `shared/js/clipboard-feedback.js` | `js_parts = ["clipboard-feedback"]` | awaited clipboard feedback with captured-value ownership, manual selection and retired timers |
| `shared/js/message-box.js` | `js_parts = ["message-box"]` | the error line under the drop zone, or any line that is either saying something or hidden |
| `shared/js/download.js` | `js_parts = ["download"]` | a download that starts now, or a link that follows the latest result |
| `shared/js/media.js` | `js_parts = ["media"]` | what the browser makes of a file: a video's size and length, a picture's size |
| `shared/js/cropper.js` | `js_parts = ["cropper"]` | the crop box dragged over a preview, in the picture's own pixels; the tool names its smallest crop and whether sides must be even |
| `shared/js/chime.js` | `js_parts = ["chime"]` | a sound the page makes itself, and the buzz that goes with it: notes from an oscillator, so there is no audio file and no request. Armed inside a tap; a tool that is not saying "yes" passes notes of its own |
| `shared/js/info-tip.js` | `js_parts = ["info-tip"]`; a paired tool has it already | the information mark, an i that opens a sentence or two in a bubble over the page; see [An information mark](#an-information-mark) |
| `shared/js/phrases.js` | nothing — every tool gets it | the words, read off the page |
| `shared/js/trust.js` | nothing — every tool gets it | the live network check and the offline line |
| `shared/js/icon-button.js` + its CSS | nothing — every tool gets it; write `data-icon` on the button | a button that shows a drawing and keeps its words; see [An icon button](#an-icon-button) |

`zip` needs `crc32` listed as well — it is a separate part because a PNG writer
wants the checksum without the archive. The four `pdf-*` parts every PDF tool
starts from travel together: the reader and the writer both import the grammar
and the filters, and `buildlib/imports.py` refuses a tool that lists some and
not the rest.

Video encoder checks need both `codec-support` and `codec-support-worker`, even
when encoding only an example. The worker is part of each tool's own folder,
source fingerprint and service-worker precache. Keep its address as a literal
`new URL('./codec-support-worker.js', import.meta.url)` so the build versions
the request to match that cache. It needs no Blob URL or wider CSP.

`firstSupported(codecName, configs, ms = 2000)` returns the first supported
index, `-1` when the worker rejects every candidate, or `null` when the check
cannot complete. The parent terminates the worker on every outcome. A timeout
or worker failure must not cause a main-thread retry: that recreates the freeze
the worker isolates. A later user attempt starts a fresh check. This protects
against a stuck worker script; it cannot recover native work that hangs or
crashes the shared browser process. Linux WebKit has exhibited that broader
failure with a cold media backend (#317). When the browser reports Linux,
Apple's vendor string and a WebKit user agent without Chromium or Firefox
tokens, the helper initializes that backend on the page with a detached video
element's `canPlayType` before starting the encoder worker. No media is loaded
or played, and the playback answer is ignored: even an empty answer continues
to the real worker query. Missing or throwing initialization APIs return
`null`, with a fresh attempt allowed later. Its elapsed time counts against
the same deadline, and a late return does not start a worker, although a timer
cannot interrupt a synchronous native initialization hang. Apple Safari,
Chromium, decoder checks and audio checks keep their existing paths. Browser
identity strings can be overridden, so they are compatibility evidence, not
proof of the host OS. A successful support check also does not guarantee
encoding will succeed.

The five reading parts stack on top of those and are worth taking as a set too.
A tool wants `pdf-text` — where the words are — and gets `pdf-content`,
`pdf-fonts`, `pdf-base14` and `pdf-strings` because that is what answering the
question takes: a page's text is a stream of operators, drawn in fonts whose
encodings have to be resolved before a byte means a character. Two tools ask
for the whole stack today, for jobs that could hardly be less alike — one
deletes the words it finds, the other lines them up into columns — which is the
argument for the parts being shared rather than either tool's.

`phrases`, `trust` and `icon-button` are the parts no tool asks for. Every tool page wears
the frame, the frame has sentences its JavaScript puts on screen, and the
trust panel at the foot of the pledge is the frame's markup filled in by the
frame's script, so `js_parts()` in `buildlib/site.py` adds them to every tool.
Listing them forty times would make them look like a choice, and the first
tool to leave one out would build clean and then 404 on a module in somebody's
browser — or ship a live check that says "checking" forever, which is what
happened while the check still lived in each tool's `main.js`. `trust.js` is
loaded by `templates/tool.html` as a module of its own, not imported by
`main.js`, so a tool whose script fails to boot still gets an honest panel;
its four `net.*` sentences are the frame's defaults in `[ui.tool]`, and a tool
that would rather name its subject defines the same keys in its own `#phrases`
block, which wins.

The **file picker** is all three at once, and is the reason the arrangement
exists: the drop zone, the hidden input, the drag highlighting, and the "Reading
3 files…" label were the same in every tool, written out five times.

```toml
js_parts = ["file-picker"]

[picker]
accept = "image/*"
multiple = true
title = "Drop images here"
hint = "or click to browse &mdash; JPEG, PNG, WebP, GIF, AVIF"
```

```html
<!-- in body.html -->
{% include "partials/file-picker.html" %}
```

```js
// in src/main.js
import { wireFilePicker, readingLabel } from './shared/file-picker.js';

const picker = wireFilePicker({
  input: el.fileInput,
  dropzone: el.dropzone,
  onFiles(files) { addFiles(files); },
});
```

`picker.busy(readingLabel(files.length))` while reading, `picker.done()` after.
The resting label is read off the markup, so it is written once, in `tool.toml`,
rather than there and in the JavaScript as well.

**A dropped folder is opened before `onFiles` is called.** The tool is handed
the files in it and in the folders inside it: a folder's own files first, in
the order a file manager shows them (`page2` before `page10`), then each
subfolder the same way. What comes out of a folder is held to the tool's
`accept`, which is the test the file dialog applies when the same folder is
opened by clicking, so the `Thumbs.db` beside the photographs never reaches the
tool. A file dropped by itself is still handed over whatever it is. A folder
with nothing in it for the tool arrives as the one unreadable entry the browser
makes of it, and is turned away by whatever the tool already says about a file
it cannot read. A picker without `multiple` gets the first file it asks for.
None of this needs anything from the tool.

One limit: a drop of more than a hundred things at once is taken to be loose
files and handed over as it always was, folders and all. Finding out which of
them are folders is a synchronous question to the browser for each one, and on
five thousand loose slices it froze the page for 1.3 s.

**`multiple = true` also puts a "Choose a folder" control under the drop
zone.** A drop is the one way of handing something over that a keyboard cannot
use and a phone does not have, and the file dialog offers files or a folder,
never both, so the partial renders a second input for the folder behind a label
of its own. A chosen folder reaches `onFiles` as a dropped one does: the same
files, held to the same `accept`, in the same order. Two things differ, and
neither needs anything from the tool:

- a chosen folder with nothing in it for the tool never reaches the tool. There
  is no unreadable entry to hand over, so the picker says so itself, in a line
  beside the control;
- the browser asks first. Chrome and Firefox make the visitor confirm an
  "upload", in that word, before the page is given a folder, and on a site
  whose claim is that nothing is uploaded the answer has to be on the page
  already. It is the sentence beside the control, `folder_upload` in
  `config/site.toml`, where the comment gives both browsers' wording and says
  why the sentence promises no more than it does.

A tool that takes one file has no folder control. The control stays hidden in a
browser that cannot choose a folder, which no current one is.

**Shared JavaScript is copied, not linked.** It lands in the tool's own
`src/shared/`, so every tool folder in `dist/` is still complete on its own,
cached by its own service worker, and works offline with nothing fetched from a
neighbour. That is also why a tool's source folder imports a file it does not
contain — the import path says `./shared/` to make where it came from obvious.

**A `./shared/` import resolves after the build, and in the tests.** The copy
happens at build time, which means that path does not resolve in the source
tree on its own — and the JavaScript tests import tool modules straight off the
disk with no build in front of them. So the test command carries
`--import ./tests/js/resolve-shared.mjs`: a resolve hook that sends a tool
module's `./shared/<name>.js` to `shared/js/<name>.js` and touches nothing
else. With it, any module may import a shared part, `main.js` or a unit-tested
leaf. Without it, the first test that loads such a leaf fails naming the
`src/shared/` path it could not find, which is the reminder.

Until that hook existed, `./shared/` imports were confined to `main.js`, and
the module groups that `tests/python/test_duplicates.py` declares as copies
across tools are what that rule produced. `exif-editor/src/png.js` and
`merge-pdf/src/produce.js` were the first to give up their copies of the CRC
and the ZIP writer; the rest are moves waiting to be made, and until each is
made its copies still have to agree.

The build checks the half of this it can. `buildlib/imports.py` reads every
module a tool is about to ship, with the tokeniser from `minify.py` rather than
a regular expression, and refuses a tool whose imports do not all land on a
file that tool ships. The case it exists for: `shared/js/zip.js` imports
`./crc32.js`, so a tool asking for `"zip"` and not `"crc32"` would build
cleanly and 404 in the browser.

Only *choosing* the files is shared. What a tool does with them afterwards — the
list, the thumbnails, the reordering, the per-row buttons — differs enough per
tool that sharing it would cost more than it saved.

### An icon button

Where a drawing says it, a button does not use words. Write the words anyway
and name the drawing:

```html
<button type="button" id="copy" class="ghost" data-icon="copy">Copy</button>
```

The words are drawn at no size. They remain the button's name for a screen
reader and its tooltip, and a script goes on changing them with `textContent`.
A script that changes the state changes the drawing with it,
`button.dataset.icon = 'check'`, always as quoted names on one line, because
that is how the build finds which drawings a tool needs. Deleting
`dataset.icon` puts the words back, for a message somebody has to read. The
name is a file in `shared/icons/`, copied unchanged from Lucide. Give the same
`data-icon` to the button in every `locales/*/tools/<slug>.html`.

Use one for play, pause, sound, copy, undo, refresh, swap, turn, full screen,
previous and next, sort, remove. Keep the words on the button that starts the
work, on a choice between values, wherever two buttons in a row would get the
same drawing (three formats to download), on consent and on ending a
connection, and wherever the drawing would have to be learned first.

### An information mark

An i beside a control, opening a sentence or two about it in a bubble over the
page. Write this where the mark should sit, and put `"info-tip"` in `js_parts`:

```html
<details class="info-tip">
  <summary aria-describedby="x-note"><span class="visually-hidden">About x</span></summary>
  <p id="x-note" role="tooltip">What x does.</p>
</details>
```

That is all of it: there is nothing to import, nothing to call and no CSS to
write. `.info-tip` in `shared/css/tool-frame.css` draws the mark and the bubble,
and `templates/tool.html` loads the module beside `src/main.js`, so a mark works
even if the tool's own script fails to boot, and one added after the page has
loaded needs nothing either. It opens under a mouse and on keyboard focus, a click
or a tap keeps it open, and Escape, a press elsewhere or focus moving on closes it.
The bubble hangs from the mark, so the row around it needs no `position`, and it
moves along or turns above the mark to stay on screen.

The build refuses a body that draws a mark without asking for the part. A tool
that pairs devices has the part already, because the frame draws a mark beside
its version. The note's words go in the markup like any other visible string, and
the note can be a `<div>` of paragraphs when one will not do.

It is for a sentence or two about the control beside it. Anything longer belongs
in `<details class="info-fold">`, which draws the same mark and opens in the page
rather than over it. Neither is for a fold that opens controls or data, and a
status the reader has to see belongs on the page, where nobody has to ask for it.

## Carrying a result into the next tool

A result made on one page here so often wants to be the input of another: the
scanned pages join the emailed contract, the compressed photos become the PDF,
the trimmed clip becomes the GIF. Without help the route is download, find the
file, drop it on the next page — three manual steps carrying a file the browser
was already holding.

One line in `tool.toml` replaces them with a link:

```toml
handoff = ["compress-image", "resize-image"]
```

That renders a row of links under the finished result — "Carry the result
straight into:" — and `shared/handoff.js` does the rest: it reads the bytes back
out of the page's own `blob:` URL, parks them in IndexedDB under the receiving
tool's slug, and navigates. The next page finds them, feeds them through the
same file input a dropped file goes through, and deletes the record. Records are
consumed exactly once and swept after ten minutes, so an abandoned handoff is
not still holding somebody's contract at the end of the day.

**The receiving tool needs nothing at all.** It is not listed anywhere, it
imports nothing, and it has no idea it is being fed: the files arrive through
its own `#file-input` with a `DataTransfer` and a synthetic `change` event, so
every tool keeps exactly one way of accepting a file. Being a *target* is free.
Being a *sender* costs the two things below.

**One directive.** Reading a `blob:` URL back is a `fetch`, and the policy has
to permit it:

```toml
[csp]
"connect-src" = ["blob:"]
```

`blob:` names bytes inside this page, so this gains no reach over the network —
but say so in `csp_note`, which is where the generated policy comment explains
itself, and which no locale translates.

**And a page that can still make its promise.** This is the part to check
before writing the line. Several tools argue on their own pages that
`connect-src` is shut — `/heic-to-jpg/` explains that its engine embeds its
binary rather than fetching one *because* connect-src is untouched, and
`/images-to-video/` tells the reader "`img-src` is opened, `connect-src` is
not". Those sentences sit in `[[privacy]]`, which **is** translated, so opening
the directive would mean rewriting a promise in fifteen languages. A carry-on
row is a convenience; it does not outrank a claim the page already makes. Where
the no-fetch prose is scoped to `src/` — "no `fetch` ... anywhere in
`src/`", which is how most tools word it — it stays true, because `handoff.js`
is a frame script and not part of any tool's `src/`.

**Two shapes are carried, and a batch travels whole.** A tool that makes one
thing reveals the single `#download` anchor its `body.html` declares. A tool
that works through a batch has no such anchor: it builds a row per result
inside `.result-list`, each with its own link. `handoff.js` looks for both, and
a batch tool hands over everything it finished — twelve compressed photos
arrive as twelve files, which is the detour most worth skipping, because saving
twelve files and handing twelve back is the part nobody does twice. A tool that
lists results under some other class is not seen; give it `.result-list` from
`css_parts = ["results"]` rather than widening the selector.

The build checks each target names a tool that exists and that no tool names
itself. It does **not** check that the target can open what the sender makes —
nothing declares what a tool produces, and the output format is usually the
visitor's choice anyway — so that pairing is a judgement, made against the
receiving tool's `[picker]`. Two questions, and the build will ship a wrong
answer to either without complaint:

- would its `accept` take the file? Point an image tool at a PDF tool and the
  row is a link to a page that refuses what it is handed;
- if this tool finishes a **batch**, is the target `multiple = true`? All of
  them arrive at once. A single-file picker takes a `DataTransfer` of twelve
  happily — `multiple` constrains the picker dialog, not an assignment — and
  what the visitor then sees depends on what that tool does with a list it was
  never written to expect.

### Carrying source files instead of a result

Some workflows continue with their inputs. Text Diff sends two current CSV
sources to Stitch Tables; sending its downloaded patch would lose that meaning.
Declare `source_handoff = ["stitch-tables"]` and render the localized target
from `source_handoff` in the body. This declaration does not create the
download-driven result row.

Call `window.aboxHandoffFiles(targetSlug, orderedFiles, isCurrent)` from the
tool's explicit action. It parks Files directly in the same one-shot store,
without reading Blob URLs, making a request or needing `connect-src blob:`.
Navigate only after it resolves true and the source revision is still current.
False means cancelled; storage errors reject so the source page can retain its
inputs and show its own localized error. Retire pending transfers on edits,
replacement and pagehide. A packet id prevents cancellation from deleting a
newer transfer to the same target.

A receiver with separate per-source pickers needs a labelled, multiple
`#file-input` adapter that validates the count before passing the ordered files
to its existing readers. Stitch Tables is the example. Check that both input
orders, edited and identical sources, one-shot receipt and storage failure keep
their meaning.

## A vendored engine

A codec nobody here wrote goes in `tools/<slug>/vendor/`. Three tools have one:
`/heic-to-jpg/` carries `libheif`, because HEIC is the one picture format a
browser will not decode, `/receipt-invoice-extractor/` carries Tesseract, and
`/content-credentials/` carries the C2PA library. `src/` is for code written in this repository
and is read, minified and token-checked as such; `vendor/` is a different kind
of file and gets a different door.

    tools/<slug>/vendor/*     copied byte for byte into dist/<slug>/vendor/

Three rules, all of them enforced by `vendor_files` in `build.py` rather than
remembered:

- **Never minified.** `buildlib/minify.py` is a tokeniser that verifies its own
  output and refuses input it cannot tokenise exactly. A compiled bundle carries
  strings with line continuations in them — legal JavaScript, and not something
  that minifier will touch. That refusal is correct; the answer is to copy the
  file, not to loosen the check for third-party code.
- **Precached with everything else.** Every file in the folder goes into the
  tool's service worker list, so a tool carrying an engine still works with the
  network unplugged. An engine downloaded on first use is not an offline tool.
  The exception is `vendor/on-demand/`, which is copied and not precached. It is
  for an engine most visitors to that page never need: `/content-credentials/`
  loads 4.5 MB only when a picture has a record to check. The page must then say
  that it works offline after the first use, and not simply "works offline".
- **The licence rides along.** Vendoring is only honest if what the thing is and
  what it is licensed under arrive with it, so the whole folder ships and the
  page links to it.

Everything in the folder is copied, and everything outside `on-demand/` is
cached. There is no list to keep in step, and a file that is in there but not wanted is a file that should
not have been committed.

The argument about *when* an engine is worth vendoring, and what it costs the
Content-Security-Policy, is in [What can be built here](what-can-be-built-here.md).

---

## Adding from a web address

Setting `[picker.urls]` in a tool.toml switches on one of three explicit
network features here. The others are `/share-text/`'s rendezvous, argued on
that tool's own page and in `workers/rendezvous/`, and
`/receipt-invoice-extractor/`'s optional historical exchange-rate lookup.
That lookup contacts only `api.frankfurter.dev`, only after a visitor presses
Get historical rate, and sends the two currency codes and chosen date. The
provider sees the request and IP address; photographs, OCR text, merchants,
amounts, references and filenames stay on the device. Manual conversion works
offline. Each network feature must state what leaves the device and why its
particular permissions are needed; a tool must *qualify* for one rather than
simply ask for it.

```toml
[picker.urls]
summary = "Add from a web address"
button = "Download images"
noun = "image"
```

That one table pulls in the module, its stylesheet, and the widened `img-src`
that page needs — together, so they cannot drift apart — and the build refuses
to finish if the panel itself is then left off `body.html`, because a page would
otherwise carry a network permission it never uses.

**`<img>`, not `fetch()`.** `connect-src` stays closed, so fetch, XHR,
WebSocket and `sendBeacon` remain impossible and nothing can ever be sent out.
Only `img-src` opens, and that is a one-way door: pictures come in, data cannot
go out. Keeping the original bytes would mean `fetch()`, which would mean
opening `connect-src` to arbitrary origins — and the promise that there is
nowhere for your files to go would stop being true.

**Which is why most tools cannot have it.** The image is copied through a
`<canvas>`, so it arrives as a re-encoded JPEG rather than the bytes the server
sent. The test is not "would it work" but "would the answer still be true":

| Tool | |
|---|---|
| Images to Video | **yes** — the frames are headed into a lossy codec anyway |
| EXIF Viewer | no — a canvas destroys the tags the tool exists to show |
| Image Compressor | no — it would report its saving against a re-encode |
| Images to PDF | no — it would decode the JPEGs it exists to copy through untouched |
| Crop Video | no — `<video>` yields a playback stream, not the bytes the demuxer needs, so the exact crop would silently drop to re-recording |

A tool that would have to misdescribe what it was given goes without.

Two things to hold the line on, because the whole site rests on them:

- **File processing stays in the visitor's browser.** Photos, OCR text and
  document contents are not uploaded for processing. The receipt tool's
  optional rate request sends only the selected currency pair and date, as
  disclosed above. Every byte that processes a file comes from this origin.
- **If a tool genuinely needs the network**, it says so on its own page, in plain
  language, and explains exactly what leaves the machine. Images to Video does
  this for its "add from a web address" feature; the receipt tool does it for
  historical rates. What it must not do is
  weaken the site-wide claim quietly.

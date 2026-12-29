# QR & Barcode Reader

The other half of [`../qr-barcode/`](../qr-barcode/). That tool turns a string
into a picture; this one turns a picture back into a string.

AVIF pictures use the browser's decoder, both from the file picker and from
the clipboard. A recognized image extension also admits a clipboard file when
the operating system supplies no useful MIME type. Successful decoding still
decides whether it is a picture; the reader never downloads a decoder or sends
the image away to read its code.

The two are not the same size of problem. Drawing a QR code is arithmetic with
a known answer: the modules go where the specification says, and nothing can go
wrong that is not a bug. Reading one is a measurement. The symbol is somewhere
in a photograph, at an unknown size, turned an unknown amount, lit unevenly,
possibly out of focus, possibly printed light on dark, and possibly with a
thumb over one corner — and none of that is in the standard, which describes
what a symbol *is* and says nothing about how to find one.

So this folder is two thirds computer vision and one third specification.

## What runs, in order

| File | What it does |
|---|---|
| `code-binarize.js` | pixels → black and white. A threshold per eight-pixel block, smoothed; plus Otsu for the whole picture, and a blur for a grainy one |
| `code-detect.js` | black and white → a square of modules. Finds the finder patterns, works out the size, finds the alignment pattern, builds the perspective transform, samples the grid |
| `code-qr-decode.js` | modules → a string. Format information, mask, zigzag, de-interleaving, then the little language of modes and counts |
| `code-reed-solomon.js` | repairs the codewords that were misread. Syndromes, Berlekamp-Massey, Chien, Forney |
| `shared/qr-tables.js` | the tables and formulas from ISO/IEC 18004, shared with the writer |
| `code-linear.js` | the striped barcodes, which need none of the above |
| `code-payload.js` | what the string *is*: a link, a network, a contact card — and what is worth warning about |
| `code-scan.js` | the order all of that is tried in |
| `code-camera.js` | the live camera, and every way it can refuse |
| `code-sightings.js` | which of the camera's reads are worth announcing: a code held in view is read eight times a second |
| `shared/chime.js` | the two notes and the buzz a read makes, shared with Remote Camera's alerts |
| `main.js` | the page |

## The three decisions worth knowing about

### It never opens anything

A printed QR code is an address nobody can read. That is not a side effect of
the format, it is the whole basis of the scam that is now common enough to have
a name: a sticker over the code on a parking meter, on a restaurant table, on a
parcel card. What makes it work is that by the time you know where the code
went, you are already there.

So nothing here is opened. The decoded string is printed in full, the host it
would actually reach is pulled out onto its own line, and `code-payload.js` names
the three tricks that make one address look like another — a username before an
`@`, a host written in an alphabet whose letters are shaped like Latin ones,
and a redirect. Opening it is a separate button, pressed after reading it.

The same rule is why a `javascript:` or `intent:` payload gets no link at all,
only its scheme named and a note saying so.

### Every field checks itself, and a failure is reported as a failure

There is no useful middle ground between "read it" and "did not read it". A
reader that hands back a confident wrong string is worse than one that says it
could not manage, because nothing downstream can tell the difference.

So: the format information is BCH-coded and is corrected against the 32 legal
values, refusing a tie; the version information is read as a second opinion and
a disagreement with the sampled size is fatal; every block is Reed-Solomon
corrected and then **re-checked** — `correct()` recomputes the syndromes after
repairing and returns −1 if they are not all zero, because the arithmetic
answers something for a block damaged past repair and what it answers is
plausible rubbish; a character count that runs off the end of the data is a
misread rather than a long string; and on the linear side, a format with no
check digit has to be read identically from two different scan lines before it
counts.

### It shows what it sampled, and what it was given

Under every QR result is a canvas holding the modules that were actually read
off the picture. It is not decoration. It is the one thing that lets somebody
check the answer rather than believe it: if that grid looks like the code they
photographed, the string came from the right pixels.

Step 1 does the same job one stage earlier. Every picture handed over is drawn
back out under the drop zone with its name and what came of it — the symbology,
or that no code was found in it, or that the file never opened as a picture at
all. Four files in and one answer out is otherwise a page that cannot be
checked: nothing on it says which of the four the answer came from, or whether
the other three were even opened. The thumbnail is drawn from the decoded
picture rather than from the file, on the same white ground `pixelsOf` lays
down, so what is shown is what the reader worked from and not a second opinion
about it.

The camera has no entry there on purpose: its preview is the viewfinder, and a
still of a frame that has already been thrown away would contradict the card it
would sit under.

## Things that took a second attempt

**Run lengths are measured in steps, and a step is not a pixel.** The first
version scored the diagonal cross-check against the row's total, which is
correct only when the symbol is square to the camera — at 15° it rejected every
finder pattern in the picture. The diagonal now has no total check at all, only
a ratio, which is what ZXing does and for this reason.

**A run bounded by exactly its own length never finishes.** `while (dark &&
runs[2] <= middle)` overshoots by one before the loop notices, so a vertical
run exactly as long as the horizontal one that found it was rejected as too
long. It cost every code turned 45° — where the two runs are exactly equal —
and every alignment pattern in the picture. The bounds are now deliberately
loose; what does the discriminating is the ratio test afterwards.

**The module size cannot be measured across a row.** A row scan crosses a
turned symbol at an angle and reads every run as longer than it is, by 40% at
45°. That put the estimated symbol size out by a whole version and made the
search box for the alignment pattern wide enough to find something that was not
one — which then dragged the perspective transform onto a corner that did not
exist, and the sampled grid was noise. `moduleSizeBetween` measures along the
line joining two finder centres instead, which is parallel to the edge of the
symbol however the symbol is turned.

**One arrangement of three finder patterns is not enough.** `rankTriples`
returns the best few rather than the best one, and each is tried, because a
code photographed at a steep angle has one finder visibly smaller than the
others and a triangle that is not much of a right angle. The score is a ranking,
not a verdict; what settles it is trying to read the thing.

## The camera, and the site-wide header it moved

This is the only tool here that asks the browser for anything, and it needed
one change outside its own folder: the site sent `Permissions-Policy: camera=()`
— camera switched off everywhere — and a page cannot ask for a capability its
own site has disabled. It now sends `camera=(self)`. That is this origin only:
no embedded frame gets it, no other capability moved, and every other tool is
unaffected because none of them asks.

The change lives in [`../../_headers`](../../_headers) and, because GitHub Pages
cannot set headers at all, in
[`../../cloudflare/response-headers.json`](../../cloudflare/response-headers.json),
which is the copy that is actually served. **Both have to be applied for the
camera to work in production** — see `cloudflare/README.md`.

A `MediaStream` handed to a `<video>` through `srcObject` is not a fetch, so no
CSP directive governs it and none was widened for it. Frames arrive as pixels
in this tab, are drawn onto a canvas the page owns, are examined, and are
overwritten by the next frame. Nothing is recorded and nothing is kept.

## Saying that a code was read

The camera's answer goes in step 2, under the camera card, and on a phone that
is below the bottom of the screen. For a long time the only sign of a read was
the reticle's border turning green for 0.7 seconds - two pixels, in the page's
dark green, over a photograph - above a status line that went on saying it was
looking. The result itself arrived in a card that was still dimmed and
`inert`, under a line saying it would open as soon as a file was chosen: the
shared picker wakes step 2 when a file passes through it, and neither the
camera nor a pasted picture does. Both now call `picker.arrived()`.

A read is said in every place somebody might be attending, by `announce()` in
`main.js`:

- **on the viewfinder**, where the eyes are: a green wash for a second, the
  reticle heavy and green, and a strip along the bottom that stays. The strip
  names the kind of thing and the symbology and never the string, because an
  address cut short to fit a strip is the half-read address this page exists
  to stop people trusting. It is a button: it scrolls to the result and hands
  it the keyboard;
- **in the status line**, which is a live region, so a screen reader hears it;
- **as two notes and a buzz**, for a phone held at arm's length over a label;
- **in the list**, which is scrolled just far enough to show the string and
  the buttons under it, with the new result ringed for a moment. Only while
  the viewfinder is on screen: a visitor who scrolled away to read is not
  pulled back by a camera left pointing at the desk.

The decisions behind that:

**The sound is made, not played.** An audio file would be a request this tool
made while it was being used, and the page's argument is that the tool makes
none. Two notes from an oscillator are no request, need no `media-src` in the
Content-Security-Policy, and sound the same with the network unplugged. The audio context is created inside the tap that starts
the camera, because no browser will start one from a frame callback, and is
closed when the camera stops. It is output only: the camera is still opened
with `audio: false`.

**The sound is never the only signal.** A phone with its sound off stays
silent, Safari gives a page no way to vibrate, and the visitor can untick
"Beep when a code is read". That box is the one thing this tool keeps between
visits: `qr-barcode-reader-signal` in `localStorage`, written only when the
answer is `off`.

**One announcement per sighting**, decided in `code-sightings.js`. A read is
announced when the code is new to this camera session; when it has been out of
sight for two seconds; or when it has been out of sight for 0.8 seconds and the
camera announced a *different* code in between. The last is somebody going back
to an earlier code, and until it was added the page went on naming the wrong
one. Two codes in one frame are read turn and turn about, a fraction of a
second apart, which is why that shorter gap is not zero.

**A code met again moves to the top** of the list, rather than being listed
twice or left eleventh in a list that is otherwise newest first.

**Reads closer together than 0.4 seconds share one flash and one sound.** A
camera swept over a sheet of codes can read a new one on every frame, and three
flashes a second is where WCAG 2.3.1 draws its line.

**Starting the camera brings its card into view.** The button that opens it is
above it, so on a phone the card opened below the bottom of the screen.

## No English in the modules

`code-payload.js` returns keys — `field.host`, `warn.shortener` — and never
sentences. The words are in `body.html`, inside `#phrases`, because a tool's
`src/*.js` is one file serving every address this page has, and a sentence
written in JavaScript would be English on all of them but one. `main.js` looks each key
up and fills in `{host}`-style gaps. It is the same argument as the comment at
the top of `templates/partials/feedback.html`.

## What it does not do

- **Data Matrix, PDF417, Aztec, MaxiCode.** Each is a different detector and a
  different decoder; none of them shares anything useful with this one.
- **More than one code per picture.** The camera reads code after code as it
  moves, and several dropped files are read separately, but a single photograph
  of a sheet of codes gives one answer.
- **Resolving a shortened link.** That would mean a network request, and this
  page does not make any. The shortener is named and what it hides is left
  honestly unknown.
- **A code photographed at an extreme angle**, where the far edge is half the
  length of the near one. The finder patterns on the far side are squeezed past
  what the 1:1:3:1:1 test will accept. A straighter photograph fixes it, and no
  amount of arithmetic here will.

## Tests

`tests/js/qr-read.test.js` and `tests/js/barcode-read.test.js`. Both work by
building a symbol with the **generator next door** and reading it back with
this one, which is the only kind of test worth having here: a decoder checked
against its own encoder proves that two halves of one misunderstanding agree.
The pictures are drawn in the test — flat, rotated, warped, inverted, noisy —
rather than checked in as binary fixtures, the same way `tests/js/helpers.js`
builds its images.

`tests/js/qr-reader-signal.test.js` holds the module that decides which
camera reads are announced: `code-sightings.js`, with a number for a clock. The
sound is the shared part `shared/js/chime.js`, tested in
`tests/js/chime.test.js` with an object for an audio context.

## Repeated results, malformed fields, and stopping work

The newest twenty codes are kept without duplicates. Reading a code already on
the page is still a successful scan: the new picture gets its own preview,
without a false no-code warning or another copy of the result. From the camera
it is announced like any other read and its result moves to the top. Clear results
removes those codes and the picture previews, stops the camera, and retires
pending picture reads and camera transitions. The same code can then be read
again as a new result.

Payload interpretation cannot turn a successfully decoded symbol into a broken
picture. A malformed percent escape in an email recipient or authenticator
account remains visible as written, with a warning. The complete decoded string
is always retained, and an invalid email recipient gets no Open link.

The camera session owns requests as well as streams. Stop, Clear, a replacement
request, pagehide, or a background tab retires pending permission requests; a
stream delivered afterward is closed immediately. Playback and device discovery
check that same ownership before changing the page, and only one animation loop
is scheduled for the current camera. Deferred-stream regressions live in
`tests/js/qr-reader-state.test.js`; the built-page checks cover result insertion,
Clear, and the asynchronous video/device transitions.

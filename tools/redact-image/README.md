# Image Redactor

Draw boxes over the parts of a picture that should not be seen, and get back a
file in which those pixels have been overwritten.

The tool is small. The reason it exists is not: **almost every other way of
doing this leaves the original in the file.** A rectangle drawn in a PDF reader,
a slide deck, a word processor or a layered image editor is an object with a
position, saved beside the page rather than into it, and moving it or opening
the document in a different program puts back what it was covering. That failure
has published court filings, government reports and newspaper scans. Here there
is no rectangle in the output at all — there are pixel values, written over the
ones that were there, before an encoder is handed anything.

AVIF follows the same native decoding path as JPEG, PNG and WebP when the
browser supports it. The chooser names both `image/avif` and `.avif` because
some operating systems do not include the extension in their image registry.
The redacted result is still written as JPEG, PNG or WebP; it is a new raster
image with the covered pixels replaced.

## What happens to a file

    file  ->  createImageBitmap  ->  canvas  ->  getImageData  ->  applyRegions
                                                                        |
              blob  <-  canvas.toBlob  <-  putImageData  <---------------+

One pass, at the picture's own resolution, when the button is pressed. Nothing
before that point modifies the picture: the boxes are a list of rectangles in
memory, and the picture on screen is a separate, scaled copy.

`applyRegions` in [`src/redact.js`](src/redact.js) is the whole of the
destructive part, and it is three loops:

| Style | What is left behind |
|---|---|
| `fill` | one flat colour, edge to edge |
| `pixelate` | one average colour per block |
| `blur` | a weighted average of each pixel's neighbours |

## The honesty problem, and how the page handles it

Only the first of those three is finished.

A mosaic is a grid of averages, and a grid of averages is a small, lossy
*measurement* of what was underneath. For text in an ordinary font at a
predictable size, that measurement has been enough to recover the original:
render every candidate string, pixelate each one the same way, and compare. A
blur is worse in principle — it is a convolution, and convolutions are
invertible in principle, which is what deconvolution attacks do.

Three decisions follow, and they are the reason this tool is not just a
`fillRect`:

- **Black fill is the default**, and the page says in the option's own label
  what the other two do not do.
- **The strength control reports a number rather than an adjective.** "Heavy"
  tells nobody whether their account number is still in there; "the finest
  mosaic here is 34 x 6 blocks of 18 px — 204 averages of what was underneath"
  tells them how many measurements they are handing over. `riskNote` in
  [`src/files.js`](src/files.js) writes that line, and it appears the moment a
  box is doing something reversible.
- **Strength is measured against the box, not in absolute pixels.** A block size
  of 20 px means something entirely different on a 400 px screenshot and on a
  4000 px photograph of the same passport. `blockSize` and `blurRadius` in
  [`src/regions.js`](src/regions.js) divide the box's shorter side, so one
  setting behaves the same way on both.

## Why the preview is a canvas

The picture on screen is a `<canvas>` with the redaction painted into it, and
the boxes above it are outlines and handles with no fill. It would have been
easier to lay opaque black `<div>`s over an `<img>` — and that is exactly the
arrangement this tool exists to argue against. A preview that is a different
mechanism from the output is a preview that can be right while the output is
wrong.

So [`src/preview.js`](src/preview.js) runs the same three functions from
`redact.js` over a scaled copy of the same pixels. It is scaled because
redacting a 6000 x 4000 photograph takes long enough to feel while a box is
being dragged, and a preview that lags behind the pointer cannot be aimed. Two
details keep the two agreeing:

- the base image is kept as `ImageData` and copied back before every redraw, so
  dragging a blurred box does not blur what its previous position already
  blurred — a blur of a blur creeps outwards with every frame;
- boxes are scaled as **edges rather than as a position and a length**, so a box
  that ends at the right-hand edge of the picture still ends there once scaled,
  instead of leaving a one-pixel strip of the original showing.

The result panel goes one step further and shows the finished blob, decoded
again by the browser. What is on screen there is the file.

Saving captures the picture, boxes and settings together. Editing remains
available while the browser encodes, but any change retires the previous
download and invalidates that pending result. Its completion cannot publish
old pixels under the new box count or a replacement picture's filename.
Clearing or replacing a picture also retires an outstanding load, so an older
decode cannot put back an image the visitor has just removed.

## Precise positioning

The selected box has stable Left, Top, Width and Height fields in original
pixels. The top left is 0, 0. Apply accepts whole numbers, keeps the rectangle
inside the source and uses the ordinary six-pixel gesture minimum, limited by
a smaller picture's own dimensions. Its displayed applied values are the box
that will be saved. One Apply makes one Undo step; an unchanged or rejected
edit makes none. Drafts survive preview or style redraws, while moving the box,
undoing, removing it or replacing the source synchronizes the fields with their
current owner.

Apply is not a step a save may depend on. Numbers typed and never applied are
applied by Redact and save, and by selecting or adding another box, because the
fields are the page saying where the box is. A save that finds numbers which
cannot be a box writes nothing, says so under the fields and puts the cursor
there.

Fit width, 2× and 4× enlarge the display inside a named scrollable viewport.
This magnifies the existing preview, whose longest side stays capped at 1,800
pixels; it does not decode extra detail. Source coordinates and the full-size
export do not change with zoom. The viewport supports native keyboard scrolling
and labelled scroll buttons for touch screens, where a swipe is deliberately a
drawing gesture. The existing box arrow keys still move one original pixel at
every zoom. A zoom change, scroll-button press or source replacement retires the
pointer gesture before its mapping can change. Clear and a new picture start at Fit width again.

## The modules

| File | What is in it |
|---|---|
| [`src/regions.js`](src/regions.js) | what a box is, where it may sit, and how a drag changes it. No DOM. |
| [`src/redact.js`](src/redact.js) | the three functions that overwrite pixels. No DOM. |
| [`src/files.js`](src/files.js) | names, formats, and the lines that carry a number. No DOM. |
| [`src/preview.js`](src/preview.js) | the on-screen canvas, redacted at screen size. |
| [`src/stage.js`](src/stage.js) | the outlines: pointer and keyboard input over the canvas. |
| [`src/main.js`](src/main.js) | state, wiring, and the one full-resolution pass. |

The first three are the ones under test in
[`tests/js/redact-image.test.js`](../../tests/js/redact-image.test.js), and they
are separate from the rest for that reason: what needs checking is not that the
page renders but that a fill leaves nothing, that a mosaic block really is the
average of what it replaced, and that a blur does not reach outside the box it
was drawn in.

## Things that were decided rather than defaulted

**One picture at a time.** Every other image tool here takes a batch. Redaction
cannot: the boxes are drawn against one particular picture, and a queue of them
would invite exactly the mistake of applying box coordinates to a photograph
they do not belong to.

**Blur reads only from inside the box.** Sampling the surroundings would smear
what is being hidden *outwards* past the edge of the rectangle the user drew.
The box is the boundary in both directions.

**A filled box is opaque.** The alpha channel is set along with the colour. A
transparent picture whose redacted box was left transparent hands back a file
where the hidden part shows whatever the reader puts behind it — white in one
viewer, the original underneath in a layered editor.

**Undo is a stack of snapshots, and it is the only undo.** A box dragged off the
thing it was covering is the mistake worth being forgiving about, because the
result is a file somebody is about to send. Nothing else in the tool needs
undoing: the picture itself is untouched until the button is pressed.

**The output filename always ends `-redacted`.** Two files called `scan.jpg` in
a downloads folder is exactly how the original gets attached to the email
instead of the copy, and nothing this page does can undo that one.

## Carrying the result on

The redacted picture can go straight into `/compress-image/` or
`/resize-image/` without being saved first — the file is usually on its
way into an email. `handoff` in `tool.toml` names them and
`shared/handoff.js` puts a row of links under the result.

What that costs the policy is one directive: `connect-src` carries `blob:`,
because the row reads the finished result back out of this page before
parking it for the next tool. So this page does permit `fetch()` of a
`blob:` URL, and a result can be read back in the page's own console. That
is the one place this tool's policy differs from a tool with no carry-on
row, and it is worth knowing before concluding that a `blob:` fetch failing
somewhere else on the site is a bug. Nothing else is widened, and `blob:`
names bytes inside this page — it gains no reach over the network.

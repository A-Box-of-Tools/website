# Rotate a video

[← All tools](../README.md) · [The tool](https://abox.tools/rotate-video/)

Turns a video a quarter turn either way or upside down, in the browser,
without the file going anywhere and, ordinarily, without a frame being
decoded: the turn is written into the track's display matrix and every
picture frame is copied across as it was. AAC sound is copied; other
decodable sound is encoded as AAC unless it is left out. "Bake it in" —
draw every frame turned and encode it again — is offered for the few players that
ignore the matrix and required for a WebM or MKV whose picture is not
H.264.

It is the roadmap's "Rotate" line built as the line was worded — "for the
clip that was filmed sideways, and not one frame is decoded to do it" —
and, as that entry said, nearly every part of it already existed: the MP4
reader carries the sample entry and matrix out whole, the writer writes a
matrix back, and the converter's copy path became `shared/js/copy-tracks.js`
the day before this was built.

## The nine numbers

A phone that films sideways stores the frames as the sensor saw them and
writes a rotation into `tkhd` as a 3×3 display matrix, which every player
applies on the way to the screen. `src/plan.js` is the arithmetic:

- **`rotationMatrix(rotation, codedWidth, codedHeight)`** writes the 36
  bytes for 0, 90, 180 or 270 degrees clockwise, translation included, so
  the turned picture stays in the positive quadrant (a matrix without the
  translation shows black in some players). The four numbers the MP4 reader
  turns back into a rotation are the same four, and
  `tests/js/rotate-video.test.js` proves it by writing a track with the
  writer and reading it back with the reader.
- **`turned(rotation, turn)`** composes the file's own rotation with the
  visitor's: a portrait phone clip (already 90) given a quarter turn right
  becomes 180, and the preview shows exactly that.
- **`shownSize`** is the display size that implies - what the page says
  and the check reads back. It is *not* what goes into `tkhd`'s width and
  height: those stay the stored frame's size, the way a phone writes them,
  because the matrix does the turning and Chrome shows a stretched picture
  when the header says the turned size as well; **`canCopy`** says whether the frames can go
  across at all (any codec out of an MP4/MOV; H.264 only out of a Matroska
  file, since an `avc1` entry is the only one built here).

## The two paths

`src/rotate.js`:

- **Copy** — `copyPicture` from the shared part with a matrix, width and
  height override; every frame a `Blob` slice of the source, never read
  until the browser writes the result out. The sound goes the converter's
  three ways: AAC copied, a decodable codec streamed through
  `shared/js/reencode-sound.js`, anything else left out. The B-frame
  composition shift and the between-track delay are placed as edits by the
  shared `place`, so a copied clip stays in sync.
- **Bake** — `shared/js/reencode-video.js` with the track described as
  "shown turned this far, at this size": `drawScaled` applies the rotation
  as it draws, so the frames come out of the canvas already upright and are
  written with no matrix at all. The bitrate is a fifth over what the
  source spent, held between a floor and a ceiling per pixel.

## The preview

`src/preview.js` decodes the first keyframe (and up to sixty samples after
it, for a decoder that holds one back) into an `ImageBitmap`, and the page
redraws it through the same `drawScaled` the encoder uses with the rotation
chosen. What the preview shows is therefore what the header says, not a CSS
turn that could disagree with it. A picture the browser will not decode
gets no preview and a note; the turn is still written.

## The check

`verify()` in `src/main.js` reopens the result with the MP4 reader and holds
it to its length, to the rotation and display size the plan asked for (0
and the baked frame size after a bake), and to a sound track when one was
promised. The result then plays from a `blob:` URL under the download,
which is the check that matters most: a turn is the one change a person
can see at a glance.

## Tests

`tests/js/rotate-video.test.js`: the matrix bytes for each turn and the
round trip through the writer and reader, the composition of turns, the
shown size, what can be copied, the bake bitrate at its floor and ceiling,
and the words. The codecs are WebCodecs and are checked in a browser; the
build's page and the "Try an example" button are how.

## What it does not do

- Arbitrary angles, or a flip. The display matrix could express both, and
  nothing that plays a video would agree on what to do with them.
- Write anything but MP4, for the reason the converter gives.
- Read AVI, WMV, FLV or MPEG-2, or copy a non-H.264 picture out of a
  Matroska file — that one is baked instead, and the box says so.


Clearing the file aborts and retires its export. A codec can finish a pending
flush after cancellation, and the result check also reads asynchronously, so
the page checks the run again at both boundaries. Progress, errors and cleanup
from that retired run cannot overwrite the controls for a replacement file.

The run plan captures the requested turn and sound job. Controls may change
while the codecs finish, but the operation, verification, heading and caption
continue to describe that captured plan. Copy claims refer to the picture
frames; the caption separately says whether sound was copied, encoded as AAC,
or omitted.

Every load, codec probe and first-frame preview checks a reset-retired
generation. A bitmap returned by an old preview is closed instead of taking
over a replacement; old errors and picker cleanup are ignored too. Browser
regressions should change the turn and sound controls during an export,
compare header-copy and baked native playback, and replace or clear a file
during reads, capability checks and delayed preview creation. Count preview
bitmaps through clear to confirm that none remain owned.

## Incoming MP4 edit lists

The shared reader refuses an incoming playback edit list unless it shows the
whole of a selected track, once, at rate 1. Three edits that hide nothing are
read, because between them they are what an ordinary encoder writes:

- one that starts at the track's first presentation time instead of at zero.
  A file with B-frames shows its first picture a frame or two after it decodes
  it, and names that time as where playback begins. No sample is presented
  before such an edit starts, so there is nothing for it to hide. The reader
  takes the start off every presentation time, so the first picture is at
  zero here as it is in a player;
- one whose length was rounded up to the movie clock. A movie clock in
  milliseconds cannot say the length of 29.97 fps video, so the edit runs past
  the last sample by less than one movie tick. An edit shorter than the media,
  by rounding or by a single tick, is still a cut;
- one measured to the end of the last picture shown. Where the frame rate
  wanders and there are B-frames, as in phone clips, screen recordings and files
  remuxed out of a Matroska one, that is not the sum of the gaps between frames
  as they are decoded. A length anywhere from one measure to the other is
  accepted, as long as the last picture begins before the edit ends.

A fragmented file may also have a single unbounded rate-1 edit, held to the
same rule about where it starts. The processing engines are unchanged: a file
read this way gives them the sample times a file with signed composition
offsets and no edit always did.

Both picture and sound tracks are checked, even when the sound is left out of
the result. A sound track's edit may also start a whole number of packets in.
That is how an encoder keeps its priming from being played, and it is what
ffmpeg writes for all the AAC it encodes, so refusing it turned away most MP4s
that have sound. The reader leaves those packets out of what it hands over:
nothing the edit hides is decoded or written here, and the sound stays in step
with the picture because every packet keeps its time. The cost is the first
hundredth of a second of sound, which is decoded without the packet in front
of it and can come out as silence. A sound edit that starts partway through a
packet, and a track that starts later than the film does, are still refused.

Everything else is refused, deliberately: any other edit that starts after a
track's first sample, a tail cut, a gap, a repeat, a reorder, a changed rate, and a cut
saved here that keeps hidden preroll through an edit list. Reading those
samples again could show media the file hides. Save the visible edited clip as
a new video with its edits applied before processing it here. This guard does
not implement those edits, and does not silently send an unknown timeline
through the playback fallback.

A refused file is not a dead end. Where the list plays the media forwards, once
and at its own speed, which covers cuts at either end, joined pieces and sound
that starts late, the page offers one button in place of the error. It makes a
new MP4 holding only what a player shows and loads that here. The picture is
copied when the frames shown are one unbroken run from a keyframe, and encoded
again when they are not, and the page says which before it is pressed. The
sound is always copied, without any packet the edit hides part of.
`shared/js/visible-copy.js` is the work and `visible-copy-ui.js` the offer.
Repeats, reordered pieces and changed speeds keep the plain refusal, as does a
cut this browser has no encoder for.

`UnsupportedTimeline` is distinct from an ordinary reader failure that can use
the tool's existing fallback. Independent binary fixtures cover the movie and
media clocks, version widths, signed fields, malformed lists, hidden samples,
shifted starts, rounded lengths, audio-only edits and fragmented identities. Browser checks also compare actual
picture and sound content; a plausible raw duration alone does not prove the
visible movie timeline survived.

The generated-output readback uses `demux(..., { timeline: 'media' })`
explicitly. It inspects trusted writer-produced raw samples and headers,
including composition/delay edits, without claiming general incoming timeline
support. The existing readback facts still need native playback/content checks.

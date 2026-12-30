# Time-Lapse Maker

`/timelapse-video/` — turn a long video into a short one by keeping one frame
every so often and writing them back at a normal frame rate.

Everything happens in the browser. The file is read off the disk, decoded by
WebCodecs (or by the browser's own player), re-encoded as H.264 and muxed into
an MP4 in memory. Nothing is uploaded, and there is no network feature in this
tool at all.

## What a time-lapse actually is

Two numbers, and one of them is a consequence of the other:

- **the speed** — the ratio between what went in and what comes out. An hour at
  60× is a minute.
- **the frame rate** — how smooth the result looks. It does *not* change how
  fast the clip is.

Between them they fix the third and most useful number, the one a photographer
would actually set on a camera:

```
interval = speed / frame rate
```

60× at 30 fps is one frame every two seconds. The page shows that line under the
speed, because "one frame every two seconds" says what the tool is about to do
far better than "60×" does.

The whole conversion is that and nothing else: take frames at `i × interval`
seconds, write them `1 / fps` apart. Nothing is dropped from a decoded stream,
nothing is resampled, and no frame is ever blended with another. That is why
`plan.js` — where those sums live — is the file worth reading first, and the one
with the tests.

## Why it is fast

The obvious way to build this is to decode every frame and throw most of them
away. This does not do that.

A frame can only be decoded by starting at the keyframe in front of it and
working forwards, but nothing says the frames in between have to be *kept*. So
`decodeRuns` in `plan.js` turns the list of wanted instants into a list of
sample ranges: for each instant, the run from its keyframe up to it. An hour of
30 fps footage at 60× is about 1,800 instants out of 108,000 frames, and in a
file with a keyframe every second that is around 1,800 frames decoded rather
than all of them. The summary on the page says exactly how many before you press
the button.

Runs that touch are merged. Without that a 2× time-lapse — where the instants
are two frames apart — would ask for one run per instant and restart the decoder
hundreds of times over a file it is reading straight through anyway. With it,
the dense case falls back to one run per keyframe, which is as few as there can
be, and the optimisation costs nothing.

The other half of the saving is the reordering allowance. Every other video tool
here reads half a second past the frame it wants, because a file with B-frames
stores a frame shown later before one shown sooner. Here that allowance would be
most of the cost — fifteen extra frames per instant against the one the instant
needs — so `reorderSlack` measures the real figure off the sample table instead.
For every phone recording, every screen capture and everything WebCodecs writes
the answer is zero, and each run is a single frame. The measured value is capped
at half a second so that one corrupt timestamp cannot undo the whole thing.

The decoder is never reset between runs, which is what keeps the pipeline full
across a run that is only two frames long. Feeding it a file with holes in it
looks alarming and is not: every run begins at a keyframe, and a keyframe is by
definition a picture that depends on nothing before it.

## The two paths

| | `decode.js` | `playback.js` |
|---|---|---|
| Reads with | `shared/mp4-reader.js` + `VideoDecoder` | the `<video>` element |
| Accepts | MP4, M4V, MOV — H.264, HEVC, AV1, VP9 | anything the browser plays |
| Exact about which frame is which instant | yes | no: the browser decides where a seek lands |
| Skips the parts it does not need | yes, explicitly | in effect: a seek decodes one GOP |

Both end at `encode.js`, which is where the frames become an MP4. That split is
deliberate — the interesting half of this tool is choosing the instants, and it
should not be written twice.

The playback path is the fallback and is closer in speed to the direct one than
it is in any other video tool here, because a seek costs a decode from the
keyframe in front of it and that is work the direct path also does. What it
gives up is exactness, not throughput.

Both need `VideoEncoder`. There is no MediaRecorder path: recording means
playing, and you cannot play an hour of video to make twenty seconds of output
in less than an hour.

## Why there is no sound

Dropped, deliberately. Audio at 60× is a chirp, and audio left at its original
speed under a picture that has raced ahead of it is a different clip from the
one that was asked for. Neither is worth writing, so the muxer here is
`shared/mp4-muxer.js`, the video-only one, rather than the writer the cropping
tool uses.

Dropping it is also most of the reason an hour of video comes out as a few
megabytes. If the sound is what somebody wanted, `/edit-audio/` will save it.

## The quality figures are higher than the other video tools'

`chooseBitrate` in `plan.js` spends 0.08 / 0.15 / 0.3 bits per pixel per frame,
against the cropping tool's 0.05 / 0.1 / 0.2, and it has no "never more than the
original spent" ceiling.

Both differences are the same fact. A codec saves most of its bits by describing
a frame as small changes to the one before it, and in a time-lapse the one
before it is two seconds — or two minutes — earlier: the clouds have moved, the
light has changed, the traffic is somewhere else. There is far less to reuse, so
a figure tuned for ordinary footage comes out blocky. And the source's own
bitrate is not a ceiling worth applying, because the source spread those bits
over sixty times as many frames.

## The files

| File | What it is |
|---|---|
| `plan.js` | the arithmetic: instants, sizes, bitrates, and which runs to decode. Pure, and tested in `tests/js/timelapse-plan.test.js` |
| `decode.js` | the direct path: `demux` → runs → `VideoDecoder` → canvas |
| `playback.js` | the fallback: seek the `<video>` element to each instant |
| `encode.js` | canvas → `VideoEncoder` → `Mp4Muxer`; shared by both paths |
| `draw.js` | one frame onto the output canvas, the right way up |
| `shared/mp4-reader.js` | the MP4 reader, shared — see below |
| `shared/mp4-muxer.js` | the muxer, shared — see below |
| `shared/video-support.js` | what this browser will decode and encode, shared with the other video tools |
| `main.js` | the page: wiring, the summary, the progress bar |

## The shared reader and muxer

`shared/mp4-reader.js` is the reader every video tool here ships, and
`shared/mp4-muxer.js` is the muxer `/images-to-video/` wrote — both
`shared/js/` parts, asked for in `tool.toml` and copied in by the build. Each
was a copy of another tool's file until the JavaScript tests could follow a
`./shared/` import (`tests/js/resolve-shared.mjs`); a fix to either lands in
every tool that ships it now.

## Rotation

A phone films in landscape and writes a rotation into the file rather than
turning the pixels. `drawScaled` applies that turn on the way through the
canvas, so the output carries no rotation of its own — by then there is nothing
left to turn. The playback path passes 0, because the `<video>` element has
already done it.

Get this wrong and a phone clip comes out on its side, which is exactly what it
looks like when a converter has skipped it.

## What it deliberately does not do

- **No section.** The whole clip, first frame to last. Cut it first with
  `/trim-video/`, which does that without re-encoding anything.
- **No frame blending.** Every output frame is one source frame, unaltered.
  Blending would need every frame decoded, which is the cost this tool exists to
  avoid, and it makes moving traffic smear rather than step.
- **No slow motion.** Speeds below 1.1× are not a time-lapse, and doing them
  properly means inventing frames that were never filmed.


## Replacing a source

A pending source owns its own player, object URL, parser result, codec probe and
decoded preview. None becomes page state until the current file has passed its
checks. Replacement immediately retires the previous source, summary and result,
and suspends source-dependent controls. Late success or failure may dispose only
that request's resources; it cannot clear a newer file or finish its picker.
The shared metadata opener may still wait for its bounded timeout after a
private player is retired, but it has no current player or URL left to affect.

The fallback frame probe cancels its frame callback, both timers and listeners
on completion or retirement. A decoded preview closes its decoder even when
configuration fails, stops after a pending read or flush returns, and closes
every returned frame. A failed preview frees its canvas; a successful one gives
ownership to the caller, which frees it after copying the current picture.
Native file reads and support probes themselves cannot be interrupted.

Preset buttons expose their selection with aria-pressed as well as colour,
including the initial 10× setting, typed speeds, requested lengths and automatic
loaded-file defaults. Source and result players have distinct translated names.
The source picker, drop zone and example control are locked during export,
including when an earlier native chooser or example finishes handing over a
file. The lock is restored after success, cancellation or refusal. An export
captures its ready source and plan before asynchronous support checks; settings
changed for a later export cannot relabel its finished clip.

## Browser regression checks

Delay an actual file read, metadata event, decoder support answer, fallback frame
probe or decoded preview. Replace it with a different-sized valid file, then
release the old success or refusal. Only the latest file may own the name, size,
picture, summary and picker. Click speed and Export while a replacement waits:
both must be inactive, with no error or retired export. Repeat with an invalid
current file and a subsequent valid file, including replacement after an export.
Open a native chooser before an export, hold the export's native support answer,
and finish the earlier chooser. The current source and export must remain
captured, further picker actions must be locked, and selection must recover
after success, cancellation or refusal.

Use real keyboard activation on presets, enter a nonpreset speed and change the
requested length. Pressed states must match selection without removing focus.
Export an MP4 through direct decoding and a WebM through playback; inspect native
output duration, silent track structure and picture progression at the planned
instants. Cancel and recover, and check that frames, codecs, preview canvases and
retired object URLs are released. The sampler, playback approximation and incoming
processing limits are unchanged. The incoming edit-list guard is described below.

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

This tool writes no sound, so it asks the reader for pictures only, with
`demux(file, { audio: false })`. The sound track is never read, and how it is
edited is no reason to refuse the file. A sound track can be edited in ways
the reader still refuses, one that starts later than the picture among them,
and checking it would turn videos away over sound this tool never opens.

Everything else is refused, deliberately: an edit that starts after a track's
first sample, a tail cut, a gap, a repeat, a reorder, a changed rate, and a cut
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
again when they are not, and the page says which before it is pressed. This tool
makes no sound, so the copy has none either.
`shared/js/visible-copy.js` is the work and `visible-copy-ui.js` the offer.
Repeats, reordered pieces and changed speeds keep the plain refusal, as does a
cut this browser has no encoder for.

`UnsupportedTimeline` is distinct from an ordinary reader failure that can use
the tool's existing fallback. Independent binary fixtures cover the movie and
media clocks, version widths, signed fields, malformed lists, hidden samples,
shifted starts, rounded lengths, audio-only edits and fragmented identities. Browser checks also compare actual
picture and sound content; a plausible raw duration alone does not prove the
visible movie timeline survived.

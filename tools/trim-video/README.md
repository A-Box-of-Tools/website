# Video Cutter

*Mark the parts worth keeping as it plays. Get them back as one video.*  ·  lives at `/trim-video/`  ·  [all tools](../)  ·  [how the site is built](../../README.md)

The seventh tool. You watch a video and mark every part worth keeping as it
plays; it gives those parts back as one file. On the normal path it does that
without decoding a single frame.

Every drop, file selection or example starts a new job, replacing the previous
videos, marks and result. Several videos delivered together still form one
join. A batch generation keeps a slow read, thumbnail, still frame or cancelled
export from putting a discarded video back, and the language switch carries
only that latest batch.

---

## The shape of it, which is the whole point

Most online cutters give you one pair of handles and ask which single stretch to
keep. That is fine for topping and tailing a clip and no use at all for the job
people actually sit down to do: watch an hour of footage **once**, mark the six
moments worth having as they go past, and get those six back as one video with
the rest gone.

So a video here holds a *list* of marks rather than a selection:

- **`i`** opens a part at the playhead. Pressing it again before you have closed
  that part moves the start rather than opening a second one — which is what you
  want when you meant to catch the run-up and pressed a beat too early.
- **`o`** closes the open part at the playhead.
- **`u`** takes the last one back. **Space** plays and pauses, the arrow keys
  jump five seconds, and the playback speed drops to a quarter for a moment that
  is hard to catch.

Every closed pair becomes a row you can replay on its own, retime by typing an
exact time, reorder or delete, and a band on the timeline you can drag by either
end. The total of their lengths is what the finished video will run to.

The same list answers the opposite question. **Cut them out** inverts it: mark
the adverts, the silences or the false starts, and what is left is joined up
without them. `invertRanges` in `src/ranges.js` is the whole of that, and it is
the same nine lines whether one part was marked or twenty.

## The marks are a file

Marking is careful work, and a closed tab should not cost it. **Save marks**
writes a plain text file — one line a part — and **Load marks** reads one back:

```
seconds,talk.mp4              HHMMSSmmm,talk.mp4
207.687,347.737               00:03:27.687,00:05:47.737
630.284,668.796               00:10:30.284,00:11:08.796
```

Both layouts are the ones tools that work this way already use, deliberately, so
a file written here can be handed to one of those and a file written there can
be dropped onto this page. `src/segments.js` is the reader and the writer, and
`tests/js/trim-video-segments.test.js` is mostly about it being neither too
strict nor too clever: a file with no header at all is still a list of times, a
line that cannot be read is counted rather than fatal, and a marked part that
starts past the end of the video you loaded is dropped with a message saying so.

The instant is rounded to milliseconds **once, before it is taken apart** into
hours, minutes, seconds and thousandths. Flooring the seconds and rounding the
fraction separately writes 3.9996 as `00:00:03.1000` — four digits in a field
that holds three, which reads back as 3.1. The audio trimmer reads and writes
this same file, so both sides round the same way; `formatClock` in
`src/segments.js` and `formatTime` in `src/timeline.js` are the two places it
matters.

## Why this is not just the cropper with different arithmetic

A crop changes what every frame looks like, so every frame has to be written
again. That is unavoidable, and the cropper's page says so.

A cut changes nothing about any frame. The picture you keep is the picture that
was already there, already encoded, sitting in the file. So the honest
implementation is not "decode, cut, encode" — it is "work out which samples,
and write them back":

```
demux  ->  choose a run of samples  ->  write the tables  ->  Blob
```

No decoder is opened. No encoder is opened. `src/copy.js`, which is the whole of
the normal path, is under two hundred lines, and most of them are comments.

That has a consequence worth stating plainly, because it is the reason to use
this rather than a site that runs FFmpeg on a server: **there is no quality
setting on the default path, because there is nothing that could cost quality.**

It has a second consequence that is easy to miss. Copying frames does not
require being able to *decode* them, so this path works for codecs the browser
has no decoder for at all. A Chrome build with no HEVC licence will still trim
an iPhone clip losslessly; it simply cannot show you a preview of one.

## Three paths, and when each is used

| | **Copy** | **Exact** | **Recording** |
|---|---|---|---|
| Needs | the MP4 reader | the reader, plus WebCodecs | a browser that plays the file |
| Reads | MP4, M4V, MOV | the same | anything playable |
| Picture | untouched | re-encoded to H.264 | re-encoded, from playback |
| Sound | untouched | untouched, unless the clips disagree | re-encoded |
| Starts | at your mark, through an edit list | at your mark | at your mark |
| Speed | as fast as the file writes | faster than real time | real time |
| Sections | later sections must start on keyframes | any number | one |
| Clips | any number, if they agree | any number | one |

The page picks the leftmost one the files allow, and says which it picked. The
"if they agree" is the whole of what joining adds, and is spelled out below.

## The keyframe problem, and the edit list that solves it

Most frames in a video are stored as a description of how they differ from their
neighbours, so they cannot be decoded on their own. Only a keyframe can, and
keyframes are typically one to ten seconds apart. A cut that copies frames must
therefore begin at one.

The usual answers are both bad. Snapping the cut back to the keyframe gives you
seconds of footage you asked to lose. Snapping it forward loses footage you asked
to keep.

The format has a third answer, and it has had it since 2001. The `elst` box
names, for each section, a point in the media and how long to play from there.
So the tool writes the run of frames **from the keyframe**, which is the only run
that decodes, and then writes an edit list saying to start at your mark. The
extra frames are in the file, are needed to decode the ones after them, and are
never shown.

```
media:   [K····························]      frames from the keyframe
elst:          ^--------------------^         "start here, play this long"
```

For one section, this preserves the requested start in players that honour
edit lists, with nothing re-encoded. The page names the hidden pre-roll before
export and offers the exact path for anyone who would rather re-encode than
carry it. An edit list alone is not sufficient to promise correct playback of
several arbitrary sections in a browser.

## Taking a section out of the middle

This is the job people actually want and rarely find, and it falls out of the
same machinery: the two ends of the clip become two sections, they are written
into one media timeline one after the other, and the edit list gets two entries
instead of one.

A later section that needs hidden frames before its mark is refused by Copy.
Browser playback can present that later section before the preceding one ends,
even when the packet bytes and edit entries are correct. Storing overlapping
source frames only once does not avoid it: a player's edit-list reader can
reconstruct the same overlapping preroll. `copyRefusal` in `src/copy.js` checks
the planned preroll on every section after the first, across clip boundaries,
and refuses when the written edit begins after its entry keyframe. Both times
are rounded on the output clock, including their section offset, so joining
clips with different clocks cannot round hidden frames out of the check. A keyframe's composition
offset is not preroll. The UI applies the same check after marks are edited or
reordered, keeps Copy selected but disables export, and asks the reader to
choose the explicitly labelled re-encoding path. The export function enforces
the limit too, so a stale or direct caller cannot write the known-bad result.

Single-section copies and multiple sections whose later starts are on
keyframes keep their encoded bytes unchanged. The first section may still
carry its ordinary initial preroll because it has no preceding movie time to
overlap.

Everything downstream of `src/ranges.js` deals in a *list* of sections for that
reason alone. "Keep this" is one section; "cut this out" is the two either side
of it, minus any that a mark at the very start or end of the clip makes empty.

The recording path cannot do it, because a recording is made in one pass from
one playhead, and seeking mid-recording would leave a hole in the sound where
the seek was. The tool disables that combination and says why rather than
producing a clip with a gap in it.

## Joining, which is the same trick asking a second question

Trimming asks one thing of a file: *which samples*. Joining asks that and then a
harder one — **may these samples share a track at all?**

A track in an MP4 is described once, at the front: which codec, which profile,
which resolution, which parameter sets. Every sample in that track is decoded
against that one description. So two clips can share a track only if they share
it byte for byte, and where they do, joining costs exactly what trimming costs,
which is nothing: the frames of every clip are moved into the new file as they
are, one clip after another.

Where they do not, there is no honest way to avoid decoding, and `src/clips.js`
refuses rather than guesses. That refusal is the point of the file. Handing a
player the wrong sample entry does not raise an error — it shows a smear of
green blocks halfway through, which is far worse than a message saying *tall.mp4
is 120x240 and the first clip is 320x120*. The checks are strict on purpose: a
sample entry differing by one byte is a different SPS.

### The seam

Two files need not count time at the same rate — 30000 ticks a second and 90000
are both ordinary — so there is no shared tick to lay them out on. The seam is
measured in seconds and each clip is rescaled onto the output's clock as it is
written.

Durations are then taken from the times rather than rescaled one at a time,
because `stts` defines the timeline as a *sum of durations*: if the durations and
the decode times disagree, the times lose and the sound walks away from the
picture, one clip at a time. Taking each duration as the gap to the next sample
makes the two agree by construction, and the rounding of a seam lands in a single
sample instead of accumulating.

### Clips that are not the same shape

A joined file has one frame size for all of it, so a portrait clip in a landscape
join has to go somewhere. It goes in the middle, at the largest size that fits,
with the rest of the frame painted first — never stretched, because a face made
30% wider for the middle third of a video cannot be undone afterwards.

The painting is not decoration. One canvas is reused for every frame of every
clip, so a bar left unpainted is not black; it is whatever was drawn there last,
which is the previous clip. That bug shipped into a test run here and is the
reason `drawFitted` fills before it draws.

### The sound, when the clips disagree about it

Different sample rates, or channel counts, or encoder settings, cannot share one
audio track either — and unlike the picture there is no "fit it inside" to fall
back on. So `src/audio.js` does the one thing the rest of this tool never does:
opens the sound. `mp4a` wraps an `esds`, which wraps a chain of MPEG-4
descriptors, the innermost of which is the AudioSpecificConfig an AAC decoder
needs. Each clip's sound is decoded, resampled to a common rate through the
browser's own `OfflineAudioContext`, laid end to end, and encoded once — and a
clip with no sound at all contributes silence for exactly as long as its picture
runs, so nothing after it drifts.

That path is the exception the page is careful to name. Everywhere else, "keep
the sound" means the samples are moved without ever being turned back into
sound.

## Keeping the sound in step

The video clock and the audio clock are different clocks, and a trim is exactly
the operation that will expose any confusion between them.

Two rules keep it straight, and both are in `planRange` in `src/ranges.js`:

1. **Both tracks are cut from the same instant.** Not from your mark — from the
   keyframe the video has to start at. If the sound started at your mark while
   the picture started a second earlier, then any player ignoring the edit list
   would run them a second apart. Cutting both from the same instant means the
   file is in sync whether the edit list is honoured or not.
2. **Both tracks get an edit entry pointing at the same instant**, each
   expressed in its own timescale. That is what trims the shared pre-roll off
   the front, on both tracks, by the same amount.

The audio samples themselves are copied byte for byte on both MP4 paths. Nothing
in this repository decodes them, which is also why "keep the sound" costs
nothing at all — including on the exact path, where the picture *is* re-encoded
and the sound still is not.

## Rotation, which is where a trimmer usually goes wrong

A phone films in landscape and writes a rotation into `tkhd` rather than turning
the pixels. A trimmer that rebuilds the header and forgets that box hands back a
clip on its side, and it is the single most common bug in this class of tool.

The copy path does not rebuild that box so much as carry it: the 36 bytes of
display matrix and the two fixed-point sizes after it are read out of the source
`tkhd` and written into the new one unexamined. There is no code path that could
get the rotation wrong, because there is no code that interprets it.

The exact path cannot do that — its frames have been through a canvas and are
already upright — so it writes an identity matrix, which is correct for pixels
that need no turning.

## What the timeline draws, and why

- **Every keyframe, as a faint tick.** They are the only places the copy path can
  begin, so showing them beats explaining afterwards why a cut started early.
- **Marks that snap to frames.** A cut between two frames does not exist; it has
  to become one or the other, so it may as well become the one you were shown.
  The arrow keys step exactly one frame, taken from the frame table rather than
  from an assumed frame rate, so a clip shot at 23.976 steps correctly.
- **`i` and `o`**, because that is what every editor since the tape machines has
  used for setting an in point and an out point.

## Why the copy path barely reads the file

A sample is stored as a range of the source file, and ranges that follow one
another become one `file.slice(…)` — a `Blob`, which is a promise to read those
bytes later, not the bytes. The finished MP4 is assembled
out of those promises, and the browser reads each range for the first time as it
writes the download.

So cutting one minute out of a four-gigabyte recording costs roughly what
writing that minute costs. Nothing else is read, and nothing is held in memory
but the tables.

## Limitations

- **A copy starts decoding at a keyframe.** The first section may hide the
  frames before its mark with an edit list. Every later section must start on
  a keyframe; Copy refuses internal preroll rather than producing a browser
  playback that shows a later section early. Exact mode remains an explicit
  choice and re-encodes the picture.
- **Seeking is player-dependent.** Correct packet tables and edit entries do
  not by themselves prove playback or seeking correct. QA therefore checks
  native sequential playback as well as the selected encoded packets and
  timeline, rather than treating a successful metadata read as proof.
- **The exact path re-encodes the picture**, which the copy path never does.
  The sound is untouched either way, unless the clips being joined disagree
  about theirs.
- **A lossless join needs clips that already agree.** Same codec, same
  resolution, same rotation, byte-identical sample entry. Clips off one camera
  or one screen recorder normally do; clips from different places normally do
  not, and are re-encoded instead. The page names which clip disagrees and about
  what, rather than reporting a generic failure.
- **A join between clips whose sound differs re-encodes the sound**, because one
  track carries one description and there is no way to put two sample rates into
  it. That is the only path in this tool where the audio is decoded at all, and
  it needs a browser that will encode AAC — Chrome and Edge will; where one will
  not, the join is written without sound and says so.
- **Incoming edit lists are not read directly.** The page offers a clean copy
  of most such files instead, and refuses the rest. See the incoming timeline
  policy below; hidden media must not become visible in another operation.
- **Encrypted tracks are refused**, with that as the reason.
- **The recording path keeps one section, and needs the tab in front.** Browsers
  stop painting a hidden tab and canvas capture stops with it. The tool notices,
  keeps going off a timer rather than producing a one-frame video, and says
  afterwards that some frames may be missing.
- **The finished file is assembled in memory** before you download it, even
  though the source is barely read at all.
- **AVI, WMV, FLV and most MKVs** are not readable here and not playable in most
  browsers. That is the FFmpeg question in
  [What can be built here](../../docs/what-can-be-built-here.md#what-needs-a-vendored-engine).

## Testing it

There is no test runner in this repository, so the checks used while writing
this are not checked in. All of them ran in the browser against files generated
in the page, so nothing had to be committed as a fixture. What they covered, if
it needs doing again:

- a 90-frame, three-second H.264 MP4 written by `src/shared/mp4-writer.js` from `VideoEncoder`
  output, with keyframes at 0 s, 1 s and 2 s, played back by the browser to prove
  the muxer's output is a real file before anything was cut out of it;
- a copy of 0.5 s → 2.2 s from that clip: 66 samples written, `mdhd` reporting
  2.2 s of media, `elst` reporting `{media_time 0.5 s, duration 1.7 s}`, `tkhd`
  reporting 1.7 s — and the browser agreeing, at `video.duration === 1.7`;
- the *content* of that cut, checked by seeking the result and turning a pixel
  back into the frame number that painted it: the first frame shown is frame 15,
  not frame 0, which is the edit list being honoured rather than merely written;
- the same clip with 0.5 s → 2.2 s **removed**: 45 samples, a two-entry `elst` of
  `{0, 0.5 s}` and `{0.7 s, 0.8 s}`, sync samples at exactly the two section
  starts, and a 1.3 s result — then played through and sampled every 40 ms, which
  is where the join was confirmed frame-exact and the seek was found to be loose;
- a fragmented MP4 with AAC sound, recorded by the browser's own
  `MediaRecorder`, to cover the second container layout: 149 video samples and
  231 audio samples read, and a trim of it landing both tracks' `elst` entries on
  the same instant — 39000 ticks at a video timescale of 30000, 62400 at an audio
  timescale of 48000, both 1.3 s;
- the exact path over the same marks, which must produce the same length by a
  completely different route, and does;
- the recording path over a one-second section, which must seek to the start
  before it begins and stop at the end mark rather than at the end of the clip;
- the interface end to end: a file fed to the picker, times typed into the mark
  fields in both `1:07.5` and `67.5` form, the mode switched with the marks
  already set, and the "cut the section out" option correctly disabling the
  recording path.

The segment model added a round of its own. `tests/js/trim-video-segments.test.js`
covers the marks and the file they save to — the clock both ways, a file written
here reading back as the same times, a file in the layout other tools write
loading as it stands, and the several ways a hand-edited file can be wrong
without being fatal. `invertRanges` is tested there too, including the case that
matters most: marks that overlap must collapse into one gap rather than produce
a section of negative length.

In the browser, against a six-second video whose colour encodes the second it
came from: marking 1s–2s and 3s–4s with `i` and `o`, exporting, and sampling the
result back to source seconds — 0.1s in the result showing source 1.18s and 1.1s
showing source 2.98s, which is the two parts joined with the middle gone.
Switching to "cut them out" and getting three parts and four seconds from the
same marks. Saving the marks and reading the file back. Loading one through the
picker, including a segment past the end of the video, which is dropped with a
message. `i` twice in a row moving the open start rather than opening a second
part; `o` before the start refused with a reason.

Joining added a round too, and `tests/js/trim-video-join.test.js` holds the
part that can be checked without a browser — the refusals, the seam arithmetic,
and a round trip through the `mp4a`/`esds` writer and reader. What needed a real
browser, run against clips generated in the page:

- two clips off the same encoder joined by copying: 2.0 s out, the seam exactly
  at 1.0 s, and sampling pixels back to frame numbers shows both clips playing
  in full and in order;
- reordering the clips reordering the file, and a clip with nothing marked
  dropping out of the join rather than contributing nothing;
- a 320x120 clip joined with a 120x240 one, which must refuse to copy and say
  which clip disagrees and about what — then re-encode, with the tall clip
  fitted inside the wide frame. **This is where the letterbox bug was found**:
  the bars carried the previous clip's pixels, because the canvas was never
  cleared;
- a join between clips at 48 kHz and 44.1 kHz, which must decode both, resample,
  and write one 48 kHz AAC track — read back afterwards by this repository's own
  demuxer and parsed to a valid decoder configuration. **This is where the second
  bug was found**: the audio ranges were being planned only for the copy path, so
  the encoder was handed nothing and then blamed the browser for it;
- the single-clip trim, run again after all of the above, to prove a join of one
  is still just a trim.

Timestamp fields keep their own DOM nodes while a mark is committed, so typing,
Enter and Tab do not lose the field or its caret to a table redraw. Row
selection updates the highlight and timeline in place; moving a part with its
keyboard action returns focus to that part, using the opposite direction when
the move reaches the edge of the list. Browser checks cover mouse entry, Enter
and Tab commits, invalid marks, repeated keyboard moves, and removal. Removing
a focused part sends focus to its neighbour's Remove action, or Add segment
when no parts remain.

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


## Editor, imports and results

A finished download belongs to the marks, clip order, keep/cut choice and
writing settings that produced it. Changing any of those retires the result:
its player is unloaded, its object URL revoked and its download removed.
Selecting a row or clip, seeking, changing preview speed and saving marks do
not change the output plan and keep the result available.

Export captures the files, ranges, frame, quality, sound choice and filename
before any asynchronous work. Its owner includes the source batch and plan
revision; progress, errors, publication and cleanup can only affect that
owner's page. The mark editor and writing settings are inert during export,
while Cancel remains available. Queued edit events are refused too. Selecting
new source files keeps the existing replacement behavior: it cancels and
retires the export, starts a new batch and waits for that batch's own load.
Cancellation is cooperative; a pending browser operation can still take time
to return, but its retired owner cannot publish or unlock a newer job.

Marks loading uses the shared `text-import` owner. A newer import, typed mark
draft, committed output-plan change, selected source clip, source replacement
or export retires the read. `File.text()` itself is not abortable; late success,
failure and cleanup are ignored. A current invalid import keeps the existing
marks. Loading still replaces the selected clip's marks rather than appending.

The transport's translated Play/Pause name follows actual playback, including
ended playback and the stop at a segment's end. Source and result players have
distinct translated names. Browser checks cover native Copy, Exact and
Recording output, result retirement, pending edits and source replacement,
overlapping imports and retired failures, timestamp caret/Tab focus, keyboard
row moves/removal, all six translations and the narrow-screen controls.


Marks-read and export failures resolve only keys declared in the tool's
`#phrases` block. Unknown native exception messages use the existing localized
generic failure, so quoted browser messages cannot become invalid selectors or
untranslated prose. Known typed errors retain their interpolation values.
Browser checks cover a quoted `File.text()` DOMException, the native
MediaRecorder constructor's quoted unsupported-type failure, typed encoder-size
refusal, cleanup and a valid recovery export in English and German.

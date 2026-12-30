# Video Reverser

*Last frame first, sound and all.*  ·  lives at `/reverse-video/`  ·  [all tools](../)  ·  [how the site is built](../../README.md)

Plays a clip backwards: the picture, and the sound with it. The frames come out
in the other order with their own durations intact, the file that comes out is
exactly as long as the one that went in, and none of it leaves the machine.

---

## Why this is not the easy one

Every other video tool here reads a file forwards. This one has to read it
backwards, and a video file is close to the worst possible shape for that.

- **A frame is not a picture.** Only a keyframe can be decoded on its own;
  everything after it says what changed since the frames around it. So "give me
  the last frame" is not a request a decoder can answer. The group it belongs
  to has to be decoded from its keyframe forward first.
- **Frames are not stored in the order they are shown.** A file with B-frames
  stores a frame before the ones it is displayed after, so the order to reverse
  is the order of the presentation times, not the order of the list.
- **Decoded frames are enormous.** A 1080p frame is about 3 MB once it is
  pixels, a 4K one about 12 MB. Decoding a clip into a list and walking the
  list backwards — the obvious implementation, and the one most examples show —
  works for five seconds of video and runs the browser out of memory on
  anything longer.

So the file is walked group by group from the end. For each group: decode it
from its keyframe forward, hold the frames that come back, then hand them to
the encoder last one first, each with the timestamp `src/timeline.js` worked
out for it. Nothing is ever held but one group.

A group longer than the memory budget is split into runs and decoded once per
run, dropping the frames outside the run being collected as they arrive. That
is the only wasted work in the tool, it is bounded by the length of one group,
and it is what stops a 4K clip from being a file this tool opens and then dies
on. The budget is in `windowLimit()`: about 384 MB of decoded frames, which is
250 frames at 1080p and 20 at 4K.

## Two paths, and why there are two

| | **Exact** | **Playback** |
|---|---|---|
| Accepts | MP4, M4V, MOV, in any codec `VideoDecoder` will open | anything the browser will *play* |
| How | demux → `VideoDecoder`, group by group from the end → `VideoEncoder` → MP4 | seek to each frame in turn from the end, draw it, `VideoEncoder` → MP4 |
| Speed | as fast as the machine goes | a seek a frame, so several times slower |
| Timing | the original frame times, to the tick, uneven rates included | a fixed rate, measured off a second of the clip or assumed to be 30 |
| Sound | the audio track decoded, reversed, re-encoded | the whole file handed to the browser's reader, then the same |
| Out | MP4 (H.264) | MP4 (H.264) |

**The fallback is chosen by the reader failing, not by the extension.** Every
file goes to `src/shared/mp4-reader.js` first; if it comes back with an ordinary `UnsupportedFile`,
the reason on it is what the page prints — "this is not an MP4 or MOV file",
"the video track is encrypted", "this browser will not decode
`hvc1.2.4.L120.B0` directly". A tool that says *which* thing it could not do is
worth a good deal more than one that says "unsupported file".

Both paths encode, and that is the one thing this tool cannot do without. There
is no `MediaRecorder` fallback the way there is in [`/crop-video/`](../crop-video/),
because a recorder writes frames in the order they are painted and in real
time, which is neither what a reversal needs nor what it could honestly
promise. A browser with no `VideoEncoder` is told so on an empty page, before
anybody chooses a file and waits.

## The sound, which is the part that cannot be carried across

`/crop-video/` and `/trim-video/` move the audio samples without ever decoding
them, and say so proudly: neither job changes *when* anything happens, so the
packets that arrived are written straight back out and "keep the sound" costs
nothing at all.

Reversing changes when everything happens, so there is nothing to carry. An
audio packet is a few tens of milliseconds of sound coded against the packet
before it; writing the packets out back to front does not play a track
backwards, it plays forty-six-millisecond pieces forwards in the wrong order,
which sounds like a fault. The only honest way to do it is to decode the whole
track, turn the samples round, and encode it again — so that is what
`src/audio.js` does, and the page says so rather than implying the sound came
through untouched.

Two consequences worth knowing:

- **The track is held whole.** Reversing needs the last sample before it can
  write the first, so the sound cannot be streamed the way the picture is.
  Stereo 48 kHz costs about 23 MB a minute as 32-bit float. Track decoding
  briefly holds both decoded pieces and assembled channels, roughly twice
  that PCM amount; each piece is released as it is copied. The page estimates
  both amounts from the known audio duration, rate and channel count. On the
  browser-reader path it names the additional whole-file read and says when
  the channel count is unknown. Encoded output and browser overhead are extra,
  so these are estimates of sound storage rather than a safe total budget.
- **AAC in, AAC out.** The re-encode is at 160 kbit/s. A browser that will not
  encode AAC — which is a real thing, and Firefox has been one — gets a video
  with no sound and a message saying exactly that, rather than a silent clip
  and no explanation.

AAC submission waits for a small encoder queue and gives the browser an actual
turn after bounded packet batches even when the queue drains immediately.
Cancel closes the owned encoder, interrupts a pending queue wait or flush,
and cannot return a completed sound track after the signal fires. Every
AudioData is closed after submission. A stalled queue or flush has a deadline
and a translated explanation rather than an indefinite wait. This applies to
AAC encoding, not every stage of sound processing: a pending native decoder
flush or whole-file `decodeAudioData` call must return before cancellation is
observed. PCM allocation, copying and reversal are synchronous and likewise
finish their current work before Cancel can run. Their late result is discarded
when the signal is checked; cancellation does not return a finished output.

The descriptor reading and writing (`esds`, `AudioSpecificConfig`, the `mp4a`
sample entry) are the ones written for the join in `/trim-video/`, which met
the same wall from the other side.

## Rotation

A phone films in landscape and writes a rotation into the file rather than
turning the pixels. Every player turns the picture on the way to the screen, so
what you see is portrait and what the decoder hands over is landscape.

Every frame here goes through a canvas anyway, so the turn is applied on the
way through, once, in `src/draw.js` — and the file that comes out carries no
rotation of its own, because by then there is nothing left to turn. If the
demuxer and the `<video>` element disagree about the shape of the picture, one
of them is applying a rotation the other is not; rather than guess, the exact
path stands down and the playback path — which shows you what the player
shows — takes over.

## What it spends on the picture

The picture has to be encoded again: the frames come out in an order nothing in
the original file was coded for. So the question is how many bits to spend, and
there are two ceilings, the lower of which wins:

1. the usual bits-per-pixel figure for the chosen quality, and
2. **what the source itself spent** — its own bitrate, with a little headroom:
   0.8× on "smaller file", 1.25× on "balanced", 2× on "best quality".

The second is the one that matters. A reversed clip holds exactly the same
pictures as the clip that arrived, so there is nothing new for extra bits to
describe; a phone video that arrived at 2 Mbit/s does not become better by
leaving at 6, it just becomes larger.

## Limitations

- **The picture is re-encoded, and so is the sound.** Both unavoidable, as
  above. This is the one tool here where neither half survives untouched, and
  the page does not pretend otherwise.
- **It reverses the whole clip.** No range, no partial reversal, no boomerang.
  Cut first with [the Video Cutter](../trim-video/), which does it without
  re-encoding a frame, and reverse what comes out.
- **The frame rate is guessed on the playback path.** The file's own frame
  times are not visible from outside the demuxer, so the clip is sampled at a
  fixed rate — measured off a second of playback where
  `requestVideoFrameCallback` exists, assumed to be 30 where it does not. A
  clip whose rate wandered comes out even. The page says which of the two it
  used.
- **AAC encoder delay moves.** The silence an AAC encoder puts in front of a
  track ends up at the end of the reversed one: a few tens of milliseconds, and
  only on the exact path.
- **Incoming edit lists are not read directly.** The page offers a clean copy
  of most such files instead, and refuses the rest. See the incoming timeline
  policy below; hidden media must not become visible in another operation.
- **Encrypted tracks are refused**, with that as the reason.
- **The finished file is assembled in memory** before you download it, even
  though the source is not.
- **AVI, WMV, FLV and most MKVs** are not readable here and not playable in
  most browsers. That is the FFmpeg question in
  [What can be built here](../../docs/what-can-be-built-here.md#what-needs-a-vendored-engine), not a
  gap a few more lines would close.

## The files

| | |
|---|---|
| `src/timeline.js` | the arithmetic: display order, reversed times, where the groups are, how many frames may be held. No browser needed, so it is the part with tests |
| `src/reverse.js` | the exact path: the backwards walk, the encoder, and the writing |
| `src/playback.js` | the fallback: measuring the frame rate, then a seek a frame |
| `src/audio.js` | decoding a track, turning it round, encoding it again, and the `esds` at both ends |
| `src/shared/mp4-reader.js` | the MP4/MOV reader, shared with every video tool here |
| `src/shared/mp4-writer.js` | the writer, shared with `/trim-video/` |
| `src/draw.js` | one frame onto a canvas, the right way up |
| `src/shared/video-support.js` | what this browser will decode and encode, shared with the other video tools |
| `src/main.js` | the page |

`tests/js/reverse-video.test.js` covers `timeline.js` and the sample reversal in
`audio.js`: a reversed timeline that is the same length as the one it came
from, frame times that come back in the other order, an uneven frame rate
carried across, groups found at the right frames, windows that cover a group
exactly once each, and a two-channel buffer that comes back identical after
being reversed twice.

What tests cannot cover here is the part that needs a browser: that the frames
a real decoder hands back, in a real file with B-frames, come out in the order
this arithmetic says they should. That was checked by hand — a clip counted
into numbered seconds, reversed, and watched — and it is the check to repeat
after touching `reverse.js`.

## Replacing a source and checking it in a browser

Each source load owns its reader results, capability decisions and hidden
playback worker until all of them are ready. Replacing or refusing a source
retires that generation and its frame-rate measurement. An old success,
failure, frame callback or picker cleanup cannot change the current source.
The source and result players have separate translated names, and replacing
the source removes the old result and download URL.

The focused browser checks to repeat after changes to the sound or lifecycle:

- Submit a two-minute stereo PCM track to the native AAC encoder. The queue
  stays bounded, a browser-turn cancellation fires before every packet has
  been submitted, the call rejects as cancellation, and all AudioData and
  encoders close. On the built page, press Cancel during sound writing and
  then export again successfully.
- Reverse a clip with visibly ordered frames and different early/late tones.
  Play the MP4 in the native result player and decode the sound: the picture
  order and tone regions both reverse. Repeat with sound omitted, and check
  the source/result duration with the documented AAC delay in mind.
- Replace a delayed reader with a new file; let the old read succeed or fail.
  Also replace during native metadata, decoder support and playback-frame-rate
  measurement. The latest file keeps its facts, player, settings and picker
  state, and a current refusal can recover with another valid source.
- Inspect known-channel, unknown-channel, silent and omitted-sound memory
  text. It must explain the temporary assembly peak and the excluded browser
  and encoded-output costs. Check a translated page and a narrow result.

The existing JavaScript test file also covers sound-memory arithmetic, bounded
AAC submission, browser-turn cancellation and codec configuration cleanup. Those
checks use controlled codec objects; native decoding and playback remain the
browser checks above.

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

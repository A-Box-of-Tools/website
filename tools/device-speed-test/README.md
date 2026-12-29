# Device Speed Test

Measures the network between two devices, from one browser to the other.

## Who counts

Throughput is worked out from a running total kept by the side that receives.
A sender knows only how fast it could fill a buffer. The first second and a half
is left out, because it is the connection finding its speed.

Loss needs a channel that may lose things. The `echo` lane is unordered with
`maxRetransmits: 0`; on an ordinary data channel a lost packet is sent again
and shows up only as delay. The same lane is timed again while the `bulk` lane
is full, which is the busy round trip.

`src/measure.js` is the arithmetic and has no network in it. `src/probe.js` is
one run: ask, agree, open both lanes, ping, fill one way, fill the other. The
device asked refuses when it is already in a run, so two people pressing the
button together do not measure each other.

## What it cannot show

Two devices on Wi-Fi cross the air twice, and a data channel is encrypted and
flow-controlled in the browser, which tops out at a few hundred megabits. The
page says both beside the result.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

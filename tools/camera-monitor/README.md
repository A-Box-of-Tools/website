# Camera Monitor

Several phones are cameras; one screen shows them all and says when something
changes.

The screen hosts and each camera joins, the other way round from Remote Camera.

## Noticing

`src/watch.js` counts how many of 32 by 24 spots changed since a quarter of a
second ago, after taking out any change the whole picture shares, so a lamp or
an exposure change is not movement. Sound is the level. Each has to stay up for
a few samples to count and fall well below that before it counts again.

## A camera that drops out

Its tile stays, marked with the time, and the screen sounds a different alarm.
A monitor that went quiet when it lost a camera would be worse than none. A
camera that comes back under the same name takes its old place.

The page says beside the pictures that this is not a safety device. Keep that
sentence where it can be read without opening anything.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

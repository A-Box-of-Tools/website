# Synced Playback

Several devices play their own copy of one file at the same moment.

The file is copied first. After that "play" is an appointment in the host's
time, and `src/sync.js` is how a guest knows what that is: it asks a dozen
times and believes the answer that came back fastest.

Four times a second each player compares where it is with where it should be. A
small difference is closed by playing up to 6% faster or slower, which nobody
hears; a large one by jumping. The host's own player is held to the same clock.

Two delays are invisible to a page: a Bluetooth speaker's, and a phone's own
audio path. The slider is for those, and stays on the device it is set on.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

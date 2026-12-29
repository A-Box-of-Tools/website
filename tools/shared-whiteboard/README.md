# Shared Whiteboard

One drawing on several devices.

Strokes travel as points on a board of 1600 by 1000, and each device draws them
for itself. `src/board.js` keeps them in order. The order is the host's,
because an eraser removes only what came before it: a guest's stroke is drawn
last until the host has given it a place.

A guest may change or remove only what it drew; `heard()` in `src/main.js`
checks each message against the strokes that device started. Clearing, the
picture underneath and locking are the host's.

The eraser cuts the ink layer. The picture and the white are painted
underneath afterwards, so it never cuts through them.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

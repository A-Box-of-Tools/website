# Wi-Fi Chat Room

Messages and files for the people in the room.

The device that starts the room is the room. It gives each entry its place in
`src/log.js`, passes entries on, and holds files until somebody asks for one.
A guest's word on who wrote something is not taken: the name is the one its
device joined with.

## Two kinds of room

In an inbox the host passes nothing on. `audience()` in `src/main.js` is the
only place that decides who hears of an entry, and a request for a file is
checked against the same rule. The kind is fixed when the room starts, so what
was written to an inbox cannot be shown to a chat later.

## Limits

500 entries, 512 MB a file and 1 GB held in all. It is memory in a web page.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

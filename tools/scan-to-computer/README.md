# Scan to Computer

A phone photographs pages; a computer puts them in order and writes the PDF.

`src/page.js` does everything that happens to a photograph, on the phone: find
the corners, straighten, clean, encode. Only the finished page is sent, which
is smaller and carries none of the photograph's metadata. The corner finder,
the warp and the cleaning are the Document Scanner's, from `shared/js/`.

`src/desk.js` is the computer's half. A page keeps the bytes it arrived as and
goes into the PDF untouched unless it has been turned, so nothing is
compressed twice.

A page is taken off the phone's outbox only once the computer has all of it. A
dropped connection sends it again.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

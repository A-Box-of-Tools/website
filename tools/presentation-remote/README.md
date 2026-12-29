# Presentation Remote

A computer shows slides or a teleprompter; a phone turns them.

## Why it opens the slides itself

A page cannot press keys in PowerPoint. Opening the PDF here is also what lets
the phone show the next slide and the notes.

## The PDF engine

`vendor/on-demand/` is Mozilla's PDF.js, unmodified, fetched from this site
when a PDF is opened. `vendor/README.md` has the version, the licence and what
was left out. It runs in a worker, which is what `worker-src` is for.

## What a remote may ask for

`obey()` in `src/main.js` is the whole list: step, go to a slide, black, point,
and start, stop, speed or nudge the script. The phone gets a small JPEG of each
slide and the notes of the current one, never the file.

The timer runs on the phone, so it does not depend on the connection.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

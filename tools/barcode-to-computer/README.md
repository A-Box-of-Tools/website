# Barcode to Computer

A phone reads codes; a computer keeps the list.

## The two halves

`src/camera-reader.js` reads the camera on the phone. A browser with a barcode
detector of its own is used where it knows the shop barcodes, because it reads
more kinds and does it faster; everywhere else it is the site's own reader,
`shared/js/code-scan.js`, which the QR & Barcode Reader uses too.

`src/list.js` is the list, as plain data: what a repeat means, and the CSV.

## Nothing twice, nothing lost

Each scan carries a random id and waits on the phone until the computer has
said it has it. A phone that lost the connection sends what is waiting again,
and the id is what stops that from counting an item twice.

## The CSV

A code is text somebody else printed, so one that starts like a formula gets
an apostrophe. Long digits are written as `="..."` unless that is turned off,
because Excel otherwise rounds a thirteen digit barcode.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

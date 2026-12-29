# Remote Shutter

One device is the camera, another is its viewfinder and button.

The camera hosts, because it is the one that gets propped up and left alone and
the one whose picture is being given away, so the approval belongs there.

`src/lens.js` takes the photograph. Where the browser has `ImageCapture` it is a
real still at the sensor's size. Elsewhere, Safari included, it is the current
video frame at full size, and the page says which one arrived. The live view is
a video track; the photograph is a file on its own lane.

What the remote may ask for is `obey()` in `src/main.js`: shoot, cancel, flip,
zoom and light. It cannot open a camera.

## What it shares

Pairing, approval, the QR code, reconnection and discovery are
`shared/js/peer-room.js` and `peer-room-ui.js`, with
`templates/partials/paired-room.html` for the markup. The tool's own words for
them are its `[room]` table. [docs/paired-tools.md](../../docs/paired-tools.md)
describes that layer and what it promises: Direct only, nothing before
approval, and no relay.

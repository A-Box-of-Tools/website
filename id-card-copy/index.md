# ID Card Copy

Both sides of the card, on one sheet, at its real size.

> Put both sides of an ID card or driving licence on one A4 or Letter page at its real size, or in one image. The card is found, straightened and cropped in your browser: nothing is uploaded.

This is an interactive browser tool at https://abox.tools/id-card-copy/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your cards are **processed in your browser**. No processing upload.

Both photos are decoded, straightened, laid out and written into the copy by your own browser, with arithmetic and the codecs it already ships with. This tool has no network feature of any kind — nothing to fetch, nothing to send, not even a hand-off to another tool — because what it is given is an identity card, and a copy of one is everything somebody needs to pretend to be you.

- ✗ No upload
- ✗ No account
- ✗ No watermark of ours
- ✓ Works offline
- ✓ Open source

## How to copy both sides of an ID card onto one page

1. **Photograph both sides.** Lay the card on something darker or lighter than itself, hold the phone above it so the whole card is in the frame, and fill as much of the frame as you can. Tilt it a little if the light shines off the card: a reflection hides what is under it, and nothing afterwards can bring that back.
2. **Add the two photos.** Drop both at once and the first is taken as the front, or use the button on each side. “Swap front and back” puts them the other way round.
3. **Check the corners.** The card is found in each photo and outlined. Press anywhere on a photo and the nearest corner comes to your finger, or reach one with `Tab` and move it with the arrow keys. The turn buttons put a card the right way up.
4. **Lay out the copy.** Choose the paper — A4, Letter, or no sheet at all for one picture of both sides — and whether the two sit one above the other or side by side. Type the purpose of the copy to have it written across the card, if you want it there.
5. **Save it, and print it at 100%.** The PDF is the file to print: set the printer to “actual size” or 100%, not “fit to page”, and lay the card on the paper to check. A JPEG or PNG is for uploading or emailing.

## The longer version

[How to copy both sides of an ID card onto one page](https://abox.tools/guides/copy-both-sides-of-an-id-card/): Somebody wants a copy of your ID card, front and back, on one page. How to photograph the two sides, get them onto A4 or Letter at the card's real size, print it without it shrinking, and mark what the copy is for.

## Also in the box

- [Extract Audio from Video](https://abox.tools/extract-audio-from-video/): Drop a video in and take the sound out of it. The picture is never decoded, and nothing is uploaded.
- [Audio Trimmer](https://abox.tools/trim-audio/): Mark the parts worth keeping as it plays. Get them back as one file, cut where you said.
- [Audio Editor](https://abox.tools/edit-audio/): Play it backwards, change the speed, lift a quiet recording — all of it here, on your machine.
- [PDF Merger & Splitter](https://abox.tools/merge-pdf/): Pages moved around without a round trip to a server.

## Questions

### Are my ID card photos uploaded anywhere?

No. Both photos are decoded, straightened, laid out and written into the copy by your own browser on your own hardware. This tool has no network feature of any kind — it never fetches anything and never sends anything — and the page's `Content-Security-Policy` does not let it open a connection even to read its own result back. Load the page once, turn on airplane mode, and it still works.

### Will the card come out the right size when I print it?

Yes, if the printer is told to print at 100%. The PDF places each side at exactly the card's size — 85.6 by 53.98 millimetres for a bank-card sized card — in the file's own measurements, not by scaling a picture of a page. What makes copies come out small is the print dialog's “fit to page” or “shrink to fit”, which scales the whole sheet down a few per cent; choose “actual size” instead, and lay the card on the printed copy to check that the two match.

### Why does the card come out the right shape and not squashed?

Because the shape is not measured off the photo at all: it is the card's own. A card photographed at an angle looks shorter at the far end, and a tool that crops the rectangle it sees and stretches it into a box produces a card that is visibly squat or tall. Here the four corners are mapped through a perspective transform onto a rectangle of exactly the card's proportions, so every line that is straight on the card is straight on the copy and the card is its own shape whatever angle it was photographed from.

### What does “words across the card” do, and should I use it?

It writes whatever you type — usually what the copy is for and the date, like “Copy for the tenancy at 12 Elm Street only, March 2027” — in slanting, repeated rows across both sides, in the ink and strength you choose. It is drawn into the pixels before the file is saved, so it cannot be removed from the copy the way a note on top of a PDF can. A copy of an identity card that says what it was handed over for is much less use to anybody who wants to reuse it for something else, which is the advice some governments give for copies of identity documents. Keep it light enough that the card underneath can still be read.

### The corners it found are wrong. What now?

Drag them. The corners are a starting position, not a decision: each side is taken from wherever its four corners end up. Press anywhere on the photo and the nearest corner jumps to your finger, and the arrow keys move a focused corner one pixel at a time. The card is hardest to find on a surface of nearly its own colour, so a white card on a white desk is the usual reason — put it on something darker and take the photo again, or place the corners yourself. Cards have rounded corners: put each corner where its two straight edges would meet.

### Which cards does it work for?

Any card whose two sides are worth copying together. Nearly every identity card, driving licence, residence permit, health insurance card, student card and bank card is the same size — the ISO ID-1 size of a bank card — which is the default. The larger ID-2 size of some older identity cards is there too, and a passport's photo page (ID-3) can be put on a sheet on its own. Some licences are printed upright rather than across; turn that side with the turn buttons and it is laid out upright.

### Can I get one image of both sides instead of a page?

Yes. Choose “No sheet — just the two sides” as the paper and JPEG or PNG as the file, and the copy is one picture of the two sides with a narrow white border, which is what an online form that asks for both sides in one upload wants. The picture records its own resolution, so a program that prints by it prints the card at its real size; many simply fit a picture to the paper, which is why the PDF is the file for printing.

### The download does nothing. Why?

Usually because the page is open inside another app — a messaging app or a social network — whose built-in browser does not save downloads. Open the page in your phone's own browser instead and the same steps will save the file. It needs nothing from the network once it has loaded, so it works there offline too.

### Is it free, and do I need an account?

It is free, and there is no account, no sign-in, no trial, no limit on how many copies you make and no watermark of ours on them — the only words written across a card are the ones you type. The site carries advertising, which is what pays for it; the ads are not given anything about your card.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **There is no model, so there is nothing to download.** Finding the card is done with arithmetic — the gradient of the photo, a vote for the straight lines in it, and a check of what is under each side of the rectangle that wins. It is the document scanner's corner finder, shared with it: no weights, no inference runtime, nothing fetched on first use — see `src/shared/document-detect.js`.
- **The copy carries nothing from your photos but the card.** Each side is redrawn from the pixels, so the location, the camera and the time a phone writes into a photo are not in the copy. The PDF records the name of this tool and nothing else: no date, no author, no machine name — see `src/document.js`.
- **The words across the card are in the picture, not on top of it.** What you type is drawn into the pixels of each side before it is saved, so it cannot be lifted off the copy the way a layer or an annotation in a PDF can — see `src/card.js`.
- **Nothing here fetches anything, and it works offline.** There is no `fetch`, no `XMLHttpRequest` and no `sendBeacon` anywhere in `src/`, and this page does not open `connect-src` for anything. Disconnect from the network and the tool is unchanged — the proof worth running before you photograph a passport.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy, `src/shared/document-detect.js` for how the card is found without a model of any kind, `src/layout.js` for where each side goes on the paper, `src/card.js` for the corners and the words written across the card, and `src/document.js` for the PDF.

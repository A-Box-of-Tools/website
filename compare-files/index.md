# Compare PDFs and Images

Give it the version you sent and the version you got back. It lists every changed word in a PDF, or marks every changed part of a picture.

> Compare two versions of a PDF or a picture in your browser. See each changed, added, removed or moved word with its page, or every part of an image that differs, boxed and numbered. Nothing is uploaded.

This is an interactive browser tool at https://abox.tools/compare-files/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your files are **processed in your browser**. No processing upload.

Both files are opened and compared by JavaScript in this tab. What people compare is contracts, offers and designs that are not out yet, and always in pairs, so neither version is sent anywhere.

- ✗ No upload
- ✗ No page limit
- ✗ No account
- ✓ Works offline
- ✓ Open source

## How to compare two versions of a PDF or an image

1. **Drop both versions.** The old one on the left and the new one on the right, or both together. Swap them if they landed the wrong way round.
2. **Read the list.** For a PDF, each entry is a word or a passage that was changed, added, removed or moved. For a picture, each is a numbered place.
3. **Press one to see it.** Both versions open at that place, with the change marked on each.
4. **Save what you need.** The list as a text file, or the new picture with its boxes.

## The longer version

[How to compare two versions of a PDF](https://abox.tools/guides/compare-two-versions-of-a-pdf/): Find every word that changed in a contract, quote or report that was sent back to you. What a word comparison misses, what to do with scans and signatures, and how to compare the look of a page as well.

## Also in the box

- [PDF to CSV](https://abox.tools/pdf-to-csv/): Turn detected text-based PDF tables into rows a spreadsheet can open.
- [File to Markdown](https://abox.tools/file-to-markdown/): Turn a PDF, a Word document or a spreadsheet into clean Markdown for your notes or for an AI. Headings, lists and tables included.
- [Receipt & Invoice Extractor](https://abox.tools/receipt-invoice-extractor/): Read photos, review fields and crops, then prepare compressed attachments and totals for your email app.
- [Images to PDF](https://abox.tools/images-to-pdf/): Put your pictures into one document.

## Questions

### What exactly is compared in a PDF?

The words, in order, and whether the pictures on the pages were swapped. That finds a changed number, a deleted clause and a paragraph that moved. It does not see a change of font or colour, a line drawn through something, a signature, or anything inside a picture. If those matter, save the pages as pictures and compare those here.

### Why is the page drawn in a plain way?

Drawing a PDF exactly as it looks takes a large program of its own, and this site does not carry one. The drawing puts each word where it stands so you can find it. Open the file itself to see how it looks.

### A paragraph moved to the next page. Is everything after it marked?

No. The words are compared as one long text, so a line or page break in a new place is not a change.

### Can it compare scanned documents?

A scan is a picture of a page with no words in it, and the page tells you when that is what you gave it. Save each page as a picture and compare those. Two scans of one sheet are never lined up exactly, so expect many small differences.

### Why are parts of my picture marked that look the same to me?

Saving a JPEG again changes nearly every pixel a little. The slider sets how much of that is ignored. Move it to the right until only real changes are left, or all the way to the left to see everything.

### What if the two pictures are not the same size?

If they have the same shape, the second is resized to match. If rows were added, as when a banner appears on a web page, the rest is moved back into line first. Otherwise they are compared from the top left corner, and the page says so.

### Are my files uploaded?

No. They are read by JavaScript in this tab, and the page has no network feature of any kind. It works with the network unplugged.

### Is it free, and is there a limit?

It is free, with no account and no page limit. A picture can have up to 50 million pixels. The site carries advertising, which is what pays for it; the ads are not given anything about your files.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **Neither file is changed.** Both are only read. The list and the marked picture are new files, made when you ask for them.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed a word, a pixel, a file name or a count of changes. Every line that reads a file is served from this origin and listed in the repository.
- **It works offline.** Disconnect from the network and the tool is unchanged, because there was never a network step in it. That is the simplest proof of all.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy and `src/compare-words.js` and `src/compare-pixels.js` for the two comparisons.

# Content Credentials Checker

Read the signed record some pictures carry: who signed it, whether AI was used, and whether anything was changed since. Your picture stays on your device.

> Check a picture's Content Credentials in your browser: who signed it, whether the record says AI made it, and whether it was changed since. Checks the signature against the C2PA trust list. No upload.

This is an interactive browser tool at https://abox.tools/content-credentials/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your pictures are **processed in your browser**. No processing upload.

The picture is read and its signature is checked in this tab, by the C2PA project's own library. The list of approved signers is part of the page, so nobody is asked about your picture. The library is about 4.5 MB and is only loaded when a picture has credentials to check.

- ✗ No upload
- ✗ No guessing
- ✗ No account
- ✓ Checks the signature
- ✓ Open source

## How to check a picture's Content Credentials

1. **Get the original file.** Ask for the file itself, or download it from where it was first published. A screenshot never has credentials.
2. **Drop it on the page.** JPEG, PNG, WebP, AVIF, HEIC, TIFF or GIF.
3. **Read the answer, then who signed it.** A record is worth as much as its signer. The page says whether the signer is on the C2PA trust list.
4. **Follow the history.** Each program that signed the picture is listed with what it says it did, the oldest first.

## The longer version

[How to check if an image was made with AI](https://abox.tools/guides/check-if-an-image-was-made-with-ai/): What to try, in which order, and what each answer is worth: Content Credentials, notes left in the file, finding the first copy, and why an AI detector's percentage is not proof.

## Also in the box

- [DICOM Viewer](https://abox.tools/dicom-viewer/): CT, MR, X-ray and ultrasound, with the window, the header and the measurements.
- [Image to ICO](https://abox.tools/image-to-ico/): One picture in. Every size a browser, Windows or a Mac asks for, out.
- [Image to Data URI](https://abox.tools/image-to-data-uri/): The whole picture as one line of text. Paste it straight into CSS or HTML.
- [SVG to Image](https://abox.tools/svg-to-image/): Name the size. A vector has none of its own to lose.

## Questions

### Can this tell me whether a picture was made with AI?

Only if the file says so. Some AI generators sign their pictures and write in the record that AI made them, and this page reads that. If the file says nothing, this page does not know, and tells you so. It does not look at the picture and guess.

### What are Content Credentials?

A signed record inside a file, made to an open standard called C2PA. It says which program made the picture, what was done to it and who signed it. If the picture is changed afterwards, the signature no longer fits, and that can be seen.

### Why does my AI picture show no credentials?

Many generators do not add any. Those that do lose them easily: a screenshot has none, and many websites and chat apps make a new, smaller file and leave them out. Try the file as you first downloaded it.

### What does it mean that the signer is not on the list?

The picture has not changed since it was signed, but nobody has vouched for the signer. Anybody can make a certificate that says any name. It can also be a real company whose older pictures were signed before this list existed.

### Can Content Credentials be faked?

The record cannot be changed without breaking the signature. But it can be removed, and a signer can write something untrue. Somebody can also photograph a screen with a camera that signs its pictures. A valid record tells you who says something. Whether you believe them is up to you.

### Does it find invisible watermarks such as SynthID?

No. Those are hidden in the picture itself, and only the company that made them can look for them. This page reads the record that is stored beside the picture.

### Does it find other signs of AI?

Two, when there are no credentials: a standard note that says AI was used, and the settings that Stable Diffusion programs save in a PNG. Neither is signed, so the page says “probably”.

### Is my picture uploaded?

No. It is read and checked in this tab. The page loads its own checker and trust list, and sends nothing. That is also why it does not ask whether a certificate was withdrawn since.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **Nobody is told which picture you checked.** Some records are kept online, and a certificate can be looked up with the company that issued it. Either would tell somebody that you have this picture. This page does neither, and says so when that leaves something unchecked.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed your picture, its name or what its record says. Every line that reads one is served from this origin and listed in the repository.
- **It works offline, after the first check.** The checker is loaded the first time a picture has credentials, and your browser then keeps it. From then on you can disconnect and check more pictures. After an update of this page it is loaded once again.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy, `src/verify.js` for how the library is loaded and what it may do, and `src/story.js` for how its report becomes the answer you read.

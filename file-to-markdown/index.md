# File to Markdown

Turn a PDF, a Word document or a spreadsheet into clean Markdown for your notes or for an AI. Headings, lists and tables included.

> Convert a PDF, .docx or .xlsx file to Markdown in your browser. Keeps headings, lists, tables, links and footnotes, and tells you what it left out. For notes, wikis and AI prompts. Scanned pages have no text to convert. Nothing is uploaded.

This is an interactive browser tool at https://abox.tools/file-to-markdown/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your files are **processed in your browser**. No processing upload.

The file is opened and converted by JavaScript in this tab. Most people who want Markdown are about to choose what an AI gets to see, and that choice is worth little if the whole file has already been sent to a converter.

- ✗ No upload
- ✗ No page limit
- ✗ No account
- ✓ Works offline
- ✓ Open source

## How to convert a file to Markdown

1. **Drop the file.** A PDF, a `.docx` or an `.xlsx`. Several at once are converted one after the other.
2. **Read what was left out.** Pictures, comments, tracked deletions, hidden sheets and pages without text are counted above the result.
3. **Look the result over.** Above all with a PDF, where headings and tables are worked out from the way the page is laid out.
4. **Copy it or save it.** As a `.md` file, or all of them in one ZIP.

## The longer version

[How to turn a document into Markdown](https://abox.tools/guides/turn-a-document-into-markdown/): Get clean Markdown out of a PDF, .docx or .xlsx for notes, a wiki or an AI prompt. Which file to start from, what gets lost, how to check tables and headings, and what to do with a scan.

## Also in the box

- [Receipt & Invoice Extractor](https://abox.tools/receipt-invoice-extractor/): Read photos, review fields and crops, then prepare compressed attachments and totals for your email app.
- [Images to PDF](https://abox.tools/images-to-pdf/): Put your pictures into one document.
- [Document Scanner](https://abox.tools/document-scanner/): Photograph the page. Get back something that looks scanned.
- [ID Card Copy](https://abox.tools/id-card-copy/): Both sides of the card, on one sheet, at its real size.

## Questions

### Can it convert a scanned PDF?

No. A scan is a picture of a page, and this page reads text. It tells you when a PDF, or some of its pages, has none. If your scanner or PDF program can recognise text, run that first and convert the new file.

### Which files does it take?

PDF, Word (`.docx`) and Excel (`.xlsx`), also with macros, which are ignored. Older `.doc` and `.xls` files have to be saved in the new format first, and a password has to come off before.

### Why is a heading or a table wrong?

A PDF does not say what is a heading, a list or a table. It only has letters at places on a page, so those are worked out: bigger letters are a heading, and pieces that line up are a table. Most reports come out well. Magazine pages and forms often do not. If you have the Word file, convert that instead.

### What happens to pictures and charts?

They are left out and counted. If a picture in a Word document has a description, that is put in its place.

### What does it do with tracked changes and comments?

You get the document as if all the changes were accepted. Deleted text, hidden text and comments are left out, so that you do not hand them to somebody by accident, and you are told how many there were.

### Are formulas in a spreadsheet kept?

You get the answer that Excel saved with each formula, and not the formula. Dates are written as year-month-day, and percentages keep their sign. Hidden sheets and rows are left out and counted.

### Is my file uploaded?

No. It is converted by JavaScript in this tab, and the page has no network feature of any kind. It works with the network unplugged. If you paste the result into an AI chat, that is where it leaves your device.

### Is it free, and is there a limit?

It is free, with no account and no page limit. A workbook gives at most 300,000 cells. The site carries advertising, which is what pays for it; the ads are not given anything about your file.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **Nothing in the file is run or shown as a page.** Macros are not even opened. The result is plain text in a box, and any HTML that was written in the document is escaped, so it stays text wherever you paste it.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed a word of the file, its name or its length. Every line that reads one is served from this origin and listed in the repository.
- **It works offline.** Disconnect from the network and the tool is unchanged, because there was never a network step in it. That is the simplest proof of all.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy and `src/from-pdf.js`, `src/from-word.js` and `src/from-excel.js` for how each kind of file is read.

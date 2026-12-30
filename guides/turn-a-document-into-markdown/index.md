# How to turn a document into Markdown

Markdown is plain text with a few signs in it: `#` for a heading, `-` for a list, bars for a table. Notes programs and wikis read it, and so do AI models, which then see where a section starts and which number belongs to which column. Getting there from a Word file is easy. From a PDF it takes a look afterwards.

[Open the File to Markdown](https://abox.tools/file-to-markdown/): Turn a PDF, a Word document or a spreadsheet into clean Markdown for your notes or for an AI. Headings, lists and tables included.

Last updated 28 December 2026

## The short answer

Open [File to Markdown](https://abox.tools/file-to-markdown/), drop the file, and copy the result or save it as a `.md` file. Above the text you can read what was left out.

![The Markdown of a short report: a heading, a paragraph with bold text, a table of repairs with bars between the cells, and a numbered list. A line above it says that one tracked deletion was left out.](https://abox.tools/screens/turn-a-document-into-markdown/result.webp)

The example on the page, a Word report. A sentence somebody had deleted with tracked changes is not in the result, and the page says so.

## Start from the Word or Excel file if you can

A Word file says “this is a heading” and “this is a table”. A PDF only says which letter goes where on the paper, and headings and tables have to be worked out from that. If you have both, or can ask for the original, use the original. The result needs less checking.

## If the PDF is a scan

A scan is a photograph of a page, with no text in it. A quick test: open the PDF and try to select a word. If you cannot, neither can a converter. Many scanners and PDF programs have a setting called text recognition or OCR. Run that first, then convert the new file. If only some pages are scans, you are told which.

## What to check afterwards

- **Tables from a PDF.** Compare the first and the last row with the original. When a column slipped, it usually shows there. If you only need the numbers, [PDF to CSV](https://abox.tools/pdf-to-csv/) is made for that and checks sums and balances.
- **Pages with columns or boxes.** Magazine pages, forms and slides may come out in the wrong order.
- **Numbers in a spreadsheet.** You get the value, without its currency sign or thousands separators. The result of a formula is the one that was saved last.
- **Pictures.** Charts and photos are gone. If one carries the point of the document, describe it in a sentence.

## What is left out on purpose

Word files can hold sentences that were deleted with tracked changes, text that is set to hidden, and comments. Excel files can hold hidden rows and sheets. You do not see them when you read the document, so it is easy to pass them on without knowing. They are left out, and counted, so that you know to look if you did want them.

## Before you paste it into an AI

The conversion happens on your device. The paste does not stay there. If the document names people, accounts or prices that should not leave, take them out first. That is easier in the Markdown than it was in the file, because it is plain text and you can search it. And if the document is long, give the AI only the sections your question is about. The headings make them easy to cut.

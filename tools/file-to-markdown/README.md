# File to Markdown

PDF, Word and Excel files as Markdown, for notes and for AI prompts.

Live at [abox.tools/file-to-markdown/](https://abox.tools/file-to-markdown/).

## Word and Excel say what things are, a PDF does not

A `.docx` names its headings, lists, tables and links, so `src/from-word.js`
only has to read them. The names it trusts are the ones that survive
translation: a style's outline level, or its built-in English name in the file,
never the name shown in Word.

`src/from-excel.js` writes one table for each sheet. A cell holds a number and a
format. Dates and percentages are written out, since 46022 and 0.075 would be
taken for amounts. Dates are year-month-day, which can only be read one way.
Other number formats are not imitated, so 1234.5 stays 1234.5. The value beside
a formula is the one Excel last saved.

`src/from-pdf.js` has nothing but letters at places. Larger lines are headings,
with a level for each size. Lines close together are a paragraph. Bullets and
numbers standing apart in front of text are lists, and are taken out before the
table finder sees them, because a column of bullets beside a column of text is
exactly what it looks for. The table finder is `shared/js/pdf-tables.js`, which
was written for [`pdf-to-csv`](../pdf-to-csv/). There, somebody came for the
tables; here most of a page is prose, so a table is only believed when most of
its rows have two cells and those are short.

Columns of prose are cut apart first. `splitRegions` in `shared/js/pdf-layout.js`
takes text that shares a baseline for the cells of a row, which is right for a
statement and wrong for an article. `splitColumns` looks for a band of lines
with an empty strip down the middle and many words on both sides of it.

A list whose bullets are drawn as shapes, as a browser prints them, comes out as
short paragraphs. The shapes are not text, and are not looked at.

Lines that repeat at the edge of the paper are dropped, apart from the first
time a line of words appears. The name at the top of the first page may be the
only place a company is named.

## What is left out is counted

Tracked deletions, hidden text, comments, hidden sheets and hidden rows are not
on the page somebody sees in Word or Excel. The person converting a file is
about to hand it to somebody or to a model, so they are left out. Leaving
something out silently would be worse than keeping it, so each has a count
above the result.

Not read at all: headers and footers of a Word file, charts, drawings, the look
of a table, bold and links in a PDF. There is no text recognition, so a scan has
no result, and says so.

## Everything is escaped

`src/markdown.js` escapes whatever in a document would mean something in
Markdown, `<` included. A file from a stranger must not be able to put a live
tag or link into somebody's notes. Only `http`, `https`, `mailto`, `tel` and
in-page addresses become links. The result is shown in a `textarea` and never
drawn as a page.

## The files

| | |
|---|---|
| `src/read-file.js` | which reader a file needs, decided from its bytes |
| `src/from-pdf.js`, `src/from-word.js`, `src/from-excel.js` | the three readers |
| `src/office.js` | the ZIP of XML files that both Office formats are |
| `src/markdown.js` | escaping, emphasis, links and tables |
| `src/example.js` | the Word file behind "Try an example" |
| `src/main.js` | the page |

Tests are in `tests/js/file-to-markdown.test.js`.

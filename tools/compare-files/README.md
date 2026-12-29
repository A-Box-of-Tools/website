# Compare PDFs and Images

Two versions of a PDF or of a picture, and what changed between them.

Live at [abox.tools/compare-files/](https://abox.tools/compare-files/).

[`text-diff`](../text-diff/) compares text somebody already has as text. This
page starts one step earlier, from the files.

## A PDF is compared by its words

There is no PDF renderer in this repository, and a comparison of rendered pages
would be the wrong one anyway: one line added on page 2 shifts every page after
it, and all of them light up. `src/words.js` takes the glyphs
`shared/js/pdf-text.js` finds, groups them into words in the order they were
drawn, and keeps where each stands. `src/compare-words.js` compares the whole
document as one list. Page numbers only come back in when a change is shown.

Drawn order is kept on purpose. Sorting by position would shuffle two columns
together, and an edit in the left one would then seem to touch the right.

`shared/js/diff.js` gives up past two thousand edits, which a long report
reaches. So runs of four words that occur once on both sides are matched first,
and only what lies between two of those is handed to it.

Three things make the list readable. Scraps such as an "of" that survived inside
a rewritten sentence are folded into it. A passage of six words or more that
left one place and turned up in another is one entry, "moved". Quotes and
hyphens that differ only in their typography are equal.

## What is drawn is a map

`src/draw.js` puts every word where it stands, in this site's own type. It is
not what the page looks like, and the sentence that says so is a `path-note` and
not a `card-lede`, because the build folds the second kind away. Somebody who
took the map for the page would miss a struck-out clause or a missing signature.

A PDF without any words is a scan. Two scans would compare as "every word is the
same", so that case has its own answer.

## A picture is compared by its pixels

`src/compare-pixels.js` marks every pixel that is further off than the slider
allows, and boxes the ones that are near each other.

Before that, rows are lined up. A banner at the top of a web page pushes the
rest down, and compared in place everything differs. Rows that are identical on
both sides are matched with the same algorithm the words use. It is only used
when it leaves fewer differences than comparing in place: a JPEG saved again
shares nothing but its blank rows with the original, and matching on those pulls
the rest apart.

There is no search for a shifted or turned picture. Two scans of one sheet will
show many small differences, and the page says that.

## The files

| | |
|---|---|
| `src/read-pdf.js` | a PDF as pages of placed words |
| `src/words.js` | glyphs into words, for a page turned any way |
| `src/compare-words.js` | the edits between two lists of words |
| `src/compare-pixels.js` | lining up rows, and the boxes around what differs |
| `src/draw.js` | the maps, the boxes, and the picture of only the differences |
| `src/example.js` | two drafts of a made-up agreement |
| `src/main.js` | the page |

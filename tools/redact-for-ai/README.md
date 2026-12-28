# Redact Text for AI

Swaps names, numbers and addresses in a text for labels, so that it can be
pasted into a chat with a model, and swaps the labels back in the answer.

Live at [abox.tools/redact-for-ai/](https://abox.tools/redact-for-ai/).

## A label is a promise

`[NAME_1]` goes out into a conversation and comes back in an answer, perhaps
after a second and a third message. So once text has been copied, the labels in
it never change their meaning until the visitor presses Start over: `kept` in
`src/main.js` is that list, and `labeller` in `src/labels.js` starts from it.

Before the first copy they may still move. Text is scanned as it is typed, and
handing out a permanent label for `ann@exa.co` on the way to
`ann@example.com` would leave the finished text starting at `[EMAIL_7]`.

A label that is already in the pasted text is somebody else's, or this page's
own from an earlier copy, and its number is skipped.

## Everything starts ticked, guesses too

The session viewer uses the same detector and leaves guesses unticked, because
a wrong replacement there is a hole in a document. Here it costs nothing: the
answer gets the real word back. Missing one costs a name. So the default goes
the other way.

## The answer is read generously, and only once

Models return labels with the underscore escaped for Markdown, in Chinese
brackets, in small letters, or with no brackets. `RETURNED` in `src/labels.js`
takes all of those. With no brackets at all the label has to be exactly as it
was sent, because "name 1" is also just words.

It is one pass. A restored value is never searched for labels in its turn, so a
value that happens to look like a label stays what it is.

A bracketed label that was never handed out is reported and left. It is either
the model's invention or from a tab that has been closed, and neither can be
filled in by guessing.

## Nothing is copied that still holds something ticked

`clean` searches its own output for every ticked value, and the copy button
stays off if one is there. It takes an odd case to get here: a visitor who adds
the word `PRIVATE`, which is also the word this page writes in a label.

## What a pattern cannot do

The patterns are in `shared/js/sensitive-text.js`, and its header says what each
one can know. The page says in the open, not behind an info mark, that names are
missed and that Chinese names and addresses are missed most. Leave that
sentence where it is.

## The files

| | |
|---|---|
| `src/labels.js` | finding, labelling, restoring, and the saved file |
| `src/example.js` | the letter behind "Try an example", and an answer to it |
| `src/main.js` | the page |

Tests are in `tests/js/redact-for-ai.test.js` and
`tests/js/sensitive-text.test.js`.

## What it does not do

There is no model in the page. A small one would find more names, and would be a
download of tens of megabytes that still misses some, on a page whose reader
has to check the result either way.

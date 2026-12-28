# Content Credentials Checker

What a picture's signed record says about where it came from, and whether the
signature holds.

Live at [abox.tools/content-credentials/](https://abox.tools/content-credentials/).

## It never says a picture is not AI

People come with one question, and most files cannot answer it. No credentials
means nothing: most pictures never had any, and a screenshot or a chat app
removes them. So that sentence stands under every answer and cannot be closed.
The page does not guess from the pixels either. A guess with a percentage on it
would be believed, and would be wrong about somebody's own photograph.

## Four answers about a record

| | |
|---|---|
| checks out | nothing changed, and the signer is on the C2PA trust list |
| signed by somebody unknown | nothing changed, but anybody can make a certificate with any name |
| did not pass | the picture or the record was changed, with the reason |
| damaged | there is a record and the library cannot read it |

The second is not shown as an error. Pictures signed before the list existed are
in it. The name is shown with "not confirmed" beside it.

An AI picture that was cropped afterwards is still an AI picture. A photograph
with something generated placed in it is "in part". `aiIn` in `src/story.js`
follows the ingredients to tell the two apart.

## The library, and when it is loaded

Checking a signature is not something to write again, so this is the C2PA
project's own library. See [vendor/README.md](vendor/README.md) for what it is
and how it was packed. It is 4.5 MB, and most pictures have no credentials, so
`src/marks.js` looks for the ten or so bytes every record starts with, and only
then does `src/verify.js` import it. It is the one engine on the site that is
not saved for offline use before it is wanted. The service worker keeps it after
the first time, and the page says so.

It runs with no network. The library can fetch a record that is kept online and
ask a certificate's issuer whether it was withdrawn. Both are off, both would
tell somebody which picture is being looked at, and `connect-src` refuses them.
What that leaves unchecked is said on the page.

## The trust list gets old

`vendor/on-demand/trust-lists.js` is a copy with a date, and the page shows the
date. A signer added since is reported as unknown, which is the safe mistake.
The list changes a few times a month, so refresh it now and then:
`vendor/README.md` has the command.

## The files

| | |
|---|---|
| `src/marks.js` | is there a record, and which unsigned notes are there |
| `src/verify.js` | loading the library and asking it |
| `src/story.js` | its report, as answers |
| `src/example-data.js` | the picture behind "Try an example" |
| `src/main.js` | the page |

Tests are in `tests/js/content-credentials.test.js`. They run the real library
on the example, on altered copies of it, and with a made-up trust list.

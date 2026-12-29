# What is vendored here

Everything is in `on-demand/`, which the build copies but does not put on the
service worker's list. The page imports it when a PDF is opened, and a visitor
who shows pictures or uses the teleprompter never downloads it.

| file | what it is |
|---|---|
| `pdf.js` | `legacy/build/pdf.min.mjs` of `pdfjs-dist` 5.7.284, unmodified |
| `pdf.worker.js` | `legacy/build/pdf.worker.min.mjs` of the same package, unmodified |
| `LICENSE` | the package's licence, Apache 2.0, Copyright Mozilla Foundation |

The library is <https://github.com/mozilla/pdf.js>. The package's integrity on
npm is `sha512-h4EdYQczmGhbOlqc3PPZwxevn7ApdWPbovAuWXOB/DjIyigSnwfy2oze7c6mRcSr9XgLp3eN3EeL4DyySTPMFw==`.

The package's character maps, spare fonts and WebAssembly decoders are left
out. A PDF that relies on them is rare among slides, because every program that
exports slides embeds the fonts it used, and the page says what it means for
the few that do.

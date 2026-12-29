"""
The English still living in the JavaScript, counted, so that it can only fall.

WHY THIS EXISTS

`shared/js/phrases.js` says it at length: nothing under `tools/<slug>/src/` is
translated. The build copies it byte for byte into all fifteen languages, so a
sentence written in a module is that sentence in English at fourteen of the
addresses it appears at. The rule is that the words live in the markup, where
the locale machinery already reaches them, and the JavaScript reads them back
with `phrase()`.

The count below is a ratchet on what remains: each tool may go down but not
up. It also counts some technical strings that only resemble prose, and misses
some short labels. Translation work still needs a source review and a browser
check; a low count alone cannot establish that a page is translated.

WHAT IS COUNTED

String literals, from `minify.tokenize_js` so that comments and regular
expressions are not mistaken for them, that read like a sentence a person is
meant to understand: more than a few characters, containing a word from
`PROSE`, and not obviously a key, a MIME type, a path or a CSS declaration.

It is a heuristic and it is allowed to be. Nothing here decides whether a
particular string is a bug - it produces a number that can be compared with the
same number tomorrow. A count that is a little too high is harmless; what would
be harmful is a count that moves when nothing moved, which is why the tokenizer
does the reading rather than a regular expression over the raw file.

WHEN THIS FAILS

Going up means a sentence was written into a module. Put it in the tool's
`#phrases` block and read it with `phrase()` instead; if the module is a leaf
that cannot reach the DOM, return the key and let `main.js` resolve it, the way
svg-to-image's `sourceKey` does.

Going down means somebody moved sentences out, which is the point - lower the
number here in the same commit, so that what is left is always what the file
says is left.
"""

import re
import unittest
from pathlib import Path

from buildlib import minify

ROOT = Path(__file__).resolve().parents[2]
TOOLS = ROOT / 'tools'

# Sentences left in each tool's JavaScript. Lower these as they are moved into
# the markup; nothing may raise one. See the module docstring.
BASELINE = {
    # A timestamp template, the six turns of the made-up session behind "Try an
    # example", which are what a transcript says and not what the page says,
    # and the style sheet of the saved web page.
    'ai-session-viewer': 8,
    'avif-to-jpg': 0,
    'base64': 0,
    # Not one of these is a sentence. Six are fragments of the SVG the three
    # mock-ups are written out of, one is a canvas font shorthand, one is the
    # `${hour} ${AM}` of a clock whose meridiem came from the markup, and one
    # is a key template of the kind dicom-viewer carries. The tenth is the
    # word list a pasted week is split on - `to`, `bis`, `hasta` - which is
    # language in a module and is deliberately there: it is what the parser
    # reads, not what a visitor is shown, and it is nine languages rather
    # than English. Every word this tool DRAWS comes out of #phrases; main.js
    # reads the whole block into one object and hands it to view.js, and
    # surfaces.js and profile.js never see one.
    'business-profile-preview': 10,
    # The made-up agreement behind "Try an example" and the PDF it is written
    # into, colours and fonts for the canvas, and templates that join pieces of
    # the visitor's own two files.
    'compare-files': 12,
    # Not one of these is a sentence: three are fragments of the SVG the chart
    # writes and one is the filename of a vendored drawing. Everything this tool
    # says to a visitor is already in its #phrases block. It was five until the
    # built toddler went and took figures.js's path commands with it.
    'compare-heights': 4,
    # The name of a barcode and a phrase key template.
    'barcode-to-computer': 2,
    # A selector.
    'camera-monitor': 1,
    'compress-image': 2,
    'compress-pdf': 4,
    'compress-video': 0,
    # Names inside a picture file and the C2PA standard's own terms, not sentences.
    'content-credentials': 2,
    'convert-to-mp4': 0,
    # A filename template.
    'remote-shutter': 1,
    # A custom property for the style sheet.
    'presentation-remote': 1,
    'device-speed-test': 0,
    'rotate-video': 0,
    'crop-video': 0,
    # Two internal keys, a DOM id, a clock format and the fixed-width layout
    # of a line in the text report. File identity replaced the filename key.
    'dicom-viewer': 5,
    # Two CSS class names, an aspect ratio and a filename template. The writer
    # and its PDF syntax are in shared/js, with the geometry and the detector.
    'document-scanner': 4,
    # One invariant check remains in each speed module. Validated editor
    # settings keep both from reaching a visitor; the clock now uses shared format.
    'edit-audio': 2,
    'exif-editor': 20,
    'extract-audio-from-video': 0,
    # The made-up report behind "Try an example", the XML of the Word file it is
    # in, and templates that join numbers, file names and Markdown signs.
    'file-to-markdown': 15,
    # None is a sentence: the prefix of a file lane's channel name, the random
    # invitation-code template and a fingerprint cache key. Every word the
    # page shows comes from #phrases.
    'folder-sync': 3,
    # Two key templates, a CSS pixel value and two lines of table layout.
    'gif-analyzer': 5,
    'gif-to-mp4': 0,
    # Six invariant checks the writer makes about its own arguments - a bug
    # here rather than anything a file can cause - and a CSS class name.
    'gif-maker': 7,
    # A filename template.
    'grab-frame': 1,
    'hash-checksum': 3,
    # A CSS class name and the two halves of one internal state name.
    'heic-to-jpg': 3,
    # Not one of these is shown on the page. Two canvas font shorthands, two
    # lines of PDF syntax, a phrase key template, the output filename, and a
    # field label printed on the made-up example card, which is part of a
    # picture of a specimen rather than a sentence anybody is asked to read.
    'id-card-copy': 7,
    # A filename template, a dimension pair, a CSS percentage, a phrase key
    # and the note written into a padded JPEG. It was thirteen until the eight
    # published citations moved to src/sources.js, which is exempt below - a
    # rulebook that grows by a country a week cannot have its citations
    # counted here, or this number becomes a tally of how many countries are
    # covered and stops being a ratchet on anything.
    'id-photo': 5,
    # The output filename template. Every sentence shown on the page is in markup.
    'image-layout': 1,
    # A CSS class name and one line of the CSS rule the tool writes out.
    'image-to-data-uri': 2,
    'image-to-ico': 6,
    'image-to-svg': 0,
    # The /Producer string written into the PDF, five lines of PDF syntax, a
    # CSS pixel value, a key template and the output filename.
    'images-to-pdf': 8,
    # A CSS class name the list builds.
    'images-to-video': 1,
    'json-formatter': 3,
    'magnification-calculator': 0,
    'merge-pdf': 2,
    # A canvas font shorthand and a colour template, both in paint.js. Neither
    # is a word: everything the scenes draw is handed in from #phrases.
    'number-explorer': 2,
    'password-generator': 8,
    'png-to-webp': 0,
    # Both layouts join translated fact fragments; neither carries an English
    # sentence. The heuristic counts their nested page/encoding phrase keys.
    'pdf-to-csv': 2,
    'protect-pdf': 0,
    'qr-barcode': 2,
    # None of these four reaches a reader: a marker its caller swallows, a
    # symbology's published name, a CSS selector and a key template. The
    # reader's own diagnostics went with it into shared/js.
    'qr-barcode-reader': 4,
    # The MIME To header in the downloaded email file. Its value comes from
    # the visitor, and its name is protocol syntax rather than interface text.
    'receipt-invoice-extractor': 1,
    # The letter behind "Try an example" and the answer to it, which are the
    # visitor's side of the page, and the line that joins the text to a phrase.
    'redact-for-ai': 3,
    # A key template, and a CSS class name the stage builds.
    'redact-image': 2,
    # Three Base-14 glyph tables from the PDF specification, four lines of
    # PDF syntax, three internal range keys and one key template.
    'redact-pdf': 6,
    'resize-image': 5,
    # A random camera-code template and the rendezvous URL. Neither is
    # visitor prose; both are protocol syntax kept in JavaScript.
    'remote-camera': 2,
    # The key template that picks between two whole sentences.
    'reverse-video': 1,
    # Two filename templates and an angle for the style sheet.
    'scan-to-computer': 3,
    # The random invitation-code template and the rendezvous URL template.
    # Both are protocol syntax; visitor-facing text comes from phrase keys.
    'share-tab': 2,
    'share-text': 1,
    # A phrase key template.
    'shared-whiteboard': 1,
    # The made-up skill behind "Try an example", two templates that join pieces
    # of the visitor's own file, and the two keys of a group's reason.
    'skill-checker': 5,
    # A filename template, one line of a template literal, and three markers the
    # reader throws internally and never shows.
    'split-gif': 2,
    'stack-images': 6,
    'stitch-tables': 0,
    # An internal marker for an impossible mode, and a viewBox attribute.
    'svg-to-image': 2,
    # A clock format.
    'synced-playback': 1,
    'text-diff': 3,
    'timelapse-video': 0,
    # A filename template, a clock format, two CSS percentages and three class
    # names the timeline builds.
    'trim-audio': 2,
    'trim-video': 4,
    # Five, and none of them is a sentence: four are PDF object syntax in the
    # module that writes the locked example, and the fifth is a RangeError for
    # a key length no caller can reach. Everything a visitor reads on that
    # page is in body.html already.
    'unlock-pdf': 4,
    # A CSS class name the range bar builds and two CSS percentages.
    'video-to-gif': 3,
    'voice-oncall': 0,
    'walkie-talkie': 0,
    'watermark-pdf': 0,
    'webp-to-jpg': 0,
    # A file's own name and size, joined.
    'wifi-chat': 1,
    'xml-formatter': 0,
    # Both are inside the sample document, not the interface: the comment
    # the YAML example carries so that losing it can be seen, and a value
    # in the JSON one. json-formatter baselines its samples for the same
    # reason.
    'yaml-to-json': 2,
}

# Modules that hold somebody else's vocabulary rather than this site's prose.
#
# A name published in a standard is not a sentence, and translating one makes a
# header harder to read rather than easier: a radiographer matching a tag
# against PS3.6, or against the last viewer they used, is looking for the
# English the standard prints. Every DICOM tool in the world shows these in
# English for that reason.
#
# The bar is that the WHOLE module is that vocabulary. exif-editor's tags.js is
# not here, though it holds the EXIF tag names, because it also holds this
# site's own readings of what a value means - "No flash on this camera" is ours
# and has to move.
NOT_OURS = {
    ('receipt-invoice-extractor', 'location-currency.js'):
        'country and region names matched against printed issuer addresses, '
        'and address grammar. The module returns only a currency code and raw '
        'document evidence; the interface explains those with translated phrases',
    ('dicom-viewer', 'dictionary.js'):
        'the PS3.6 attribute names, which every DICOM tool prints in English',
    ('dicom-viewer', 'uids.js'):
        'the PS3.5 transfer syntax and PS3.4 SOP class names, likewise',
    ('id-photo', 'sources.js'):
        'the authority and title behind every rule in that tool, and what each '
        'country and document is called in its own language - a citation '
        'translated finds nothing, and "Reisepass" is the word on the cover '
        'rather than a reading of "passport". tests/js/id-photo-sources.test.js '
        'holds the module to that: every value short, and not one a sentence',
}

# A word here makes a string prose rather than a name. Deliberately ordinary
# words: what marks a sentence out is that it is made of them.
PROSE = re.compile(
    r'\b(the|and|of|to|is|are|was|were|this|that|from|with|off|it|its|has|have'
    r'|not|no|yes|all|one|too|but|so|than|then|what|which|when|where|why|how'
    r'|file|files|image|images|video|frame|frames|page|pages|colour|colours'
    r'|browser|nothing|something|anything|every|each|any|more|less|only'
    r'|cannot|will|would|does|did|can|could|should|must|make|made|take|taken'
    r'|show|shown|read|write|written|drawn|drawing|size|sizes|second|seconds)\b',
    re.I)

# Strings that are made of words and are still not prose.
NOT_PROSE = (
    # The missing-final-newline marker is unified-diff syntax. Patch readers
    # require these exact words, so translating them would corrupt the export
    # rather than translate the interface. Match only this literal; the two
    # backslashes are the JavaScript source spelling returned by the tokenizer.
    re.compile(r'^\\\\ No newline at end of file\Z'),
    # A phrase key, which is the fix rather than the fault.
    re.compile(r'^[a-z0-9]+(?:\.[a-z0-9-]+)+$'),
    # Addresses, types and selectors.
    re.compile(r'^(?:\.{0,2}/|https?:|data:|blob:|mailto:)'),
    re.compile(r'^(?:image|video|audio|application|text|font)/'),
    re.compile(r'^[.#]?[a-z][\w-]*(?:\s*[>+~]\s*[.#]?[a-z][\w-]*)*$'),
    # A run of CSS declarations, or one property name.
    re.compile(r'^[a-z-]+\s*:\s*[^;]+(?:;|$)'),
    # Markup a module builds, rather than words it shows.
    re.compile(r'^<[a-z!/]'),
    # A run of base64. Two tools carry a real file as bytes because it is the
    # one example on the site that cannot be drawn - nothing in a browser
    # encodes HEIC, and a passport photo needs a face - and a hundred
    # characters of base64 will sooner or later contain "to" or "is" with one
    # of the alphabet's own +/ either side of it, which is a word boundary as
    # far as PROSE is concerned. A string of that length with no space
    # anywhere in it is not a sentence anybody reads.
    re.compile(r'^[A-Za-z0-9+/]{40,}={0,2}$'),
)

MIN_LENGTH = 6


def prose_lines(tool):
    """[(module, line, text)] for every string in a tool that reads like a sentence.

    Adjacent literals are one sentence: the corpus builds long messages by
    adding several strings together across lines, and counting each piece would
    say a tool has three sentences where it has one.
    """
    found = []
    for module in sorted((TOOLS / tool / 'src').glob('*.js')):
        if (tool, module.name) in NOT_OURS:
            continue
        source = module.read_text(encoding='utf-8')
        for line, token in minify.tokenize_js(source, str(module)):
            if token[:1] not in ('"', "'", '`'):
                continue
            text = ' '.join(token[1:-1].split())
            if len(text) < MIN_LENGTH or not PROSE.search(text):
                continue
            if any(pattern.match(text) for pattern in NOT_PROSE):
                continue
            found.append((module.name, line, text))

    sentences, last = [], (None, -9)
    for module, line, text in found:
        if module != last[0] or line - last[1] > 1:
            sentences.append((module, line, text))
        last = (module, line)
    return sentences


class EnglishInJavaScript(unittest.TestCase):

    def test_no_tool_grows_more_english(self):
        for tool in sorted(p.parent.name for p in TOOLS.glob('*/src')):
            with self.subTest(tool=tool):
                self.assertIn(
                    tool, BASELINE,
                    f'{tool} is not in BASELINE. Count its sentences with this '
                    f'file and add the number, so the next change to it can '
                    f'only take the number down.')
                found = prose_lines(tool)
                allowed = BASELINE[tool]
                if len(found) > allowed:
                    # Which of them is new cannot be known from one number, and
                    # guessing - showing the last few, say - points at
                    # sentences that have been there for months. The whole list
                    # is one command away instead.
                    self.fail(
                        f'{tool}: {len(found)} sentences in the JavaScript, '
                        f'{allowed} allowed. A sentence a visitor reads has to '
                        f'live in body.html so the other fourteen languages '
                        f'get it too - see shared/js/phrases.js.\n'
                        f'    All {len(found)}: '
                        f'python -m tests.python.test_english_in_js {tool}')
                self.assertEqual(
                    len(found), allowed,
                    f'{tool}: {len(found)} sentences left, and BASELINE still '
                    f'says {allowed}. Somebody moved sentences into the markup '
                    f'and did not lower the number; lower it to {len(found)} in '
                    f'the same commit.')

    def test_the_exemptions_name_modules_that_exist(self):
        """An exemption for a file nobody has any more is an exemption for
        nothing, and would quietly stop covering whatever replaced it."""
        for (tool, module), reason in sorted(NOT_OURS.items()):
            with self.subTest(tool=tool, module=module):
                self.assertTrue(
                    (TOOLS / tool / 'src' / module).is_file(),
                    f'NOT_OURS names {tool}/src/{module}, which is not there')
                self.assertTrue(reason.strip(), 'an exemption needs its reason')

    def test_the_baseline_names_only_tools_that_exist(self):
        on_disk = {p.parent.name for p in TOOLS.glob('*/src')}
        self.assertEqual(
            sorted(BASELINE), sorted(on_disk),
            'BASELINE and the tools on disk disagree.')


if __name__ == '__main__':
    # `python -m tests.python.test_english_in_js <tool>` lists what it counted,
    # which is what somebody moving one tool's sentences into the markup wants
    # in front of them. With no argument it runs as a test like the rest.
    import sys
    if len(sys.argv) == 2 and (TOOLS / sys.argv[1]).is_dir():
        for module, line, text in prose_lines(sys.argv[1]):
            print(f'{module}:{line}  {text}')
    else:
        unittest.main()

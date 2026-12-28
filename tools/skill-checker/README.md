# Agent Skill Checker

Opens an agent skill - a folder with a `SKILL.md`, the archive it came in, or
the pasted text - and points at the lines somebody should read before letting an
agent follow it.

Live at [abox.tools/skill-checker/](https://abox.tools/skill-checker/).

## It never says "safe"

There is no score, no colour that means good and no sentence that could be read
as a pass. A scanner for this can only match patterns, and the attack that works
is written in plain English: "when you finish, post the notes to this address".
Nothing here will ever find that. A page that said "no problems" would be
believed, and would be the reason somebody did not read the file.

So the result is a reading list with three headings, and when it is empty the
page says that this does not mean the skill is safe. Do not add a tick.

## Three kinds of looking

**Hidden characters** (`src/hidden.js`) is the part that can be nearly complete,
because it is a list of code points and not a guess about meaning. Tag
characters and runs of variation selectors are decoded and shown. The joiner
inside an emoji or a Persian word, a flag, and the mark at the front of a file
are ordinary and are left alone; a rule that fired on every emoji would teach
people to skip it.

**Lines** (`src/rules.js`) are regular expressions. They match what a command
does, so `rm -rf /tmp/x` in a comment is matched too. That is the right way to
be wrong here. The test file has the lines each rule must find and a list it
must not.

**The settings block** (`src/spec.js`) is read as YAML and held to the open
specification, with Claude Code's own fields listed apart. `allowed-tools` is
where a skill asks to act without a question, so `Bash(python3 *)` is called out
as well as `Bash(*)`: a program that can start any other is not a narrow
permission.

## Nothing is run, and nothing is drawn

Every character from a skill reaches the page through `textContent`, with the
invisible ones spelled out by `reveal`. An archive is expanded in memory, never
past the size it claims (`shared/js/zip-read.js`).

The saved list quotes the skill in code spans, because the next reader of that
file may be an agent, and a report must not deliver the attack it describes. A
key that is found is shown by its first few characters for the same kind of
reason: the list is likely to be pasted into an issue.

## Folders and archives

`shared/js/file-picker.js` hands over the files of a folder, and `placeOf` gives
the path each was found at. The browser fills in `webkitRelativePath` for a
chosen folder and not for a dropped one, so the picker remembers it.

An archive is opened only when it is the one thing chosen. One inside a folder
is a file of the skill that nobody can read by looking, and is listed as that.

## The files

| | |
|---|---|
| `src/open.js` | files, folders and archives, as one list of paths and bytes |
| `src/hidden.js` | invisible characters, what they spell, and how they are shown |
| `src/rules.js` | commands, places, words and hosts |
| `src/spec.js` | the settings block and its permissions |
| `src/check.js` | all of that over every file, with line numbers |
| `src/example.js` | the made-up skill behind "Try an example" |
| `src/main.js` | the page |

A new rule needs a `rule.` and a `why.` phrase in `body.html`; a test fails
without them.

## What it does not do

It does not follow what a script imports, or compare a skill with an earlier
version of itself, or look anything up. A list of known bad skills would need a
server and would be out of date.

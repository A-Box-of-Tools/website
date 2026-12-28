# AI Session Viewer & Redactor

Reads the session file an AI coding agent leaves behind, shows it as a
conversation, and writes a copy without the keys, passwords and personal
details in it.

Live at [abox.tools/ai-session-viewer/](https://abox.tools/ai-session-viewer/).

## Why the conversation is only for looking

`src/session.js` turns the file into a list of turns, and the redactor never
sees that list. It would be the natural thing to redact and it is a fraction of
the file. A Claude Code record carries the message, and beside it the working
folder, the branch and `toolUseResult`, which is often a second copy of the
whole output of a command. A password taken out of `message.content` and left
in `toolUseResult` is a file somebody will share believing it is clean.

So `src/redact.js` works on the raw lines: every string token of every record,
keys included. The conversation on the page is drawn through the same
`redactor`, so the marks in it are the replacements in the file.

## Why a line is edited and not reprinted

`JSON.parse` and `JSON.stringify` would be less code. They would also round a
twenty-digit number and rewrite every escape, so the copy would differ from the
original in places nobody asked about. String tokens are found with a regular
expression, which is enough inside valid JSON because a quote there means
nothing else, and only a token that needs a change is written back. A line with
nothing in it comes out byte for byte, and there is a test for that.

A line that is not valid JSON is a real thing: the last one of a session that
was killed. It is treated as text, searched and kept.

## What the format's own words are safe from

A visitor may add the word `user`, and `"role":"user"` is how the format says
who is speaking. The values of `type`, `role` and three others are left alone,
and so is any key that looks like a field name. If something ticked is still in
the finished text as a result, `leftBehind` finds it, and the page refuses to
save and says what it was, rather than handing over a copy that looks finished.

## Found by itself, or only where it was found

Most values are replaced everywhere once found: a password recognised beside
the word "password" is the same password forty lines on. Two kinds are not. An
account name in a path, `/Users/sam/`, may be a word that means something else
elsewhere, and a value under six characters is too likely to be part of
something. Those go only where their surroundings gave them away.

The patterns live in `shared/js/sensitive-text.js`. Its header says what each
one can know, and why names and addresses are guesses. Guesses are listed and
not ticked.

## Data nobody can check

A string of 512 or more base64 characters is a picture, a signature or a sealed
block of reasoning. The page cannot tell what a screenshot shows, so these are
removed unless the visitor says otherwise. `signature` and `encrypted_content`
are removed at any length.

## The transcript is not to be trusted

What an agent read came from web pages and other people's repositories. On the
page everything is `textContent`: no link is live, no picture loads. The saved
documents carry the rule with them, in `src/write.js`. The HTML one escapes
everything, has no script, and has a policy that refuses every load. The
Markdown one fences what tools said, and in what people said escapes raw tags
and disarms pictures, because `![](https://…?q=secret)` sends its address the
moment a preview is opened.

## The files

| | |
|---|---|
| `src/session.js` | the two formats, and a plain list of messages, as turns |
| `src/redact.js` | the search over every string, the replacement, and the check afterwards |
| `src/write.js` | Markdown and HTML that cannot do anything to whoever opens them |
| `src/example.js` | the made-up session behind "Try an example" |
| `src/main.js` | the page |

## What it does not do

It opens one file at a time, and does not follow a session into the files its
sub-agents wrote. It does not guess at secrets by how random they look: on a
transcript full of commit hashes that lists hundreds of things that are not
secrets, and a list like that is one nobody reads.

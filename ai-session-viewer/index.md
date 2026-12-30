# AI Session Viewer & Redactor

Open a session file, read it as a conversation, and save a copy without the keys, passwords and names in it.

> Open a Claude Code or Codex session JSONL file and read it as a conversation. Finds API keys, passwords, emails and names, lets you check each one, and saves a redacted copy as JSONL, Markdown or HTML. Nothing is uploaded.

This is an interactive browser tool at https://abox.tools/ai-session-viewer/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your sessions are **processed in your browser**. No processing upload.

A session holds more than the conversation: the files an agent read, the output of every command, your folder names, and whatever was pasted in. This page reads it with JavaScript in this tab. It has no network feature of any kind, so there is nowhere for it to go.

- ✗ No upload
- ✗ No account
- ✗ Nothing in it is run
- ✓ Works offline
- ✓ Open source

## How to share an AI coding session without sharing your keys

1. **Choose the session file.** Claude Code keeps them under `~/.claude/projects/` and Codex under `~/.codex/sessions/`. Each is one `.jsonl` file.
2. **Go through what was found.** Keys, passwords, card and identity numbers and email addresses are ticked for you. Names, street addresses and some phone numbers are guesses: they are marked as such and left for you to decide, with the words around each one shown.
3. **Read it, and add what was missed.** The conversation is below the list with every replacement marked in it. Select a customer's name or a project's and take that out too.
4. **Save the copy.** As JSONL, for a program that reads sessions; as Markdown, for an issue or a document; or as one web page anybody can open. The original file is not changed.

## The longer version

[How to share an AI coding session without sharing your secrets](https://abox.tools/guides/share-an-ai-coding-session/): Where Claude Code and Codex keep session files, what is in one besides the conversation, how to take out keys, passwords and names before you share it, and what to do if a real key was in there.

## Also in the box

- [Redact Text for AI](https://abox.tools/redact-for-ai/): Swap names, phones, emails and account numbers for labels before you paste, then turn the labels back into the real words in the reply.
- [Number Explorer](https://abox.tools/number-explorer/): Type any number and watch it grow: a stack of books, a pour of water, a sky of stars, a pile of sand, a very long count.
- [Magnification Calculator](https://abox.tools/magnification-calculator/): Type the numbers printed on a telescope, binoculars, a microscope or a magnifying glass, and see the view they give, to scale.
- [JSON Formatter](https://abox.tools/json-formatter/): JSON, XML, HTML, CSS and YAML, formatted or converted. Nothing is pasted into anyone else's server.

## Questions

### Is my session uploaded anywhere?

No. The file is read by JavaScript in this tab, and the page has no network feature of any kind. Its `Content-Security-Policy` names every address it may contact, none of which belongs to this site. Disconnect from the internet and it still works.

### Will it find every secret?

No, and nothing that works by looking for patterns can. It recognises the keys of about twenty services by how they begin, values written next to a word like `password` or `token`, private key blocks, passwords inside web addresses, and numbers with a check digit. A password mentioned in a sentence, a customer's name, or a project nobody is supposed to know about looks like any other word. That is why the conversation is on the same page as the list: read it, and add what was missed.

### Which session files can it open?

The `.jsonl` files Claude Code and Codex write, including the older Codex layout, and a plain list of messages with a `role` and `content` as most chat APIs use. Records it does not recognise are counted, kept in the JSONL copy, and searched like everything else.

### Does it only clean the messages?

No. A session file often holds the same tool output twice, once in the message and once in a field beside it, along with your working folder and the branch you were on. Every string in every record is searched and replaced, whether or not the conversation shows it.

### What happens to screenshots in the session?

They are removed from the JSONL copy unless you untick the box, and never written to the Markdown or HTML ones. A screenshot can show anything that was on your screen, and this page cannot read a picture to check. Encrypted reasoning blocks are removed for the same reason.

### Why labels rather than black boxes?

Because the conversation still has to make sense. The same address is `[EMAIL_1]` every time and a second one is `[EMAIL_2]`, so a reader can tell two people apart without knowing who either is.

### I found a real key in there. Is removing it enough?

No. Change it with whoever issued it. It was sent to a model provider with the rest of the conversation and is still in the original file on your disk, along with any backup of it. A clean copy only stops it going further.

### Is it free, and do I need an account?

It is free, and there is no account, no sign-in and no trial. The site carries advertising, which is what pays for it; the ads are not given anything about your session.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **A transcript is shown as text, never as a page.** What an agent read came from websites and other people's code, and some of it may be written to do something when it is displayed. Everything in a session is put on this page as plain characters. No link in it is live, no picture in it is loaded, and no HTML in it becomes HTML.
- **The saved copy is searched before you get it.** After replacing, the finished text is searched again for every value you ticked. If one is still there, the page says which and saves nothing.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed a character of your session, a count of what was found, or the file's name. Every line that reads one is served from this origin and listed in the repository.
- **It works offline.** Disconnect from the network and the tool is unchanged, because there was never a network step in it. That is the simplest proof of all.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy and `src/redact.js` for how every string of every line is searched, and `src/shared/sensitive-text.js` for the patterns themselves.

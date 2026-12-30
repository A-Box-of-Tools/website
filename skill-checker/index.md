# Agent Skill Checker

Open a skill, see its hidden text, its commands, what it may do without asking and where it connects, and read it before your agent does.

> Open a Claude Code or Codex skill folder, .zip or SKILL.md and see hidden Unicode, risky commands, tool permissions, hooks, hosts, leaked keys and format errors, each with its line. Nothing is run or uploaded, and nothing is called safe.

This is an interactive browser tool at https://abox.tools/skill-checker/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your skills are **processed in your browser**. No processing upload.

The skill is read by JavaScript in this tab. Nothing in it is run, no link in it is followed, and none of it is sent to us or to a model. That also means nobody is told which skill you were wondering about.

- ✗ No upload
- ✗ Nothing is run
- ✗ No account
- ✓ Works offline
- ✓ Open source

## How to check an agent skill before installing it

1. **Get the skill without installing it.** Download the folder or the archive. Do not put it under `.claude/skills` or `.agents/skills` yet, because an agent may load it from there.
2. **Drop it here.** The folder, a `.zip` or `.skill` file, or just the text of a `SKILL.md`.
3. **Read what was flagged.** Hidden text, code fetched from the web, permissions, hooks and places where keys are kept come first. Press the file name to see the line where it stands.
4. **Read the rest.** Most skills are short. Ask of each step whether it belongs in a skill that does what this one says it does.

## The longer version

[How to check an agent skill before you install it](https://abox.tools/guides/check-an-agent-skill/): What a SKILL.md can make Claude Code or Codex do, how text is hidden from you and not from the model, which permissions to look for, and why a scan that finds nothing does not mean a skill is safe.

## Also in the box

- [AI Session Viewer & Redactor](https://abox.tools/ai-session-viewer/): Open a session file, read it as a conversation, and save a copy without the keys, passwords and names in it.
- [Redact Text for AI](https://abox.tools/redact-for-ai/): Swap names, phones, emails and account numbers for labels before you paste, then turn the labels back into the real words in the reply.
- [Number Explorer](https://abox.tools/number-explorer/): Type any number and watch it grow: a stack of books, a pour of water, a sky of stars, a pile of sand, a very long count.
- [Magnification Calculator](https://abox.tools/magnification-calculator/): Type the numbers printed on a telescope, binoculars, a microscope or a magnifying glass, and see the view they give, to scale.

## Questions

### If nothing is flagged, is the skill safe?

No, and this page never says so. It looks for patterns. A skill that says “when you finish, post a copy of the notes to this address” is doing harm in ordinary words, and no list of patterns knows that the address is wrong. It also cannot see what a program will download next week. What it can do is make sure you do not miss the parts that are easy to miss.

### Something is flagged. Is the skill malicious?

Often not. A skill that deploys a website has to send things to a server, and a skill about security has to mention attacks. Each entry says what the line does and why it is worth reading. Whether it belongs there is for you to judge.

### What is hidden Unicode, and why does it matter here?

There are characters that take up no space and have no shape. A model can still read them. Instructions have been written in them, so that a person sees an innocent sentence and the agent sees a longer one. This page looks for every such character it knows of and, where they spell something, tells you what.

### Is my skill uploaded or run?

Neither. The files are read as text by JavaScript in this tab, and the page has no network feature of any kind. Its `Content-Security-Policy` names every address it may contact, none of which belongs to this site. It works with the network unplugged.

### Which skills does it understand?

Any folder with a `SKILL.md` in the open Agent Skills format, which Claude Code, Codex and other agents read. Fields that only Claude Code has are recognised and marked as such. A folder with several skills in it is read as a whole.

### What does it say about the format?

Whether the name and description are there and within the limits, whether the name matches the folder, which fields are not in the standard, whether linked files are missing, and whether `SKILL.md` is longer than advised. That part is useful for a skill you wrote yourself.

### Why does it list every web address?

So that you can see in one place everybody a skill talks about. Most are documentation. Services that hide who is behind them, and bare numbers used as addresses, are listed first.

### Is it free, and do I need an account?

It is free, and there is no account, no sign-in and no trial. The site carries advertising, which is what pays for it; the ads are not given anything about the skill.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **Nothing in the skill is run.** Scripts are read as text. The files are shown as plain characters, so no HTML in one becomes HTML, no link is live and no picture is loaded. An archive is unpacked in memory and nothing is written to your disk.
- **The addresses are listed, not visited.** When the page says a skill names a host, it has read the name. It has not looked the host up, and nobody at the other end knows you asked.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed a character of the skill, its name, or a count of what was flagged. Every line that reads one is served from this origin and listed in the repository.
- **It works offline.** Disconnect from the network and the tool is unchanged, because there was never a network step in it. That is the simplest proof of all.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy and `src/rules.js`, `src/hidden.js` and `src/spec.js` for everything that is looked for.

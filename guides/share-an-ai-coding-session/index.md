# How to share an AI coding session without sharing your secrets

Somebody has asked for the transcript of a session with a coding agent. The file is on your disk, it is easy to send, and it holds a good deal more than the conversation. This is what is in it, how to get a clean copy, and what a clean copy does not fix.

[Open the AI Session Viewer & Redactor](https://abox.tools/ai-session-viewer/): Open a session file, read it as a conversation, and save a copy without the keys, passwords and names in it.

Last updated 28 December 2026

## The short answer

Open the file in the [AI Session Viewer](https://abox.tools/ai-session-viewer/), go through the list of what it found, read the conversation for what it could not know, and save the copy. Send the copy. If a real key was in there, change that key as well.

## Finding the file

Claude Code writes one file per session under `~/.claude/projects/`, in a folder named after the folder you were working in with the slashes turned into dashes. Codex writes them under `~/.codex/sessions/`, sorted into years, months and days. Both are `.jsonl`: one record on each line, added as the session goes on. The newest file is usually the one you want.

The folders begin with a dot, so a file dialog may not show them. Type the path into the dialog's name box, or on a Mac press `Cmd`+`Shift`+`.` to show hidden folders.

## What is in it besides the conversation

- **Every file the agent read**, in full, at the moment it read it. If it looked at `.env` to see how something was configured, the contents of `.env` are in the session.
- **The output of every command**, including the ones you did not watch. Environment dumps, database rows and stack traces with an address in them all land here.
- **Your folders.** A path like `/Users/your.name/clients/their-name/` says who you are and who you work for, on nearly every line.
- **Second copies.** A tool's output is often recorded twice, once as the message and once in a field beside it. Cleaning up by hand in a text editor tends to find the first.
- **Pictures.** A screenshot you pasted is stored in the file, and shows whatever was on the screen.

## Going through the list

![The list of what was found in the example session, grouped into API keys, passwords, email addresses, phone numbers, names and account names, each with a tick box and the words around it.](https://abox.tools/screens/share-an-ai-coding-session/found.webp)

What the example session gives away. A guess is marked as one, and is not ticked for you.

Things that can be recognised for certain, or nearly, start out ticked: a key that begins the way its issuer's keys begin, a value beside the word `password`, a card number whose check digit is right. Things that are only likely are marked as guesses and left to you. Names are always guesses, because nothing about the spelling of a word says it is somebody's name.

Ticking a value takes it out everywhere, not only where it was spotted. A database password found in a settings file is also gone from the error message forty lines later.

## What only you can find

No pattern knows that a project's name is confidential, that “the Leeds office” identifies a customer, or that the password was given in a sentence without the word “password”. Read the conversation through once. When you see something, select it and press “Take out what I selected”.

Then turn on “Show it with the replacements made” and skim it again as the person receiving it. What is on the screen is what will be in the file.

![The example conversation with labels such as SECRET_1, EMAIL_1 and USER_1 standing where the key, the address and the account name were.](https://abox.tools/screens/share-an-ai-coding-session/replaced.webp)

The same value has the same label every time, so the conversation can still be followed.

## Which format to save

Choose **JSONL** when a program will read it: a bug report to the people who make the agent, or a script of your own. Every record is kept and only the values you ticked have changed. Choose **Markdown** for an issue or a document, and **a web page** for somebody who just wants to read it. Those two hold only what you have the page set to show, so a long session gets a great deal shorter with the tool calls switched off.

## If there was a real key in it

Change it, with whoever issued it, whether or not you share the session. It has already been sent to the company running the model as part of the conversation, and it is still in the original file and in any backup of your home folder. Taking it out of a copy stops it travelling further. Only a new key makes the old one worthless.

## Why not paste it into an online viewer

Because the file you are worried about is the one you would be uploading. The tool here is a page of JavaScript that reads the file on your own machine, and it works with the network unplugged. See [Is it safe to paste into an online tool?](https://abox.tools/guides/is-it-safe-to-paste-into-an-online-tool/) for how to check a claim like that rather than believe it.

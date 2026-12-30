# Redact Text for AI

Swap names, phones, emails and account numbers for labels before you paste, then turn the labels back into the real words in the reply.

> Replace names, phone numbers, emails, addresses and account numbers with labels like [NAME_1] before you paste text into ChatGPT, Claude or DeepSeek, then paste the answer back to restore the real words. Runs in your browser, no upload.

This is an interactive browser tool at https://abox.tools/redact-for-ai/. Files are processed on the device running that browser. Any deliberate sharing or optional network feature is described on the page. What follows is its written explanation; open the address to use it.

## Your texts are **processed in your browser**. No processing upload.

The point of this page is to stop a name reaching somebody else's server, so it would be a poor joke if it sent one to ours. Your text is searched by JavaScript in this tab. There is no network feature in it, no model behind it, and no copy kept when you close it.

- ✗ No upload
- ✗ No account
- ✗ No model involved
- ✓ Works offline
- ✓ Open source

## How to use ChatGPT without giving it anybody's details

1. **Paste your text.** An email, a contract clause, a support ticket, a spreadsheet row. Or drop a text file.
2. **Check the list, and read the clean text.** Everything found is replaced to begin with. Untick what the AI needs to know, and add what was missed: type it, or select it in the clean text.
3. **Copy it into the AI.** A line at the end asks the model to leave the labels as they are. Keep this tab open.
4. **Paste the answer back.** The labels turn into the real words again, with each one marked so you can see what was put where. For a second question, change the text above: the same person keeps the same label.

## The longer version

[How to paste text into an AI without giving it the names](https://abox.tools/guides/paste-into-ai-without-names/): How to swap names, phone numbers and account numbers for labels before you ask ChatGPT, Claude or DeepSeek, how to get the real words back in the answer, and what a tool cannot take out for you.

## Also in the box

- [Number Explorer](https://abox.tools/number-explorer/): Type any number and watch it grow: a stack of books, a pour of water, a sky of stars, a pile of sand, a very long count.
- [Magnification Calculator](https://abox.tools/magnification-calculator/): Type the numbers printed on a telescope, binoculars, a microscope or a magnifying glass, and see the view they give, to scale.
- [JSON Formatter](https://abox.tools/json-formatter/): JSON, XML, HTML, CSS and YAML, formatted or converted. Nothing is pasted into anyone else's server.
- [YAML to JSON Converter](https://abox.tools/yaml-to-json/): Both directions, and it says what each one costs. Nothing is pasted into anyone else's server.

## Questions

### Is my text sent anywhere?

No. It is searched by JavaScript in this tab, and the page has no network feature of any kind. Its `Content-Security-Policy` names every address it may contact, none of which belongs to this site. Disconnect from the internet and it still works.

### Will it find every name?

No. It looks for patterns, and nothing about the letters of a name says that it is one. It finds a name after a title, a greeting, a signature or a label such as `Name:`, and in Chinese after words such as 姓名 or before 先生. Those cues are in English and Chinese only. In any other language names are missed, and so are street addresses, so add them yourself. A name in the middle of a sentence is usually missed. Numbers with a fixed shape, such as cards, bank accounts, identity numbers and email addresses, are found far more reliably. Read the clean text before you copy it.

### Why labels, and not just blanks?

Because the model has to know who is who. If a letter mentions a tenant and a landlord, two blanks make one person of them, while `[NAME_1]` and `[NAME_2]` keep them apart. The labels are also what lets the answer be turned back.

### What if the AI changes a label?

Models do bend them a little. This page recognises a label with its brackets missing, with Chinese brackets, in small letters, or with a backslash before the underscore. If the answer holds a label that was never handed out, the page says so and leaves it alone.

### Can I ask a second question about the same people?

Yes. Change the text in step 1. A value that has been copied once keeps its label until you close the tab or press Start over, and it is found in the new text wherever it stands.

### What if I close the tab before the answer comes?

The labels are gone, unless you saved them. Under the answer there is a button that writes them to a file, and another that opens the file again. That file holds everything you took out, so treat it like the original.

### Is the text anonymous afterwards?

Not necessarily. “The mayor of a small town who resigned in May” is one person, with no name in the sentence. This page takes out details; whether what is left still points at somebody is a judgement for you, and for work covered by a policy or a law, for whoever is responsible for it.

### Is it free, and do I need an account?

It is free, and there is no account, no sign-in and no trial. The site carries advertising, which is what pays for it; the ads are not given anything about your text.

## How the privacy claim is verifiable

- **Processing happens in this browser.** This tool processes input and results inside your browser. Its processing code does not upload them for processing. Content-Security-Policy restricts permitted resources and connection destinations, but allowed hosts can still receive requests: the policy does not inspect payloads and alone cannot prove that nothing is sent. Compare the source with the requests for the operation you use, or complete that local operation while disconnected.
- **The list of who is who never leaves the tab.** Which label stands for which person is held in memory, and closing the tab forgets it. It is written down only if you press “Save the labels”, and then only into a file on your own disk.
- **What you paste elsewhere is up to elsewhere.** This page takes the details out. What the AI service does with the text that is left is between you and that service, and a story can identify somebody with every name removed.
- **What Google loads, and what it is not given.** The ad and measurement scripts come from Google. None of them is handed a character of your text or a count of what was found. Every line that reads it is served from this origin and listed in the repository.
- **It works offline.** Disconnect from the network and the tool is unchanged, because there was never a network step in it. That is the simplest proof of all.

**Check it yourself.** None of the above has to be taken on trust. This page is generated from the templates and config in the repository by a build script you can read and run yourself, and the result is committed to the `dist` branch — so you can diff what is served against what a build of the sources produces: https://github.com/A-Box-of-Tools/website

The files worth reading first are `config/site.toml` for the Content-Security-Policy and `src/labels.js` for how a label is given out and how the answer gets its words back, and `src/shared/sensitive-text.js` for the patterns themselves.

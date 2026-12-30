# How to paste text into an AI without giving it the names

You want help with an email, and the email has a customer in it. The model does not need to know who. This is how to ask without saying, how to get an answer with the right names in it, and what taking the names out does not do.

[Open the Redact Text for AI](https://abox.tools/redact-for-ai/): Swap names, phones, emails and account numbers for labels before you paste, then turn the labels back into the real words in the reply.

Last updated 28 December 2026

## The short answer

Paste the text into [Redact Text for AI](https://abox.tools/redact-for-ai/), read the clean version, and copy that into the chat. When the answer comes, paste it into the last box on the same page. The labels turn back into the real words. Keep the tab open in between.

## Why a label and not a blank

Deleting the names is the obvious thing to do, and it spoils the answer. “___ told ___ that ___ had paid” is not a sentence anybody can help with. A label keeps the shape: `[NAME_1]` told `[NAME_2]` that `[NAME_1]` had paid. The model can follow it, and you can turn it back.

![A letter about a deposit with labels such as NAME_1, ADDRESS_1 and PHONE_1 standing where the names, the street and the number were.](https://abox.tools/screens/paste-into-ai-without-names/clean.webp)

What the model gets. The landlord is the same label both times he is mentioned.

This only works if the same person always gets the same label, in the first message and in the fifth. That is tedious by hand and is most of what the tool is for.

## What it finds, and what it misses

Anything with a fixed shape is found reliably: email addresses, card numbers, bank accounts, phone numbers with a country code, identity numbers whose check digit works out, and API keys.

Names are different. Nothing about the spelling of “Mark” or “Lin” says there is a person there. The tool finds a name after a title, a greeting, a signature or a label, and offers it as a guess. A name in the middle of a sentence is usually missed, and Chinese names are missed more often, because Chinese puts no spaces between words. In any other language neither names nor street addresses are found, so add them yourself. Once you have added a name, it is replaced everywhere it appears.

So read the clean text once before you copy it. It takes a minute, and it is the step that does the work.

## Getting the answer back

![An answer pasted into the page with its labels, and below it the same answer with the names, the address and the account number put back and marked.](https://abox.tools/screens/paste-into-ai-without-names/restored.webp)

The words the page put back are marked, so you can check them.

Models sometimes alter a label: they drop the brackets, or put a backslash before the underscore. Those are recognised. If the model invents one, a `[NAME_4]` in a letter with two people in it, the page says so and leaves it for you.

If you will not have the answer today, save the labels to a file before closing the tab. That file is the list of everything you took out, so it belongs wherever the original belongs, and not in the same folder as the version you share.

## What taking the names out does not do

- **It does not make the text anonymous.** A job title, a town and a date can point at one person. If the story itself is the secret, a label will not keep it.
- **It does not change what the service keeps.** The text you paste is stored under whatever terms you have with them. There is more on that in [Is it safe to upload files to an AI?](https://abox.tools/guides/is-it-safe-to-upload-files-to-an-ai/)
- **It does not replace a policy.** If your work says client material may not go into a chat, removing the names may or may not satisfy that. Ask whoever wrote it.
- **It does not read pictures or attachments.** A screenshot needs [Redact Image](https://abox.tools/redact-image/), and a PDF needs [Redact PDF](https://abox.tools/redact-pdf/).

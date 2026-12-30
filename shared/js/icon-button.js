/**
 * The words of an icon button, under a pointer that rests on it.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/icon-button.js and the
 * build copies it to <tool>/src/shared/icon-button.js. Like phrases.js it is
 * not opt-in: templates/tool.html loads it on every tool page. It imports
 * nothing.
 *
 * A button with `data-icon` keeps its words and shows a drawing
 * (shared/css/icon-button.css). Its tooltip is read off the button when it is
 * wanted instead of being written beside the words, because the words change -
 * "Mute" becomes "Unmute" - and a second copy in every language would be one
 * more thing to change with them.
 */

/** What the button says: its own words, or its label if it holds none. */
export function wordsOf(button) {
  return button.textContent.replace(/\s+/g, ' ').trim()
    || button.getAttribute('aria-label') || '';
}

export function nameIconButtons(root) {
  // A title the page wrote itself says more than the words do - "Next frame
  // (right arrow)" - so only the ones set here are ever replaced.
  const ours = new WeakSet();
  const name = (button) => {
    if (button.title && !ours.has(button)) return;
    ours.add(button);
    const words = wordsOf(button);
    if (button.title !== words) button.title = words;
  };
  const follow = (event) => {
    const button = event.target?.closest?.('button[data-icon]');
    if (button) name(button);
  };
  // Once at the start as well: a disabled button sends no pointer events.
  root.querySelectorAll('button[data-icon]').forEach(name);
  root.addEventListener('pointerover', follow);
  // After the button's own listener, which is what changes the words.
  root.addEventListener('click', follow);
}

if (globalThis.document) nameIconButtons(document);

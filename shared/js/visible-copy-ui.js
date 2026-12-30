/**
 * The offer that stands in for "this file uses a playback edit list".
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/visible-copy-ui.js
 * and the build copies it to <tool>/src/shared/visible-copy-ui.js. Asking for
 * it also puts templates/partials/visible-copy.html on the page; the work is
 * visible-copy.js beside it, which says what the copy is and why it is needed.
 *
 * An error is the end of the visit for somebody whose video plays perfectly
 * well everywhere else. So where the copy can be made, the error line steps
 * aside for a sentence saying what is unusual about the file and one button
 * that makes the copy and carries on with it. Where it cannot, the error
 * stands as it was.
 *
 * The finished copy goes back in through the tool's own file input, the way
 * shared/handoff.js delivers one, so a tool needs no second way of being
 * handed a file.
 */

import { phrase } from './phrases.js';
import { UnsupportedTimeline } from './mp4-reader.js';
import { makeVisibleCopy, planVisibleCopy } from './visible-copy.js';

/**
 * @param {object} options
 * @param {HTMLElement} options.error  the line a refusal is shown in
 * @param {HTMLInputElement} options.input  the tool's file input
 * @param {boolean} [options.audio]  false for a tool that never opens the sound
 * @returns {{offer: (file: File, error: unknown, batch?: File[]) => Promise<void>,
 *   clear: () => void}}  `offer` after a file is refused, with everything it
 *   was chosen with if that was more than one; `clear` whenever a load begins
 */
export function wireVisibleCopy({ error: errorLine, input, audio = true }) {
  const panel = document.getElementById('visible-copy');
  const text = document.getElementById('visible-copy-text');
  const make = document.getElementById('visible-copy-make');
  const cancel = document.getElementById('visible-copy-cancel');
  const progress = document.getElementById('visible-copy-progress');
  const bar = document.getElementById('visible-copy-bar');
  const label = document.getElementById('visible-copy-label');
  errorLine.after(panel);

  /** @type {Map<File, object>} what each refused file would take */
  let plans = new Map();
  let chosen = [];
  /** Changes with every load, so an answer about the last file is dropped. */
  let turn = 0;
  let controller = null;

  function rest() {
    make.hidden = false;
    cancel.hidden = true;
    progress.hidden = true;
  }

  function clear() {
    turn += 1;
    controller?.abort();
    controller = null;
    plans = new Map();
    chosen = [];
    panel.hidden = true;
    rest();
  }

  async function offer(file, error, batch = [file]) {
    if (!(error instanceof UnsupportedTimeline)) return;
    const mine = turn;
    const said = errorLine.textContent;
    let plan = null;
    try {
      plan = await planVisibleCopy(file, { audio });
    } catch (reason) {
      console.info('No visible copy of this file:', reason);
    }
    if (mine !== turn || !plan) return;

    plans.set(file, plan);
    chosen = batch;
    const copied = [...plans.values()].every((each) => each.run);
    text.textContent = phrase(copied ? 'visible.offer.copy' : 'visible.offer.encode',
      { name: [...plans.keys()].map((each) => each.name).join(', ') });
    rest();
    panel.hidden = false;
    // Only the refusal this answers. In a batch, a later file may have been
    // turned away for something a copy does not mend.
    if (errorLine.textContent === said) errorLine.hidden = true;
  }

  function show(fraction) {
    const percent = Math.round(fraction * 100);
    bar.style.width = `${percent}%`;
    label.textContent = phrase('visible.working', { percent });
  }

  make.addEventListener('click', async () => {
    if (controller || !plans.size) return;
    const mine = turn;
    const job = new AbortController();
    controller = job;
    make.hidden = true;
    cancel.hidden = false;
    cancel.focus();
    progress.hidden = false;
    errorLine.hidden = true;
    show(0);

    try {
      const copies = new Map();
      for (const [file, plan] of plans) {
        const done = copies.size;
        copies.set(file, await makeVisibleCopy(file, plan, {
          signal: job.signal,
          onProgress: (fraction) => {
            if (controller === job) show((done + fraction) / plans.size);
          },
        }));
        if (mine !== turn || job.signal.aborted) return;
      }
      const carrier = new DataTransfer();
      for (const file of chosen) carrier.items.add(copies.get(file) ?? file);
      // The tool clears this panel as it starts to load, so what is said about
      // the copy is said after that.
      input.files = carrier.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      text.textContent = phrase('visible.done');
      make.hidden = true;
      panel.hidden = false;
    } catch (reason) {
      if (mine !== turn || job.signal.aborted) return;
      console.error(reason);
      rest();
      errorLine.textContent = phrase('visible.failed');
      errorLine.hidden = false;
    } finally {
      if (controller === job) {
        controller = null;
        if (job.signal.aborted) {
          rest();
          make.focus();
        }
      }
    }
  });

  cancel.addEventListener('click', () => controller?.abort());

  return { offer, clear };
}

/** One PDF as pages of placed words. */

import { PdfDocument } from './shared/pdf-reader.js';
import { readPages } from './shared/pdf-pages.js';
import { readPage } from './shared/pdf-text.js';
import { pageWords } from './words.js';

const pause = () => new Promise((done) => setTimeout(done, 0));

/**
 * @param {File} file
 * @param {{signal?: AbortSignal, onProgress?: (done: number, of: number) => void}} [options]
 * @returns {Promise<{pages: object[], unreadable: number}>}
 */
export async function readPdf(file, { signal, onProgress = () => {} } = {}) {
  const doc = await PdfDocument.open(new Uint8Array(await file.arrayBuffer()));
  const list = readPages(doc);
  if (!list.length) throw new Error('read.nopages');
  const pages = [];
  let unreadable = 0;
  let deadline = performance.now() + 24;
  for (const [at, { dict, rotate }] of list.entries()) {
    signal?.throwIfAborted();
    const page = await readPage(doc, dict, at + 1);
    unreadable += page.unreadable;
    pages.push(pageWords(page, rotate));
    if (performance.now() > deadline) {
      onProgress(at + 1, list.length);
      await pause();
      deadline = performance.now() + 24;
    }
  }
  return { pages, unreadable };
}

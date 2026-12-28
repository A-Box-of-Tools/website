/** Which reader a file needs, by what is in it and not by its name. */

import { isZip, readZip } from './shared/zip-read.js';
import { fromExcel } from './from-excel.js';
import { fromPdf } from './from-pdf.js';
import { fromWord } from './from-word.js';

const starts = (bytes, ...mark) => mark.every((byte, at) => bytes[at] === byte);

/**
 * @param {File} file
 * @param {{signal?: AbortSignal, onProgress?: Function, marks?: boolean}} [options]
 * @returns {Promise<{kind: 'pdf'|'word'|'excel', markdown: string, notes: object[]}>}
 */
export async function convert(file, options = {}) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  options.signal?.throwIfAborted();
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  if (head.includes('%PDF-')) return { kind: 'pdf', ...await fromPdf(bytes, options) };
  // The container of old .doc and .xls files, and of every new one that has a
  // password on it.
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) throw new Error('read.old');
  if (!isZip(bytes)) throw new Error('read.kind');
  const names = readZip(bytes, { maxBytes: 1024 * 1024 * 1024 }).map((entry) => entry.name.toLowerCase());
  const has = (folder) => names.some((name) => name.replace(/^\//, '').startsWith(folder));
  if (has('word/')) return { kind: 'word', ...await fromWord(bytes) };
  if (names.some((name) => name.endsWith('workbook.bin'))) throw new Error('read.kind');
  if (has('xl/')) return { kind: 'excel', ...await fromExcel(bytes) };
  throw new Error('read.kind');
}

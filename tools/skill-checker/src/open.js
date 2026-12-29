/** Whatever was handed over, as one list of paths and bytes. */

import { placeOf } from './shared/file-picker.js';
import { isZip, readZip } from './shared/zip-read.js';
import { TEXT_LIMIT } from './check.js';

export const MAX_FILES = 3000;
const PER_FILE = 32 * 1024 * 1024;

/** Nobody reads a skill's repository history, and it is mostly other people's. */
const SKIPPED = /(?:^|\/)(?:\.git|node_modules|__MACOSX|__pycache__)\//;

/**
 * @param {File[]} picked
 * @returns {Promise<{files: {path: string, bytes: Uint8Array|null, size: number}[],
 *   skipped: number}>}
 */
export async function openFiles(picked) {
  const files = [];
  let skipped = 0;
  const take = async (path, size, read) => {
    if (SKIPPED.test(path) || files.length >= MAX_FILES) { skipped += 1; return; }
    let bytes = null;
    // Only the beginning of a big file is needed, to say what it is.
    if (size <= PER_FILE) try { bytes = await read(); } catch { /* listed, and said to be unread */ }
    files.push({ path, size, bytes: bytes && bytes.length > TEXT_LIMIT ? bytes.slice(0, TEXT_LIMIT + 1) : bytes });
  };

  for (const file of picked) {
    const path = placeOf(file).replace(/^\/+/, '');
    const bytesOf = async () => new Uint8Array(await file.arrayBuffer());
    // An archive on its own is the skill; one inside a folder is a file in it.
    if (picked.length === 1 && file.size <= 128 * 1024 * 1024) {
      const bytes = await bytesOf();
      if (isZip(bytes)) {
        for (const entry of readZip(bytes)) await take(entry.name, entry.size, entry.read);
        continue;
      }
      await take(path, file.size, async () => bytes);
      continue;
    }
    await take(path, file.size, bytesOf);
  }
  return { files, skipped };
}

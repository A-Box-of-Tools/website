/**
 * Reading a ZIP archive: which files are in it, and the bytes of one.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/zip-read.js and the
 * build copies it to <tool>/src/shared/zip-read.js for the tools that ask for
 * it with `js_parts = ["zip-read"]`. Its counterpart, zip.js, writes one.
 *
 * A Word document, a spreadsheet and a packed agent skill are all ZIP files,
 * and none of them can be trusted to be a well-meant one. So:
 *
 * - The list comes from the central directory at the end, which is what every
 *   other program goes by. Two lists that disagree are a known way to show one
 *   program a different archive from the next.
 * - Nothing is expanded until it is asked for, and then never past the size
 *   the directory gave for it. A few kilobytes can be written to expand into
 *   gigabytes.
 * - Names come back as they are written, `../` and all. Nothing here writes to
 *   a disk; a caller that shows or resolves a name has to know that.
 *
 * Errors are phrase keys: `zip.bad`, `zip.big`, `zip.locked`, `zip.method`.
 */

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;

const WHOLE_LIMIT = 256 * 1024 * 1024;

/** Whether these bytes begin like an archive. An empty one begins at its end. */
export function isZip(bytes) {
  return bytes.length >= 22 && bytes[0] === 0x50 && bytes[1] === 0x4b
    && ((bytes[2] === 3 && bytes[3] === 4) || (bytes[2] === 5 && bytes[3] === 6));
}

/**
 * @typedef {object} ZipEntry
 * @property {string} name       as written, with forward slashes
 * @property {number} size       expanded, by the archive's own account
 * @property {boolean} locked    encrypted, and so unreadable here
 * @property {() => Promise<Uint8Array>} read
 */

/**
 * @param {Uint8Array} bytes
 * @param {{maxFiles?: number, maxBytes?: number}} [limits]  `maxBytes` is for
 *   everything expanded together, by the archive's own account
 * @returns {ZipEntry[]}  folders left out
 */
export function readZip(bytes, { maxFiles = 20000, maxBytes = WHOLE_LIMIT } = {}) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = findEnd(view);
  const count = view.getUint16(end + 10, true);
  const start = view.getUint32(end + 16, true);
  // The marks of the 64-bit form, for archives over 4 GB or 65,535 files.
  if (count === 0xffff || start === 0xffffffff || count > maxFiles) throw new Error('zip.big');

  const entries = [];
  let total = 0;
  let at = start;
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== ENTRY) throw new Error('zip.bad');
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const packed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const nameEnd = at + 46 + nameLength;
    if (nameEnd > bytes.length) throw new Error('zip.bad');
    const name = nameOf(bytes.subarray(at + 46, nameEnd), flags).replaceAll('\\', '/');
    at = nameEnd + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (name.endsWith('/')) continue;
    total += size;
    if (total > maxBytes) throw new Error('zip.big');
    const locked = (flags & 1) !== 0;
    entries.push({ name, size, locked, read: () => expand(bytes, view, { method, packed, size, local, locked }) });
  }
  return entries;
}

function findEnd(view) {
  // The end record is last but for a comment of up to 65,535 bytes.
  const first = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let at = view.byteLength - 22; at >= first; at -= 1) {
    if (view.getUint32(at, true) === END && at + 22 + view.getUint16(at + 20, true) <= view.byteLength) return at;
  }
  throw new Error('zip.bad');
}

function nameOf(raw, flags) {
  // Bit 11 says UTF-8. Many writers use it and do not say so; Windows' own
  // used the machine's code page, which nothing in the file records.
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    return new TextDecoder(flags & 0x800 ? 'utf-8' : 'gb18030').decode(raw);
  }
}

async function expand(bytes, view, { method, packed, size, local, locked }) {
  if (locked) throw new Error('zip.locked');
  if (local + 30 > bytes.length || view.getUint32(local, true) !== LOCAL) throw new Error('zip.bad');
  const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
  if (from + packed > bytes.length) throw new Error('zip.bad');
  const body = bytes.subarray(from, from + packed);
  if (method === 0) {
    if (packed !== size) throw new Error('zip.bad');
    return body.slice();
  }
  if (method !== 8) throw new Error('zip.method');

  const out = new Uint8Array(size);
  let at = 0;
  const reader = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (at + value.length > size) throw new Error('zip.bad');
      out.set(value, at);
      at += value.length;
    }
  } catch {
    reader.cancel().catch(() => {});
    throw new Error('zip.bad');
  }
  if (at !== size) throw new Error('zip.bad');
  return out;
}

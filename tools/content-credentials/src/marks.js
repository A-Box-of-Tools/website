/**
 * What a picture file carries about where it came from, found without the
 * library: whether there are Content Credentials to check at all, and the
 * unsigned notes that programs leave.
 *
 * The library is 4.5 MB and most pictures have nothing for it, so this decides
 * whether it is loaded.
 */

const latin = new TextDecoder('latin1');

/** Where `text`, which is ASCII, first occurs in `bytes`, or -1. */
function find(bytes, text, from = 0) {
  const codes = Array.from(text, (letter) => letter.charCodeAt(0));
  for (let at = bytes.indexOf(codes[0], from); at !== -1; at = bytes.indexOf(codes[0], at + 1)) {
    let same = 1;
    while (same < codes.length && bytes[at + same] === codes[same]) same += 1;
    if (same === codes.length) return at;
  }
  return -1;
}

/** The kind of picture, by its first bytes. A name can say anything. */
export function kindOf(bytes) {
  // Not a TextDecoder: its latin1 is Windows-1252, where 0x89 is another letter.
  const start = String.fromCharCode(...bytes.subarray(0, 64));
  if (start.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (start.startsWith('RIFF') && start.slice(8, 12) === 'WEBP') return 'image/webp';
  if (start.startsWith('GIF8')) return 'image/gif';
  if (start.startsWith('II*\0') || start.startsWith('MM\0*')) return 'image/tiff';
  if (start.slice(4, 8) === 'ftyp') {
    // Only the brands, which end with the box.
    const brands = start.slice(8, Math.min(64, (bytes[2] << 8) | bytes[3]));
    if (/avi[fs]/.test(brands)) return 'image/avif';
    if (/hei[cxms]|hev[cx]/.test(brands)) return 'image/heic';
    if (/mif1|msf1/.test(brands)) return 'image/heif';
  }
  return null;
}

/**
 * Whether there is a C2PA record inside.
 *
 * Every format stores it differently, and all of them store the same thing: a
 * JUMBF box whose description starts with the letters `c2pa`. Those two names
 * always stand side by side and uncompressed, so one search serves every
 * format. A false hit costs loading the library, which then says there is none.
 */
export const hasCredentials = (bytes) => find(bytes, 'jumdc2pa') !== -1;

/**
 * The notes anybody could have written.
 *
 * @returns {{online: string|null, source: string|null, settings: boolean}}
 *   `online` is the host a record is said to be kept at, `source` the last part
 *   of the IPTC digital source type, `settings` whether an image generator left
 *   its prompt and settings.
 */
export function readNotes(bytes, kind) {
  const xmp = xmpOf(bytes);
  const address = /dcterms:provenance\s*(?:=\s*["']|>)\s*(https?:\/\/[^"'<\s]+)/i.exec(xmp)?.[1];
  let online = null;
  try { online = address ? new URL(address).hostname : null; } catch { /* not an address */ }
  return {
    online,
    source: /digitalsourcetype\/([a-z]+)/i.exec(xmp)?.[1] ?? null,
    settings: kind === 'image/png' && hasSettings(bytes),
  };
}

function xmpOf(bytes) {
  const from = find(bytes, '<x:xmpmeta');
  if (from === -1) return '';
  const to = find(bytes, '</x:xmpmeta>', from);
  return new TextDecoder().decode(bytes.subarray(from, to === -1 ? from + 200000 : to));
}

/** The text chunks Stable Diffusion's programs write their settings to. */
function hasSettings(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 8; at + 12 <= bytes.length;) {
    const size = view.getUint32(at);
    const type = latin.decode(bytes.subarray(at + 4, at + 8));
    if (type === 'tEXt' || type === 'iTXt') {
      const text = latin.decode(bytes.subarray(at + 8, Math.min(at + 8 + size, at + 200000)));
      const name = text.slice(0, text.indexOf('\0'));
      if (name === 'parameters' && /Steps: \d/.test(text)) return true;
      if ((name === 'prompt' || name === 'workflow') && /"class_type"|"nodes"/.test(text)) return true;
      if (name === 'invokeai_metadata' || name === 'sd-metadata') return true;
      if (name === 'Software' && /NovelAI/.test(text)) return true;
    }
    at += 12 + size;
  }
  return false;
}

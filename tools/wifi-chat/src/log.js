/**
 * What has been said, in the order the host heard it.
 *
 * The host's order is the only one. A guest's own words appear at once and are
 * marked as on their way until the host has given them a number, so two people
 * typing together end up reading the same conversation.
 */
export const MAX_TEXT = 8000;
export const KEEP = 500;
const ID = /^[a-f0-9]{16}$/;

export const makeId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const cleanLabel = (value) => (typeof value === 'string'
  ? value.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 40) : '');

/** An entry from another device, or null. A guest's word on who wrote it is not taken. */
export function readEntry(data) {
  if (!data || typeof data !== 'object' || !ID.test(data.id)) return null;
  const base = { id: data.id, from: cleanLabel(data.from), at: Number.isFinite(data.at) ? data.at : 0,
    n: Number.isSafeInteger(data.n) ? data.n : 0 };
  if (typeof data.text === 'string') {
    const text = data.text.slice(0, MAX_TEXT);
    return text.trim() ? { ...base, text } : null;
  }
  const { file } = data;
  if (!file || typeof file !== 'object' || typeof file.name !== 'string' || !Number.isSafeInteger(file.size) || file.size < 0) return null;
  return { ...base, file: { name: cleanLabel(file.name.slice(-160)).slice(0, 160) || 'file', size: file.size,
    type: typeof file.type === 'string' ? file.type.slice(0, 100) : '' } };
}

export function createLog() {
  const entries = new Map();
  let last = 0;
  return {
    get size() { return entries.size; },
    has: (id) => entries.has(id),
    get: (id) => entries.get(id),
    /** The host's half: gives the entry its place. */
    accept(entry, from, at = Date.now()) {
      if (entries.has(entry.id)) return null;
      const placed = { ...entry, from, at, n: ++last };
      entries.set(entry.id, placed);
      while (entries.size > KEEP) entries.delete(entries.keys().next().value);
      return placed;
    },
    put(entry) { entries.set(entry.id, entry); },
    list: () => [...entries.values()].sort((a, b) => (a.n || Infinity) - (b.n || Infinity) || a.at - b.at),
    clear() { entries.clear(); last = 0; },
  };
}

/** Splits text into plain runs and web addresses, so a link can be a link. */
export function linkRuns(text) {
  const runs = [];
  let from = 0;
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/g)) {
    const url = match[0].replace(/[.,;:!?)\]]+$/, '');
    if (match.index > from) runs.push({ text: text.slice(from, match.index) });
    let href = null;
    try { href = new URL(url).href; } catch { /* It stays text. */ }
    runs.push(href ? { text: url, href } : { text: url });
    from = match.index + url.length;
  }
  if (from < text.length) runs.push({ text: text.slice(from) });
  return runs;
}

/**
 * What is private in a session, and a copy of the session without it.
 *
 * THE WHOLE FILE, NOT THE CONVERSATION
 *
 * Both halves work on the raw lines: every string of every record, keys
 * included, whether or not the page shows it. See session.js for why.
 *
 * THE LINE IS EDITED, NOT REWRITTEN
 *
 * A line is not parsed and printed again. Its string tokens are found, and one
 * that needs a change is written back; everything between and around them is
 * copied. JSON.parse and stringify would do the job and would also turn a
 * twenty-digit id into a rounder one, so the copy would differ from the
 * original in places nobody asked for, and a diff of the two could not be used
 * to check what the tool did.
 */

import {
  findSensitive, placeholders, replaceHits, settle, valueFinder,
} from './shared/sensitive-text.js';
import { workCheckpoint } from './shared/cooperative-work.js';

/** One JSON string token. Inside valid JSON a quote starts a string and
 *  nothing else does, so a regular expression is enough to find them all. */
const STRING = /"(?:[^"\\]|\\.)*"/g;

/** Data nobody can read and so nobody can check: a picture, a signature, a
 *  sealed block of reasoning. */
const SEALED = /^(?:data:[\w/+.;=-]+,)?[A-Za-z0-9+/_=-]{512,}$/;
const SEALED_KEYS = new Set(['signature', 'encrypted_content']);
const INLINE_DATA = /data:[\w/+.-]+;base64,[A-Za-z0-9+/_=-]{256,}/g;
export const REMOVED = '[DATA_REMOVED]';

/** The words the format itself is written in. A name the visitor adds may also
 *  be one of these - "user" - and replacing it would break the file. */
const FIELD_NAME = /^[A-Za-z_$][\w$-]{0,40}$/;
const FORMAT_VALUES = new Set(['type', 'role', 'subtype', 'stop_reason', 'userType']);

/** A value short enough to be an ordinary word somewhere else is taken out only
 *  where something around it said what it was. */
const EVERYWHERE = 6;

export const idOf = (kind, value) => `${kind}\n${value}`;

function decode(token) {
  try {
    return JSON.parse(token);
  } catch {
    // A raw line break inside a string: not JSON, and still text to look at.
    return token.slice(1, -1);
  }
}

/** Each string of a line, decoded, and whether it is a key. */
function* strings(line) {
  if (!line.json) { yield { text: line.raw, from: 0, to: line.raw.length, broken: true }; return; }
  let key = '';
  for (const match of line.raw.matchAll(STRING)) {
    const from = match.index;
    const to = from + match[0].length;
    let after = to;
    while (/\s/.test(line.raw[after] ?? '')) after += 1;
    const text = decode(match[0]);
    const isKey = line.raw[after] === ':';
    yield { text, from, to, isKey, key: isKey ? '' : key };
    key = isKey ? text : '';
  }
}

/**
 * Everything the finders recognise, one row per distinct value.
 *
 * @param {{raw: string, json: boolean}[]} lines
 * @returns {Promise<{id: string, kind: string, value: string, sure: boolean,
 *   contextual: boolean, count: number, before: string, after: string}[]>}
 */
export async function findPrivate(lines, { signal } = {}) {
  const checkpoint = workCheckpoint({ signal, budgetMs: 12 });
  const rows = new Map();
  for (const line of lines) {
    for (const { text } of strings(line)) {
      for (const hit of findSensitive(text)) {
        const id = idOf(hit.kind, hit.value);
        const row = rows.get(id);
        if (row) {
          row.count += 1;
          row.sure ||= hit.sure;
          continue;
        }
        rows.set(id, {
          id,
          kind: hit.kind,
          value: hit.value,
          sure: hit.sure,
          contextual: hit.contextual,
          count: 1,
          before: text.slice(Math.max(0, hit.from - 40), hit.from),
          after: text.slice(hit.to, hit.to + 40),
        });
      }
      await checkpoint();
    }
  }
  return [...rows.values()];
}

/**
 * The replacement itself, for the page's preview and for the file alike, so
 * that what is shown is what is saved.
 *
 * @param {{id: string, kind: string, value: string, contextual: boolean}[]} chosen
 */
export function redactor(chosen) {
  const wanted = new Set(chosen.map((row) => row.id));
  const kinds = new Set(chosen.filter((row) => row.kind !== 'term').map((row) => row.kind));
  const names = placeholders();
  // Numbered in the order of the list, so that the first row is number one
  // whichever part of the file is written first.
  for (const row of chosen) names.for(row.kind, row.value);
  const elsewhere = valueFinder(chosen.filter((row) => row.kind === 'term'
    || (!row.contextual && row.value.length >= EVERYWHERE)));

  const hits = (text) => settle([
    ...(kinds.size ? findSensitive(text, { kinds }).filter((hit) => wanted.has(idOf(hit.kind, hit.value))) : []),
    ...elsewhere(text),
  ]);
  return {
    hits,
    placeholder: (hit) => names.for(hit.kind, hit.value),
    apply: (text) => replaceHits(text, hits(text), (hit) => names.for(hit.kind, hit.value)),
  };
}

/** One line of the file with the chosen values gone. */
export function redactLine(line, worker, { unseal = true } = {}) {
  let out = '';
  let at = 0;
  for (const part of strings(line)) {
    if (part.broken) return clean(part.text, worker, unseal);
    if (part.key && FORMAT_VALUES.has(part.key) && FIELD_NAME.test(part.text)) continue;
    let next;
    if (unseal && !part.isKey && (SEALED.test(part.text) || (SEALED_KEYS.has(part.key) && part.text))) {
      next = REMOVED;
    } else if (part.isKey && FIELD_NAME.test(part.text)) {
      // A key that is itself a secret is still found; a key that merely spells
      // the same as a word on the list is the format's own.
      const found = worker.hits(part.text).filter((hit) => hit.kind === 'token');
      next = replaceHits(part.text, found, worker.placeholder);
    } else {
      next = clean(part.text, worker, unseal);
    }
    if (next === part.text) continue;
    out += line.raw.slice(at, part.from) + JSON.stringify(next);
    at = part.to;
  }
  return out + line.raw.slice(at);
}

function clean(text, worker, unseal) {
  return worker.apply(unseal ? text.replace(INLINE_DATA, REMOVED) : text);
}

/** The whole file, line by line. */
export async function redactFile(lines, worker, { unseal = true, signal } = {}) {
  const checkpoint = workCheckpoint({ signal, budgetMs: 12 });
  const out = [];
  for (const line of lines) {
    out.push(redactLine(line, worker, { unseal }));
    await checkpoint();
  }
  return `${out.join('\n')}\n`;
}

/**
 * Whether anything chosen can still be found in what was written.
 *
 * Asked of the finished text, by the same search a reader with a text editor
 * would make, and not of the list of replacements: a list of what was done
 * cannot show what was missed.
 *
 * @returns {string[]} the values still there
 */
export function leftBehind(output, chosen) {
  const left = new Set();
  for (const row of chosen) {
    if (row.kind !== 'term' && (row.contextual || row.value.length < EVERYWHERE)) continue;
    if (valueFinder([row])(output).length) left.add(row.value);
  }
  const contextual = new Set(chosen.filter((row) => row.contextual).map((row) => row.id));
  if (contextual.size) {
    for (const hit of findSensitive(output, { kinds: ['user'] })) {
      if (contextual.has(idOf(hit.kind, hit.value))) left.add(hit.value);
    }
  }
  return [...left];
}

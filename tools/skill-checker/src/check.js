/** Every file of a skill, read as text and pointed at. Nothing is ever run. */

import { findSensitive } from './shared/sensitive-text.js';
import { workCheckpoint } from './shared/cooperative-work.js';
import { findHidden } from './hidden.js';
import { RULES, findHosts } from './rules.js';
import { checkSkill } from './spec.js';

export const LEVELS = ['first', 'look', 'note'];

/** More of one thing in one file than anybody would read one by one. */
const EACH = 50;
export const TEXT_LIMIT = 4 * 1024 * 1024;

const PROGRAMS = [
  [0x7f, 0x45, 0x4c, 0x46], [0x4d, 0x5a], [0xcf, 0xfa, 0xed, 0xfe], [0xce, 0xfa, 0xed, 0xfe],
  [0xca, 0xfe, 0xba, 0xbe], [0x00, 0x61, 0x73, 0x6d],
];
const PROGRAM_NAMES = /\.(?:exe|dll|so|dylib|bin|com|scr|msi|jar|class|pyc|pyd|node|wasm|app|dmg|pkg|deb|rpm|apk|lnk)$/i;
const ORDINARY_DOTS = /^\.(?:gitignore|gitattributes|editorconfig|prettierrc|eslintrc|npmignore|dockerignore|DS_Store)/;

/** @returns {string|null} null where the bytes are not text */
export function textOf(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  if (bytes.subarray(0, 8000).includes(0)) return null;
  try {
    // The mark at the front is kept: it is a character somebody put there.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return null;
  }
}

const isProgram = (bytes, path) => PROGRAM_NAMES.test(path)
  || PROGRAMS.some((mark) => mark.every((byte, at) => bytes[at] === byte));
const isMarkdown = (path) => /\.(?:md|mdx|markdown|mdc)$/i.test(path);
const lastOf = (path) => path.slice(path.lastIndexOf('/') + 1);
const folderOf = (path) => path.slice(0, Math.max(0, path.lastIndexOf('/')));

/** Lines and columns for offsets, without counting from the top each time. */
function lineFinder(text) {
  const starts = [0];
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) starts.push(at + 1);
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, from: starts[low], to: (starts[low + 1] ?? text.length + 1) - 1 };
  };
}

/** A key is named by how it begins. The page is a report somebody may share. */
const masked = (value) => `${value.slice(0, Math.min(8, Math.floor(value.length / 3)))}\u2026`;

/**
 * @typedef {{path: string, bytes: Uint8Array|null, size: number}} Given
 *   `bytes` is null for a file that was too big to be read or could not be
 * @typedef {{rule: string, level: string, path: string, line: number,
 *   excerpt: string, says: string, values: object}} Find
 *
 * @param {Given[]} files
 * @returns {Promise<{files: {path: string, size: number, text: string|null}[],
 *   finds: Find[], skills: {path: string, name: string}[], more: number}>}
 */
export async function checkFiles(files, { signal } = {}) {
  const checkpoint = workCheckpoint({ signal, budgetMs: 12 });
  const read = [];
  const finds = [];
  const skills = [];
  const hosts = new Map();
  const paths = new Set(files.map((file) => file.path));
  let more = 0;

  for (const file of files) {
    const text = file.bytes && file.bytes.length <= TEXT_LIMIT ? textOf(file.bytes) : null;
    read.push({ path: file.path, size: file.size, text });
    const whole = (rule, level) => finds.push({ rule, level, path: file.path, line: 0, excerpt: '', says: '', values: {} });
    const name = lastOf(file.path);

    if (file.bytes && isProgram(file.bytes, file.path)) whole('file.program', 'first');
    else if (text === null) whole('file.unread', 'note');
    if (/^\./.test(name) && !ORDINARY_DOTS.test(name)) whole('file.dot', 'note');
    if (/[^\p{L}\p{N}\p{P}\p{S} ]/u.test(file.path)) whole('file.name', 'first');
    if (text === null) continue;

    const placeOf = lineFinder(text);
    const counts = new Map();
    const add = (rule, level, at, length, { excerpt, says = '', values = {} } = {}) => {
      const count = (counts.get(rule) ?? 0) + 1;
      counts.set(rule, count);
      if (count > EACH) { more += 1; return; }
      const place = placeOf(at);
      const from = Math.max(place.from, at - 60);
      finds.push({
        rule,
        level,
        path: file.path,
        line: place.line,
        excerpt: excerpt ?? text.slice(from, Math.min(place.to, Math.max(at + length, from) + 100, from + 320)).trim(),
        says,
        values,
      });
    };

    for (const hit of findHidden(text)) {
      add(hit.rule, ['hidden.tags', 'hidden.selectors', 'hidden.bidi'].includes(hit.rule) ? 'first' : 'look',
        hit.at, hit.length, { says: hit.says });
    }
    await checkpoint();

    const markdown = isMarkdown(file.path);
    for (const { rule, level, pattern, md, code } of RULES) {
      if ((md && !markdown) || (code && markdown)) continue;
      const lines = new Set();
      for (const match of text.matchAll(pattern)) {
        const { line } = placeOf(match.index);
        if (lines.has(line)) continue;
        lines.add(line);
        add(rule, level, match.index, Math.min(match[0].length, 200),
          rule === 'hidden.comment' ? { excerpt: match[0].slice(0, 320) } : {});
      }
      await checkpoint();
    }

    for (const hit of findSensitive(text, { kinds: ['key', 'token', 'password'] })) {
      if (!hit.sure) continue;
      const shown = masked(hit.value);
      const place = placeOf(hit.from);
      add('secret.key', 'first', hit.from, 0, { excerpt: `${text.slice(Math.max(place.from, hit.from - 60), hit.from)}${shown}`.trim() });
    }

    for (const found of findHosts(text)) {
      const known = hosts.get(found.host);
      if (known) { known.values.files += 1; continue; }
      const before = finds.length;
      add(found.rule, found.level, found.at, found.length, { values: { host: found.host, files: 1 } });
      if (finds.length > before) hosts.set(found.host, finds[finds.length - 1]);
    }

    if (markdown) {
      for (const match of text.matchAll(/\]\(\s*<?([^)\s>#?]+)[^)\s]*\)/g)) {
        const target = match[1];
        if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(target)) continue;
        const parts = target.startsWith('/') ? [] : folderOf(file.path).split('/').filter(Boolean);
        let out = target.startsWith('/') || target.startsWith('~');
        for (const part of target.split('/')) {
          if (part === '..') { if (!parts.length) out = true; parts.pop(); } else if (part && part !== '.') parts.push(part);
        }
        let place = parts.join('/');
        try { place = decodeURIComponent(place); } catch { /* as written */ }
        if (out) add('file.outside', 'look', match.index, match[0].length);
        // One file on its own cannot say what was beside it.
        else if (files.length > 1 && !paths.has(place) && ![...paths].some((path) => path.startsWith(`${place}/`))) {
          add('file.missing', 'note', match.index, match[0].length, { values: { target } });
        }
      }
    }

    if (/^skill\.md$/i.test(name)) {
      if (name !== 'SKILL.md') whole('spec.case', 'note');
      const folder = lastOf(folderOf(file.path));
      const { name: called, finds: own } = checkSkill(text, folder);
      skills.push({ path: file.path, name: called || folder || name });
      for (const find of own) add(find.rule, find.level, find.at, find.length, { values: find.values });
    }
    await checkpoint();
  }
  if (!skills.length) finds.push({ rule: 'spec.none', level: 'look', path: '', line: 0, excerpt: '', says: '', values: {} });

  const order = (find) => LEVELS.indexOf(find.level);
  finds.sort((a, b) => order(a) - order(b));
  return { files: read, finds, skills, more };
}

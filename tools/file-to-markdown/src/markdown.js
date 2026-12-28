/**
 * Writing Markdown out of text that is not Markdown.
 *
 * Every word of a document goes through `escapeText`. A line of a contract that
 * begins "1." or "#" is not a list or a heading, `<name>` in a manual is not a
 * tag, and a file from somebody else must not be able to put a live one in.
 */

/** Characters that mean something wherever they stand in a line. */
const ANYWHERE = /[\\`*[\]<]/g;

export function escapeText(text) {
  return text
    .replace(ANYWHERE, '\\$&')
    // An underscore inside a word is only an underscore; at an edge it opens
    // emphasis.
    .replace(/(^|[^\p{L}\p{N}])_|_(?=$|[^\p{L}\p{N}])/gu, (match, before = '') => `${before}\\_`)
    .replace(/&(?=#?\w+;)/g, '\\&')
    .replace(/~~/g, '\\~~');
}

/** And the ones that only mean something at the beginning of one. */
export function escapeLine(line) {
  return line
    .replace(/^(\s*)(#{1,6}(?=\s|$)|[-+](?=\s|$)|>|={2,}\s*$|-{3,}\s*$|\|)/, '$1\\$2')
    .replace(/^(\s*\d{1,9})([.)])(?=\s|$)/, '$1\\$2');
}

/** An address inside `(…)`, or null for one that should not be a link. */
export function linkTarget(address) {
  const clean = address.trim();
  if (!/^(?:https?:|mailto:|tel:|#)/i.test(clean) || /\s/.test(clean)) return null;
  return clean.replace(/[()<>\\]/g, (each) => `%${each.charCodeAt(0).toString(16).toUpperCase()}`);
}

/**
 * Bold, italic and struck text. The marks have to touch the words, so spaces at
 * the edges of a run are moved outside them.
 */
export function emphasise(text, { bold = false, italic = false, strike = false } = {}) {
  const [, before, inside, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
  if (!inside || !(bold || italic || strike)) return text;
  const mark = `${bold ? '**' : ''}${italic ? '*' : ''}`;
  const styled = `${mark}${inside}${[...mark].reverse().join('')}`;
  return `${before}${strike ? `~~${styled}~~` : styled}${after}`;
}

/**
 * Rows of cells, already escaped. A Markdown table has to have a heading row, so
 * the first row is it.
 */
export function table(rows) {
  const width = Math.max(0, ...rows.map((row) => row.length));
  if (!rows.length || !width) return '';
  const line = (cells) => `| ${Array.from({ length: width }, (_, at) => (cells[at] ?? '')
    .replace(/\|/g, '\\|').replace(/\s*\n\s*/g, '<br>').trim()).join(' | ')} |`;
  const [head, ...rest] = rows;
  return [line(head), `|${' --- |'.repeat(width)}`, ...rest.map(line)].join('\n');
}

/** Blocks with one empty line between them, and none at either end. */
export const join = (blocks) => `${blocks.map((block) => block.replace(/\s+$/, '')).filter(Boolean).join('\n\n')}\n`;

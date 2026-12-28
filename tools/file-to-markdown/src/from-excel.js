/**
 * An Excel workbook as Markdown, one table for each sheet.
 *
 * What a cell shows is not in the file: there is a number and a format, and the
 * formula beside the answer Excel last worked out. The answer is what is taken.
 * Dates and percentages are written as such, because 46022 and 0.075 would
 * otherwise be read as amounts. Other numbers are left as they are stored.
 */

import { escapeText, join, table } from './markdown.js';
import { attribute, childOf, childrenOf, nameOf, openOffice, relations, textIn } from './office.js';

/** Cells drawn into the result. Past this no model or editor takes it anyway. */
const CELL_LIMIT = 300000;

/**
 * @param {Uint8Array} bytes
 * @returns {Promise<{markdown: string, notes: {key: string, count?: number}[]}>}
 */
export async function fromExcel(bytes) {
  const office = openOffice(bytes);
  const top = await relations(office, '');
  const main = [...top.values()].find((each) => each.type === 'officeDocument')?.path ?? 'xl/workbook.xml';
  const book = await office.xml(main);
  const sheets = childrenOf(childOf(book, 'sheets'), 'sheet');
  if (!sheets.length) throw new Error('read.damaged');
  const links = await relations(office, main);
  const part = (type) => {
    const found = [...links.values()].find((each) => each.type === type);
    return found ? office.xml(found.path) : null;
  };
  const strings = childrenOf(await part('sharedStrings'), 'si').map(richText);
  const formats = readFormats(await part('styles'));
  const from1904 = /^(?:1|true)$/.test(attribute(childOf(book, 'workbookPr'), 'date1904') ?? '');

  const blocks = [];
  const count = { sheets: 0, rows: 0, merged: 0, cut: 0 };
  let left = CELL_LIMIT;
  for (const sheet of sheets) {
    const link = links.get(attribute(sheet, 'r:id') ?? attribute(sheet, 'id'));
    // Chart sheets have no cells.
    if (!link || link.type !== 'worksheet') continue;
    if (/hidden/i.test(attribute(sheet, 'state') ?? '')) { count.sheets += 1; continue; }
    const root = await office.xml(link.path);
    const rows = readRows(root, { strings, formats, from1904, count });
    count.merged += childrenOf(childOf(root, 'mergeCells'), 'mergeCell').length;
    const width = Math.max(1, ...rows.map((row) => row.length));
    const kept = rows.slice(0, Math.max(0, Math.floor(left / width)));
    count.cut += rows.length - kept.length;
    left -= kept.length * width;
    blocks.push(`## ${escapeText(attribute(sheet, 'name') ?? '')}`, table(kept));
  }
  return {
    markdown: join(blocks),
    notes: Object.entries(count).filter(([, n]) => n).map(([key, n]) => ({ key: `excel.${key}`, count: n })),
  };
}

/** Text with looks in it is in pieces, and phonetic guides are not the text. */
function richText(node) {
  const own = childOf(node, 't');
  if (own) return textIn(own);
  return childrenOf(node, 'r').map((run) => textIn(childOf(run, 't'))).join('');
}

function readRows(root, { strings, formats, from1904, count }) {
  const rows = [];
  let line = 0;
  for (const row of childrenOf(childOf(root, 'sheetData'), 'row')) {
    const number = Number(attribute(row, 'r')) || line + 1;
    if (/^(?:1|true)$/.test(attribute(row, 'hidden') ?? '')) { count.rows += 1; line = number; continue; }
    const cells = [];
    for (const cell of childrenOf(row, 'c')) {
      const at = columnOf(attribute(cell, 'r')) ?? cells.length;
      if (at > 16383) continue;
      while (cells.length < at) cells.push('');
      cells[at] = escapeText(valueOf(cell, strings, formats, from1904));
    }
    while (cells.length && !cells.at(-1)) cells.pop();
    // One empty row says that two things are apart; four hundred say no more.
    if (rows.length && number > line + 1 && rows.at(-1).length) rows.push([]);
    if (cells.length || (rows.length && rows.at(-1).length)) rows.push(cells);
    line = number;
  }
  while (rows.length && !rows.at(-1).length) rows.pop();
  // Columns that are empty all the way down on the left are only a margin.
  const margin = Math.min(...rows.filter((row) => row.length).map((row) => row.findIndex(Boolean)));
  return margin > 0 && Number.isFinite(margin) ? rows.map((row) => row.slice(margin)) : rows;
}

function columnOf(place) {
  const letters = /^([A-Z]{1,3})\d*$/i.exec(place ?? '')?.[1];
  if (!letters) return null;
  return [...letters.toUpperCase()].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function valueOf(cell, strings, formats, from1904) {
  const type = attribute(cell, 't') ?? 'n';
  if (type === 'inlineStr') return richText(childOf(cell, 'is'));
  const raw = textIn(childOf(cell, 'v'));
  if (raw === '') return '';
  if (type === 's') return strings[Number(raw)] ?? '';
  if (type === 'b') return raw === '1' ? 'TRUE' : 'FALSE';
  if (type !== 'n') return raw;
  const number = Number(raw);
  if (!Number.isFinite(number)) return raw;
  const kind = formats[Number(attribute(cell, 's') ?? 0)];
  if (kind === 'percent') return `${tidy(number * 100)}%`;
  if (kind) return dateText(number, kind, from1904) ?? tidy(number);
  return tidy(number);
}

/** 0.1 + 0.2 is stored as 0.30000000000000004, and Excel shows fifteen digits. */
const tidy = (number) => String(Number(number.toPrecision(15)));

/** Formats Excel knows by number and does not write down. */
const BUILT_IN = { 9: 'percent', 10: 'percent', 14: 'date', 15: 'date', 16: 'date', 17: 'date', 18: 'time', 19: 'time', 20: 'time', 21: 'time', 22: 'both', 45: 'time', 46: 'hours', 47: 'time' };
for (let id = 27; id <= 36; id += 1) BUILT_IN[id] = 'date';
for (let id = 50; id <= 58; id += 1) BUILT_IN[id] = 'date';

function readFormats(root) {
  const written = new Map(childrenOf(childOf(root, 'numFmts'), 'numFmt').map((each) => [attribute(each, 'numFmtId'), kindOf(attribute(each, 'formatCode') ?? '')]));
  return childrenOf(childOf(root, 'cellXfs'), 'xf').map((each) => {
    const id = attribute(each, 'numFmtId');
    return written.has(id) ? written.get(id) : BUILT_IN[id] ?? null;
  });
}

/** What a format code is for, once its colours and quoted words are out. */
export function kindOf(code) {
  const first = code.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '');
  if (/\[h+\]/i.test(first)) return 'hours';
  const bare = first.replace(/\[[^\]]*\]/g, '');
  if (bare.includes('%')) return 'percent';
  if (/general/i.test(bare)) return null;
  const day = /[yd]/i.test(bare) || /m{3,}/i.test(bare);
  const time = /[hs]/i.test(bare);
  return day && time ? 'both' : day ? 'date' : time ? 'time' : null;
}

/** Days since the end of 1899, in ISO form, which nobody can read two ways. */
export function dateText(serial, kind, from1904 = false) {
  if (kind === 'hours') {
    const seconds = Math.round(serial * 86400);
    const two = (n) => String(n).padStart(2, '0');
    return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  }
  if (serial < 0 || serial > 2958466) return null;
  // Excel believes 1900 was a leap year, so its first two months are a day out.
  const days = from1904 ? serial + 1462 : serial < 60 && serial >= 1 ? serial + 1 : serial;
  const iso = new Date(Math.round((days - 25569) * 86400) * 1000).toISOString();
  const time = iso.slice(11, 19).replace(/:00$/, '');
  if (kind === 'time' || serial < 1) return time;
  return kind === 'both' ? `${iso.slice(0, 10)} ${time}` : iso.slice(0, 10);
}

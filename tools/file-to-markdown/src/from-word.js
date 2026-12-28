/**
 * A Word document as Markdown.
 *
 * The body is read in order. What a document says is kept; how it looks is not,
 * except where the look is the meaning: headings, lists, tables, links, bold,
 * italic and struck text.
 *
 * Three things Word does not show, or shows as gone, are left out and counted:
 * text in tracked deletions, hidden text and comments. Somebody turning a
 * file into Markdown is about to give it to someone, or to a model, and it
 * should say what the page says.
 */

import { emphasise, escapeLine, escapeText, join, linkTarget, table } from './markdown.js';
import { attribute, childOf, childrenOf, nameOf, openOffice, relations, textIn } from './office.js';

/** A setting such as `<w:b/>`: there means on, unless its value says off. */
const on = (props, name) => {
  const found = childOf(props, name);
  return found ? !/^(?:0|false|off|none)$/i.test(attribute(found, 'val') ?? 'true') : undefined;
};

/**
 * @param {Uint8Array} bytes
 * @returns {Promise<{markdown: string, notes: {key: string, count?: number}[]}>}
 */
export async function fromWord(bytes) {
  const office = openOffice(bytes);
  const top = await relations(office, '');
  const main = [...top.values()].find((each) => each.type === 'officeDocument')?.path ?? 'word/document.xml';
  const root = await office.xml(main);
  const body = childOf(root, 'body');
  if (!body) throw new Error('read.damaged');
  const links = await relations(office, main);
  const part = async (type) => {
    const found = [...links.values()].find((each) => each.type === type && each.path);
    return found ? office.xml(found.path) : null;
  };
  const context = {
    links,
    styles: readStyles(await part('styles')),
    lists: readLists(await part('numbering')),
    counters: new Map(),
    notes: [],
    count: { pictures: 0, deleted: 0, hidden: 0, comments: 0, equations: 0 },
  };
  const blocks = readBlocks(body, context);

  // Notes at the end, in the order they are first pointed at.
  const texts = { footnote: await part('footnotes'), endnote: await part('endnotes') };
  for (let at = 0; at < context.notes.length; at += 1) {
    const { kind, id } = context.notes[at];
    const note = childrenOf(texts[kind], kind).find((each) => attribute(each, 'id') === id);
    if (note) blocks.push(`[^${at + 1}]: ${tightLists(readBlocks(note, context)).join('\n\n').trim().replace(/\n/g, '\n    ')}`);
  }

  const { count } = context;
  return {
    markdown: join(tightLists(blocks)),
    notes: Object.entries(count).filter(([, n]) => n).map(([key, n]) => ({ key: `word.${key}`, count: n })),
  };
}

/** What each style means, with what it takes from the style it is based on. */
function readStyles(root) {
  const raw = new Map(childrenOf(root, 'style').map((style) => [attribute(style, 'styleId'), style]));
  const known = new Map();
  const resolve = (id, depth = 0) => {
    if (known.has(id)) return known.get(id);
    const style = raw.get(id);
    if (!style || depth > 20) return {};
    const own = {};
    const paragraph = childOf(style, 'pPr');
    const outline = attribute(childOf(paragraph, 'outlineLvl'), 'val');
    const name = (attribute(childOf(style, 'name'), 'val') ?? '').toLowerCase();
    const heading = /^heading ([1-9])$/.exec(name)?.[1];
    if (heading) own.heading = Number(heading);
    else if (name === 'title') own.heading = 1;
    else if (outline !== undefined && Number(outline) < 9) own.heading = Number(outline) + 1;
    if (/^(?:intense )?quote$/.test(name)) own.quote = true;
    if (/\b(?:code|preformatted|source)\b/.test(name)) own.code = true;
    const list = listOf(paragraph);
    if (list) own.list = list;
    const run = childOf(style, 'rPr');
    for (const [key, tag] of [['bold', 'b'], ['italic', 'i'], ['strike', 'strike'], ['hidden', 'vanish']]) {
      const value = on(run, tag);
      if (value !== undefined) own[key] = value;
    }
    const based = attribute(childOf(style, 'basedOn'), 'val');
    const whole = { ...(based && based !== id ? resolve(based, depth + 1) : {}), ...own };
    known.set(id, whole);
    return whole;
  };
  for (const id of raw.keys()) resolve(id);
  return known;
}

function listOf(paragraph) {
  const props = childOf(paragraph, 'numPr');
  if (!props) return null;
  return { id: attribute(childOf(props, 'numId'), 'val'), level: Number(attribute(childOf(props, 'ilvl'), 'val') ?? 0) };
}

/** Which lists count and which only have bullets, for each of their levels. */
function readLists(root) {
  const shapes = new Map(childrenOf(root, 'abstractNum').map((each) => [attribute(each, 'abstractNumId'),
    new Map(childrenOf(each, 'lvl').map((level) => [Number(attribute(level, 'ilvl')), {
      format: attribute(childOf(level, 'numFmt'), 'val') ?? 'decimal',
      start: Number(attribute(childOf(level, 'start'), 'val') ?? 1),
    }]))]));
  return new Map(childrenOf(root, 'num').map((each) => [attribute(each, 'numId'),
    shapes.get(attribute(childOf(each, 'abstractNumId'), 'val')) ?? new Map()]));
}

/** Containers that only wrap, and change nothing about what is in them. */
const THROUGH = new Set(['sdt', 'sdtContent', 'smartTag', 'customXml', 'ins', 'moveTo']);

function readBlocks(parent, context) {
  const blocks = [];
  for (const node of childrenOf(parent)) {
    const name = nameOf(node);
    if (name === 'p') blocks.push(...readParagraph(node, context));
    else if (name === 'tbl') blocks.push(readTable(node, context));
    else if (THROUGH.has(name)) blocks.push(...readBlocks(node, context));
    else if (name === 'AlternateContent') blocks.push(...readBlocks(childOf(node, 'Choice') ?? childOf(node, 'Fallback'), context));
  }
  return blocks;
}

function readParagraph(node, context) {
  const props = childOf(node, 'pPr');
  const style = context.styles.get(attribute(childOf(props, 'pStyle'), 'val')) ?? {};
  const outline = attribute(childOf(props, 'outlineLvl'), 'val');
  const heading = outline !== undefined ? (Number(outline) < 9 ? Number(outline) + 1 : undefined) : style.heading;
  const boxes = [];
  const pieces = readRuns(node, context, { ...style, bold: heading ? false : style.bold }, boxes);

  if (style.code) {
    const text = pieces.map((piece) => piece.plain ?? '').join('');
    return [codeBlock(text), ...boxes];
  }
  const text = renderPieces(pieces, { bold: heading !== undefined }).trim();
  if (!text) return boxes;
  if (heading) return [`${'#'.repeat(Math.min(6, heading))} ${text.replace(/\s*\\?\n\s*/g, ' ')}`, ...boxes];

  const list = listOf(props) ?? style.list;
  // numId 0 is how a paragraph says it has left the list its style is in.
  if (list && list.id !== '0') return [listItem(text, list, context), ...boxes];
  const lines = text.split('\n').map(escapeLine).join('\n');
  return [style.quote ? lines.replace(/^/gm, '> ') : lines, ...boxes];
}

const codeBlock = (text) => {
  const fence = '`'.repeat(Math.max(3, ...Array.from(text.matchAll(/`+/g), (run) => run[0].length + 1)));
  return `${fence}\n${text}\n${fence}`;
};

function listItem(text, { id, level }, context) {
  const shape = context.lists.get(id)?.get(level) ?? { format: 'bullet', start: 1 };
  const counts = context.counters.get(id) ?? [];
  counts[level] = (counts[level] ?? shape.start - 1) + 1;
  counts.length = level + 1;
  context.counters.set(id, counts);
  const mark = shape.format === 'bullet' || shape.format === 'none' ? '-' : `${counts[level]}.`;
  const indent = '    '.repeat(Math.max(0, level));
  return `${ITEM}${indent}${mark} ${text.split('\n').map(escapeLine).join(`\n${indent}    `)}`;
}

/** In front of a list item until the blocks are put together. */
const ITEM = '\u0001';

/** Blocks as text. Items of one list stand on lines that follow each other. */
function tightLists(blocks) {
  const out = [];
  let item = false;
  for (const block of blocks.filter(Boolean)) {
    const next = block.startsWith(ITEM);
    const text = next ? block.slice(1) : block;
    if (item && next) out[out.length - 1] += `\n${text}`;
    else out.push(text);
    item = next;
  }
  return out;
}

/* -------------------------------------------------------------------- runs */

/**
 * The runs of a paragraph as `{text, plain, bold, italic, strike, link}`, with
 * `text` already escaped. Word cuts a sentence into runs at every edit, so runs
 * that look the same are put back together before any mark is written.
 */
function readRuns(parent, context, look, boxes, link = null) {
  const pieces = [];
  const field = [];
  for (const node of childrenOf(parent)) {
    const name = nameOf(node);
    if (name === 'r') pieces.push(...readRun(node, context, look, boxes, field.at(-1)?.link ?? link, field));
    else if (name === 'hyperlink') {
      const id = attribute(node, 'r:id');
      const anchor = attribute(node, 'w:anchor');
      const target = context.links.get(id)?.target;
      const to = target ? linkTarget(target + (anchor ? `#${anchor}` : '')) : null;
      pieces.push(...readRuns(node, context, look, boxes, to ?? link));
    } else if (name === 'del' || name === 'moveFrom') context.count.deleted += 1;
    else if (name === 'commentReference') context.count.comments += 1;
    else if (name === 'fldSimple') pieces.push(...readRuns(node, context, look, boxes, fieldLink(attribute(node, 'instr') ?? '') ?? link));
    else if (name === 'oMath' || name === 'oMathPara') {
      context.count.equations += 1;
      const text = mathText(node);
      if (text) pieces.push({ text: escapeText(text), plain: text, link });
    } else if (THROUGH.has(name)) pieces.push(...readRuns(node, context, look, boxes, link));
  }
  return pieces;
}

const fieldLink = (code) => {
  const found = /^\s*HYPERLINK\s+"([^"]+)"/i.exec(code);
  return found ? linkTarget(found[1]) : null;
};

const mathText = (node) => (nameOf(node) === 't' ? textIn(node) : childrenOf(node).map(mathText).join(''));

function readRun(node, context, look, boxes, link, field) {
  const props = childOf(node, 'rPr');
  const style = context.styles.get(attribute(childOf(props, 'rStyle'), 'val')) ?? {};
  const now = { bold: look.bold, italic: look.italic, strike: look.strike, hidden: look.hidden };
  for (const [key, tag] of [['bold', 'b'], ['italic', 'i'], ['strike', 'strike'], ['hidden', 'vanish']]) {
    now[key] = on(props, tag) ?? style[key] ?? now[key] ?? false;
  }
  if (on(props, 'dstrike')) now.strike = true;

  let plain = '';
  let text = '';
  const add = (raw, written = escapeText(raw)) => { plain += raw; text += written; };
  for (const child of childrenOf(node)) {
    const name = nameOf(child);
    if (name === 'fldChar') {
      const type = attribute(child, 'fldCharType');
      if (type === 'begin') field.push({ code: '', link: null, shown: false });
      else if (type === 'separate' && field.length) { field.at(-1).shown = true; field.at(-1).link = fieldLink(field.at(-1).code); } else if (type === 'end') field.pop();
    } else if (name === 'instrText' && field.length) field.at(-1).code += textIn(child);
    else if (field.length && !field.at(-1).shown) continue;
    else if (name === 't') add(textIn(child));
    else if (name === 'tab' || name === 'ptab') add('\t', ' ');
    else if (name === 'noBreakHyphen') add('-');
    else if (name === 'br' || name === 'cr') {
      if (!/^(?:page|column)$/.test(attribute(child, 'type') ?? '')) add('\n');
    } else if (name === 'footnoteReference' || name === 'endnoteReference') {
      const kind = name.replace('Reference', '');
      const id = attribute(child, 'id');
      let at = context.notes.findIndex((each) => each.kind === kind && each.id === id);
      if (at < 0) at = context.notes.push({ kind, id }) - 1;
      add('', `[^${at + 1}]`);
    } else if (name === 'commentReference') context.count.comments += 1;
    else if (name === 'drawing' || name === 'pict' || name === 'object') picture(child, context, add, boxes);
    else if (name === 'AlternateContent') {
      const choice = childOf(child, 'Choice') ?? childOf(child, 'Fallback');
      for (const drawn of childrenOf(choice)) picture(drawn, context, add, boxes);
    }
  }
  if (now.hidden) { if (plain.trim()) context.count.hidden += 1; return []; }
  return text ? [{ text, plain, bold: now.bold, italic: now.italic, strike: now.strike, link }] : [];
}

/** A text box is words and is kept; a picture leaves the words said about it. */
function picture(node, context, add, boxes) {
  const box = [...find(node, 'txbxContent')][0];
  if (box) { boxes.push(...readBlocks(box, context)); return; }
  context.count.pictures += 1;
  const about = [...find(node, 'docPr')][0];
  const said = (attribute(about, 'descr') || '').replace(/\s+/g, ' ').trim();
  if (said) add('', `[${escapeText(said)}]`);
}

function* find(node, name) {
  if (nameOf(node) === name) { yield node; return; }
  for (const child of childrenOf(node)) yield* find(child, name);
}

function renderPieces(pieces, { bold: ignoreBold = false } = {}) {
  const joined = [];
  for (const piece of pieces) {
    const last = joined.at(-1);
    const same = last && ['bold', 'italic', 'strike', 'link'].every((key) => (last[key] || false) === (piece[key] || false));
    // A space has no look, and one plain space between two bold words would
    // otherwise split them.
    if (same || (last && !piece.text.trim() && !piece.link)) last.text += piece.text;
    else joined.push({ ...piece });
  }
  return joined.map((piece) => {
    const styled = piece.text.split('\n').map((line) => emphasise(line, { ...piece, bold: piece.bold && !ignoreBold })).join('\\\n');
    return piece.link && styled.trim() ? `[${styled.replace(/\\\n/g, ' ')}](${piece.link})` : styled;
  }).join('');
}

/* ------------------------------------------------------------------- tables */

function readTable(node, context) {
  const rows = [];
  for (const row of rowsOf(node)) {
    const cells = [];
    for (const cell of cellsOf(row)) {
      const props = childOf(cell, 'tcPr');
      const merge = childOf(props, 'vMerge');
      // The lower part of a cell merged downwards is an empty cell in the file.
      const below = merge && attribute(merge, 'val') !== 'restart';
      cells.push(below ? '' : tightLists(readBlocks(cell, context)).join('\n').replace(/\\\n/g, '\n'));
      const span = Number(attribute(childOf(props, 'gridSpan'), 'val') ?? 1);
      for (let extra = 1; extra < Math.min(span, 64); extra += 1) cells.push('');
    }
    rows.push(cells);
  }
  // One cell is a box around some text and not a table.
  if (rows.length === 1 && rows[0].length === 1) return rows[0][0].replace(/\n/g, '\n\n');
  return table(rows);
}

const through = (node, name) => childrenOf(node).flatMap((child) => (nameOf(child) === name ? [child] : THROUGH.has(nameOf(child)) ? through(child, name) : []));
const rowsOf = (node) => through(node, 'tr').filter((row) => !childOf(row, 'trPr', 'del'));
const cellsOf = (node) => through(node, 'tc');

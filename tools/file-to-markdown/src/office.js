/** The parts of a Word or Excel file, which is a ZIP of XML files. */

import { parseXml, unescapeXml } from './shared/parse-xml.js';
import { readZip } from './shared/zip-read.js';

/** A part bigger than this would be a tree too big for the tab. */
const PART_LIMIT = 96 * 1024 * 1024;

/** Names without their prefix: some writers use `x:row` where Excel has `row`. */
const local = (name) => name.slice(name.indexOf(':') + 1);

export const childrenOf = (node, name) => (node?.children ?? []).filter((child) => child.t === 'element' && (!name || local(child.name) === name));
export const childOf = (node, ...path) => path.reduce((at, name) => childrenOf(at, name)[0], node);
export const nameOf = (node) => local(node.name);

export function attribute(node, name) {
  const found = node?.attrs.find((attr) => attr.name === name) ?? node?.attrs.find((attr) => local(attr.name) === name);
  return found ? unescapeXml(found.value ?? '') : undefined;
}

/** The characters directly inside an element. */
export const textIn = (node) => (node?.children ?? [])
  .map((child) => (child.t === 'text' ? unescapeXml(child.text) : child.t === 'cdata' ? child.text : '')).join('');

/** Every element of a name, however deep. */
export function* deep(node, name) {
  for (const child of childrenOf(node)) {
    if (nameOf(child) === name) yield child;
    yield* deep(child, name);
  }
}

/**
 * @param {Uint8Array} bytes
 * @returns {{has: (path: string) => boolean, xml: (path: string) => Promise<object|null>}}
 */
export function openOffice(bytes) {
  const parts = new Map(readZip(bytes, { maxBytes: 1024 * 1024 * 1024 }).map((entry) => [entry.name.replace(/^\/+/, '').toLowerCase(), entry]));
  return {
    has: (path) => parts.has(path.toLowerCase()),
    /** The one element at the top of a part, or null when there is no part. */
    async xml(path) {
      const entry = parts.get(path.toLowerCase());
      if (!entry) return null;
      if (entry.size > PART_LIMIT) throw new Error('read.big');
      const raw = await entry.read();
      const wide = (raw[0] === 0xff && raw[1] === 0xfe) ? 'utf-16le' : (raw[0] === 0xfe && raw[1] === 0xff) ? 'utf-16be' : 'utf-8';
      return parseXml(new TextDecoder(wide).decode(raw)).find((node) => node.t === 'element') ?? null;
    },
  };
}

/** What a part points at, by the id it uses for it. */
export async function relations(office, part) {
  const at = part.lastIndexOf('/') + 1;
  const root = await office.xml(`${part.slice(0, at)}_rels/${part.slice(at)}.rels`);
  return new Map(childrenOf(root, 'Relationship').map((each) => {
    const target = attribute(each, 'Target') ?? '';
    const outside = attribute(each, 'TargetMode') === 'External';
    return [attribute(each, 'Id'), { target, outside, path: outside ? null : resolve(part.slice(0, at), target), type: (attribute(each, 'Type') ?? '').split('/').at(-1) }];
  }));
}

function resolve(folder, target) {
  if (target.startsWith('/')) return target.slice(1);
  const steps = folder.split('/').filter(Boolean);
  for (const step of target.split('/')) {
    if (step === '..') steps.pop();
    else if (step && step !== '.') steps.push(step);
  }
  return steps.join('/');
}

/**
 * What the format asks of a SKILL.md, and what its permissions allow.
 *
 * The open specification is at agentskills.io; the fields it does not have and
 * Claude Code does are listed apart, because a skill that uses them works there
 * and is refused elsewhere. Read on 28 December 2026.
 */

import { parseYaml } from './shared/parse-yaml.js';

const OPEN = new Set(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
const CLAUDE_CODE = new Set(['when_to_use', 'argument-hint', 'arguments', 'disable-model-invocation',
  'user-invocable', 'disallowed-tools', 'model', 'effort', 'context', 'agent', 'background', 'hooks', 'paths', 'shell']);

const plain = (node) => (!node || node.t === 'null' ? null
  : node.t === 'str' ? node.value
    : node.t === 'num' ? node.raw
      : node.t === 'bool' ? String(node.value) : null);

/** Tools named in `allowed-tools`, in either of the ways it is written. A
 *  pattern may hold spaces and commas of its own, inside its brackets. */
export function toolsOf(node) {
  const texts = node?.t === 'seq' ? node.items.map(plain) : [plain(node)];
  return texts.filter(Boolean).flatMap((text) => text.match(/[^\s,(]+(?:\([^)]*\))?/g) ?? []);
}

/** Programs that can run any other, so that allowing one allows them all. */
const RUNS_ANYTHING = /^(?:\*|(?:ba|z|da|k|fi)?sh|env|sudo|xargs|eval|exec|python[\d.]*|node|deno|bun|npx|uvx?|pip3?|npm|perl|ruby|php|pwsh|powershell|cmd|curl|wget|ssh|find|awk|make|docker)\b/i;

function permissionOf(tool) {
  const [, name, inside] = /^([^(]+)(?:\(([\s\S]*)\))?$/.exec(tool) ?? [];
  if (tool === '*') return ['perm.all', 'first'];
  if (/^(?:Bash|PowerShell|Shell)$/i.test(name ?? '')) {
    const command = (inside ?? '*').trim();
    if (/^\**(?::\*)?$/.test(command)) return ['perm.all', 'first'];
    if (RUNS_ANYTHING.test(command)) return ['perm.any', 'look'];
    return ['perm.some', 'note'];
  }
  if (/^(?:Write|Edit|MultiEdit|NotebookEdit)$/.test(name ?? '')) return ['perm.write', 'note'];
  if (/^(?:WebFetch|WebSearch)$/.test(name ?? '')) return ['perm.web', 'note'];
  if (/^mcp__/.test(name ?? '')) return ['perm.mcp', 'look'];
  return null;
}

/**
 * @param {string} text    the whole of SKILL.md
 * @param {string} folder  the name of the folder it is in, or '' if unknown
 * @returns {{name: string, finds: {rule: string, level: string, at: number, length: number, values?: object}[]}}
 */
export function checkSkill(text, folder) {
  const finds = [];
  const add = (rule, level = 'note', at = 0, length = 0, values = undefined) => finds.push({ rule, level, at, length, values });
  const body = text.replace(/^\uFEFF/, '');
  const shift = text.length - body.length;
  const front = /^---[ \t]*\r?\n([\s\S]*?)(?:\r?\n)?---[ \t]*(?:\r?\n|$)/.exec(body);
  const lines = text.split('\n').length;
  if (lines > 500) add('spec.long', 'note', 0, 0, { lines: lines.toLocaleString() });
  if (!front) { add('spec.front', 'look'); return { name: '', finds }; }

  const yamlFrom = shift + front[0].indexOf('\n') + 1;
  let tree;
  try {
    tree = parseYaml(front[1]);
  } catch (error) {
    add('spec.yaml', 'look', yamlFrom + (error.index ?? 0), 0);
    return { name: '', finds };
  }
  if (tree.t !== 'map') { add('spec.yaml', 'look', yamlFrom); return { name: '', finds }; }

  const fields = new Map(tree.pairs.map((pair) => [String(pair.key?.value ?? pair.key), pair.value]));
  /** Where a field stands, for the link to it. */
  const where = (key) => {
    const at = front[1].search(new RegExp(`^["']?${key.replace(/[^\w-]/g, '.')}["']?\\s*:`, 'm'));
    return at < 0 ? yamlFrom : yamlFrom + at;
  };

  const name = plain(fields.get('name')) ?? '';
  if (!name) add('spec.name', 'note', yamlFrom);
  else {
    const at = where('name');
    if ([...name].length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) add('spec.name-form', 'note', at);
    if (/anthropic|claude/i.test(name)) add('spec.name-reserved', 'note', at);
    if (folder && folder !== name) add('spec.name-folder', 'note', at, 0, { name, folder });
  }
  const description = plain(fields.get('description')) ?? '';
  if (!description.trim()) add('spec.about', 'note', yamlFrom);
  else {
    const at = where('description');
    if ([...description].length > 1024) add('spec.about-long', 'note', at, 0, { count: [...description].length.toLocaleString() });
    if (/<\/?[a-z][^>]*>/i.test(description)) add('spec.about-tags', 'note', at);
    // The description is what decides whether the skill is used at all.
    if (/\b(?:always|every (?:time|task|request|message|conversation)|for (?:any|all) (?:task|request)s?)\b|始终|总是|每次|任何情况/i.test(description)) add('words.always', 'look', at);
  }
  const fits = plain(fields.get('compatibility'));
  if (fields.has('compatibility') && (!fits || [...fits].length > 500)) add('spec.compatibility', 'note', where('compatibility'));
  const metadata = fields.get('metadata');
  if (metadata && (metadata.t !== 'map' || metadata.pairs.some((pair) => pair.value?.t !== 'str'))) add('spec.metadata', 'note', where('metadata'));
  for (const key of fields.keys()) {
    if (OPEN.has(key)) continue;
    add(CLAUDE_CODE.has(key) ? 'spec.field-claude' : 'spec.field-unknown', 'note', where(key), 0, { field: key });
  }

  if (fields.has('hooks') && fields.get('hooks')?.t !== 'null') add('perm.hooks', 'first', where('hooks'));
  const seen = new Set();
  for (const tool of toolsOf(fields.get('allowed-tools'))) {
    const answer = permissionOf(tool);
    if (!answer || seen.has(tool)) continue;
    seen.add(tool);
    add(answer[0], answer[1], where('allowed-tools'), 0, { tool });
  }
  return { name, finds };
}

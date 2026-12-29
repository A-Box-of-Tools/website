/**
 * Reading an agent's session file as a conversation.
 *
 * A session file is JSON Lines: one record per line, appended as the agent
 * works. Two programs write the ones people have. Claude Code's records are
 * the messages themselves with bookkeeping around them; Codex wraps each item
 * in an envelope with a timestamp, and writes much of the conversation twice,
 * once as what the model was sent and once as what the terminal showed. Neither
 * format is documented as a promise, so nothing here depends on a field that a
 * reader could do without: an unknown record is counted and kept, not refused.
 *
 * WHY THE RAW LINE IS KEPT
 *
 * The conversation is a small part of the file. The same record holds the
 * working folder, the branch, and often a second copy of a tool's whole output
 * under another key. Taking a password out of the messages and leaving it in
 * `toolUseResult` would be the exact mistake this tool exists to prevent, so
 * redaction works on every string of every line (see redact.js) and this module
 * is only for looking.
 *
 * Nothing here makes HTML. Every message is a string, and main.js puts it on
 * the page as text.
 */

import { said } from './shared/errors.js';
import { workCheckpoint } from './shared/cooperative-work.js';

/**
 * @typedef {object} Entry
 * @property {'user'|'assistant'|'tool'|'system'} role
 * @property {'text'|'thinking'|'call'|'result'|'picture'} kind
 * @property {string} text
 * @property {string} [label]  the tool's own name, for a call or a result
 * @property {string} [time]   the record's timestamp, as written
 */

const parsed = (line) => {
  try {
    return { value: JSON.parse(line) };
  } catch {
    return null;
  }
};

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const pretty = (value) => (typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? '');

/** Text that an agent's own program put in a user's turn rather than the user. */
const INJECTED = /^\s*<(?:environment_context|user_instructions|system-reminder|local-command-|command-name|permissions|collaboration_mode|INSTRUCTIONS)/;

/**
 * @param {string} text  the whole file
 * @param {{signal?: AbortSignal}} [options]
 * @returns {Promise<{format: string, lines: {raw: string, json: boolean}[],
 *   entries: Entry[], other: number, broken: number}>}
 */
export async function readSession(text, { signal } = {}) {
  const checkpoint = workCheckpoint({ signal, budgetMs: 12 });
  const rows = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let lines = [];
  let records = [];
  for (const raw of rows) {
    if (raw.trim() === '') continue;
    const hit = parsed(raw);
    lines.push({ raw, json: hit !== null });
    records.push(hit?.value);
    await checkpoint();
  }

  // One JSON document rather than one per line: an API request saved to a
  // file, or a session somebody has already run through a formatter.
  if (!lines.some((line, at) => line.json && isObject(records[at]))) {
    const whole = parsed(text);
    if (!whole || typeof whole.value !== 'object' || whole.value === null) throw said('read.not-session');
    lines = [{ raw: text, json: true }];
    records = Array.isArray(whole.value) ? whole.value : [whole.value];
  }

  const format = whichFormat(records);
  const entries = [];
  const names = new Map();
  let other = 0;
  const spoken = format === 'codex' && records.some(isCodexItem);
  for (const record of records) {
    const before = entries.length;
    if (isObject(record)) {
      if (format === 'codex') readCodex(record, entries, names, spoken);
      else readClaude(record, entries, names);
    }
    if (entries.length === before) other += 1;
    await checkpoint();
  }
  if (!entries.length) throw said('read.no-messages');
  return { format, lines, entries, other, broken: lines.filter((line) => !line.json).length };
}

function whichFormat(records) {
  for (const record of records) {
    if (!isObject(record)) continue;
    if (isObject(record.payload) && typeof record.type === 'string') return 'codex';
    if (/^(?:function_call|function_call_output|reasoning)$/.test(record.type)) return 'codex';
    if (record.type === 'message' && record.role) return 'codex';
    if (record.sessionId || record.uuid || record.parentUuid !== undefined) return 'claude';
  }
  return 'messages';
}

/* ------------------------------------------------------------- Claude Code */

function readClaude(record, entries, names) {
  // A whole request saved as one document keeps its turns in `messages`.
  if (Array.isArray(record.messages)) {
    if (record.system) blocks(record.system, 'system', undefined, entries, names);
    for (const message of record.messages) {
      if (isObject(message)) blocks(message.content, roleOf(message.role), undefined, entries, names);
    }
    return;
  }

  const time = typeof record.timestamp === 'string' ? record.timestamp : undefined;
  if (record.type === 'summary' && typeof record.summary === 'string') {
    entries.push({ role: 'system', kind: 'text', text: record.summary, time });
    return;
  }
  const message = isObject(record.message) ? record.message : record;
  const role = record.isMeta ? 'system' : roleOf(message.role ?? record.type);
  if (role) blocks(message.content, role, time, entries, names);
}

const roleOf = (role) => ({
  user: 'user', human: 'user', assistant: 'assistant', system: 'system', developer: 'system', tool: 'tool',
}[role]);

function blocks(content, role, time, entries, names) {
  if (!role) return;
  const add = (entry) => {
    if (entry.kind === 'picture' || entry.text.trim() !== '') entries.push({ time, ...entry });
  };
  if (typeof content === 'string') {
    add({ role: role === 'user' && INJECTED.test(content) ? 'system' : role, kind: 'text', text: content });
    return;
  }
  for (const block of Array.isArray(content) ? content : []) {
    if (typeof block === 'string') { add({ role, kind: 'text', text: block }); continue; }
    if (!isObject(block)) continue;
    switch (block.type) {
      case 'text':
      case 'input_text':
      case 'output_text':
        add({
          role: role === 'user' && INJECTED.test(block.text) ? 'system' : role,
          kind: 'text',
          text: String(block.text ?? ''),
        });
        break;
      case 'thinking':
        add({ role, kind: 'thinking', text: String(block.thinking ?? '') });
        break;
      case 'tool_use':
      case 'server_tool_use':
        names.set(block.id, block.name);
        add({ role: 'assistant', kind: 'call', label: String(block.name ?? ''), text: callText(block.input) });
        break;
      case 'tool_result':
        result(block.content, names.get(block.tool_use_id), time, entries);
        break;
      case 'image':
      case 'input_image':
      case 'image_url':
        add({ role, kind: 'picture', text: '' });
        break;
      default:
        break;
    }
  }
}

function result(content, label, time, entries) {
  const add = (kind, text) => {
    if (kind === 'picture' || text.trim() !== '') entries.push({ role: 'tool', kind, label, text, time });
  };
  if (!Array.isArray(content)) {
    if (content !== undefined && content !== null) add('result', pretty(content));
    return;
  }
  for (const part of content) {
    if (part?.type === 'image' || part?.type === 'input_image') add('picture', '');
    else add('result', pretty(part?.text ?? part));
  }
}

/** A call with one plain argument reads better as that argument: a command is
 *  a command, not an object with a command in it. */
function callText(input) {
  if (!isObject(input)) return pretty(input ?? '');
  const keys = Object.keys(input);
  if (typeof input.command === 'string' && keys.every((key) => key === 'command' || typeof input[key] !== 'object')) {
    const rest = keys.filter((key) => key !== 'command' && key !== 'description');
    return [input.command, ...rest.map((key) => `${key}: ${input[key]}`)].join('\n');
  }
  if (keys.length === 1 && typeof input[keys[0]] === 'string') return input[keys[0]];
  return pretty(input);
}

/* ------------------------------------------------------------------- Codex */

const isCodexItem = (record) => isObject(record)
  && (record.type === 'response_item' || record.type === 'message' || record.type === 'function_call');

function readCodex(record, entries, names, spoken) {
  const time = typeof record.timestamp === 'string' ? record.timestamp : undefined;
  const item = isObject(record.payload) ? record.payload : record;
  if (record.type === 'compacted' && typeof item.message === 'string') {
    entries.push({ role: 'system', kind: 'text', text: item.message, time });
    return;
  }
  if (record.type === 'event_msg') {
    // The terminal's copy of the conversation, wanted only where the model's
    // copy is missing.
    if (spoken || typeof item.message !== 'string') return;
    if (item.type === 'user_message') entries.push({ role: 'user', kind: 'text', text: item.message, time });
    if (item.type === 'agent_message') entries.push({ role: 'assistant', kind: 'text', text: item.message, time });
    return;
  }

  switch (item.type) {
    case 'message':
      blocks(item.content, roleOf(item.role), time, entries, names);
      break;
    case 'reasoning': {
      const text = [...(item.summary ?? []), ...(item.content ?? [])]
        .map((part) => part?.text ?? '').filter(Boolean).join('\n\n');
      if (text) entries.push({ role: 'assistant', kind: 'thinking', text, time });
      break;
    }
    case 'function_call':
    case 'custom_tool_call':
    case 'local_shell_call': {
      const given = item.arguments ?? item.input ?? item.action;
      const inner = typeof given === 'string' ? parsed(given)?.value ?? given : given;
      const label = String(item.name ?? 'shell');
      names.set(item.call_id, label);
      const command = isObject(inner) && Array.isArray(inner.command)
        ? { ...inner, command: inner.command.join(' ') } : inner;
      entries.push({ role: 'assistant', kind: 'call', label, text: callText(command), time });
      break;
    }
    case 'function_call_output':
    case 'custom_tool_call_output': {
      const inner = typeof item.output === 'string' ? parsed(item.output)?.value : item.output;
      const output = isObject(inner) ? inner.output ?? inner.content ?? inner : item.output;
      result(output, names.get(item.call_id), time, entries);
      break;
    }
    default:
      break;
  }
}

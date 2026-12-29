/** What an agent can ask this page to do. See shared/agent-tools.js. */

import { offerToAgents, MOST_TEXT } from './shared/agent-tools.js';
import { LANGUAGES, detectLanguage, formatText, languageById } from './format.js';
import { CONVERSIONS } from './convert.js';

/** The one tool: `to` in another language converts, and otherwise lays out. */
export function formatForAgent({ text, from, to, minify = false, indent = 2, sort_keys: sortKeys = false }) {
  const source = from ?? detectLanguage(text);
  if (!source) throw new Error('detect.unknown');
  const spaces = ' '.repeat(indent);
  if (!to || to === source) {
    const { minifies, sorts } = languageById(source);
    return {
      language: source,
      text: formatText(text, { language: source, minify: minify && minifies, indent: spaces, sortKeys: sortKeys && sorts }),
    };
  }
  const conversion = CONVERSIONS.find((each) => each.id === [source, to].join('-'));
  if (!conversion) throw new Error('agent.noconversion');
  // Only the way out of YAML sorts by itself.
  const ready = sortKeys && languageById(source).sorts
    ? formatText(text, { language: source, sortKeys }) : text;
  let lossy = false;
  const out = conversion.run(ready, { indent: spaces, spaces: indent, sortKeys, onDiagnostic: () => { lossy = true; } });
  // The page explains each value that could not be carried over; an agent is
  // told that there were some, and should compare.
  return { language: to, text: out, changed_values: lossy };
}

export const offer = (explain) => offerToAgents({
  name: 'format_or_convert_data',
  properties: {
    text: { type: 'string', maxLength: MOST_TEXT },
    from: { type: 'string', enum: LANGUAGES.map((each) => each.id) },
    to: { type: 'string', enum: LANGUAGES.map((each) => each.id) },
    minify: { type: 'boolean', default: false },
    indent: { type: 'integer', minimum: 1, maximum: 8, default: 2 },
    sort_keys: { type: 'boolean', default: false },
  },
  required: ['text'],
  run: formatForAgent,
  explain,
});

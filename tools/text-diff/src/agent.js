/** What an agent can ask this page to do. See shared/agent-tools.js. */

import { offerToAgents, MOST_TEXT } from './shared/agent-tools.js';
import { compareText, formatUnified } from './shared/diff.js';

export function compareForAgent({ original, changed, ignore_whitespace: ignoreWhitespace = false, ignore_case: ignoreCase = false }) {
  const { stats } = compareText(original, changed, { ignoreWhitespace, ignoreCase });
  return {
    identical: stats.identical,
    lines_added: stats.added,
    lines_removed: stats.removed,
    // The patch is of the texts as they are, as it is on the page.
    patch: formatUnified(original, changed, { aLabel: 'original', bLabel: 'changed' }),
  };
}

export const offer = () => offerToAgents({
  name: 'compare_texts',
  properties: {
    original: { type: 'string', maxLength: MOST_TEXT },
    changed: { type: 'string', maxLength: MOST_TEXT },
    ignore_whitespace: { type: 'boolean', default: false },
    ignore_case: { type: 'boolean', default: false },
  },
  required: ['original', 'changed'],
  run: compareForAgent,
});

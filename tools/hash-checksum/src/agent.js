/** What an agent can ask this page to do. See shared/agent-tools.js. */

import { offerToAgents, MOST_TEXT } from './shared/agent-tools.js';
import { ORDER, hashFile } from './hash.js';

/** The checksum of a text as UTF-8, which is what the text is in a file. */
export async function hashForAgent({ text, algorithm = 'sha256' }) {
  const digests = await hashFile(new Blob([text]), [algorithm]);
  return { algorithm, checksum: digests[algorithm] };
}

export const offer = () => offerToAgents({
  name: 'checksum_of_text',
  properties: {
    text: { type: 'string', maxLength: MOST_TEXT },
    algorithm: { type: 'string', enum: ORDER, default: 'sha256' },
  },
  required: ['text'],
  run: hashForAgent,
});

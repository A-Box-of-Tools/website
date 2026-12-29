/**
 * Sharing an agent session: the list of what was found, and the conversation
 * with the labels in place. Both are the page's own example, which is written
 * for the purpose and is nobody's transcript.
 */

export const tool = 'ai-session-viewer';

export const helpers = {
  example: async (k) => {
    k.click('#example-button');
    await k.wait('#found fieldset');
    await k.settle(500);
  },
};

export const shots = [
  {
    name: 'found',
    clip: '.card:has(#found)',
    run: async (k) => {
      await example(k);
      document.getElementById('found').style.maxHeight = 'none';
      await k.settle(200);
    },
  },
  {
    name: 'replaced',
    clip: '#conversation',
    run: async (k) => {
      await example(k);
      k.click('#tick-all');
      k.click('#show-tools');
      k.click('#show-thinking');
      k.click('#show-replaced');
      await k.settle(300);
    },
  },
];

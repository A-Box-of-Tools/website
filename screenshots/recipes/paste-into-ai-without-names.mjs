/**
 * Pasting into an AI without the names: the clean letter, and the answer with
 * the names back in it. Both are the page's own example; nobody in it exists.
 */

export const tool = 'redact-for-ai';

export const helpers = {
  example: async (k) => {
    k.click('#sample');
    await k.wait('#found li');
    await k.settle(300);
  },
};

export const shots = [
  {
    name: 'clean',
    clip: '#cleaned',
    run: async (k) => { await example(k); },
  },
  {
    name: 'restored',
    clip: '.card:has(#answer)',
    run: async (k) => {
      await example(k);
      k.click('#example-answer');
      await k.settle(300);
    },
  },
];

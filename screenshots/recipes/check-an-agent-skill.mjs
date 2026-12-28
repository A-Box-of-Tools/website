/**
 * Checking an agent skill: the hidden sentence, and the script with its marked
 * line. Both are the page's own example, which was written for the purpose.
 */

export const tool = 'skill-checker';

export const helpers = {
  example: async (k) => {
    k.click('#example-button');
    await k.wait('#finds .group');
    await k.settle(400);
  },
};

export const shots = [
  {
    name: 'hidden',
    clip: '.level.first .group:has(.says)',
    run: async (k) => { await example(k); },
  },
  {
    name: 'file',
    clip: '.card:has(#viewer)',
    run: async (k) => {
      await example(k);
      const file = document.getElementById('which-file');
      file.value = '1';
      file.dispatchEvent(new Event('change'));
      await k.settle(300);
    },
  },
];

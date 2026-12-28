/**
 * Comparing two versions of a PDF: the list of changes, and the two maps. Both
 * are the page's own example, a letting agreement that nobody ever signed.
 */

export const tool = 'compare-files';

export const helpers = {
  example: async (k) => {
    k.click('#example-button');
    await k.wait('.change');
    await k.settle(400);
  },
};

export const shots = [
  {
    name: 'list',
    clip: '.card:has(#changes)',
    run: async (k) => { await example(k); },
  },
  {
    name: 'pages',
    clip: '#sheets',
    run: async (k) => { await example(k); },
  },
];

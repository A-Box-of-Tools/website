/**
 * Turning a document into Markdown: the result, with the line above it that says
 * what was left out. It is the page's own example, a report nobody wrote.
 */

export const tool = 'file-to-markdown';

export const shots = [
  {
    name: 'result',
    clip: '.card:has(#result)',
    run: async (k) => {
      k.click('#example-button');
      await k.wait('#notes li');
      await k.settle(400);
    },
  },
];

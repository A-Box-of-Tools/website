/**
 * Checking a picture's credentials: the answer for the page's own example, a
 * drawn landscape signed by two made-up programs.
 */

export const tool = 'content-credentials';

export const shots = [
  {
    name: 'answer',
    clip: '.card:has(#answer)',
    run: async (k) => {
      k.click('#example-button');
      await k.wait('#steps li');
      await k.settle(400);
    },
  },
];

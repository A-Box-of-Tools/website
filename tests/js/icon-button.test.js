import test from 'node:test';
import assert from 'node:assert/strict';
import { nameIconButtons } from '../../shared/js/icon-button.js';

function button(words, { label = '', title = '' } = {}) {
  const self = {
    textContent: words, title,
    getAttribute: (name) => (name === 'aria-label' ? label : null),
    closest: () => self,
  };
  return self;
}

function page(...buttons) {
  const listeners = {};
  return {
    querySelectorAll: () => buttons,
    addEventListener: (type, listener) => { listeners[type] = listener; },
    fire: (type, target) => listeners[type]({ target }),
  };
}

test('an icon button is named by its words, before anything touches it', () => {
  const copy = button('\n   Copy\n  ');
  nameIconButtons(page(copy));
  assert.equal(copy.title, 'Copy');
});

test('a button holding no words is named by its label', () => {
  const play = button('', { label: 'Play' });
  nameIconButtons(page(play));
  assert.equal(play.title, 'Play');
});

test('the name follows words that a click changed', () => {
  const mute = button('Mute');
  const root = page(mute);
  nameIconButtons(root);
  mute.textContent = 'Unmute';
  root.fire('click', mute);
  assert.equal(mute.title, 'Unmute');
});

test('a button made after the page loaded is named when it is pointed at', () => {
  const root = page();
  nameIconButtons(root);
  const remove = button('Remove');
  root.fire('pointerover', remove);
  assert.equal(remove.title, 'Remove');
});

test('a title the page wrote itself is left alone', () => {
  const step = button('', { label: 'Next frame', title: 'Next frame (right arrow)' });
  const root = page(step);
  nameIconButtons(root);
  root.fire('pointerover', step);
  assert.equal(step.title, 'Next frame (right arrow)');
});

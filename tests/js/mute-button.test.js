import test from 'node:test';
import assert from 'node:assert/strict';
import { wireMuteButton } from '../../shared/js/mute-button.js';

function parts() {
  const button = new EventTarget();
  Object.assign(button, { dataset: { mute: 'Mute', unmute: 'Unmute' }, disabled: false, textContent: '' });
  const video = new EventTarget();
  video.muted = false;
  return { button, video };
}

test('the button mutes the player and names what the next press does', () => {
  const { button, video } = parts();
  wireMuteButton({ button, video });
  assert.equal(button.textContent, 'Mute');
  button.dispatchEvent(new Event('click'));
  assert.equal(video.muted, true);
  assert.equal(button.textContent, 'Unmute');
  button.dispatchEvent(new Event('click'));
  assert.equal(video.muted, false);
  assert.equal(button.textContent, 'Mute');
});

test('a player muted from outside the page is what the button says', () => {
  const { button, video } = parts();
  wireMuteButton({ button, video });
  video.muted = true;
  video.dispatchEvent(new Event('volumechange'));
  assert.equal(button.textContent, 'Unmute');
});

test('a shortcut does nothing while the button is disabled', () => {
  const { button, video } = parts();
  const { toggle } = wireMuteButton({ button, video });
  button.disabled = true;
  toggle();
  assert.equal(video.muted, false);
});

test('the drawing is the state of the sound, not the next press', () => {
  const { button, video } = parts();
  wireMuteButton({ button, video });
  assert.equal(button.dataset.icon, 'volume-2');
  button.dispatchEvent(new Event('click'));
  assert.equal(button.dataset.icon, 'volume-x');
});

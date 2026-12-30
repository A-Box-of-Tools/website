import test from 'node:test';
import assert from 'node:assert/strict';
import { createApprovalPrompt } from '../../shared/js/peer-approval-ui.js';

function fakeDialog() {
  const control = () => ({ disabled: false, textContent: '', addEventListener() {}, focus() {} });
  const parts = new Map();
  return {
    open: false, shown: 0,
    ownerDocument: { hidden: false, querySelector: () => null },
    querySelector(selector) {
      if (!parts.has(selector)) parts.set(selector, control());
      return parts.get(selector);
    },
    addEventListener() {},
    showModal() { this.open = true; this.shown += 1; },
    close() { this.open = false; },
  };
}
const row = (id) => ({ id, name: `device ${id}` });

test('a request opens the popup unless the host chose otherwise', () => {
  const dialog = fakeDialog();
  createApprovalPrompt({ dialog, onApprove() {}, onDeny() {} }).update([row('a')]);
  assert.equal(dialog.shown, 1);
});

test('with a passphrase set nothing opens, and the waiting request is still signalled', () => {
  const dialog = fakeDialog(), signalled = [];
  let popup = false;
  const prompt = createApprovalPrompt({
    dialog, onApprove() {}, onDeny() {}, popup: () => popup,
    signal: { update: (ids) => signalled.push(ids), clear() {} },
  });
  prompt.update([row('a')]);
  assert.equal(dialog.shown, 0);
  assert.deepEqual(signalled, [['a']]);

  // Remote Camera can change the choice while live. Only what arrives after
  // that opens, not what the host has already been content to leave waiting.
  popup = true;
  prompt.update([row('a')]);
  assert.equal(dialog.shown, 0);
  prompt.update([row('a'), row('b')]);
  assert.equal(dialog.shown, 1);
});

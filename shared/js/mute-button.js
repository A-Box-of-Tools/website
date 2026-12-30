/**
 * The mute button for a player drawn without the browser's own controls.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/mute-button.js and the
 * build copies it to <tool>/src/shared/mute-button.js for the tools that ask
 * for it with `js_parts = ["mute-button", ...]`. The button itself is
 * templates/partials/mute-button.html. It imports nothing.
 *
 * A <video controls> has a speaker on it already. The tools that draw their own
 * transport, to keep a control bar off a picture that is being worked on, lost
 * the speaker along with the bar, and left a visitor hunting for one frame
 * with no way to stop the clip talking.
 *
 * It mutes what is heard here and nothing else: what a tool writes into its
 * result is decided by that tool's own setting. The element holds the state,
 * so the choice lasts from one file to the next.
 *
 * The button names what pressing it does and carries no aria-pressed as well,
 * because "Unmute, pressed" says two opposite things to a screen reader.
 *
 * @param {{button: HTMLButtonElement, video: HTMLVideoElement}} parts
 * @returns {{toggle: () => void}}  for a tool's own keyboard shortcut
 */
export function wireMuteButton({ button, video }) {
  const label = () => {
    button.textContent = video.muted ? button.dataset.unmute : button.dataset.mute;
    // The drawing is the state and the words are the action, as on every
    // player's speaker.
    button.dataset.icon = video.muted ? 'volume-x' : 'volume-2';
  };
  const toggle = () => {
    if (button.disabled) return;
    video.muted = !video.muted;
    label();
  };
  button.addEventListener('click', toggle);
  // The element can be muted from outside the page as well, by a media key or
  // the browser's own menu, and the button has to say so.
  video.addEventListener('volumechange', label);
  label();
  return { toggle };
}

/**
 * The two ends of letting a device in without asking: the host's choice of who
 * may join (partials/paired-admission.html) and the passphrase a joining
 * device may enter (partials/paired-join-phrase.html). Every paired tool uses
 * the same markup, so the ids are fixed and a page has one of each.
 */
import { AdmissionPolicy, phraseProof, validPhrase } from './peer-admission.js';

const $ = (id) => document.getElementById(id);

export function createAdmissionControl({ tool, onChange = () => {} }) {
  const radios = [...document.querySelectorAll('input[name="admission"]')];
  const input = $('admission-phrase');
  const paused = $('admission-paused');
  const policy = new AdmissionPolicy({ onPause: () => { paused.hidden = false; } });
  const mode = () => radios.find((radio) => radio.checked)?.value ?? 'ask';

  function render() {
    $('admission-phrase-field').hidden = mode() !== 'phrase';
    $('admission-all-note').hidden = mode() !== 'all';
    $('admission-phrase-short').hidden = true;
  }
  for (const radio of radios) radio.addEventListener('change', () => {
    render();
    if (mode() === 'phrase') input.focus();
    onChange();
  });
  input.addEventListener('input', () => { $('admission-phrase-short').hidden = true; });
  input.addEventListener('change', () => {
    $('admission-phrase-short').hidden = validPhrase(input.value);
    onChange();
  });
  render();

  return {
    mode,
    /** Whether a request may open over the page, or only wait in the list. */
    popup: () => mode() !== 'phrase',
    phrase: () => (mode() === 'phrase' ? input.value : ''),
    /** False, with the field explaining itself, when a phrase is wanted and is too short. */
    check() {
      const good = mode() !== 'phrase' || validPhrase(input.value);
      $('admission-phrase-short').hidden = good;
      if (!good) input.focus();
      return good;
    },
    /** Put the choice in force for one room. Everything is asked about until this has finished. */
    open(code) {
      paused.hidden = true;
      return policy.open({ tool, code, mode: mode(), phrase: input.value });
    },
    close() { policy.close(); paused.hidden = true; },
    admits: (proof) => policy.admits(proof),
    lock(locked) { $('admission').disabled = locked; },
    restore(value, phrase = '') {
      for (const radio of radios) radio.checked = radio.value === value;
      input.value = phrase;
      render();
    },
  };
}

/**
 * @param {object} options
 * @param {string} options.tool
 * @param {() => string|null} options.code  the room being joined
 * @param {(proof: string) => void} options.send  offers a proof to a host that
 *   has the request already
 */
export function createJoinPhrase({ tool, code, send }) {
  const input = $('join-phrase'), button = $('join-phrase-send');
  let waiting = false;
  const proof = (room) => (validPhrase(input.value) ? phraseProof(tool, room, input.value) : Promise.resolve(null));
  async function offer() {
    const room = code();
    const value = waiting && room ? await proof(room) : null;
    if (!waiting || !value || code() !== room) return;
    send(value);
    $('join-phrase-sent').hidden = false;
  }
  button.addEventListener('click', offer);
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !waiting) return;
    event.preventDefault();
    void offer();
  });
  input.addEventListener('input', () => { $('join-phrase-sent').hidden = true; });
  return {
    proof,
    /** The field belongs to a device that has not been let in: before it asks, and while it waits. */
    show({ idle = false, asking = false }) {
      waiting = asking;
      $('join-phrase-field').hidden = !idle && !asking;
      button.hidden = !asking;
      if (!asking) $('join-phrase-sent').hidden = true;
    },
  };
}

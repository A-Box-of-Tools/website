/**
 * The library's report, turned into what somebody looking at a picture asks:
 * does the record hold, who signed it, does it say AI, and what happened to the
 * picture. No sentences here; the page has those.
 */

/** The IPTC source types, sorted by the question people come with. */
const MADE = new Set(['trainedAlgorithmicMedia']);
const PART = new Set(['compositeWithTrainedAlgorithmicMedia', 'compositeSynthetic']);
const CAMERA = new Set(['digitalCapture', 'computationalCapture', 'negativeFilm', 'positiveFilm', 'print']);

/** @returns {'made'|'part'|'camera'|null} */
export function meaningOf(sourceType) {
  const name = String(sourceType ?? '').split('/').at(-1);
  if (MADE.has(name)) return 'made';
  if (PART.has(name)) return 'part';
  return CAMERA.has(name) ? 'camera' : null;
}

/** The actions the page has words for. Any other is shown as it is written. */
export const ACTIONS = new Set([
  'created', 'opened', 'edited', 'edited.metadata', 'cropped', 'resized', 'orientation',
  'color_adjustments', 'filtered', 'drawing', 'placed', 'removed', 'converted',
  'transcoded', 'repackaged', 'published', 'redacted', 'watermarked', 'enhanced', 'unknown',
]);

const REASONS = [
  [/^assertion\.(dataHash|bmffHash|boxesHash|collectionHash)\.mismatch/, 'picture'],
  [/^claimSignature\.(mismatch|missing)/, 'signature'],
  [/^signingCredential\.(expired|invalid)|^claimSignature\.outsideValidity/, 'certificate'],
  [/^signingCredential\.(ocsp\.)?revoked/, 'revoked'],
  [/^ingredient\./, 'earlier'],
  [/^(assertion|claim|manifest)\./, 'record'],
];
const reasonFor = (code) => REASONS.find(([pattern]) => pattern.test(code))?.[1] ?? 'other';

/** Not being on the list is a state of its own here, and not a fault. */
const isFault = ({ code }) => code !== 'signingCredential.untrusted';

/**
 * @returns {{
 *   state: 'trusted'|'valid'|'invalid', reasons: string[],
 *   ai: 'made'|'part'|'camera'|null, signer: string, time: string|null,
 *   program: string, steps: Step[],
 * }}
 */
export function readStore(store) {
  const manifest = store.manifests[store.active_manifest];
  const results = store.validation_results?.activeManifest ?? {};
  const earlier = (store.validation_results?.ingredientDeltas ?? [])
    .flatMap((delta) => delta.validationDeltas?.failure ?? []).filter(isFault);
  const faults = (results.failure ?? []).filter(isFault);
  const reasons = new Set(faults.map(({ code }) => reasonFor(code)));
  if (earlier.length) reasons.add('earlier');
  const signed = manifest.signature_info ?? {};
  // A time is only as good as the clock that signed it. Without one on the list
  // it is a number somebody typed.
  const timed = (results.success ?? []).some(({ code }) => code === 'timeStamp.trusted');
  return {
    state: { Trusted: 'trusted', Valid: 'valid' }[store.validation_state] ?? 'invalid',
    reasons: [...reasons],
    ai: aiIn(store),
    signer: signed.issuer || signed.common_name || '',
    time: timed ? signed.time ?? null : null,
    program: programOf(manifest),
    steps: stepsOf(store),
  };
}

const actionsOf = (manifest) => (manifest.assertions ?? [])
  .filter(({ label }) => /^c2pa\.actions(\.|_|$)/.test(label ?? ''))
  .flatMap(({ data }) => data?.actions ?? []);

const sourceOf = (action) => action.digitalSourceType ?? action.parameters?.digitalSourceType;

/**
 * Whether the record speaks of AI, over the picture and all it was made from.
 *
 * A picture that was generated and then cropped is still a generated picture. A
 * photograph with something generated placed in it is not, and nor is one that
 * a later step changed with AI: those are "in part".
 */
function aiIn(store) {
  const seen = new Set();
  const found = new Set();
  const visit = (label, whole) => {
    const manifest = store.manifests[label];
    if (!manifest || seen.has(label)) return;
    seen.add(label);
    for (const action of actionsOf(manifest)) {
      const meaning = meaningOf(sourceOf(action));
      const starts = /^c2pa\.(created|converted)$/.test(action.action);
      if (meaning === 'made') found.add(whole && starts ? 'made' : 'part');
      else if (meaning === 'part') found.add('part');
      else if (meaning === 'camera' && whole) found.add('camera');
    }
    for (const each of manifest.ingredients ?? []) {
      visit(each.active_manifest, whole && each.relationship === 'parentOf');
    }
  };
  visit(store.active_manifest, true);
  return ['made', 'part', 'camera'].find((each) => found.has(each)) ?? null;
}

function programOf(manifest) {
  const info = manifest.claim_generator_info?.[0];
  if (info?.name) return [info.name, info.version].filter(Boolean).join(' ');
  // Before version 2 it was one string, made like a browser's.
  return (manifest.claim_generator ?? '').split(' ')[0].replace(/_/g, ' ').replace('/', ' ');
}

/**
 * @typedef {object} Step
 * @property {string} title    the file's name at the time, as the record has it
 * @property {string} program
 * @property {string} signer
 * @property {{name: string, known: boolean, ai: string|null}[]} actions
 * @property {string[]} bare   what went in without a record of its own
 */

/** One step for every signature, the oldest first. */
function stepsOf(store) {
  const seen = new Set();
  const steps = [];
  const visit = (label) => {
    const manifest = store.manifests[label];
    if (!manifest || seen.has(label)) return;
    seen.add(label);
    const ingredients = manifest.ingredients ?? [];
    for (const each of ingredients) visit(each.active_manifest);
    steps.push({
      title: manifest.title ?? '',
      program: programOf(manifest),
      signer: manifest.signature_info?.issuer ?? manifest.signature_info?.common_name ?? '',
      actions: actionsOf(manifest).map((action) => {
        const name = String(action.action ?? '').replace(/^c2pa\./, '');
        const known = ACTIONS.has(name) && /^c2pa\./.test(action.action);
        const ai = meaningOf(sourceOf(action));
        return { name: known ? name : String(action.action ?? ''), known, ai: ai === 'camera' ? null : ai };
      }),
      bare: ingredients.filter((each) => !store.manifests[each.active_manifest]).map((each) => each.title ?? ''),
    });
  };
  visit(store.active_manifest);
  return steps;
}

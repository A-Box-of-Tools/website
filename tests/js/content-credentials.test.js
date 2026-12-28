/** The Content Credentials checker, with the library it ships. */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { hasCredentials, kindOf, readNotes } from '../../tools/content-credentials/src/marks.js';
import { ACTIONS, meaningOf, readStore } from '../../tools/content-credentials/src/story.js';
import { settingsFor, verify } from '../../tools/content-credentials/src/verify.js';
import { picture } from '../../tools/content-credentials/src/example-data.js';

const example = () => new Uint8Array(Buffer.from(picture, 'base64'));
const text = (value) => new TextEncoder().encode(value);
const join = (...parts) => new Uint8Array(Buffer.concat(parts.map((part) => Buffer.from(part))));
const JPEG = Uint8Array.of(0xff, 0xd8, 0xff, 0xe1);

/** Whatever the library tries to reach, it does not reach it, and is counted. */
const asked = [];
globalThis.fetch = (what) => {
  asked.push(String(what?.url ?? what));
  return Promise.reject(new Error('no network in this test'));
};

test('the example holds, and its made-up signer is not taken for a known one', async () => {
  const { store, listed } = await verify(example(), 'image/jpeg');
  const story = readStore(store);
  assert.equal(story.state, 'valid');
  assert.deepEqual(story.reasons, []);
  assert.equal(story.ai, 'made', 'cropping an AI picture does not make it anything else');
  assert.match(story.signer, /Example Photo Editor/);
  assert.equal(story.time, null, 'no clock signed it');
  assert.equal(story.program, 'Example Photo Editor 4.2');
  assert.deepEqual(story.steps.map((step) => step.program), ['Example Image Generator 1.0', 'Example Photo Editor 4.2']);
  assert.deepEqual(story.steps[0].actions, [{ name: 'created', known: true, ai: 'made' }]);
  assert.deepEqual(story.steps[1].actions.map(({ name }) => name), ['opened', 'cropped', 'color_adjustments']);
  assert.match(listed, /^\d{4}-\d\d-\d\d$/);
});

test('one changed byte of the picture is seen', async () => {
  const bytes = example();
  bytes[bytes.length - 2000] ^= 1;
  const story = readStore((await verify(bytes, 'image/jpeg')).store);
  assert.equal(story.state, 'invalid');
  assert.deepEqual(story.reasons, ['picture']);
});

test('one changed letter of the record is seen', async () => {
  const bytes = example();
  const at = Buffer.from(bytes).lastIndexOf('c2pa.cropped');
  bytes[at + 5] = 'k'.charCodeAt(0);
  const story = readStore((await verify(bytes, 'image/jpeg')).store);
  assert.equal(story.state, 'invalid');
  assert.ok(story.reasons.includes('record'), String(story.reasons));
});

test('a file with the marks of a record and no record has none', async () => {
  const bytes = join(JPEG, Uint8Array.of(0, 20), text('jumdc2pa'), new Uint8Array(40));
  assert.ok(hasCredentials(bytes));
  const found = await verify(bytes, 'image/jpeg').then(({ store }) => store, (error) => error.message);
  assert.ok(found === null || found === 'verify.unreadable', String(found));
});

test('signers and clocks stay apart, and the library is told to stay offline', () => {
  const settings = JSON.parse(settingsFor({ signers: 'S', clocks: 'C' }));
  assert.equal(settings.verify.remote_manifest_fetch, false);
  assert.equal(settings.verify.ocsp_fetch, false);
  assert.deepEqual(settings.trust.anchors.map((each) => [each.trust_kind, each.trust_anchors]), [['manifest', 'S'], ['tsa', 'C']]);
});

test('nothing above tried to go online', () => {
  assert.deepEqual(asked, []);
});

/* A record as the library reports it, with only what story.js reads. */
const reported = (manifests, { state = 'Trusted', failure = [], success = [], deltas = [] } = {}) => ({
  active_manifest: 'top',
  manifests,
  validation_state: state,
  validation_results: { activeManifest: { failure, success }, ingredientDeltas: deltas },
});
const did = (...actions) => [{ label: 'c2pa.actions.v2', data: { actions } }];
const AI = 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';
const CAMERA = 'http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture';

test('a photograph with something generated placed in it is AI in part', () => {
  const story = readStore(reported({
    top: {
      assertions: did({ action: 'c2pa.opened' }, { action: 'c2pa.placed' }),
      ingredients: [
        { active_manifest: 'photo', relationship: 'parentOf' },
        { active_manifest: 'cat', relationship: 'componentOf', title: 'cat.png' },
        { relationship: 'componentOf', title: 'logo.png' },
      ],
    },
    photo: { assertions: did({ action: 'c2pa.created', digitalSourceType: CAMERA }) },
    cat: { assertions: did({ action: 'c2pa.created', digitalSourceType: AI }) },
  }));
  assert.equal(story.ai, 'part');
  assert.deepEqual(story.steps.at(-1).bare, ['logo.png']);
});

test('an edit made with AI does not turn a photograph into an AI picture', () => {
  const top = { assertions: did({ action: 'c2pa.created', digitalSourceType: CAMERA }, { action: 'c2pa.edited', digitalSourceType: AI }) };
  assert.equal(readStore(reported({ top })).ai, 'part');
  const plain = { assertions: did({ action: 'c2pa.created', digitalSourceType: CAMERA }) };
  assert.equal(readStore(reported({ top: plain })).ai, 'camera');
  assert.equal(readStore(reported({ top: { assertions: did({ action: 'c2pa.created' }) } })).ai, null);
});

test('a time is only shown when a listed clock signed it', () => {
  const top = { signature_info: { issuer: 'Somebody', time: '2026-01-02T03:04:05+00:00' } };
  assert.equal(readStore(reported({ top })).time, null);
  assert.equal(readStore(reported({ top }, { success: [{ code: 'timeStamp.trusted' }] })).time, '2026-01-02T03:04:05+00:00');
});

test('a problem further back is told, an unlisted signer further back is not one', () => {
  const back = (code) => ({ deltas: [{ validationDeltas: { failure: [{ code }] } }] });
  assert.deepEqual(readStore(reported({ top: {} }, back('assertion.dataHash.mismatch'))).reasons, ['earlier']);
  assert.deepEqual(readStore(reported({ top: {} }, back('signingCredential.untrusted'))).reasons, []);
});

test('a state the library may add one day is not taken for a good one', () => {
  assert.equal(readStore(reported({ top: {} }, { state: 'Splendid' })).state, 'invalid');
});

test('a record that refers to itself ends', () => {
  const top = { ingredients: [{ active_manifest: 'top', relationship: 'parentOf' }] };
  assert.equal(readStore(reported({ top })).steps.length, 1);
});

test('the kind comes from the bytes', () => {
  assert.equal(kindOf(example()), 'image/jpeg');
  assert.equal(kindOf(join(Uint8Array.of(0x89), text('PNG\r\n\x1a\n'), new Uint8Array(8))), 'image/png');
  assert.equal(kindOf(join(text('RIFF'), new Uint8Array(4), text('WEBPVP8X'))), 'image/webp');
  assert.equal(kindOf(text('GIF89a')), 'image/gif');
  assert.equal(kindOf(text('II*\0')), 'image/tiff');
  const box = (brand) => join(Uint8Array.of(0, 0, 0, 24), text(`ftyp${brand}`), new Uint8Array(4), text('mif1'), text('miaf'));
  assert.equal(kindOf(box('avif')), 'image/avif');
  assert.equal(kindOf(box('heic')), 'image/heic');
  assert.equal(kindOf(box('mif1')), 'image/heif');
  assert.equal(kindOf(box('mp42').slice(0, 16)), null);
  assert.equal(kindOf(text('%PDF-1.7')), null);
  assert.equal(kindOf(new Uint8Array()), null);
});

test('unsigned notes are found', () => {
  const xmp = (inside) => join(JPEG, text(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/">${inside}</x:xmpmeta>`));
  const noted = readNotes(xmp(`<rdf:Description Iptc4xmpExt:DigitalSourceType="${AI}"/>`), 'image/jpeg');
  assert.equal(meaningOf(noted.source), 'made');
  assert.equal(noted.online, null);
  assert.equal(readNotes(xmp('<rdf:Description dcterms:provenance="https://records.example/a?b=c"/>'), 'image/jpeg').online, 'records.example');
  assert.equal(readNotes(xmp('<rdf:Description dcterms:provenance="self#jumbf=c2pa/x"/>'), 'image/jpeg').online, null);
  assert.deepEqual(readNotes(JPEG, 'image/jpeg'), { online: null, source: null, settings: false });
});

test('a generator\'s settings in a PNG are found, and ordinary text is not', () => {
  const chunk = (type, data) => {
    const size = Buffer.alloc(4);
    size.writeUInt32BE(data.length);
    return join(size, text(type), text(data), new Uint8Array(4));
  };
  const png = (...chunks) => join(Uint8Array.of(0x89), text('PNG\r\n\x1a\n'), ...chunks);
  const settings = (...chunks) => readNotes(png(...chunks), 'image/png').settings;
  assert.equal(settings(chunk('IHDR', 'x'), chunk('tEXt', 'parameters\0a castle\nSteps: 20, Sampler: Euler a')), true);
  assert.equal(settings(chunk('tEXt', 'prompt\0{"3": {"class_type": "KSampler"}}')), true);
  assert.equal(settings(chunk('tEXt', 'parameters\0paper size and margins')), false);
  assert.equal(settings(chunk('tEXt', 'Software\0Paint')), false);
});

test('every phrase the code can ask for is on the page', () => {
  const body = readFileSync(new URL('../../tools/content-credentials/body.html', import.meta.url), 'utf8');
  const has = (key) => assert.ok(body.includes(`data-phrase="${key}"`), key);
  for (const action of ACTIONS) has(`act.${action}`);
  for (const state of ['trusted', 'valid', 'invalid', 'unreadable', 'online', 'none']) { has(`verdict.${state}`); has(`verdict.${state}.text`); }
  for (const reason of ['picture', 'signature', 'certificate', 'revoked', 'record', 'earlier', 'other']) has(`reason.${reason}`);
});

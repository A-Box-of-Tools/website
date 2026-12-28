/**
 * The C2PA library: loading it when a picture needs it, and asking it.
 *
 * It is imported, not fetched, because this site's policy lets a page load its
 * own modules and send or fetch nothing. The library can also fetch, for a
 * record that is kept online and for the state of a certificate. Both are
 * switched off here, and the policy would refuse them anyway.
 */

const PARTS = new URL('../vendor/on-demand/', import.meta.url);
const part = (name) => import(new URL(name, PARTS).href);

let loading = null;

async function load() {
  const [library, binary, lists] = await Promise.all([
    part('c2pa.js'), part('c2pa-wasm.js'), part('trust-lists.js'),
  ]);
  const packed = Uint8Array.from(atob(binary.default), (letter) => letter.charCodeAt(0));
  const unpacked = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  await library.default({ module_or_path: await new Response(unpacked).arrayBuffer() });
  return { library, settings: settingsFor(lists), listed: lists.listed };
}

/**
 * Signers and timestamp authorities are two lists and stay two. A company that
 * may say what time it is has not been approved to say who made a picture.
 */
export function settingsFor({ signers, clocks }) {
  return JSON.stringify({
    verify: {
      verify_trust: true,
      verify_timestamp_trust: true,
      remote_manifest_fetch: false,
      ocsp_fetch: false,
    },
    trust: {
      anchors: [
        { trust_anchors: signers, trust_uri: 'c2pa', trust_kind: 'manifest' },
        { trust_anchors: clocks, trust_uri: 'c2pa-tsa', trust_kind: 'tsa' },
      ],
    },
  });
}

/**
 * @returns {Promise<{store: object|null, listed: string}>} the library's
 *   report, or null for a file that turns out to hold no record.
 * @throws an Error saying `verify.load` or `verify.unreadable`
 */
export async function verify(bytes, kind) {
  loading ??= load();
  let engine;
  try {
    engine = await loading;
  } catch (cause) {
    loading = null;
    throw new Error('verify.load', { cause });
  }
  const { library, settings, listed } = engine;
  let reader;
  try {
    reader = await library.WasmReader.fromBytes(kind, bytes, settings);
    return { store: JSON.parse(reader.json()), listed };
  } catch (cause) {
    if (/JumbfNotFound/.test(String(cause))) return { store: null, listed };
    throw new Error('verify.unreadable', { cause });
  } finally {
    reader?.free();
  }
}

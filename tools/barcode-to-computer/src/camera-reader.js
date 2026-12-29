/**
 * Reads codes from a running camera, one at a time.
 *
 * Phones that carry a detector of their own read more kinds of symbol, and
 * faster, than anything written here could; Android's Chrome does. Everywhere
 * else the site's own reader does the work. Both run on this device.
 */
import { frameInto } from './shared/code-camera.js';
import { scan } from './shared/code-scan.js';

const NATIVE = {
  qr_code: 'qr', ean_13: 'ean13', ean_8: 'ean8', upc_a: 'upca', upc_e: 'upce', itf: 'itf', code_128: 'code128',
  code_39: 'code39', code_93: 'code93', codabar: 'codabar', aztec: 'aztec', data_matrix: 'datamatrix', pdf417: 'pdf417',
};

async function nativeDetector() {
  if (!('BarcodeDetector' in globalThis)) return null;
  try {
    const formats = (await BarcodeDetector.getSupportedFormats()).filter((format) => format in NATIVE);
    // A detector that lacks the shop barcodes is worse than the reader here.
    return formats.includes('ean_13') ? new BarcodeDetector({ formats }) : null;
  } catch { return null; }
}

/** Calls back with every read. The caller decides which of them is news. */
export function createReader(video, onRead) {
  const canvas = document.createElement('canvas');
  let detector;
  let timer = null;
  let run = 0;

  async function read() {
    if (detector) {
      try {
        const [best] = await detector.detect(video);
        return best?.rawValue ? { text: best.rawValue, format: NATIVE[best.format] ?? 'qr' } : null;
      } catch { detector = null; }
    }
    const image = frameInto(video, canvas, 960);
    const found = image && scan(image, { thorough: false });
    return found?.text ? { text: found.text, format: found.symbology } : null;
  }

  async function step(mine) {
    if (mine !== run) return;
    const began = performance.now();
    let found = null;
    if (!document.hidden && video.readyState >= 2) try { found = await read(); } catch {}
    if (mine !== run) return;
    if (found) onRead(found);
    // Rests for as long as it worked, so a slow phone stays usable and cool.
    timer = setTimeout(() => step(mine), Math.max(60, performance.now() - began));
  }

  return {
    async start() {
      const mine = ++run;
      if (detector === undefined) detector = await nativeDetector();
      if (mine === run) void step(mine);
    },
    stop() { run += 1; clearTimeout(timer); },
  };
}

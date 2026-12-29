/**
 * One photograph on its way to being a page. Everything here runs on the phone.
 *
 * Corners are kept in the photograph's own pixels, so the small picture in the
 * editor and the full one that is sent are cut in the same place.
 */
import { WORKING_EDGE, findPageQuad } from './shared/document-detect.js';
import { clampPoint, outputSize, pageAspect, scaleQuad, wholeFrame } from './shared/document-geometry.js';
import { warpPage } from './shared/document-warp.js';
import { cleanPage } from './shared/scan-clean.js';
import { encodeImage } from './shared/scan-encode.js';

const EDIT_EDGE = 1000;
const PAGE_EDGE = 2400;

function draw(bitmap, edge) {
  const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const pixels = (canvas) => canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height);

/** Decodes a photograph the way up it was taken and looks for the paper in it. */
export async function openPhoto(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = bitmap;
    const working = draw(bitmap, WORKING_EDGE);
    const { quad, found } = findPageQuad(pixels(working));
    return { file, width, height, found, preview: draw(bitmap, EDIT_EDGE),
      quad: found ? scaleQuad(quad, width / working.width).map((point) => clampPoint(point, width, height)) : wholeFrame(width, height) };
  } finally { bitmap.close(); }
}

/** Straightens, cleans and encodes the page inside the corners. */
export async function finishPage(photo, { mode, quality = 0.85 }) {
  const bitmap = await createImageBitmap(photo.file, { imageOrientation: 'from-image' });
  let source;
  // Twice the finished size is as much detail as the straightening can use.
  try { source = draw(bitmap, PAGE_EDGE * 2); } finally { bitmap.close(); }
  const quad = scaleQuad(photo.quad, source.width / photo.width);
  const size = outputSize(quad, pageAspect(quad, source.width, source.height).aspect, PAGE_EDGE);
  const page = cleanPage(warpPage(pixels(source), quad, size), { mode });
  source.width = source.height = 0;
  const { blob, extension } = await encodeImage(page, { quality });
  return { blob, extension, width: page.width, height: page.height, mono: Boolean(page.mono) };
}

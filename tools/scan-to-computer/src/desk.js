/**
 * The pages on the computer: their order, their rotation, and the files made
 * of them. A page keeps the image it arrived as, and is only drawn again when
 * it has been turned.
 */
import { encodeImage, encodePage } from './shared/scan-encode.js';
import { buildDocument } from './shared/scan-document.js';
import { makeZip } from './shared/zip.js';

async function drawn(page) {
  const bitmap = await createImageBitmap(page.blob);
  const sideways = page.turn % 2 === 1;
  const canvas = document.createElement('canvas');
  canvas.width = sideways ? bitmap.height : bitmap.width;
  canvas.height = sideways ? bitmap.width : bitmap.height;
  const context = canvas.getContext('2d');
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((page.turn * Math.PI) / 2);
  context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close();
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return { data, width: canvas.width, height: canvas.height, mono: page.mono };
}

async function forPdf(page) {
  if (page.turn || page.mono) return encodePage(await drawn(page), { quality: 0.9 });
  return { kind: 'dct', data: new Uint8Array(await page.blob.arrayBuffer()), width: page.width, height: page.height, gray: false };
}
export async function pageImage(page) {
  const extension = page.mono ? 'png' : 'jpg';
  return { extension, blob: page.turn ? (await encodeImage(await drawn(page), { quality: 0.9 })).blob : page.blob };
}

export async function makePdf(pages, pageSize) {
  const encoded = [];
  for (const page of pages) encoded.push(await forPdf(page));
  return buildDocument(encoded, { pageSize, dpi: 200, margin: 0 });
}
export async function makeImages(pages) {
  const files = [];
  for (const [index, page] of pages.entries()) {
    const { blob, extension } = await pageImage(page);
    files.push({ name: `page-${String(index + 1).padStart(2, '0')}.${extension}`, blob });
  }
  if (files.length === 1) return files[0];
  return { name: 'scans.zip', blob: makeZip(await Promise.all(files.map(async ({ name, blob }) => ({ name, data: new Uint8Array(await blob.arrayBuffer()) })))) };
}

/** What a page said about itself when it arrived, checked against the picture. */
export async function readPage(meta, blob) {
  if (!/^image\/(jpeg|png)$/.test(blob.type)) return null;
  try {
    const bitmap = await createImageBitmap(blob);
    const { width, height } = bitmap;
    bitmap.close();
    return { blob, width, height, mono: blob.type === 'image/png', turn: 0 };
  } catch { return null; }
}

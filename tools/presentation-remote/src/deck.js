/**
 * A set of slides, from a PDF or from pictures, that can draw any one of them
 * to any size. The PDF engine is fetched from this site the first time a PDF
 * is opened, and reads the file on this device.
 */
const ENGINE = new URL('../vendor/on-demand/', import.meta.url);
const fits = (width, height, boxWidth, boxHeight) => Math.min(boxWidth / width, boxHeight / height);

async function openPdf(file) {
  const pdfjs = await import(new URL('pdf.js', ENGINE).href);
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.js', ENGINE).href;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, useWasm: false });
  let pdf;
  try { pdf = await task.promise; } catch (error) {
    await task.destroy();
    throw new Error(error?.name === 'PasswordException' ? 'deck.locked' : 'deck.unreadable');
  }
  return {
    count: pdf.numPages,
    async draw(index, boxWidth, boxHeight) {
      const page = await pdf.getPage(index + 1);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: fits(natural.width, natural.height, boxWidth, boxHeight) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      await page.render({ canvas, viewport }).promise;
      return canvas;
    },
    close: () => void task.destroy(),
  };
}

function openPictures(files) {
  return {
    count: files.length,
    async draw(index, boxWidth, boxHeight) {
      const bitmap = await createImageBitmap(files[index], { imageOrientation: 'from-image' });
      const scale = Math.min(4, fits(bitmap.width, bitmap.height, boxWidth, boxHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      return canvas;
    },
    close() {},
  };
}

export async function openDeck(files) {
  const pdf = files.find((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
  if (pdf) return openPdf(pdf);
  const pictures = files.filter((file) => file.type.startsWith('image/'))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!pictures.length) throw new Error('deck.kind');
  await createImageBitmap(pictures[0]).then((bitmap) => bitmap.close(), () => { throw new Error('deck.unreadable'); });
  return openPictures(pictures);
}

/** Notes from a text file: one slide after another, parted by a line of dashes. */
export function splitNotes(text) {
  return String(text).replace(/^\ufeff/, '').split(/^\s*-{3,}\s*$/m).map((part) => part.trim().slice(0, 8000));
}

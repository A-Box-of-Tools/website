/** The two sheets, drawn. The colours are read off the page's own theme. */

const PAPER = '#ffffff';
const INK = '#30343a';
export const REMOVED = '#c03a2b';
export const ADDED = '#1e7d4f';

/**
 * A PDF page from its words: each one where it stands, in this page's own type
 * and stretched to the width it had. It shows where the text is and nothing
 * else, and body.html says so beside it.
 */
export function drawWords(canvas, page, marks, colour, wide = 1000) {
  const scale = wide / page.width;
  canvas.width = wide;
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#c4c9d0';
  for (const picture of page.pictures) {
    const [x, y, w, h] = [picture.x0 * scale, picture.y0 * scale, (picture.x1 - picture.x0) * scale, (picture.y1 - picture.y0) * scale];
    ctx.fillStyle = marks.pictures.has(picture) ? `${colour}22` : '#eef0f3';
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w, y + h);
    ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
    ctx.stroke();
  }

  ctx.textBaseline = 'alphabetic';
  page.words.forEach((word, at) => {
    const mark = marks.words.get(at);
    const [x, y, w, h] = [word.x0 * scale, word.y0 * scale, (word.x1 - word.x0) * scale, (word.y1 - word.y0) * scale];
    if (mark) {
      ctx.fillStyle = mark === 'chosen' ? `${colour}66` : `${colour}2e`;
      ctx.fillRect(x - 2, y - 1, w + 4, h + 2);
      ctx.fillStyle = colour;
      ctx.fillRect(x - 2, y + h, w + 4, 2);
    }
    ctx.fillStyle = INK;
    // Text that runs up the page is only a bar: turning it back is a job for
    // a renderer, and this is a map.
    if (h > w * 3 && word.text.length > 2) { ctx.fillStyle = '#9aa1ab'; ctx.fillRect(x, y, w, h); return; }
    ctx.font = `${Math.max(1, word.size * scale)}px system-ui, sans-serif`;
    const natural = ctx.measureText(word.text).width || 1;
    ctx.save();
    ctx.translate(x, y + h * 0.78);
    ctx.scale(w / natural, 1);
    ctx.fillText(word.text, 0, 0);
    ctx.restore();
  });
}

/** Numbered boxes, thick enough to see when a big picture is shown small. */
export function drawBoxes(ctx, boxes, chosen, colour) {
  const line = Math.max(2, Math.round(Math.max(ctx.canvas.width, ctx.canvas.height) / 500));
  const size = line * 7;
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  boxes.forEach((box, at) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = at === chosen ? line * 2.5 : line;
    ctx.strokeRect(box.x - line, box.y - line, box.width + line * 2, box.height + line * 2);
    const label = String(at + 1);
    const wide = ctx.measureText(label).width + line * 3;
    // To the left of the box where there is room, so as not to cover the line
    // above it, and in its corner where there is none.
    const left = box.x - line * 1.5 - wide >= 0 ? box.x - line * 1.5 - wide : box.x;
    ctx.fillStyle = colour;
    ctx.fillRect(left, box.y, wide, size + line);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, left + line * 1.5, box.y + line * 0.5);
  });
}

/** The second picture faded out, with what differs in solid colour. */
export function drawMask(canvas, picture, mask) {
  canvas.width = picture.width;
  canvas.height = picture.height;
  const ctx = canvas.getContext('2d');
  const out = ctx.createImageData(picture.width, picture.height);
  for (let i = 0; i < mask.length; i += 1) {
    const at = i * 4;
    if (mask[i]) { out.data.set([192, 58, 43, 255], at); continue; }
    const over = picture.data[at + 3] / 255;
    const grey = (picture.data[at] * 0.3 + picture.data[at + 1] * 0.59 + picture.data[at + 2] * 0.11) * over + 255 * (1 - over);
    const pale = 255 - (255 - grey) * 0.25;
    out.data[at] = pale; out.data[at + 1] = pale; out.data[at + 2] = pale; out.data[at + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
}

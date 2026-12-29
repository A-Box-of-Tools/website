/**
 * The drawing: an ordered list of strokes on a board of a fixed size.
 *
 * Every device keeps the whole list and draws it for itself, so a phone and a
 * projector each get a sharp picture. The order matters, because an eraser
 * takes away only what was under it, and the host's order is the one that
 * counts. A stroke that has not been given its place yet is drawn last.
 */
export const WIDTH = 1600;
export const HEIGHT = 1000;
export const MAX_POINTS = 4000;
export const MAX_STROKES = 5000;
export const TOOLS = ['pen', 'marker', 'eraser', 'line', 'box', 'oval'];
export const COLOURS = ['#111827', '#6b7280', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#2563eb', '#7c3aed', '#db2777'];
export const WIDTHS = [3, 6, 12, 24, 48];
const ID = /^[a-f0-9]{16}$/;

export function readPoints(value, most = MAX_POINTS) {
  if (!Array.isArray(value) || value.length % 2 || value.length > most * 2) return null;
  for (let i = 0; i < value.length; i += 1) {
    if (!Number.isFinite(value[i]) || value[i] < -200 || value[i] > WIDTH + 200) return null;
  }
  return value;
}
export function readStroke(data) {
  if (!data || typeof data !== 'object' || !ID.test(data.id) || !TOOLS.includes(data.tool) || !COLOURS.includes(data.colour) || !WIDTHS.includes(data.width)) return null;
  const points = readPoints(data.points);
  return points ? { id: data.id, tool: data.tool, colour: data.colour, width: data.width, points: [...points],
    n: Number.isSafeInteger(data.n) && data.n > 0 ? data.n : 0 } : null;
}

export function createBoard() {
  let strokes = [];
  let last = 0;
  const order = (stroke) => stroke.n || Infinity;
  return {
    get strokes() { return strokes; },
    find: (id) => strokes.find((stroke) => stroke.id === id),
    /** @returns {boolean} whether it went on top, so nothing else needs drawing again */
    add(stroke) {
      let at = strokes.length;
      while (at > 0 && order(strokes[at - 1]) > order(stroke)) at -= 1;
      strokes.splice(at, 0, stroke);
      return at === strokes.length - 1;
    },
    /** The host's half: the next place in the order. */
    number(stroke) { stroke.n = ++last; return stroke.n; },
    place(id, n) {
      const stroke = strokes.find((entry) => entry.id === id);
      if (!stroke) return true;
      strokes = strokes.filter((entry) => entry !== stroke);
      const was = stroke.n;
      stroke.n = n;
      return this.add(stroke) && !was;
    },
    remove(id) {
      const before = strokes.length;
      strokes = strokes.filter((stroke) => stroke.id !== id);
      return strokes.length !== before;
    },
    clear() { strokes = []; },
  };
}

/** Draws one stroke, from the point `from` onwards where it can be added to. */
export function paint(context, stroke, scale) {
  const { points, tool } = stroke;
  if (!points.length) return;
  context.save();
  context.scale(scale, scale);
  context.lineCap = context.lineJoin = 'round';
  context.lineWidth = tool === 'marker' || tool === 'eraser' ? stroke.width * 2 : stroke.width;
  context.strokeStyle = context.fillStyle = stroke.colour;
  if (tool === 'eraser') context.globalCompositeOperation = 'destination-out';
  // One path for the whole stroke, or a see-through marker would darken
  // wherever it crossed itself.
  if (tool === 'marker') context.globalAlpha = 0.35;
  context.beginPath();
  const [x, y] = points;
  const ex = points[points.length - 2], ey = points[points.length - 1];
  if (tool === 'box') context.rect(Math.min(x, ex), Math.min(y, ey), Math.abs(ex - x), Math.abs(ey - y));
  else if (tool === 'oval') context.ellipse((x + ex) / 2, (y + ey) / 2, Math.abs(ex - x) / 2, Math.abs(ey - y) / 2, 0, 0, Math.PI * 2);
  else if (tool === 'line') { context.moveTo(x, y); context.lineTo(ex, ey); }
  else {
    context.moveTo(x, y);
    if (points.length === 2) context.lineTo(x + 0.01, y);
    // Curves through the midpoints, so a quick stroke is not a row of corners.
    for (let i = 2; i < points.length - 2; i += 2) {
      context.quadraticCurveTo(points[i], points[i + 1], (points[i] + points[i + 2]) / 2, (points[i + 1] + points[i + 3]) / 2);
    }
    if (points.length > 2) context.lineTo(ex, ey);
  }
  context.stroke();
  context.restore();
}

/**
 * Notices movement and sound in one camera's stream.
 *
 * Both are a level that has to stay up for a moment before it counts, and has
 * to fall well below that again before it can count a second time. Without the
 * gap between the two marks, a baby turning over once would be five alerts.
 */
export const SAMPLE_MS = 250;
const WIDTH = 32, HEIGHT = 24;
/** Share of the picture that changed, by how eager to be. */
export const MOTION = { low: 0.1, normal: 0.02, high: 0.007 };
// How much one spot has to change, out of 255, before it is more than noise.
const STEP = 18;
/** Loudness as a fraction of full scale. */
export const SOUND = { low: 0.12, normal: 0.05, high: 0.02 };

export function createTrigger({ high, low = high * 0.4, hold = 3, rest = 8 }) {
  let over = 0, under = 0, armed = true;
  return {
    /** @returns {boolean} true once for each time the level goes up and stays up */
    feed(value) {
      if (armed) {
        over = value >= high ? over + 1 : 0;
        if (over < hold) return false;
        armed = false;
        under = 0;
        return true;
      }
      under = value <= low ? under + 1 : 0;
      if (under >= rest) { armed = true; over = 0; }
      return false;
    },
  };
}

/** The share of two small greyscale pictures that is not the same, from 0 to 1. */
export function difference(before, now) {
  let light = 0, changed = 0;
  for (let i = 0; i < now.length; i += 1) light += now[i] - before[i];
  // A lamp or a camera adjusting itself changes everything by the same amount.
  // Taking that out leaves what moved.
  light /= now.length;
  // Counting spots rather than adding up brightness is what lets a cat cross
  // the far end of a room and still be noticed.
  for (let i = 0; i < now.length; i += 1) if (Math.abs(now[i] - before[i] - light) > STEP) changed += 1;
  return changed / now.length;
}

export function createPicture(video) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  // Averages the pixels under each spot, which is most of the noise of a dark room.
  context.imageSmoothingQuality = 'high';
  let before = null, time = -1;
  return () => {
    if (video.readyState < 2 || !video.videoWidth || video.currentTime === time) return 0;
    time = video.currentTime;
    context.drawImage(video, 0, 0, WIDTH, HEIGHT);
    const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
    const now = new Float32Array(WIDTH * HEIGHT);
    for (let i = 0; i < now.length; i += 1) now[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
    const moved = before ? difference(before, now) : 0;
    before = now;
    return moved;
  };
}

export function createLevel(context, track) {
  const source = context.createMediaStreamSource(new MediaStream([track]));
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  return {
    read() {
      analyser.getFloatTimeDomainData(samples);
      return Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
    },
    close() { source.disconnect(); },
  };
}

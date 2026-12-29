/**
 * The camera being controlled: what it can do, and the picture it takes.
 *
 * Where the browser offers ImageCapture the phone takes a real photograph, at
 * the sensor's own size and with its own processing. Elsewhere, Safari
 * included, the picture is the current video frame at full size, which is why
 * the stream is asked for as large as the camera gives it.
 */
export async function openLens(facing) {
  return navigator.mediaDevices.getUserMedia({ audio: false,
    video: { facingMode: { ideal: facing }, width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } } });
}

export function abilities(track) {
  const can = track.getCapabilities?.() ?? {};
  const is = track.getSettings?.() ?? {};
  const zoom = can.zoom && can.zoom.max > can.zoom.min
    ? { min: can.zoom.min, max: can.zoom.max, step: can.zoom.step || 0.1, value: is.zoom ?? can.zoom.min } : null;
  return { zoom, torch: Boolean(can.torch) };
}
export const adjust = (track, change) => track.applyConstraints({ advanced: [change] });

export async function takePicture(video, track) {
  if ('ImageCapture' in globalThis) {
    try {
      const blob = await new ImageCapture(track).takePhoto();
      if (blob?.size) return { blob, still: true };
    } catch { /* Some cameras advertise this and then refuse. The frame is there. */ }
  }
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  if (!canvas.width) throw new Error('photo.failed');
  canvas.getContext('2d').drawImage(video, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
  if (!blob) throw new Error('photo.failed');
  return { blob, still: false };
}
export const photoName = (at = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `photo-${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`;
};

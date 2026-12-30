/**
 * What has to happen to a file for it to come out as the MP4 that uploads:
 * the decisions, without the codecs.
 *
 * Everything the page says before the button is pressed is decided here and
 * pinned in tests: which of the two tracks can be copied as it is and which
 * has to be encoded again, what bitrate an encode is asked for, and how the
 * frames of a copied track are placed on the new file's clock. Nothing here
 * touches a codec or a file, so it runs in Node and the page can say what it
 * will do before doing any of it.
 */

export { describeSound, soundJob } from './shared/reencode-sound.js';
export { MAX_BITRATE, outputFrame, pictureBitrate } from './shared/picture-budget.js';
export { closeGaps, compositionShift, rescale } from './shared/copy-tracks.js';

/* --------------------------------------------------------------- the jobs */

/**
 * H.264 in any of its MP4 spellings. It is the one picture codec copied
 * across: the file that "actually uploads" is H.264 in an MP4, and copying
 * HEVC or VP9 into an MP4 would make a file that opens in fewer places than
 * the one the visitor started with.
 */
export function isH264(codec) {
  return /^avc[13]\./.test(codec ?? '');
}

/** 'copy' when the frames can go across untouched, 'encode' otherwise. */
export function pictureJob(video) {
  return isH264(video.codec) ? 'copy' : 'encode';
}

/**
 * The container a file arrived in, by its name and by what the reader said
 * it was, for the sentence that says what it was converted from.
 */
export function containerOf(name, matroska) {
  const ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (matroska) return ext === 'webm' ? 'webm' : 'mkv';
  if (ext === 'mov' || ext === 'qt') return 'mov';
  if (ext === 'm4v') return 'm4v';
  return 'mp4';
}

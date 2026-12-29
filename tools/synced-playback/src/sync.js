/**
 * Keeping several players on the same moment.
 *
 * Every device has a clock of its own that started when its page did. A guest
 * asks the host what time it is, a few times, and believes the answer that
 * came back fastest: half of a short round trip is the smallest thing there is
 * to be wrong about. After that "play" is not an order but an appointment.
 */

/** @param {{sent: number, heard: number, host: number}[]} samples */
export function clockOffset(samples) {
  let best = null;
  for (const { sent, heard, host } of samples) {
    const trip = heard - sent;
    if (!(trip >= 0) || !Number.isFinite(host)) continue;
    if (!best || trip < best.trip) best = { trip, offset: host - (sent + heard) / 2 };
  }
  return best;
}

/** Where the media should be at `now`, both in the host's milliseconds. */
export function positionAt(state, now, duration = Infinity) {
  if (!state.playing) return state.position;
  const position = state.position + Math.max(0, now - state.at) / 1000;
  if (state.loop && Number.isFinite(duration) && duration > 0) return position % duration;
  return Math.min(position, duration);
}

/**
 * What to do about being `ahead` seconds out. A nudge of the speed cannot be
 * heard; a jump can, so it is kept for differences that already can be.
 */
export function correction(ahead) {
  const size = Math.abs(ahead);
  if (size > 0.35) return { jump: true, rate: 1 };
  if (size < 0.012) return { jump: false, rate: 1 };
  const nudge = Math.min(0.06, Math.max(0.004, size * 0.35));
  return { jump: false, rate: ahead > 0 ? 1 - nudge : 1 + nudge };
}

export function readState(data) {
  const { playing, position, at, loop } = data ?? {};
  if (typeof playing !== 'boolean' || !Number.isFinite(position) || position < 0 || !Number.isFinite(at)) return null;
  return { playing, position, at, loop: loop === true };
}

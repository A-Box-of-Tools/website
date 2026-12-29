/**
 * The arithmetic of a run, with no network in it.
 *
 * Every figure is worked out from what arrived. A sender knows only how fast
 * it could fill a buffer, which on a fast page and a slow network is a number
 * about the page.
 */

/** Middle value, which one stalled packet cannot drag the way a mean can be. */
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Round trips in the order they were sent, with a gap where one never came
 * back. Jitter is the average change between neighbours that both did, as
 * RFC 3550 means the word.
 */
export function latency(trips) {
  const answered = trips.filter((trip) => trip !== null);
  let moved = 0, pairs = 0;
  for (let i = 1; i < trips.length; i += 1) {
    if (trips[i] === null || trips[i - 1] === null) continue;
    moved += Math.abs(trips[i] - trips[i - 1]);
    pairs += 1;
  }
  return {
    median: median(answered),
    jitter: pairs ? moved / pairs : null,
    loss: trips.length ? (trips.length - answered.length) / trips.length : null,
  };
}

/**
 * Bits a second between two readings of a running total. The first part of a
 * transfer is a connection finding its speed, so `skip` milliseconds of it are
 * left out unless that would leave nothing.
 *
 * @param {{at: number, bytes: number}[]} samples
 */
export function throughput(samples, skip = 1500) {
  if (samples.length < 2) return 0;
  const start = samples[0].at + skip;
  const from = samples.findIndex((sample) => sample.at >= start);
  const first = samples[from > 0 && from < samples.length - 1 ? from : 0];
  const last = samples[samples.length - 1];
  return last.at > first.at ? ((last.bytes - first.bytes) * 8000) / (last.at - first.at) : 0;
}

/**
 * Which sentence a result deserves. Loss and delay come first, because a call
 * that breaks up on a fast network is what somebody is usually here about.
 */
export function verdict({ down, up, idle, busy, loss }, plan = 0) {
  const slow = Math.min(down, up) / 1e6;
  if (loss !== null && loss >= 0.03) return 'verdict.loss';
  if (idle !== null && busy !== null && busy > 150 && busy > idle * 4) return 'verdict.queue';
  if (plan > 0) return slow >= plan ? 'verdict.plan-ok' : 'verdict.plan-slow';
  if (slow >= 200) return 'verdict.fast';
  if (slow >= 50) return 'verdict.good';
  if (slow >= 15) return 'verdict.fair';
  return 'verdict.slow';
}

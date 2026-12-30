/** A series is planned over the whole clip before any picture is decoded. */
export const SERIES_LIMIT = 500;

export function distinctFrameTimes(order) {
  return order.every((frame, index) => Number.isFinite(frame.time)
    && (!index || frame.time > order[index - 1].time));
}

export function seriesPlan({ order, duration = 0, every }) {
  if (!Number.isFinite(every) || every < 0.1) return null;
  const indexes = [];
  if (order?.length) {
    if (!distinctFrameTimes(order)) return null;
    const start = Math.max(0, order[0].time);
    const end = order.at(-1).time;
    let mark = 0;
    let count = 0;
    let first = null;
    let last = null;
    let index = 0;
    let previous = -1;
    // Skip straight to the next distinct frame's first interval mark. Sparse
    // clips must not require one iteration for every tenth of a second held.
    while (start + mark * every <= end + 1e-9) {
      const at = start + mark * every;
      while (index + 1 < order.length && order[index + 1].time <= at) index++;
      if (index !== previous) {
        count++;
        first ??= order[index].time;
        last = order[index].time;
        if (indexes.length < SERIES_LIMIT) indexes.push(index);
        previous = index;
      }
      if (index + 1 === order.length) break;
      mark = Math.max(mark + 1, Math.ceil((order[index + 1].time - start) / every));
    }
    return { count, first, last, indexes, overflow: count > SERIES_LIMIT };
  }
  if (!(duration > 0) || !Number.isFinite(duration)) return null;
  const count = Math.floor(duration / every + 1e-9) + 1;
  return { count, first: 0, last: (count - 1) * every, overflow: count > SERIES_LIMIT };
}

export function coveringInterval(end) {
  return Math.max(0.1, Math.ceil(end / (SERIES_LIMIT - 1) * 1000) / 1000);
}

/**
 * The place in the list of the frame somebody typed the number of, or null for
 * something that is not a number. People count frames from one and the list
 * from zero. A number past either end goes to that end, because "the last one"
 * is what a number too big for the clip is most often after.
 *
 * @param {string} typed
 * @param {number} count
 * @returns {number|null}
 */
export function frameFromNumber(typed, count) {
  const number = Number(typed);
  if (!String(typed).trim() || !Number.isFinite(number) || count < 1) return null;
  return Math.max(0, Math.min(Math.trunc(number), count) - 1);
}

/**
 * The list of codes, as plain data.
 *
 * A code is told apart by what it says and the kind of symbol that said it.
 * What a second sighting means depends on the job: a stocktake counts it, a
 * loan desk wants a second row, and a register of unique items wants neither.
 */
export const REPEATS = ['count', 'row', 'ignore'];
export const LIMIT = 20000;
const MAX_TEXT = 4096;

/** What the standards call their symbols. The phone sends one of these ids. */
export const FORMATS = {
  qr: 'QR code', ean13: 'EAN-13', ean8: 'EAN-8', upca: 'UPC-A', upce: 'UPC-E', itf14: 'ITF-14', itf: 'Interleaved 2 of 5',
  code128: 'Code 128', code39: 'Code 39', code93: 'Code 93', codabar: 'Codabar', aztec: 'Aztec', datamatrix: 'Data Matrix',
  pdf417: 'PDF417', typed: '',
};

/** A scan as it arrives from the other device, or null when it is not one. */
export function readScan(data) {
  if (typeof data?.id !== 'string' || !/^[a-f0-9]{16}$/.test(data.id)) return null;
  if (typeof data.text !== 'string' || !data.text.length || data.text.length > MAX_TEXT) return null;
  if (typeof data.format !== 'string' || !Object.hasOwn(FORMATS, data.format)) return null;
  return { id: data.id, text: data.text, format: data.format };
}

export function createList() {
  let rows = [];
  let next = 1;
  // A phone that never heard "got it" sends the scan again. The id is what
  // stops that from counting an item twice.
  const heard = new Set();
  return {
    get rows() { return rows; },
    get items() { return rows.reduce((sum, row) => sum + row.count, 0); },
    /** @returns {{row: object|null, what: 'new'|'counted'|'ignored'|'heard'|'full'}} */
    add(scan, { repeats = 'count', from = '', at = Date.now() } = {}) {
      if (heard.has(scan.id)) return { row: null, what: 'heard' };
      const same = rows.find((row) => row.text === scan.text && row.format === scan.format);
      if (same && repeats !== 'row') {
        heard.add(scan.id);
        if (repeats === 'ignore') return { row: same, what: 'ignored' };
        same.count += 1;
        same.at = at;
        return { row: same, what: 'counted' };
      }
      if (rows.length >= LIMIT) return { row: null, what: 'full' };
      heard.add(scan.id);
      const row = { key: next++, text: scan.text, format: scan.format, count: 1, at, from };
      rows.push(row);
      return { row, what: 'new' };
    },
    count(key, count) {
      const row = rows.find((entry) => entry.key === key);
      if (row && Number.isSafeInteger(count) && count >= 1 && count <= 999999) row.count = count;
      return row ?? null;
    },
    remove(key) { rows = rows.filter((row) => row.key !== key); },
    clear() { rows = []; },
  };
}

const quote = (cell) => (/[",\r\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);

/**
 * One cell a spreadsheet will leave alone.
 *
 * A code is text somebody else printed. One that begins like a formula is
 * given the apostrophe that makes it text again. With `asText`, a run of
 * digits is written as a text formula, because Excel otherwise turns a
 * thirteen digit barcode into 9.78E+12 and drops the zeros in front of others.
 */
export function cell(value, asText = false) {
  const text = String(value);
  if (asText && /^\d+$/.test(text)) return quote(`="${text}"`);
  return quote(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
}

export function toCsv(rows, headers, { asText = false, name = (row) => row.format } = {}) {
  const lines = rows.map((row) => [cell(row.text, asText), String(row.count), cell(name(row)),
    new Date(row.at).toISOString(), cell(row.from)].join(','));
  return [headers.map((head) => cell(head)).join(','), ...lines, ''].join('\r\n');
}

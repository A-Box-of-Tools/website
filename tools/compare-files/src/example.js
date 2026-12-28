/**
 * Two versions of a made-up letting agreement, for "Try an example".
 *
 * A contract, because that is what is sent back with "only small changes". The
 * second version has one of each kind: a number, a sentence that is gone, one
 * that is new, and a paragraph that moved.
 */

import { PdfWriter } from './shared/pdf-page-writer.js';

const PARTIES = 'This agreement is made between Linden Row Lettings, the owner, and Sample Tenant, the tenant, for the flat at 12 Example Street.';
const PETS = 'Pets. The tenant may keep one cat or one small dog. Any damage it does is paid for by the tenant.';
const REPAIRS = 'Repairs. The owner keeps the roof, the walls, the heating and the water pipes in good order. The tenant reports a fault within a week of noticing it.';
const ENTRY = 'Entry. The owner may enter the flat to inspect it after giving 48 hours of notice in writing.';

const rent = (amount, day) => `Rent. The rent is ${amount} a month, paid by bank transfer on or before day ${day} of each month.`;
const deposit = (amount, more) => `Deposit. The tenant pays a deposit of ${amount} before moving in.${more}`;
const ending = (months) => `Ending. Either side may end this agreement with ${months} months of notice in writing.`;

const BEFORE = [PARTIES, rent('950.00', 5), deposit('950.00', ' It is returned within 14 days of the end of the agreement.'), PETS, REPAIRS, ENTRY, ending('two')];
const AFTER = [PARTIES, rent('985.00', 1), deposit('950.00', ''), REPAIRS, ENTRY, `${ending('three')} The tenant pays for cleaning on leaving.`, PETS];

/** Helvetica's average width is near enough to break a line by. */
function wrap(text, most) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines.at(-1);
    if (line && line.length + word.length + 1 > most) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

function make(name, version, paragraphs) {
  const writer = new PdfWriter();
  const [catalog, pages, font, bold, page, content] = Array.from({ length: 6 }, () => writer.reserve());
  const out = [`BT /F2 20 Tf 64 760 Td (Letting agreement) Tj ET`, `BT /F1 9 Tf 64 742 Td (${version}) Tj ET`];
  let y = 706;
  for (const paragraph of paragraphs) {
    for (const line of wrap(paragraph, 84)) {
      out.push(`BT /F1 11 Tf 64 ${y} Td (${line}) Tj ET`);
      y -= 16;
    }
    y -= 14;
  }
  writer.object(font, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  writer.object(bold, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  writer.stream(content, '', new TextEncoder().encode(out.join('\n')));
  writer.object(page, `<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`);
  writer.object(pages, `<< /Type /Pages /Count 1 /Kids [${page} 0 R] >>`);
  writer.object(catalog, `<< /Type /Catalog /Pages ${pages} 0 R >>`);
  return new File([writer.finish({ root: catalog })], name, { type: 'application/pdf' });
}

export const exampleFiles = () => [
  make('agreement.pdf', 'Draft 1', BEFORE),
  make('agreement-returned.pdf', 'Draft 2', AFTER),
];

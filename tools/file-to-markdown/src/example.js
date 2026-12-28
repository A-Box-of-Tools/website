/**
 * A short Word report for "Try an example": headings, a list, a table, a link,
 * a note, and one tracked deletion that has to stay out of the result.
 */

import { makeZip } from './shared/zip.js';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

const run = (text, look = '') => `<w:r>${look && `<w:rPr>${look}</w:rPr>`}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const para = (inside, props = '') => `<w:p>${props && `<w:pPr>${props}</w:pPr>`}${inside}</w:p>`;
const heading = (level, text) => para(run(text), `<w:pStyle w:val="Heading${level}"/>`);
const item = (id, inside, level = 0) => para(inside, `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${id}"/></w:numPr>`);
const row = (...cells) => `<w:tr>${cells.map((cell) => `<w:tc>${para(run(cell))}</w:tc>`).join('')}</w:tr>`;

const BODY = [
  heading(1, 'Bike workshop: spring report'),
  para(run('The workshop opened on ') + run('three evenings a week', '<w:b/>') + run(' this spring. ')
    + `<w:del w:id="1" w:author="A">${'<w:r><w:delText>We should not mention the broken door. </w:delText></w:r>'}</w:del>`
    + run('Visitors brought 214 bikes, and 187 left in working order.') + '<w:r><w:footnoteReference w:id="2"/></w:r>'),
  heading(2, 'What was repaired'),
  `<w:tbl>${row('Repair', 'Bikes', 'Share')}${row('Punctures', '96', '45%')}${row('Brakes', '61', '29%')}${row('Gears', '57', '27%')}</w:tbl>`,
  heading(2, 'What we need next'),
  item(1, run('Two more repair stands')),
  item(1, run('Spare parts:')),
  item(1, run('inner tubes, all sizes'), 1),
  item(1, run('brake pads'), 1),
  item(1, run('A volunteer for ') + run('Thursdays', '<w:i/>')),
  para(run('The full figures are on ') + `<w:hyperlink r:id="rId9">${run('the workshop page')}</w:hyperlink>${run('.')}`),
].join('');

const level = (at, format) => `<w:lvl w:ilvl="${at}"><w:start w:val="1"/><w:numFmt w:val="${format}"/></w:lvl>`;
const style = (at) => `<w:style w:type="paragraph" w:styleId="Heading${at}"><w:name w:val="heading ${at}"/><w:pPr><w:outlineLvl w:val="${at - 1}"/></w:pPr><w:rPr><w:b/></w:rPr></w:style>`;
const relation = (id, type, target, more = '') => `<Relationship Id="${id}" Type="${REL}/${type}" Target="${target}"${more}/>`;
const relationships = (...each) => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${each.join('')}</Relationships>`;

/** The parts of a Word file around a body, for the example and the tests. */
export function wordFile(name, body, { extra = '' } = {}) {
  const parts = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
    '_rels/.rels': relationships(relation('rId1', 'officeDocument', 'word/document.xml')),
    'word/document.xml': `${HEAD}<w:document ${W}><w:body>${body}</w:body></w:document>`,
    'word/_rels/document.xml.rels': relationships(relation('rId1', 'styles', 'styles.xml'), relation('rId2', 'numbering', 'numbering.xml'), relation('rId3', 'footnotes', 'footnotes.xml'), relation('rId9', 'hyperlink', 'https://workshop.example/figures', ' TargetMode="External"')),
    'word/styles.xml': `${HEAD}<w:styles ${W}>${style(1)}${style(2)}${extra}</w:styles>`,
    'word/numbering.xml': `${HEAD}<w:numbering ${W}><w:abstractNum w:abstractNumId="0">${level(0, 'decimal')}${level(1, 'bullet')}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
    'word/footnotes.xml': `${HEAD}<w:footnotes ${W}><w:footnote w:id="2">${para(run('The rest needed parts that had to be ordered.'))}</w:footnote></w:footnotes>`,
  };
  return pack(name, parts);
}

export function pack(name, parts) {
  const blob = makeZip(Object.entries(parts).map(([path, text]) => ({ name: path, data: new TextEncoder().encode(text) })));
  return new File([blob], name);
}

export const makeExample = () => wordFile('spring-report.docx', BODY);

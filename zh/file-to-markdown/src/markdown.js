/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const ANYWHERE=/[\\`*[\]<]/g;
export function escapeText(text){
return text
.replace(ANYWHERE,'\\$&')
.replace(/(^|[^\p{L}\p{N}])_|_(?=$|[^\p{L}\p{N}])/gu,(match,before='')=>`${before}\\_`)
.replace(/&(?=#?\w+;)/g,'\\&')
.replace(/~~/g,'\\~~');
}
export function escapeLine(line){
return line
.replace(/^(\s*)(#{1,6}(?=\s|$)|[-+](?=\s|$)|>|={2,}\s*$|-{3,}\s*$|\|)/,'$1\\$2')
.replace(/^(\s*\d{1,9})([.)])(?=\s|$)/,'$1\\$2');
}
export function linkTarget(address){
const clean=address.trim();
if(!/^(?:https?:|mailto:|tel:|#)/i.test(clean)||/\s/.test(clean))return null;
return clean.replace(/[()<>\\]/g,(each)=>`%${each.charCodeAt(0).toString(16).toUpperCase()}`);
}
export function emphasise(text,{bold=false,italic=false,strike=false}={}){
const[,before,inside,after]=/^(\s*)([\s\S]*?)(\s*)$/.exec(text);
if(!inside||!(bold||italic||strike))return text;
const mark=`${bold ? '**' : ''}${italic ? '*' : ''}`;
const styled=`${mark}${inside}${[...mark].reverse().join('')}`;
return`${before}${strike ? `~~${styled}~~` : styled}${after}`;
}
export function table(rows){
const width=Math.max(0,...rows.map((row)=>row.length));
if(!rows.length||!width)return'';
const line=(cells)=>`| ${Array.from({ length: width }, (_, at) => (cells[at] ?? '')
    .replace(/\|/g, '\\|').replace(/\s*\n\s*/g, '<br>').trim()).join(' | ')} |`
;
const[head,...rest]=rows;
return[line(head),`|${' --- |'.repeat(width)}`,...rest.map(line)].join('\n');
}
export const join=(blocks)=>`${blocks.map((block) => block.replace(/\s+$/, '')).filter(Boolean).join('\n\n')}\n`;

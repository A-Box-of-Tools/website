/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{
findSensitive,placeholders,replaceHits,settle,valueFinder,
}from'./shared/sensitive-text.js?v=1efbc20c9a';
export const idOf=(kind,value)=>`${kind}\n${value}`;
export const wordFor=(kind)=>placeholders().for(kind,'x').slice(1,-3);
const LABEL_LIKE=/[A-Z]+(?:_[A-Z]+)*_\d+/g;
export function labeller(kept,source=''){
const given=new Map(kept.map((entry)=>[idOf(entry.kind,entry.value),entry]));
const taken=new Set([...kept.map((entry)=>entry.label),...(source.match(LABEL_LIKE)??[])]);
const next=new Map();
return{
for(kind,value){
const id=idOf(kind,value);
if(!given.has(id)){
const word=wordFor(kind);
let number=next.get(word)??1;
while(taken.has(`${word}_${number}`))number+=1;
next.set(word,number+1);
taken.add(`${word}_${number}`);
given.set(id,{label:`${word}_${number}`,kind,value});
}
return`[${given.get(id).label}]`;
},
list:()=>[...given.values()],
};
}
const onlyInPlace=(entry)=>entry.kind==='user';
export function scan(text,known){
const everywhere=valueFinder(known.filter((entry)=>!onlyInPlace(entry)));
const hits=settle([...findSensitive(text),...everywhere(text)]);
const rows=new Map();
for(const hit of hits){
const id=idOf(hit.kind,hit.value);
if(rows.has(id)){rows.get(id).sure||=hit.sure;continue;}
rows.set(id,{
id,
kind:hit.kind,
value:hit.value,
sure:hit.sure,
before:text.slice(Math.max(0,hit.from-40),hit.from),
after:text.slice(hit.to,hit.to+40),
});
}
return[...rows.values()];
}
export function hitsFor(text,chosen){
const wanted=new Set(chosen.map((row)=>row.id));
return settle([
...findSensitive(text).filter((hit)=>wanted.has(idOf(hit.kind,hit.value))),
...valueFinder(chosen.filter((row)=>!onlyInPlace(row)))(text),
]);
}
export function clean(text,chosen,labels){
const out=replaceHits(text,hitsFor(text,chosen),(hit)=>labels.for(hit.kind,hit.value));
const left=chosen.filter((row)=>!onlyInPlace(row)&&valueFinder([row])(out).length);
return{text:out,left:left.map((row)=>row.value)};
}
const RETURNED=/\\?[[【［][ \t]*([A-Za-z]+(?:(?:\\?_|[ -])[A-Za-z]+)*)[ \t]*(?:\\?_|[ \t-])[ \t]*(\d{1,6})[ \t]*\\?[\]】］]|(?<![A-Za-z0-9_])([A-Z]+(?:\\?_[A-Z]+)*)\\?_(\d{1,6})(?![A-Za-z0-9_])/g;
export function restore(answer,entries){
const known=new Map(entries.map((entry)=>[entry.label,entry.value]));
const words=new Set(entries.map((entry)=>entry.label.replace(/_\d+$/,'')));
const pieces=[];
const unknown=new Set();
let restored=0;
let at=0;
for(const match of answer.matchAll(RETURNED)){
const bracketed=match[1]!==undefined;
const word=(match[1]??match[3]).replace(/\\?_|[ -]/g,'_').toUpperCase();
const label=`${word}_${Number(match[2] ?? match[4])}`;
if(!known.has(label)){
if(bracketed&&(words.has(word)||match[0]===`[${label}]`))unknown.add(`[${label}]`);
continue;
}
pieces.push({text:answer.slice(at,match.index)},{text:known.get(label),label});
at=match.index+match[0].length;
restored+=1;
}
pieces.push({text:answer.slice(at)});
return{pieces:pieces.filter((piece)=>piece.text),restored,unknown:[...unknown]};
}
const FORMAT='abox.tools labels';
export const writeLabels=(entries)=>`${JSON.stringify({ format: FORMAT, labels: entries }, null, 2)}\n`;
export function readLabels(text,kept){
let file;
try{file=JSON.parse(text);}catch{throw new Error('labels.format');}
if(file?.format!==FORMAT||!Array.isArray(file.labels))throw new Error('labels.format');
const byLabel=new Map(kept.map((entry)=>[entry.label,entry]));
const byValue=new Map(kept.map((entry)=>[idOf(entry.kind,entry.value),entry]));
for(const{label,kind,value}of file.labels){
if(typeof kind!=='string'||typeof value!=='string'||!value
||!/^[A-Z]+(?:_[A-Z]+)*_[1-9]\d{0,5}$/.test(label)
||label.replace(/_\d+$/,'')!==wordFor(kind))throw new Error('labels.format');
const id=idOf(kind,value);
if((byLabel.get(label)??{value}).value!==value
||(byValue.get(id)??{label}).label!==label)throw new Error('labels.clash');
const entry={label,kind,value};
byLabel.set(label,entry);
byValue.set(id,entry);
}
return[...byLabel.values()];
}

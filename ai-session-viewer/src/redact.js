/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{
findSensitive,placeholders,replaceHits,settle,valueFinder,
}from'./shared/sensitive-text.js?v=33531bbc08';
import{workCheckpoint}from'./shared/cooperative-work.js?v=33531bbc08';
const STRING=/"(?:[^"\\]|\\.)*"/g;
const SEALED=/^(?:data:[\w/+.;=-]+,)?[A-Za-z0-9+/_=-]{512,}$/;
const SEALED_KEYS=new Set(['signature','encrypted_content']);
const INLINE_DATA=/data:[\w/+.-]+;base64,[A-Za-z0-9+/_=-]{256,}/g;
export const REMOVED='[DATA_REMOVED]';
const FIELD_NAME=/^[A-Za-z_$][\w$-]{0,40}$/;
const FORMAT_VALUES=new Set(['type','role','subtype','stop_reason','userType']);
const EVERYWHERE=6;
export const idOf=(kind,value)=>`${kind}\n${value}`;
function decode(token){
try{
return JSON.parse(token);
}catch{
return token.slice(1,-1);
}
}
function*strings(line){
if(!line.json){yield{text:line.raw,from:0,to:line.raw.length,broken:true};return;}
let key='';
for(const match of line.raw.matchAll(STRING)){
const from=match.index;
const to=from+match[0].length;
let after=to;
while(/\s/.test(line.raw[after]??''))after+=1;
const text=decode(match[0]);
const isKey=line.raw[after]===':';
yield{text,from,to,isKey,key:isKey?'':key};
key=isKey?text:'';
}
}
export async function findPrivate(lines,{signal}={}){
const checkpoint=workCheckpoint({signal,budgetMs:12});
const rows=new Map();
for(const line of lines){
for(const{text}of strings(line)){
for(const hit of findSensitive(text)){
const id=idOf(hit.kind,hit.value);
const row=rows.get(id);
if(row){
row.count+=1;
row.sure||=hit.sure;
continue;
}
rows.set(id,{
id,
kind:hit.kind,
value:hit.value,
sure:hit.sure,
contextual:hit.contextual,
count:1,
before:text.slice(Math.max(0,hit.from-40),hit.from),
after:text.slice(hit.to,hit.to+40),
});
}
await checkpoint();
}
}
return[...rows.values()];
}
export function redactor(chosen){
const wanted=new Set(chosen.map((row)=>row.id));
const kinds=new Set(chosen.filter((row)=>row.kind!=='term').map((row)=>row.kind));
const names=placeholders();
for(const row of chosen)names.for(row.kind,row.value);
const elsewhere=valueFinder(chosen.filter((row)=>row.kind==='term'
||(!row.contextual&&row.value.length>=EVERYWHERE)));
const hits=(text)=>settle([
...(kinds.size?findSensitive(text,{kinds}).filter((hit)=>wanted.has(idOf(hit.kind,hit.value))):[]),
...elsewhere(text),
]);
return{
hits,
placeholder:(hit)=>names.for(hit.kind,hit.value),
apply:(text)=>replaceHits(text,hits(text),(hit)=>names.for(hit.kind,hit.value)),
};
}
export function redactLine(line,worker,{unseal=true}={}){
let out='';
let at=0;
for(const part of strings(line)){
if(part.broken)return clean(part.text,worker,unseal);
if(part.key&&FORMAT_VALUES.has(part.key)&&FIELD_NAME.test(part.text))continue;
let next;
if(unseal&&!part.isKey&&(SEALED.test(part.text)||(SEALED_KEYS.has(part.key)&&part.text))){
next=REMOVED;
}else if(part.isKey&&FIELD_NAME.test(part.text)){
const found=worker.hits(part.text).filter((hit)=>hit.kind==='token');
next=replaceHits(part.text,found,worker.placeholder);
}else{
next=clean(part.text,worker,unseal);
}
if(next===part.text)continue;
out+=line.raw.slice(at,part.from)+JSON.stringify(next);
at=part.to;
}
return out+line.raw.slice(at);
}
function clean(text,worker,unseal){
return worker.apply(unseal?text.replace(INLINE_DATA,REMOVED):text);
}
export async function redactFile(lines,worker,{unseal=true,signal}={}){
const checkpoint=workCheckpoint({signal,budgetMs:12});
const out=[];
for(const line of lines){
out.push(redactLine(line,worker,{unseal}));
await checkpoint();
}
return`${out.join('\n')}\n`;
}
export function leftBehind(output,chosen){
const left=new Set();
for(const row of chosen){
if(row.kind!=='term'&&(row.contextual||row.value.length<EVERYWHERE))continue;
if(valueFinder([row])(output).length)left.add(row.value);
}
const contextual=new Set(chosen.filter((row)=>row.contextual).map((row)=>row.id));
if(contextual.size){
for(const hit of findSensitive(output,{kinds:['user']})){
if(contextual.has(idOf(hit.kind,hit.value)))left.add(hit.value);
}
}
return[...left];
}

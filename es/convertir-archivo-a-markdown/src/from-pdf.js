/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{escapeLine,escapeText,join,table}from'./markdown.js?v=4fd63da130';
import{PdfDocument}from'./shared/pdf-reader.js?v=4fd63da130';
import{chunksOf,median,pageRuns,splitRegions}from'./shared/pdf-layout.js?v=4fd63da130';
import{cellsOf,findTables}from'./shared/pdf-tables.js?v=4fd63da130';
import{pagesOf,readPage}from'./shared/pdf-text.js?v=4fd63da130';
const pause=()=>new Promise((done)=>setTimeout(done,0));
const HEADING=1.12;
const HEADING_LENGTH=160;
const BULLET=/^[\u2022\u2023\u25aa\u25ab\u25cf\u25cb\u25e6\u2043\u2219\u00b7\uf0b7\uf0a7\u2013\u2014-]$/;
const NUMBER=/^(?:\(?\d{1,3}[.)]|\(?[a-z][.)])$/i;
const ALONE=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\u3000-\u303f\uff00-\uffef]/u;
export async function fromPdf(bytes,{signal,onProgress=()=>{},marks=false}={}){
const doc=await PdfDocument.open(bytes);
const list=pagesOf(doc);
if(!list.length)throw new Error('read.nopages');
const pages=[];
let unreadable=0;
let deadline=performance.now()+24;
for(const[at,dict]of list.entries()){
signal?.throwIfAborted();
const page=await readPage(doc,dict,at+1);
unreadable+=page.unreadable;
pages.push(pageRuns(page));
if(performance.now()>deadline){
onProgress(at+1,list.length);
await pause();
deadline=performance.now()+24;
}
}
const{markdown,repeated}=writePages(pages,{marks});
const empty=pages.flatMap((lines,at)=>(lines.length?[]:[at+1]));
const notes=[];
if(empty.length===pages.length)notes.push({key:'pdf.scan'});
else if(empty.length)notes.push({key:'pdf.empty',pages:empty});
if(unreadable)notes.push({key:'pdf.unreadable'});
if(repeated)notes.push({key:'pdf.repeated',count:repeated});
return{markdown:empty.length===pages.length?'':markdown,notes};
}
const textOf=(line)=>runText(line.runs);
const runText=(runs)=>runs.reduce((text,run)=>(text?glue(text,run.text):run.text),'');
function glue(left,right){
return ALONE.test(left.at(-1))&&ALONE.test(right[0])?left+right:`${left} ${right}`;
}
export function writePages(pages,{marks=false}={}){
const furniture=findFurniture(pages);
const kept=pages.map((lines)=>lines.filter((line)=>!furniture.has(line)));
const usual=usualSize(kept);
const levels=headingSizes(kept,usual);
const blocks=[];
kept.forEach((lines,at)=>{
if(marks)blocks.push({kind:'mark',text:`<!-- page ${at + 1} -->`});
for(const region of splitColumns(lines).flatMap((part)=>splitRegions(part))){
const found=region.length?readRegion(region,usual,levels):[];
if(found.length)found[0].first=true;
blocks.push(...found);
}
});
return{markdown:join(joinBroken(blocks).map(write)),repeated:furniture.size};
}
function findFurniture(pages){
const found=new Set();
if(pages.length<3)return found;
const seen=new Map();
pages.forEach((lines,page)=>{
const edge=new Set([...lines.slice(0,2),...lines.slice(-2)]);
for(const line of edge){
const key=`${textOf(line).replace(/\d+/g, '#')}@${Math.round(line.y / 6)}`;
if(!seen.has(key))seen.set(key,[]);
seen.get(key).push({page,line});
}
});
for(const[key,places]of seen){
if(new Set(places.map((each)=>each.page)).size<Math.max(3,pages.length*0.4))continue;
const words=/\p{L}{3}/u.test(key.replace(/@.*$/,'').replace(/\b(?:page|seite|p\u00e1gina|of|von)\b/gi,''));
places.slice(words?1:0).forEach((each)=>found.add(each.line));
}
return found;
}
const GUTTER=8;
const COLUMN_LINES=5;
const COLUMN_TEXT=18;
export function splitColumns(lines){
if(lines.length<COLUMN_LINES||lines.length>600)return[lines];
let best=null;
for(let from=0;from<lines.length;from+=1){
const band=growBand(lines,from);
if(band&&(!best||band.to-band.from>best.to-best.from))best=band;
}
if(!best)return[lines];
const middle=(best.low+best.high)/2;
const west=[];
const east=[];
for(const line of lines.slice(best.from,best.to)){
const[left,right]=halves(line,middle);
if(left.length)west.push({...line,runs:left});
if(right.length)east.push({...line,runs:right});
}
return[
...splitColumns(lines.slice(0,best.from)),...splitColumns(west),
...splitColumns(east),...splitColumns(lines.slice(best.to)),
].filter((part)=>part.length);
}
function halves(line,middle){
return[line.runs.filter((run)=>run.x1<=middle),line.runs.filter((run)=>run.x1>middle)];
}
function growBand(lines,from){
let low=-Infinity;
let high=Infinity;
let to=from;
for(;to<lines.length;to+=1){
if(to>from&&lines[to-1].y-lines[to].y>lines[to].height*4)break;
const runs=[...lines[to].runs].sort((a,b)=>a.x0-b.x0);
const gaps=[[-Infinity,runs[0].x0]];
let reach=runs[0].x1;
for(const run of runs.slice(1)){
if(run.x0-reach>=GUTTER)gaps.push([reach,run.x0]);
reach=Math.max(reach,run.x1);
}
gaps.push([reach,Infinity]);
const open=(to===from?gaps.slice(1,-1):gaps)
.map(([a,b])=>[Math.max(a,low),Math.min(b,high)])
.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]))[0];
if(!open||open[1]-open[0]<GUTTER)break;
[low,high]=open;
}
const west=[];
const east=[];
for(const line of lines.slice(from,to)){
const[left,right]=halves(line,(low+high)/2);
if(left.length)west.push(runText(left).length);
if(right.length)east.push(runText(right).length);
}
const prose=(side)=>side.length>=COLUMN_LINES&&median(side)>=COLUMN_TEXT;
if(!prose(west)||!prose(east))return null;
while(from>0){
const{runs,y,height}=lines[from-1];
const beside=runs.every((run)=>run.x1<=low+1)||runs.every((run)=>run.x0>=high-1);
if(!beside||y-lines[from].y>height*1.6)break;
from-=1;
}
return{from,to,low,high};
}
function usualSize(pages){
const letters=new Map();
for(const line of pages.flat()){
const size=Math.round(line.height*2)/2;
letters.set(size,(letters.get(size)??0)+textOf(line).length);
}
return[...letters].sort((a,b)=>b[1]-a[1])[0]?.[0]??0;
}
function headingSizes(pages,usual){
const sizes=new Set();
for(const line of pages.flat()){
if(line.height>=usual*HEADING&&textOf(line).length<=HEADING_LENGTH)sizes.add(Math.round(line.height));
}
return[...sizes].sort((a,b)=>b-a);
}
function itemOf(line){
const[first,...rest]=[...line.runs].sort((a,b)=>a.x0-b.x0);
if(!rest.length)return null;
if(BULLET.test(first.text))return{mark:'-',x:first.x0,text:runText(rest)};
if(NUMBER.test(first.text))return{mark:/^\d/.test(first.text)?first.text.replace(')','.'):'-',x:first.x0,text:/^\d/.test(first.text)?runText(rest):runText([first,...rest])};
return null;
}
function readRegion(lines,usual,levels){
const items=new Map(lines.map((line)=>[line,itemOf(line)]).filter(([,item])=>item));
const tables=new Map();
for(const found of findTables([{number:1,lines:lines.filter((line)=>!items.has(line))}])){
if(!looksLikeTable(found))continue;
for(const block of found.blocks)tables.set(block.lines[0],{rows:block.lines,columns:found.columns});
}
const steps=lines.slice(1).map((line,at)=>lines[at].y-line.y).filter((step)=>step>0);
const leading=Math.min(median(steps)||usual*1.2,usual*1.8);
const right=Math.max(...lines.map((line)=>line.runs.at(-1).x1));
const left=Math.min(...lines.map((line)=>line.runs[0].x0));
const blocks=[];
const skip=new Set();
let last=null;
for(const line of lines){
if(skip.has(line))continue;
const grid=tables.get(line);
if(grid){
grid.rows.forEach((row)=>skip.add(row));
blocks.push({kind:'table',rows:rowsOf(grid)});
last=null;
continue;
}
const text=textOf(line);
const size=Math.round(line.height);
const gap=last?last.y-line.y:Infinity;
const open=blocks.at(-1);
if(line.height>=usual*HEADING&&text.length<=HEADING_LENGTH&&/[\p{L}\p{N}]/u.test(text)){
const level=Math.min(6,levels.indexOf(size)+1)||6;
if(last&&open?.kind==='heading'&&open.level===level&&gap<line.height*1.6)open.text=glue(open.text,text);
else blocks.push({kind:'heading',level,text});
last=line;
continue;
}
const item=items.get(line);
if(item){
blocks.push({kind:'item',mark:item.mark,x:item.x,text:item.text,inner:line.runs[1].x0});
last=line;
continue;
}
const near=last&&gap<=leading*1.35&&Math.abs(line.height-last.height)<usual*0.2;
const indented=last&&line.runs[0].x0>last.runs[0].x0+usual*0.8;
const short=last&&last.runs.at(-1).x1<right-(right-left)*0.25;
if(near&&open?.kind==='item'&&line.runs[0].x0>open.x+2)open.text=continued(open.text,text);
else if(near&&open?.kind==='text'&&!indented&&!short)open.text=continued(open.text,text);
else blocks.push({kind:'text',text});
last=line;
}
return blocks;
}
function continued(text,more){
if(/\p{Ll}[-\u2010\u00ad]$/u.test(text)&&/^\p{Ll}/u.test(more))return text.slice(0,-1)+more;
return glue(text,more);
}
function looksLikeTable({blocks,columns}){
const lines=blocks.flatMap((block)=>block.lines);
if(columns.length<2||lines.length<2)return false;
const grid=lines.filter((line)=>chunksOf(line).length>=2);
const cells=grid.flatMap((line)=>chunksOf(line).map((chunk)=>chunk.text.length));
return grid.length>=lines.length*0.6&&median(cells)<=40;
}
function rowsOf({rows,columns}){
const out=[];
let last=null;
for(const line of rows){
const cells=cellsOf(line,columns);
const full=cells.filter(Boolean).length;
if(last&&full===1&&columns.length>2&&last.y-line.y<line.height*1.3){
const at=cells.findIndex(Boolean);
out.at(-1)[at]=out.at(-1)[at]?glue(out.at(-1)[at],cells[at]):cells[at];
}else out.push(cells);
last=line;
}
return out;
}
function joinBroken(blocks){
const out=[];
for(const block of blocks){
const at=out.findLastIndex((each)=>each.kind!=='mark');
const before=out[at];
if(block.first&&block.kind==='text'&&before?.kind==='text'
&&/[\p{L},;-]$/u.test(before.text)&&/^\p{Ll}/u.test(block.text)&&before.text.length>60){
before.text=continued(before.text,block.text);
}else out.push(block);
}
return out.reduce((all,block)=>{
const last=all.at(-1);
if(block.kind==='item'&&last?.kind==='list')last.items.push(block);
else all.push(block.kind==='item'?{kind:'list',items:[block]}:block);
return all;
},[]);
}
function write(block){
switch(block.kind){
case'mark':return block.text;
case'heading':return`${'#'.repeat(block.level)} ${escapeText(block.text)}`;
case'table':return table(block.rows.map((row)=>row.map(escapeText)));
case'list':{
const steps=[...new Set(block.items.map((item)=>Math.round(item.x/6)))].sort((a,b)=>a-b);
return block.items.map((item)=>`${'    '.repeat(Math.min(5, steps.indexOf(Math.round(item.x / 6))))}${item.mark} ${escapeLine(escapeText(item.text))}`).join('\n');
}
default:return escapeLine(escapeText(block.text));
}
}

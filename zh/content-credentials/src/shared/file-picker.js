/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./phrases.js?v=1e2df11bee';
export function wireFilePicker({input,dropzone,onFiles,idleTitle,example}){
const titleEl=dropzone.querySelector('.dropzone-title');
const idle=idleTitle??titleEl?.textContent??'';
const sayWaiting=()=>{
for(const card of document.querySelectorAll('main .card[inert]')){
if(card.querySelector('.card-waiting'))continue;
const line=document.createElement('p');
line.className='card-waiting';
line.textContent=phrase('card.waiting');
const heading=card.querySelector('h2');
if(heading)heading.after(line);
else card.prepend(line);
}
};
const wake=()=>{
for(const card of document.querySelectorAll('main .card[inert]')){
card.dataset.waited='yes';
card.removeAttribute('inert');
}
for(const line of document.querySelectorAll('main .card .card-waiting'))line.remove();
};
const hand=(files)=>{
const picked=Array.from(files??[]);
if(!picked.length)return;
folder.forget();
wake();
onFiles(picked);
};
sayWaiting();
input.addEventListener('change',()=>{
const picked=Array.from(input.files);
input.value='';
hand(picked);
});
const folder=wireFolder({input,hand});
for(const type of['dragenter','dragover']){
dropzone.addEventListener(type,(event)=>{
event.preventDefault();
dropzone.classList.add('dragover');
});
}
for(const type of['dragleave','drop']){
dropzone.addEventListener(type,()=>dropzone.classList.remove('dragover'));
}
const openDropped=async(taken)=>{
const takes=accepts(input.accept);
const files=[];
busy();
try{
for(const each of taken){
if(each.file){
files.push(each.file);
continue;
}
const inside=[];
await walkFolder(each.folder,(file)=>{
if(!takes(file))return true;
inside.push(file);
busy(readingLabel(files.length+inside.length));
return input.multiple;
});
if(inside.length)files.push(...inside);
else if(each.asDropped)files.push(each.asDropped);
}
}finally{
done();
}
hand(files);
};
dropzone.addEventListener('drop',(event)=>{
event.preventDefault();
const taken=dropped(event.dataTransfer);
if(!taken)hand(event.dataTransfer?.files);
else openDropped(taken);
});
window.addEventListener('dragover',(event)=>event.preventDefault());
window.addEventListener('drop',(event)=>event.preventDefault());
const busy=(text)=>{
dropzone.classList.add('busy');
if(titleEl&&text)titleEl.textContent=text;
};
const done=()=>{
dropzone.classList.remove('busy');
if(titleEl)titleEl.textContent=idle;
};
if(example)wireExample({example,hand,busy,done,dropzone});
return{
busy,
done,
arrived:wake,
waiting(){
for(const card of document.querySelectorAll('main .card')){
if(card.dataset.waited==='yes')card.setAttribute('inert','');
}
sayWaiting();
},
};
}
function wireExample({example,hand,busy,done,dropzone}){
const button=document.getElementById('example-button');
if(!button)return;
const holder=button.parentElement;
liftToHeading(holder,dropzone);
const say=(text)=>{
let note=holder.querySelector('.example-note');
if(!note){
note=document.createElement('span');
note.className='example-note';
note.setAttribute('role','status');
holder.append(note);
}
note.textContent=text;
};
button.addEventListener('click',async()=>{
button.disabled=true;
say('');
busy(phrase('example.busy'));
try{
const made=await example();
const files=(Array.isArray(made)?made:[made]).filter(Boolean);
done();
hand(files);
}catch(error){
done();
say(phrase('example.failed'));
console.info('Example unavailable:',error);
}finally{
button.disabled=false;
}
});
}
function liftToHeading(holder,dropzone){
const card=dropzone?.closest('.card');
if(!card||!holder)return;
const fold=card.querySelector(':scope > details.card-note');
const head=card.querySelector(':scope > h2')
??(fold?.querySelector(':scope > summary > h2')?fold:null);
if(!head)return;
const row=document.createElement('div');
row.className='card-head';
head.before(row);
row.append(head,holder);
}
function wireFolder({input,hand}){
const holder=document.getElementById('folder-pick');
const folder=document.getElementById('folder-input');
const note=holder?.querySelector('.folder-note');
const say=(text)=>{
if(note)note.textContent=text;
};
const forget=()=>say('');
if(!holder||!folder||!('webkitdirectory'in folder))return{forget};
holder.hidden=false;
folder.addEventListener('change',()=>{
const chosen=Array.from(folder.files);
folder.value='';
const files=inFolderOrder(chosen.filter(accepts(input.accept)));
if(files.length)hand(files);
else say(phrase('folder.none'));
});
return{forget};
}
export function readingLabel(count){
return phrase(count===1?'reading.one':'reading.many',{count});
}
const ASKED_AT_MOST=100;
function dropped(transfer){
const items=Array.from(transfer?.items??[]).filter((item)=>item.kind==='file');
if(items.length>ASKED_AT_MOST)return null;
const entries=items.map((item)=>item.webkitGetAsEntry?.()??null);
if(!entries.some((entry)=>entry?.isDirectory))return null;
return items
.map((item,at)=>(entries[at]?.isDirectory
?{folder:entries[at],asDropped:item.getAsFile()}
:{file:item.getAsFile()}))
.filter((each)=>each.folder||each.file);
}
const BY_NAME=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const TOGETHER=100;
export async function walkFolder(folder,each){
const children=await childrenOf(folder);
children.sort((a,b)=>BY_NAME.compare(a.name,b.name));
const files=children.filter((child)=>!child.isDirectory);
const folders=children.filter((child)=>child.isDirectory);
for(let at=0;at<files.length;at+=TOGETHER){
const opened=await Promise.all(files.slice(at,at+TOGETHER).map(fileOf));
for(const file of opened){
if(file&&each(file)===false)return false;
}
}
for(const inner of folders){
if(!await walkFolder(inner,each))return false;
}
return true;
}
function childrenOf(folder){
return new Promise((resolve)=>{
const all=[];
const stop=()=>resolve(all);
try{
const reader=folder.createReader();
const more=()=>reader.readEntries((batch)=>{
if(!batch.length){
stop();
return;
}
all.push(...batch);
more();
},stop);
more();
}catch{
stop();
}
});
}
const places=new WeakMap();
export function placeOf(file){
return places.get(file)||file.webkitRelativePath||file.name;
}
function fileOf(entry){
return new Promise((resolve)=>{
try{
entry.file((file)=>{
if(file&&entry.fullPath)places.set(file,entry.fullPath.replace(/^\/+/,''));
resolve(file);
},()=>resolve(null));
}catch{
resolve(null);
}
});
}
export function inFolderOrder(files){
const placed=files.map((file)=>({file,at:(file.webkitRelativePath||file.name).split('/')}));
placed.sort((one,other)=>byPlace(one.at,other.at));
return placed.map((each)=>each.file);
}
function byPlace(one,other){
for(let depth=0;;depth+=1){
const oneIsFile=depth===one.length-1;
const otherIsFile=depth===other.length-1;
if(oneIsFile!==otherIsFile)return oneIsFile?-1:1;
const order=BY_NAME.compare(one[depth],other[depth])
||(one[depth]<other[depth]?-1:Number(one[depth]>other[depth]));
if(order||oneIsFile)return order;
}
}
export function accepts(accept){
const wanted=String(accept??'').toLowerCase().split(',')
.map((token)=>token.trim()).filter(Boolean);
if(!wanted.length||wanted.includes('*/*'))return()=>true;
return(file)=>{
const name=String(file.name).toLowerCase();
const type=String(file.type??'').toLowerCase();
return wanted.some((token)=>{
if(token.startsWith('.'))return name.endsWith(token);
if(token.endsWith('/*'))return type.startsWith(token.slice(0,-1));
return type===token;
});
};
}

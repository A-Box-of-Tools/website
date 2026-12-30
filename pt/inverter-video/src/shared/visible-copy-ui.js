/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./phrases.js?v=185407d9fd';
import{UnsupportedTimeline}from'./mp4-reader.js?v=185407d9fd';
import{makeVisibleCopy,planVisibleCopy}from'./visible-copy.js?v=185407d9fd';
export function wireVisibleCopy({error:errorLine,input,audio=true}){
const panel=document.getElementById('visible-copy');
const text=document.getElementById('visible-copy-text');
const make=document.getElementById('visible-copy-make');
const cancel=document.getElementById('visible-copy-cancel');
const progress=document.getElementById('visible-copy-progress');
const bar=document.getElementById('visible-copy-bar');
const label=document.getElementById('visible-copy-label');
errorLine.after(panel);
let plans=new Map();
let chosen=[];
let turn=0;
let controller=null;
function rest(){
make.hidden=false;
cancel.hidden=true;
progress.hidden=true;
}
function clear(){
turn+=1;
controller?.abort();
controller=null;
plans=new Map();
chosen=[];
panel.hidden=true;
rest();
}
async function offer(file,error,batch=[file]){
if(!(error instanceof UnsupportedTimeline))return;
const mine=turn;
const said=errorLine.textContent;
let plan=null;
try{
plan=await planVisibleCopy(file,{audio});
}catch(reason){
console.info('No visible copy of this file:',reason);
}
if(mine!==turn||!plan)return;
plans.set(file,plan);
chosen=batch;
const copied=[...plans.values()].every((each)=>each.run);
text.textContent=phrase(copied?'visible.offer.copy':'visible.offer.encode',
{name:[...plans.keys()].map((each)=>each.name).join(', ')});
rest();
panel.hidden=false;
if(errorLine.textContent===said)errorLine.hidden=true;
}
function show(fraction){
const percent=Math.round(fraction*100);
bar.style.width=`${percent}%`;
label.textContent=phrase('visible.working',{percent});
}
make.addEventListener('click',async()=>{
if(controller||!plans.size)return;
const mine=turn;
const job=new AbortController();
controller=job;
make.hidden=true;
cancel.hidden=false;
cancel.focus();
progress.hidden=false;
errorLine.hidden=true;
show(0);
try{
const copies=new Map();
for(const[file,plan]of plans){
const done=copies.size;
copies.set(file,await makeVisibleCopy(file,plan,{
signal:job.signal,
onProgress:(fraction)=>{
if(controller===job)show((done+fraction)/plans.size);
},
}));
if(mine!==turn||job.signal.aborted)return;
}
const carrier=new DataTransfer();
for(const file of chosen)carrier.items.add(copies.get(file)??file);
input.files=carrier.files;
input.dispatchEvent(new Event('change',{bubbles:true}));
text.textContent=phrase('visible.done');
make.hidden=true;
panel.hidden=false;
}catch(reason){
if(mine!==turn||job.signal.aborted)return;
console.error(reason);
rest();
errorLine.textContent=phrase('visible.failed');
errorLine.hidden=false;
}finally{
if(controller===job){
controller=null;
if(job.signal.aborted){
rest();
make.focus();
}
}
}
});
cancel.addEventListener('click',()=>controller?.abort());
return{offer,clear};
}

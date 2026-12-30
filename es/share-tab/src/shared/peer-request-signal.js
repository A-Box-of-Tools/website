/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export const KNOCK={
notes:[
{hertz:659.25,starts:0,lasts:0.18},
{hertz:523.25,starts:0.22,lasts:0.3},
],
buzz:[70,90,140],
};
const QUIET_MS=4000;
const REMEMBERED=64;
const NOTICE_MS=3000;
const NOTICED='paired-requests-noticed';
const STORE='abox.pairing-request-sound.v1';
export function createRequestSignal({
panel,
sound=null,
document=panel.ownerDocument,
storage=()=>globalThis.localStorage,
now=()=>Date.now(),
later=(callback,wait)=>setTimeout(callback,wait),
cancel=(timer)=>clearTimeout(timer),
}){
const heading=panel.querySelector('h2, h3, h4');
const option=sound?.toggle.closest('label')??null;
let waiting=new Set();
const unseen=new Set();
const heard=new Set();
let hosting=false;
let lastSound=-Infinity;
let noticeTimer=null;
let ownTitle=null;
let pageTitle=null;
function title(count){
if(ownTitle!==null&&document.title!==ownTitle)ownTitle=pageTitle=null;
if(count===0){
if(ownTitle!==null)document.title=pageTitle;
ownTitle=pageTitle=null;
return;
}
if(ownTitle===null)pageTitle=document.title;
const label=heading?.textContent.trim();
const next=label?`(${count}) ${label} — ${pageTitle}`:`(${count}) ${pageTitle}`;
if(next!==ownTitle)document.title=ownTitle=next;
}
const wanted=()=>Boolean(sound?.toggle.checked);
function knock(fresh){
if(!sound)return;
const unheard=fresh.filter((id)=>!heard.has(id));
if(!unheard.length)return;
for(const id of unheard){
heard.add(id);
if(heard.size>REMEMBERED)heard.delete(heard.values().next().value);
}
if(!wanted())return;
const at=now();
if(at-lastSound<QUIET_MS)return;
lastSound=at;
sound.chime.arm();
sound.chime.play();
}
function notice(){
if(panel.hidden)return;
panel.scrollIntoView?.({block:'nearest',inline:'nearest'});
panel.classList.remove(NOTICED);
void panel.offsetWidth;
panel.classList.add(NOTICED);
cancel(noticeTimer);
noticeTimer=later(()=>panel.classList.remove(NOTICED),NOTICE_MS);
}
function update(ids){
const fresh=ids.filter((id)=>!waiting.has(id));
waiting=new Set(ids);
for(const id of unseen)if(!waiting.has(id))unseen.delete(id);
if(document.hidden)for(const id of fresh)unseen.add(id);
title(waiting.size);
knock(fresh);
}
function arm(){
if(wanted())sound.chime.arm();
}
function host(active){
if(option)option.hidden=!active;
if(Boolean(active)===hosting)return;
hosting=Boolean(active);
if(hosting)return;
sound?.chime.release();
heard.clear();
lastSound=-Infinity;
}
document.addEventListener('visibilitychange',()=>{
if(document.hidden||!unseen.size)return;
unseen.clear();
notice();
});
const view=document.defaultView;
view?.addEventListener('pagehide',()=>title(0));
view?.addEventListener('pageshow',()=>title(waiting.size));
if(sound){
try{
if(storage()?.getItem(STORE)==='off')sound.toggle.checked=false;
}catch{
}
sound.toggle.addEventListener('change',()=>{
try{
if(sound.toggle.checked)storage()?.removeItem(STORE);
else storage()?.setItem(STORE,'off');
}catch{
}
if(!sound.toggle.checked)sound.chime.release();
else if(hosting)sound.chime.arm();
});
document.addEventListener('pointerdown',()=>{if(hosting)arm();},{passive:true});
}
return{update,clear:()=>update([]),arm,host};
}

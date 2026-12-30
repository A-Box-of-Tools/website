/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./shared/phrases.js?v=56acaaaf85';
import{sizeText,durationText}from'./shared/format.js?v=56acaaaf85';
import{messageBox}from'./shared/message-box.js?v=56acaaaf85';
import{wireFilePicker,readingLabel}from'./shared/file-picker.js?v=56acaaaf85';
import{loadImages,decodeFull,releaseItem,sortItems,moveItem}from'./images.js?v=56acaaaf85';
import{drawFrame,isReduced,resolveOutputSize}from'./compose.js?v=56acaaaf85';
import{encodeToMp4,countFrames}from'./encoder.js?v=56acaaaf85';
import{recordToWebm}from'./recorder.js?v=56acaaaf85';
import{hasWebCodecs,hasMediaRecorder}from'./support.js?v=56acaaaf85';
import{wireUrlImport}from'./shared/url-import.js?v=56acaaaf85';
import{makeExample}from'./example.js?v=56acaaaf85';
const $=(id)=>document.getElementById(id);
const el={
dropzone:$('dropzone'),
fileInput:$('file-input'),
list:$('image-list'),
listToolbar:$('list-toolbar'),
reorderHint:$('reorder-hint'),
urlInput:$('url-input'),
fetchUrls:$('fetch-urls'),
urlStatus:$('url-status'),
loadError:$('load-error'),
countLabel:$('count-label'),
clearAll:$('clear-all'),
bulk:$('bulk-duration'),
bulkAmount:$('bulk-amount'),
durationUnit:$('duration-unit'),
bulkNote:$('bulk-note'),
applyBulk:$('apply-bulk'),
resolution:$('resolution'),
resolutionCustom:$('resolution-custom'),
customWidth:$('custom-width'),
customHeight:$('custom-height'),
resolutionNote:$('resolution-note'),
fps:$('fps'),
fpsCustom:$('fps-custom'),
fpsNote:$('fps-note'),
fit:$('fit'),
background:$('background'),
backgroundField:$('background-field'),
quality:$('quality'),
format:$('format'),
formatNote:$('format-note'),
preview:$('preview'),
previewEmpty:$('preview-empty'),
sumImages:$('sum-images'),
sumDuration:$('sum-duration'),
sumSize:$('sum-size'),
sumFrames:$('sum-frames'),
exportBtn:$('export'),
cancelBtn:$('cancel'),
progress:$('progress'),
progressBar:$('progress-bar'),
progressLabel:$('progress-label'),
error:$('error'),
result:$('result'),
resultVideo:$('result-video'),
resultInfo:$('result-info'),
download:$('download'),
privacyToggle:$('privacy-toggle'),
privacyPanel:$('privacy-panel'),
};
const{show:showLoadError,clear:clearLoadError}=messageBox(el.loadError);
const{show:showError,clear:clearError}=messageBox(el.error);
const formatBytes=(n)=>sizeText(n,phrase,{kb:0,mb:1});
const formatDuration=(seconds)=>durationText(seconds,phrase,{decimals:1});
let items=[];
let durationUnit='frames';
let exporting=false;
let exportingUserInput=false;
let abortController=null;
let lastResultUrl=null;
let previewToken=0;
const exampleFiles=new WeakSet();
const journey=(step)=>{
try{globalThis.aboxToolJourney?.(step);}catch{}
};
const picker=wireFilePicker({
input:el.fileInput,
dropzone:el.dropzone,
onFiles(files){
addFiles(files);
},
example:async()=>{
const files=await makeExample();
for(const file of files)exampleFiles.add(file);
return files;
},
});
async function addFiles(files){
if(!files?.length)return;
const userInput=files.some((file)=>!exampleFiles.has(file));
if(userInput)journey('input');
picker.busy(readingLabel(files.length));
try{
const typed=Number(el.bulkAmount.value);
const{items:loaded,skipped}=await loadImages(files,{
frames:durationUnit==='frames'&&typed>0?Math.round(typed):1,
seconds:durationUnit==='seconds'&&typed>0?typed:3,
});
items=items.concat(loaded);
if(skipped.length){
if(userInput)journey('problem');
const names=skipped.slice(0,3)
.reduce((a,b)=>phrase('join.comma',{a,b}));
showLoadError(phrase(skipped.length===1?'read.skipped.one':'read.skipped.many',{
n:skipped.length,
names:skipped.length>3?phrase('list.more',{names}):names,
}));
}else{
clearLoadError();
}
}catch(error){
if(userInput)journey('problem');
throw error;
}finally{
picker.done();
}
render();
}
wireUrlImport({
input:el.urlInput,
button:el.fetchUrls,
status:el.urlStatus,
onError:showLoadError,
onClear:clearLoadError,
async onFiles(downloaded){
const before=items.length;
await addFiles(downloaded.map((d)=>d.file));
if(items.length>before)picker.arrived();
for(let i=before;i<items.length;i++){
const origin=downloaded.find((d)=>d.file===items[i].file);
if(origin){
items[i].sourceUrl=origin.url.href;
items[i].sourceHost=origin.url.hostname;
}
}
render();
},
});
function effectiveDuration(item,fps){
return durationUnit==='frames'
?Math.max(1,Math.round(item.frames))/fps
:Math.max(0.05,item.seconds);
}
function resolvedItems(fps){
return items.map((item)=>({...item,duration:effectiveDuration(item,fps)}));
}
let view='large';
let dragIndex=null;
let dropAt=null;
function clearDropMarkers(){
for(const node of el.list.querySelectorAll('.insert-before, .insert-after')){
node.classList.remove('insert-before','insert-after');
}
}
function isGridView(){
return view==='large'||view==='small';
}
function buildItemNode(item,index){
const li=document.createElement('li');
li.className='image-item';
li.dataset.index=String(index);
const handle=document.createElement('button');
handle.type='button';
handle.className='drag-handle';
handle.draggable=true;
handle.textContent='⋮⋮';
const dragLabel=phrase('tile.drag',{name:item.name});
handle.title=dragLabel;
handle.setAttribute('aria-label',dragLabel);
const thumbWrap=document.createElement('div');
thumbWrap.className='thumb-wrap';
thumbWrap.draggable=true;
const img=document.createElement('img');
img.src=item.thumbUrl;
img.alt=item.name;
img.draggable=false;
thumbWrap.append(img);
const badge=document.createElement('span');
badge.className='order-badge';
badge.textContent=String(index+1);
thumbWrap.append(badge);
const remove=document.createElement('button');
remove.type='button';
remove.className='remove-btn';
remove.textContent='×';
const removeLabel=phrase('tile.remove',{name:item.name});
remove.title=removeLabel;
remove.setAttribute('aria-label',removeLabel);
remove.addEventListener('click',()=>{
releaseItem(item);
items.splice(index,1);
render();
});
thumbWrap.append(remove);
const meta=document.createElement('div');
meta.className='image-meta';
const name=document.createElement('p');
name.className='image-name';
name.textContent=item.name;
name.title=phrase('join.dash',{
a:item.name,
b:phrase('size.plain',{width:item.width,height:item.height}),
});
meta.append(name);
const dims=document.createElement('p');
dims.className='image-dims';
dims.textContent=phrase('join.dot',{
a:phrase('size.plain',{width:item.width,height:item.height}),
b:formatBytes(item.file.size),
});
if(item.sourceUrl){
const source=document.createElement('span');
source.className='image-source';
source.textContent=phrase('tile.source',{host:item.sourceHost});
source.title=item.sourceUrl;
dims.append(source);
}
meta.append(dims);
const controls=document.createElement('div');
controls.className='image-controls';
const inFrames=durationUnit==='frames';
const amount=document.createElement('input');
amount.type='number';
amount.min=inFrames?'1':'0.1';
amount.max=inFrames?'3600':'60';
amount.step=inFrames?'1':'0.1';
amount.value=String(inFrames?item.frames:item.seconds);
amount.setAttribute('aria-label',
phrase(inFrames?'tile.frames':'tile.seconds',{name:item.name}));
amount.addEventListener('change',()=>{
const value=Number(amount.value);
if(inFrames){
item.frames=Number.isFinite(value)?Math.min(3600,Math.max(1,Math.round(value))):1;
amount.value=String(item.frames);
}else{
item.seconds=Number.isFinite(value)?Math.min(60,Math.max(0.1,value)):3;
amount.value=String(item.seconds);
}
updateSummary();
});
controls.append(amount);
const unit=document.createElement('span');
unit.className='unit';
unit.textContent=phrase(inFrames?'unit.frames':'unit.seconds');
controls.append(unit);
const left=document.createElement('button');
left.type='button';
left.className='move-btn';
left.textContent='‹';
left.title=phrase('tile.earlier.short');
left.setAttribute('aria-label',phrase('tile.earlier',{name:item.name}));
left.disabled=index===0;
left.addEventListener('click',()=>moveFrame(index,-1));
controls.append(left);
const right=document.createElement('button');
right.type='button';
right.className='move-btn';
right.textContent='›';
right.title=phrase('tile.later.short');
right.setAttribute('aria-label',phrase('tile.later',{name:item.name}));
right.disabled=index===items.length-1;
right.addEventListener('click',()=>moveFrame(index,1));
controls.append(right);
meta.append(controls);
li.append(handle,thumbWrap,meta);
const startDrag=(event)=>{
dragIndex=index;
li.classList.add('dragging');
event.dataTransfer.effectAllowed='move';
event.dataTransfer.setData('text/plain',String(index));
};
const endDrag=()=>{
dragIndex=null;
dropAt=null;
li.classList.remove('dragging');
clearDropMarkers();
};
for(const source of[handle,thumbWrap]){
source.addEventListener('dragstart',startDrag);
source.addEventListener('dragend',endDrag);
}
li.addEventListener('dragover',(event)=>{
if(dragIndex===null)return;
event.preventDefault();
event.dataTransfer.dropEffect='move';
const rect=li.getBoundingClientRect();
const after=isGridView()
?event.clientX>rect.left+rect.width/2
:event.clientY>rect.top+rect.height/2;
clearDropMarkers();
li.classList.add(after?'insert-after':'insert-before');
dropAt={index,after};
});
li.addEventListener('drop',(event)=>{
event.preventDefault();
event.stopPropagation();
applyDrop();
});
return li;
}
function moveFrame(index,by){
const to=index+by;
const hadFocus=el.list.children[index]?.contains(document.activeElement);
moveItem(items,index,to);
render();
if(hadFocus){
const buttons=el.list.children[to].querySelectorAll('.move-btn');
const action=by<0?0:1;
(buttons[action].disabled?buttons[1-action]:buttons[action]).focus();
}
}
function applyDrop(){
if(dragIndex===null||dropAt===null){
clearDropMarkers();
return;
}
let target=dropAt.after?dropAt.index+1:dropAt.index;
if(dragIndex<target)target-=1;
const from=dragIndex;
dragIndex=null;
dropAt=null;
if(from===target){
clearDropMarkers();
return;
}
moveItem(items,from,target);
render();
}
function render(){
el.list.replaceChildren(...items.map(buildItemNode));
el.list.className=`image-list view-${view}`;
const any=items.length>0;
el.listToolbar.hidden=!any;
el.reorderHint.hidden=items.length<2;
el.bulk.hidden=!any;
el.countLabel.textContent=phrase(items.length===1?'n.image.one':'n.image.many',
{n:items.length});
el.exportBtn.disabled=!any||exporting;
syncCustomControls();
updateSummary();
updatePreview();
}
for(const button of document.querySelectorAll('[data-sort]')){
button.addEventListener('click',()=>{
sortItems(items,button.dataset.sort);
render();
});
}
for(const button of document.querySelectorAll('[data-view]')){
button.addEventListener('click',()=>{
view=button.dataset.view;
for(const other of document.querySelectorAll('[data-view]')){
other.classList.toggle('active',other===button);
other.setAttribute('aria-pressed',String(other===button));
}
render();
});
}
el.list.addEventListener('dragover',(event)=>{
if(dragIndex!==null)event.preventDefault();
});
el.list.addEventListener('drop',(event)=>{
if(dragIndex===null)return;
event.preventDefault();
applyDrop();
});
el.clearAll.addEventListener('click',()=>{
if(!items.length)return;
for(const item of items)releaseItem(item);
items=[];
render();
});
el.applyBulk.addEventListener('click',()=>{
const typed=Number(el.bulkAmount.value);
if(durationUnit==='frames'){
const frames=Number.isFinite(typed)?Math.min(3600,Math.max(1,Math.round(typed))):1;
el.bulkAmount.value=String(frames);
for(const item of items)item.frames=frames;
}else{
const seconds=Number.isFinite(typed)?Math.min(60,Math.max(0.1,typed)):3;
el.bulkAmount.value=String(seconds);
for(const item of items)item.seconds=seconds;
}
render();
});
function syncDurationUnit(){
durationUnit=el.durationUnit.value;
const inFrames=durationUnit==='frames';
el.bulkAmount.min=inFrames?'1':'0.1';
el.bulkAmount.max=inFrames?'3600':'60';
el.bulkAmount.step=inFrames?'1':'0.1';
const typed=Number(el.bulkAmount.value);
el.bulkAmount.value=inFrames
?String(Number.isFinite(typed)?Math.max(1,Math.round(typed)):1)
:String(Number.isFinite(typed)?Math.max(0.1,typed):3);
}
el.durationUnit.addEventListener('change',()=>{
syncDurationUnit();
render();
});
const FPS_MIN=1;
const FPS_MAX=120;
function currentFps(){
const raw=el.fps.value==='custom'?Number(el.fpsCustom.value):Number(el.fps.value);
if(!Number.isFinite(raw)||raw<=0)return 30;
return Math.min(FPS_MAX,Math.max(FPS_MIN,Math.round(raw)));
}
const askedResolution=()=>[el.resolution.value,items,{
width:Number(el.customWidth.value),
height:Number(el.customHeight.value),
}];
function currentSettings(){
const{width,height}=resolveOutputSize(...askedResolution());
return{
width,
height,
fps:currentFps(),
fit:el.fit.value,
background:el.background.value,
quality:el.quality.value,
format:el.format.value,
};
}
let previewTimer=0;
function schedulePreview(){
clearTimeout(previewTimer);
previewTimer=setTimeout(updatePreview,150);
}
function syncCustomControls(){
el.fpsCustom.hidden=el.fps.value!=='custom';
el.resolutionCustom.hidden=el.resolution.value!=='custom';
if(el.fps.value==='custom'){
const typed=Number(el.fpsCustom.value);
const used=currentFps();
el.fpsNote.textContent=Number.isFinite(typed)&&typed===used
?phrase('fps.used',{n:used})
:phrase('fps.clamped',{n:used,min:FPS_MIN,max:FPS_MAX});
}else{
el.fpsNote.textContent='';
}
if(isReduced(...askedResolution())){
const{width,height}=currentSettings();
el.resolutionNote.textContent=phrase('size.reduced',{width,height});
}else if(el.resolution.value==='auto'){
const{width,height}=currentSettings();
el.resolutionNote.textContent=items.length
?phrase('size.matched',{width,height})
:phrase('size.matchhighest');
}else if(el.resolution.value==='custom'){
const{width,height}=currentSettings();
el.resolutionNote.textContent=phrase('size.custom',{width,height});
}else{
el.resolutionNote.textContent='';
}
}
const EMPTY='\u2014';
function updateSummary(){
if(!items.length){
el.sumImages.textContent=EMPTY;
el.sumDuration.textContent=EMPTY;
el.sumSize.textContent=EMPTY;
el.sumFrames.textContent=EMPTY;
return;
}
const settings=currentSettings();
const resolved=resolvedItems(settings.fps);
const totalSeconds=resolved.reduce((sum,item)=>sum+item.duration,0);
el.sumImages.textContent=String(items.length);
el.sumDuration.textContent=formatDuration(totalSeconds);
el.sumSize.textContent=phrase('size.plain',
{width:settings.width,height:settings.height});
el.sumFrames.textContent=countFrames(resolved,settings.fps).toLocaleString();
el.bulkNote.textContent=durationUnit==='frames'
?phrase('bulk.note',{fps:settings.fps,total:formatDuration(totalSeconds)})
:'';
}
async function updatePreview(){
const token=++previewToken;
if(!items.length){
el.preview.classList.add('empty');
el.previewEmpty.hidden=false;
return;
}
const settings=currentSettings();
const width=640;
const height=Math.max(2,Math.round(width*settings.height/settings.width));
el.preview.width=width;
el.preview.height=height;
const ctx=el.preview.getContext('2d',{alpha:false});
let bitmap;
try{
bitmap=await decodeFull(items[0]);
}catch{
return;
}
if(token!==previewToken){
bitmap.close();
return;
}
try{
drawFrame(ctx,bitmap,{fit:settings.fit,background:settings.background});
el.preview.classList.remove('empty');
el.previewEmpty.hidden=true;
}finally{
bitmap.close();
}
}
el.format.addEventListener('change',updateFormatNote);
const settingsInputs=[
el.resolution,el.customWidth,el.customHeight,
el.fps,el.fpsCustom,
el.fit,el.background,el.quality,
];
for(const input of settingsInputs){
for(const type of['change','input']){
input.addEventListener(type,()=>{
el.backgroundField.style.visibility=el.fit.value==='contain'?'visible':'hidden';
syncCustomControls();
updateSummary();
schedulePreview();
});
}
}
function updateFormatNote(){
const usingWebm=el.format.value==='webm'||!hasWebCodecs();
if(!hasWebCodecs()&&!hasMediaRecorder()){
el.formatNote.textContent=phrase('note.nocodec');
return;
}
el.formatNote.textContent=phrase(usingWebm?'note.record':'note.encode');
}
function initFormatNote(){
el.backgroundField.style.visibility=el.fit.value==='contain'?'visible':'hidden';
if(!hasWebCodecs()){
if(hasMediaRecorder()){
el.format.value='webm';
el.format.querySelector('option[value="auto"]').disabled=true;
}else{
el.exportBtn.disabled=true;
}
}
updateFormatNote();
}
function setProgress({phase,done,total,realtime}){
const fraction=total>0?Math.min(1,done/total):0;
el.progressBar.style.width=`${(fraction * 100).toFixed(1)}%`;
if(phase==='preparing'){
el.progressLabel.textContent=phrase('step.preparing');
}else if(phase==='finishing'){
el.progressLabel.textContent=phrase('step.finishing');
}else if(realtime){
el.progressLabel.textContent=phrase('step.realtime',{
done:formatDuration(done),
total:formatDuration(total),
percent:Math.round(fraction*100),
});
}else{
el.progressLabel.textContent=phrase('step.frame',{
done:done.toLocaleString(),
total:total.toLocaleString(),
percent:Math.round(fraction*100),
});
}
}
function outputFilename(extension){
const now=new Date();
const stamp=[
now.getFullYear(),
String(now.getMonth()+1).padStart(2,'0'),
String(now.getDate()).padStart(2,'0'),
].join('-');
return`slideshow-${stamp}.${extension}`;
}
async function runExport(){
if(exporting||!items.length)return;
const userRun=items.some((item)=>!exampleFiles.has(item.file));
if(userRun)journey('start');
clearError();
exporting=true;
exportingUserInput=userRun;
abortController=new AbortController();
const signal=abortController.signal;
el.exportBtn.disabled=true;
el.cancelBtn.hidden=false;
el.progress.hidden=false;
el.result.hidden=true;
setProgress({phase:'preparing',done:0,total:1});
const settings=currentSettings();
const useMp4=settings.format!=='webm'&&hasWebCodecs();
try{
const run=useMp4?encodeToMp4:recordToWebm;
const{blob,extension,codec,warning}=await run({
items:resolvedItems(settings.fps),
settings,
onProgress:setProgress,
signal,
});
if(warning){
showError(phrase(warning));
if(userRun)journey('problem');
}
if(lastResultUrl)URL.revokeObjectURL(lastResultUrl);
lastResultUrl=URL.createObjectURL(blob);
el.resultVideo.src=lastResultUrl;
el.download.href=lastResultUrl;
el.download.download=outputFilename(extension);
el.download.onclick=()=>{if(userRun)globalThis.aboxToolComplete?.();};
el.resultInfo.textContent=[
extension.toUpperCase(),
phrase('size.plain',{width:settings.width,height:settings.height}),
phrase('out.fps',{n:settings.fps}),
formatBytes(blob.size),
codec,
].reduce((a,b)=>phrase('join.dot',{a,b}));
el.result.hidden=false;
if(userRun&&!signal.aborted)journey('ready');
el.progress.hidden=true;
el.result.scrollIntoView({behavior:'smooth',block:'nearest'});
}catch(error){
el.progress.hidden=true;
if(userRun)journey(error?.name==='AbortError'?'cancel':'problem');
if(error?.name!=='AbortError'){
showError(error?.message
?phrase(error.message,error.values):phrase('export.failed'));
console.error(error);
}
}finally{
exporting=false;
exportingUserInput=false;
abortController=null;
el.cancelBtn.hidden=true;
el.exportBtn.disabled=items.length===0;
}
}
el.exportBtn.addEventListener('click',runExport);
el.cancelBtn.addEventListener('click',()=>{
if(!abortController)return;
if(exportingUserInput)journey('cancel');
abortController.abort();
});
window.addEventListener('beforeunload',(event)=>{
if(!exporting)return;
event.preventDefault();
event.returnValue='';
});
el.privacyToggle.addEventListener('click',()=>{
const open=el.privacyPanel.hidden;
el.privacyPanel.hidden=!open;
el.privacyToggle.setAttribute('aria-expanded',String(open));
});
function showBroke(detail){
(exporting?showError:showLoadError)(phrase('error.broke',{detail}));
}
window.addEventListener('error',(event)=>{
showBroke(event.message);
});
window.addEventListener('unhandledrejection',(event)=>{
showBroke(event.reason?.message??event.reason);
});
initFormatNote();
syncDurationUnit();
syncCustomControls();
render();
document.getElementById("boot-warning")?.remove();

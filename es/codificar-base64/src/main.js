/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./shared/phrases.js?v=43f00dc46e';
import{sizeText}from'./shared/format.js?v=43f00dc46e';
import{downloadLink}from'./shared/download.js?v=43f00dc46e';
import{messageBox}from'./shared/message-box.js?v=43f00dc46e';
import{wireFilePicker}from'./shared/file-picker.js?v=43f00dc46e';
import{textImport}from'./shared/text-import.js?v=43f00dc46e';
import{CODECS,codecById,CodecError}from'./encode.js?v=43f00dc46e';
import{SAMPLES}from'./samples.js?v=43f00dc46e';
const $=(id)=>document.getElementById(id);
const el={
dropzone:$('dropzone'),
fileInput:$('file-input'),
input:$('input'),
inputCount:$('input-count'),
codec:$('codec'),
codecNote:$('codec-note'),
canonicalField:$('canonical-field'),
canonical:$('canonical'),
canonicalNote:$('canonical-note'),
sample:$('sample'),
clear:$('clear'),
error:$('error'),
loadError:$('load-error'),
output:$('output'),
resultNote:$('result-note'),
copy:$('copy'),
download:$('download'),
privacyToggle:$('privacy-toggle'),
privacyPanel:$('privacy-panel'),
};
const{show:showError,clear:clearError}=messageBox(el.error,{
onShow:()=>{el.resultNote.textContent=phrase('result.none');},
});
const{show:showLoadError,clear:clearLoadError}=messageBox(el.loadError);
const download=downloadLink(el.download);
const humanBytes=(n)=>sizeText(n,phrase,{under:'size.b',kb:1,mb:2});
let result=null;
for(const codec of CODECS){
el.codec.append(new Option(phrase(codec.name),codec.id));
}
const picker=wireFilePicker({
input:el.fileInput,
dropzone:el.dropzone,
onFiles(files){loadFiles(files);},
});
const imports=textImport({
busy:()=>picker.busy(phrase('step.reading')),
done:picker.done,
});
async function loadFiles(files){
clearTimeout(timer);
clearResult();
await imports.read([files[0]],{
apply(texts){
el.input.value=texts[0];
updateCounts();
run();
},
failed(error){
run();
showLoadError(phrase('read.failed',{why:error?.message??error}));
},
});
}
let timer=null;
function schedule(){
clearTimeout(timer);
clearResult();
const size=el.input.value.length;
timer=setTimeout(run,size>200000?500:120);
}
el.input.addEventListener('input',()=>{
imports.invalidate();
updateCounts();
schedule();
});
el.codec.addEventListener('change',run);
el.canonical.addEventListener('change',run);
for(const radio of document.querySelectorAll('input[name="direction"]')){
radio.addEventListener('change',run);
}
el.clear.addEventListener('click',()=>{
imports.invalidate();
el.input.value='';
updateCounts();
run();
el.input.focus();
});
el.sample.addEventListener('click',()=>{
imports.invalidate();
el.input.value=phrase(SAMPLES.encode.a);
updateCounts();
run();
});
function updateCounts(){
el.inputCount.textContent=describe(el.input.value);
}
function describe(text){
if(text==='')return phrase('count.empty');
const lines=text.split('\n').length;
return[
phrase(lines===1?'n.line.one':'n.line.many',{n:lines.toLocaleString()}),
phrase(text.length===1?'n.character.one':'n.character.many',
{n:text.length.toLocaleString()}),
humanBytes(byteLength(text)),
].reduce((a,b)=>phrase('join.comma',{a,b}));
}
const byteLength=(text)=>new TextEncoder().encode(text).length;
function run(){
clearTimeout(timer);
clearError();
clearLoadError();
clearResult();
el.codecNote.textContent=phrase(codecById(el.codec.value).note);
const canonicalVisible=pickedDirection()==='decode'
&&['base64','base64url'].includes(el.codec.value);
el.canonicalField.hidden=!canonicalVisible;
el.canonicalField.inert=!canonicalVisible;
el.canonicalNote.textContent=canonicalVisible
?phrase(el.codec.value==='base64url'?'b64.profile.url':'b64.profile.standard'):'';
const text=el.input.value;
if(text===''){
picker.waiting();
el.resultNote.textContent=phrase('result.nothing');
return;
}
picker.arrived();
try{
runEncode(text);
}catch(error){
showError(phrase(error?.message??String(error),error?.values));
if(error?.name!=='CodecError')console.error(error);
}
}
function runEncode(text){
const codec=codecById(el.codec.value);
const decoding=pickedDirection()==='decode';
let out;
try{
out=decoding?codec.decode(text,{canonical:el.canonical.checked}):codec.encode(text);
}catch(error){
if(error?.name==='TypeError'){
throw new CodecError('utf8.notext');
}
throw error;
}
show(out,phrase(decoding?'out.decoded':'out.encoded',{
name:phrase(codec.name),
in:humanBytes(byteLength(text)),
out:humanBytes(byteLength(out)),
}),decoding?'decoded.txt':'encoded.txt');
}
function show(text,note,name){
el.output.textContent=text;
el.resultNote.textContent=note;
result={text,name};
el.copy.disabled=text==='';
download.offer(text,name);
}
el.copy.addEventListener('click',async()=>{
if(!result)return;
const copied=result;
try{
await navigator.clipboard.writeText(copied.text);
globalThis.aboxToolComplete?.();
if(result!==copied)return;
el.copy.textContent=phrase('copy.copied');
}catch{
if(result!==copied)return;
const range=document.createRange();
range.selectNodeContents(el.output);
const selection=window.getSelection();
selection.removeAllRanges();
selection.addRange(range);
el.copy.textContent=phrase('copy.selected');
}
setTimeout(()=>{if(result===copied)el.copy.textContent=phrase('copy.copy');},2500);
});
function clearResult(){
el.copy.textContent=phrase('copy.copy');
el.output.textContent='';
el.copy.disabled=true;
download.clear();
result=null;
}
const pickedDirection=()=>document.querySelector('input[name="direction"]:checked').value;
el.privacyToggle.addEventListener('click',()=>{
const open=el.privacyPanel.hidden;
el.privacyPanel.hidden=!open;
el.privacyToggle.setAttribute('aria-expanded',String(open));
});
window.addEventListener('error',(event)=>{
showError(phrase('error.broke',{detail:event.message}));
});
window.addEventListener('unhandledrejection',(event)=>{
showError(phrase('error.broke',{detail:event.reason?.message??event.reason}));
});
updateCounts();
run();
document.getElementById('boot-warning')?.remove();

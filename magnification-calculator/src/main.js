/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./shared/phrases.js?v=04f7b4f06d';
import{
KEEN_EYE_ARCMIN,binoculars,clamp,dialPosition,dialPower,dialSpan,eyepieceFor,feetAt1000Yards,fieldFromFeet,
fieldFromMetres,firstFault,magnifier,magnifierFocal,magnifierValue,metresAt1000,microscope,
telescope,tidy,zoneEdges
}from'./optics.js?v=04f7b4f06d';
import{SUBJECTS,faintestStar,seen,shownBrightness}from'./subjects.js?v=04f7b4f06d';
import{CLOSE_PX_PER_ARCMIN,frameFor,paint}from'./view.js?v=04f7b4f06d';
import{caption,fault,figure,fit,how,millimetres,objectiveName,pair,power,readings,roughly,row,stats,story,verdict}from'./words.js?v=04f7b4f06d';
const $=id=>document.getElementById(id);
const page=$('main');
const dial=$('dial');
const quiet=matchMedia('(prefers-reduced-motion: reduce)');
const WORLDS=['telescope','binoculars','microscope','magnifier'];
const OBJECTIVES={4:[4,0.1],10:[10,0.25],40:[40,0.65],100:[100,1.25]};
const ZONES={
telescope:['wasted','spare','sharp','full','empty'],
binoculars:['steady','care','tripod'],
microscope:['spare','sharp','full','empty'],
magnifier:['reading','inspect','loupe','beyond']
};
const TONES={steady:'sharp',care:'full',tripod:'empty',reading:'spare',inspect:'sharp',loupe:'full',beyond:'empty'};
const toneOf=zone=>TONES[zone]||zone;
const EYEPIECES=[40,32,25,20,15,12,10,8,6,5,4];
const PAIRS=[[8,21],[8,32],[8,42],[10,42],[10,50],[7,50],[12,50],[15,70]];
const LENSES=[2,3,5,10,15,20];
const BOXES={
telescope:{aperture:'tel-aperture',focal:'tel-focal',eyepiece:'tel-eyepiece'},
binoculars:{magnification:'bin-power',objective:'bin-objective',field:'bin-field'},
microscope:{objective:'mic-power',na:'mic-na',eyepiece:'mic-eyepiece',fieldNumber:'mic-fn'},
magnifier:{power:'mag-value',dioptre:'mag-value',focal:'mag-value',lens:'mag-lens'}
};
const chosen={world:'telescope',telescope:'moon',binoculars:'bird-day',microscope:'onion',magnifier:'print',objective:'10'};
const results={};
let shown=null;
let dragging=false;
let tween=null;
let announceTimer=0;
const printed=[phrase('print.line.1'),phrase('print.line.2'),phrase('print.line.3'),phrase('print.micro')];
const face=getComputedStyle(document.body).fontFamily;
function setText(id,text){$(id).textContent=text;}
function radio(name,otherwise){
const node=document.querySelector(`input[name="${name}"]:checked`);
return node?node.value:otherwise;
}
const numberOf=text=>(text.trim()===''?null:Number(text));
const numberIn=box=>(box.validity&&box.validity.badInput?Number.NaN:numberOf(box.value));
const MENU_OF={'bin-field':'bin-field-unit','mag-value':'mag-unit'};
const slot=id=>(MENU_OF[id]?`${id} ${$(MENU_OF[id]).value}`:id);
const good={};
for(const id of new Set(Object.values(BOXES).flatMap(boxes=>Object.values(boxes)))){
const start=$(id).defaultValue;
if(!MENU_OF[id]){
good[id]=start;
continue;
}
for(const option of $(MENU_OF[id]).options){
if(option.defaultSelected||start==='')good[`${id} ${option.value}`]=start;
}
}
const fieldTo={degrees:value=>value,metres:metresAt1000,feet:feetAt1000Yards};
const fieldFrom={degrees:value=>value,metres:fieldFromMetres,feet:fieldFromFeet};
function read(world,held={}){
const used=[];
const typed=id=>{
used.push(id);
return id in held?numberOf(held[id]):numberIn($(id));
};
const eyePupil=Number($('eye-pupil').value);
if(world==='telescope'){
const values={
aperture:typed('tel-aperture'),
focal:typed('tel-focal'),
eyepiece:typed('tel-eyepiece'),
barlow:Number($('tel-barlow').value),
apparentField:Number($('apparent-field').value),
barrel:Number($('barrel').value),
eyePupil
};
return{values,checked:values,used};
}
if(world==='binoculars'){
const unit=$('bin-field-unit').value;
const written=typed('bin-field');
const values={
magnification:typed('bin-power'),
objective:typed('bin-objective'),
field:written===null||Number.isNaN(written)?written:fieldFrom[unit](written),
eyePupil,
unit
};
return{values,checked:values,used};
}
if(world==='microscope'){
const preset=OBJECTIVES[chosen.objective];
const values={
objective:preset?preset[0]:typed('mic-power'),
na:preset?preset[1]:typed('mic-na'),
eyepiece:typed('mic-eyepiece'),
fieldNumber:typed('mic-fn')
};
return{values,checked:values,used};
}
const unit=$('mag-unit').value;
const rule=$('mag-rule').value;
const close=rule==='close'||(rule==='auto'&&unit==='dioptre');
const value=typed('mag-value');
const values={value,unit,close,lens:typed('mag-lens')};
const usable=Number.isFinite(value)&&value>(close&&unit==='power'?1:0);
return{values,used,checked:{[unit]:value,lens:values.lens,close,focalLength:usable?magnifierFocal(value,unit,close):0}};
}
function work(world){
let reading=read(world);
const wrong=firstFault(world,reading.checked);
if(!wrong){
for(const id of reading.used)good[slot(id)]=$(id).value;
}else{
const held={};
const turns={};
for(let next=wrong;next;next=firstFault(world,reading.checked)){
const id=BOXES[world][next.name];
turns[id]=(turns[id]||0)+1;
const kept=turns[id]===1?good[slot(id)]:turns[id]===2&&$(id).defaultValue===''?'':undefined;
if(kept===undefined)return{values:reading.values,wrong};
held[id]=kept;
reading=read(world,held);
}
}
const{values}=reading;
const id=chosen[world];
const subject=SUBJECTS[id];
let numbers;
if(world==='telescope')numbers=telescope(values);
else if(world==='binoculars')numbers=binoculars({...values,eyePupil:subject.pupil??values.eyePupil});
else if(world==='microscope')numbers=microscope(values);
else numbers=magnifier(values);
return{values,wrong,numbers,id,subject,sight:seen(subject,numbers),span:dialSpan(world,values)};
}
const layers=new Map();
function layerFor(wide,tall){
const key=`${wide}x${tall}`;
if(!layers.has(key)){
if(layers.size>24)layers.clear();
const layer=document.createElement('canvas');
layer.width=wide;
layer.height=tall;
layers.set(key,layer);
}
return layers.get(key);
}
function draw(){
const state=results[chosen.world];
if(!state||!state.numbers||!shown)return;
const{subject,id,numbers}=state;
const common={subject,id,backdrop:chosen.world==='magnifier'?'paper':'slide',words:printed,face};
const through={
...common,
power:shown.power,
blurArcmin:numbers.blurArcmin*shown.power/numbers.magnification,
brightness:shownBrightness(subject,numbers.brightness),
lit:chosen.world==='microscope',
faintest:faintestStar(numbers.lightGrasp??1)
};
const wide=$('view').getBoundingClientRect().width;
if(!wide)return;
paint($('view'),{...through,shownField:numbers.shownField,pxPerArcmin:wide/(frameFor(numbers.shownField)*60)},layerFor);
paint($('close'),{...through,shownField:0,pxPerArcmin:CLOSE_PX_PER_ARCMIN},layerFor);
paint($('bare'),{...common,power:1,blurArcmin:KEEN_EYE_ARCMIN,brightness:1,shownField:0,pxPerArcmin:CLOSE_PX_PER_ARCMIN,lit:false,faintest:faintestStar(1)},layerFor);
}
function aim(state,jump){
const target=state.numbers.magnification;
const same=shown&&shown.world===chosen.world&&shown.id===state.id;
if(jump||dragging||!same||quiet.matches){
tween=null;
shown={world:chosen.world,id:state.id,power:target};
draw();
return;
}
if(Math.abs(Math.log(target/shown.power))<1e-4){
draw();
return;
}
const running=Boolean(tween);
tween={from:shown.power,to:target,started:performance.now()};
if(!running)requestAnimationFrame(step);
}
function step(now){
if(!tween)return;
const along=clamp((now-tween.started)/320);
const eased=1-(1-along)**3;
shown.power=Math.exp(Math.log(tween.from)+(Math.log(tween.to)-Math.log(tween.from))*eased);
draw();
if(along<1)requestAnimationFrame(step);
else tween=null;
}
function renderDial(world,state,spoken,moveDial){
const edges=zoneEdges(world,state.numbers).map(edge=>dialPosition(edge,state.span));
const zones=ZONES[world];
const stops=zones.map((zone,i)=>`var(--z-${toneOf(zone)}) ${(i ? edges[i - 1] : 0) * 100}% ${(i < edges.length ? edges[i] : 1) * 100}%`);
dial.style.setProperty('--track',`linear-gradient(90deg, ${stops.join(', ')})`);
page.style.setProperty('--zone',`var(--z-${spoken.tone || toneOf(spoken.zone)})`);
const ticks=zoneEdges(world,state.numbers).map((edge,i)=>{
const tick=document.createElement('span');
tick.textContent=roughly(edge);
tick.style.setProperty('--at',String(edges[i]));
tick.hidden=edges[i]<=0.02||edges[i]>=0.98;
return tick;
});
$('dial-ticks').replaceChildren(...ticks);
$('dial-legend').replaceChildren(...zones.map(zone=>{
const item=document.createElement('li');
item.textContent=phrase(`zone.${zone}`);
item.style.setProperty('--dot',`var(--z-${toneOf(zone)})`);
if(zone===spoken.zone)item.setAttribute('aria-current','true');
return item;
}));
if(moveDial)dial.value=String(Math.round(dialPosition(state.numbers.magnification,state.span)*1000));
dial.defaultValue=dial.value;
dial.setAttribute('aria-valuetext',phrase('dial.value',{power:power(state.numbers.magnification),zone:spoken.name}));
}
function rung(world,label,numbers,here,apply){
const spoken=verdict(world,numbers);
const said=row(world,label,numbers,spoken);
const item=document.createElement('li');
const button=document.createElement('button');
button.type='button';
button.className='mc-rung';
button.setAttribute('aria-label',here?phrase('row.here',{row:said.aloud}):said.aloud);
if(here)button.setAttribute('aria-current','true');
const name=document.createElement('span');
name.className='mc-rung-name';
name.textContent=label;
const facts=document.createElement('span');
facts.className='mc-rung-facts';
facts.textContent=said.facts.join(' · ');
const zone=document.createElement('span');
zone.className='mc-rung-zone';
zone.textContent=spoken.name;
zone.style.setProperty('--dot',`var(--z-${spoken.tone || toneOf(spoken.zone)})`);
button.append(name,facts,zone);
button.addEventListener('click',()=>{
apply();
update();
});
item.append(button);
return item;
}
function renderLadder(world,state){
const{values}=state;
const near=(a,b)=>Math.abs(a-b)<1e-9;
let rows;
if(world==='telescope'){
rows=EYEPIECES.map(eyepiece=>rung(world,millimetres(eyepiece),telescope({...values,eyepiece}),near(eyepiece,values.eyepiece),()=>put('tel-eyepiece',eyepiece)));
}else if(world==='binoculars'){
const eyePupil=state.subject.pupil??values.eyePupil;
rows=PAIRS.map(([magnification,objective])=>rung(world,pair(magnification,objective),binoculars({magnification,objective,eyePupil}),near(magnification,values.magnification)&&near(objective,values.objective),()=>{
put('bin-power',magnification);
put('bin-objective',objective);
put('bin-field','');
}));
}else if(world==='microscope'){
rows=Object.entries(OBJECTIVES).map(([pick,[objective,na]])=>rung(world,objectiveName(objective,na),microscope({...values,objective,na}),near(objective,values.objective)&&near(na,values.na),()=>put('mic-objective',pick)));
}else{
rows=LENSES.map(strength=>rung(world,power(strength),magnifier({value:strength,close:values.close}),near(strength,state.numbers.magnification),()=>{
put('mag-value',tidy(magnifierValue(strength,values.unit,values.close)));
put('mag-lens','');
}));
}
const list=$('ladder');
const held=[...list.querySelectorAll('button')].indexOf(document.activeElement);
list.replaceChildren(...rows);
if(held>=0)list.querySelectorAll('button')[held]?.focus();
}
function renderHints(world,state){
const{values,numbers}=state;
if(world==='binoculars')$('bin-field').placeholder=figure(fieldTo[values.unit](numbers.trueField));
if(world==='microscope')$('mic-fn').placeholder=figure(numbers.fieldNumber);
if(world==='magnifier')$('mag-lens').placeholder=figure(numbers.lens);
for(const[id,text]of Object.entries(readings(world,values,numbers)))setText(id,text);
}
function showFault(world,state){
const{wrong,values}=state;
const id=BOXES[world][wrong.name];
const name=document.querySelector(`label[for="${id}"]`).textContent;
let{low,high}=wrong;
if(wrong.name==='field')[low,high]=[fieldTo[values.unit](low),fieldTo[values.unit](high)];
$(id).setAttribute('aria-invalid','true');
setText('input-error',fault(name,low,high,wrong.missing));
$('input-error').hidden=false;
}
function update({moveDial=true,jump=false}={}){
chosen.world=radio('world',chosen.world);
for(const name of WORLDS)chosen[name]=radio(`look-${name}`,chosen[name]);
chosen.objective=radio('mic-objective',chosen.objective);
const world=chosen.world;
page.dataset.world=world;
$('microscope-form').dataset.custom=String(chosen.objective==='custom');
for(const name of WORLDS){
results[name]=work(name);
setText(`tab-${name}`,results[name].numbers?power(results[name].numbers.magnification):'');
}
for(const id of new Set(Object.values(BOXES[world])))$(id).removeAttribute('aria-invalid');
const state=results[world];
if(state.wrong){
showFault(world,state);
}else{
$('input-error').hidden=true;
setText('input-error','');
}
if(!state.numbers)return;
const{numbers,values,id,sight}=state;
const spoken=verdict(world,numbers);
const told=story(id,numbers,sight);
const fits=fit(id,numbers,sight);
setText('power',power(numbers.magnification));
setText('power-how',how(world,values,numbers));
setText('verdict-zone',spoken.name);
setText('verdict-text',spoken.text);
renderDial(world,state,spoken,moveDial);
renderHints(world,state);
for(const[place,text]of Object.entries(stats(world,values,numbers)))setText(place,text);
renderLadder(world,state);
setText('stage-caption',caption(world,id));
setText('answer-story',told);
setText('answer-fit',fits);
$('view').setAttribute('aria-label',phrase('aria.view',{power:power(numbers.magnification),fit:fits}));
$('close').setAttribute('aria-label',phrase('aria.close',{story:told}));
$('bare').setAttribute('aria-label',phrase('aria.bare'));
clearTimeout(announceTimer);
announceTimer=setTimeout(()=>{
const said=phrase('said.aloud',{power:power(numbers.magnification),zone:spoken.name,verdict:spoken.text,story:told,fit:fits});
if($('announce').textContent!==said)setText('announce',said);
},700);
aim(state,jump);
}
function put(key,value){
const box=$(key);
if(box){
box.value=String(value);
return;
}
for(const node of document.querySelectorAll(`input[name="${key}"]`))node.checked=node.value===String(value);
}
function snapEyepiece(length){
const grain=length<10?0.1:length<30?0.5:1;
return tidy(clamp(Math.round(length/grain)*grain,2,60),4);
}
const snapPower=(value,low,high)=>tidy(clamp(Math.round(value*2)/2,low,high),4);
function turnDial(){
const world=chosen.world;
const state=results[world];
if(!state||!state.numbers)return;
const{values,numbers,span}=state;
const target=dialPower(Number(dial.value)/1000,span);
if(world==='telescope'){
put('tel-eyepiece',snapEyepiece(eyepieceFor(target,values.focal,values.barlow)));
}else if(world==='binoculars'){
const next=snapPower(target,2,100);
put('bin-power',next);
if(values.field!==null)put('bin-field',tidy(fieldTo[values.unit](numbers.trueField*numbers.magnification/next)));
}else if(world==='microscope'){
put('mic-eyepiece',snapPower(target/values.objective,2,40));
}else{
put('mag-value',tidy(magnifierValue(snapPower(target,1.5,60),values.unit,values.close)));
}
update({moveDial:false});
}
dial.addEventListener('input',()=>{
dragging=true;
turnDial();
});
dial.addEventListener('change',()=>{
dragging=false;
update();
});
dial.addEventListener('keydown',event=>{
const steps={ArrowRight:20,ArrowUp:20,ArrowLeft:-20,ArrowDown:-20,PageUp:100,PageDown:-100};
const move=steps[event.key];
if(!move)return;
event.preventDefault();
dial.value=String(clamp(Number(dial.value)+move,0,1000));
turnDial();
dragging=false;
update();
});
page.addEventListener('input',event=>{
if(event.target!==dial)update();
});
page.addEventListener('change',event=>{
if(event.target!==dial)update({jump:event.target.type==='radio'});
});
for(const button of document.querySelectorAll('[data-example]')){
button.addEventListener('click',()=>{
for(const part of button.dataset.example.split(' ')){
const[key,value]=part.split('=');
put(key,value);
}
update({jump:true});
$('power').scrollIntoView({block:'nearest',behavior:quiet.matches?'auto':'smooth'});
});
}
$('privacy-toggle').addEventListener('click',()=>{
const panel=$('privacy-panel');
const open=panel.hidden;
panel.hidden=!open;
$('privacy-toggle').setAttribute('aria-expanded',String(open));
});
new ResizeObserver(()=>draw()).observe($('view'));
quiet.addEventListener('change',()=>draw());
update({jump:true});
document.getElementById('boot-warning')?.remove();

/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const NOTES=[
{hertz:1319,starts:0,lasts:0.07},
{hertz:1760,starts:0.08,lasts:0.13},
];
const LOUDEST=0.25;
const FADE_IN=0.008;
const FADE_OUT=0.03;
const BUZZ_MS=60;
export function ring(context,at=context.currentTime,notes=NOTES){
for(const note of notes){
const from=at+note.starts;
const until=from+note.lasts;
const oscillator=context.createOscillator();
const level=context.createGain();
oscillator.type='sine';
oscillator.frequency.setValueAtTime(note.hertz,from);
level.gain.setValueAtTime(0,from);
level.gain.linearRampToValueAtTime(LOUDEST,from+FADE_IN);
level.gain.setValueAtTime(LOUDEST,until-FADE_OUT);
level.gain.linearRampToValueAtTime(0,until);
oscillator.connect(level);
level.connect(context.destination);
oscillator.start(from);
oscillator.stop(until+0.02);
}
}
export function createChime({
AudioContext=globalThis.AudioContext??globalThis.webkitAudioContext,
vibrate=(pattern)=>globalThis.navigator?.vibrate?.(pattern),
notes=NOTES,
buzz=BUZZ_MS,
}={}){
let context=null;
const wake=()=>{
try{
Promise.resolve(context.resume?.()).catch(()=>{});
}catch{
}
};
return{
arm(){
if(typeof AudioContext!=='function')return;
try{
if(!context||context.state==='closed')context=new AudioContext();
}catch{
context=null;
return;
}
wake();
},
play(){
try{
vibrate(buzz);
}catch{
}
if(!context)return false;
if(context.state!=='running'){
wake();
return false;
}
try{
ring(context,context.currentTime,notes);
return true;
}catch{
return false;
}
},
release(){
const closing=context;
context=null;
try{
Promise.resolve(closing?.close?.()).catch(()=>{});
}catch{
}
},
};
}

/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{GifWriter}from'./gif.js?v=dc9eda326f';
import{createHistogram,addToHistogram,buildPalette,mapFrame}from'./quantize.js?v=dc9eda326f';
import{drawFrame}from'./compose.js?v=dc9eda326f';
import{decodeFull,frameDelays}from'./images.js?v=dc9eda326f';
import{throwIfAborted}from'./shared/errors.js?v=dc9eda326f';
const yieldToPage=()=>new Promise((resolve)=>setTimeout(resolve,0));
export function playCount(times){
const value=Math.round(Number(times));
return Number.isFinite(value)?Math.max(1,Math.min(65536,value)):1;
}
export function loopValue(mode,times){
if(mode==='forever')return 0;
const plays=mode==='once'?1:playCount(times);
return plays===1?null:plays-1;
}
export async function encodeGif({items,settings,onProgress,signal}){
items=items.map((item)=>({...item}));
const delays=frameDelays(items);
const{
width,height,fit,background,colors,dither,sharedPalette,transparent,loop,
}=settings;
const canvas=document.createElement('canvas');
canvas.width=width;
canvas.height=height;
const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true});
const reserved=transparent?1:0;
const wanted=Math.max(2,Math.min(256,colors)-reserved);
const total=items.length*(sharedPalette?2:1);
let step=0;
const report=(phase)=>{
step+=1;
onProgress?.({phase,done:step,total});
};
const pixelsFor=async(item)=>{
const bitmap=await decodeFull(item);
try{
throwIfAborted(signal);
drawFrame(ctx,bitmap,{fit,background:transparent?null:background});
}finally{
bitmap.close();
}
return ctx.getImageData(0,0,width,height).data;
};
let shared=null;
if(sharedPalette){
const histogram=createHistogram();
for(const item of items){
throwIfAborted(signal);
addToHistogram(histogram,await pixelsFor(item),transparent);
report('palette');
await yieldToPage();
}
shared=withReserved(buildPalette(histogram,wanted),reserved);
}
const writer=new GifWriter({width,height,palette:shared,loop});
for(const[index,item]of items.entries()){
throwIfAborted(signal);
const rgba=await pixelsFor(item);
let palette=shared;
if(!palette){
const histogram=addToHistogram(createHistogram(),rgba,transparent);
palette=withReserved(buildPalette(histogram,wanted),reserved);
}
writer.addFrame({
indices:mapFrame(rgba,width,height,palette,{
dither,
from:reserved,
transparentIndex:transparent?0:-1,
}),
palette:shared?null:palette,
delay:delays[index],
transparentIndex:transparent?0:-1,
});
report('writing');
await yieldToPage();
}
throwIfAborted(signal);
const bytes=writer.finalize();
return{
blob:new Blob([bytes],{type:'image/gif'}),
width,
height,
frames:writer.frames,
};
}
function withReserved(palette,reserved){
if(reserved===0)return palette;
const out=new Uint8Array(palette.length+reserved*3);
out.set(palette,reserved*3);
return out;
}

/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
function fitRect(sw,sh,dw,dh,mode){
if(mode==='stretch')return{x:0,y:0,w:dw,h:dh};
const scale=mode==='cover'
?Math.max(dw/sw,dh/sh)
:Math.min(dw/sw,dh/sh);
const w=sw*scale;
const h=sh*scale;
return{x:(dw-w)/2,y:(dh-h)/2,w,h};
}
export function drawFrame(ctx,image,{fit,background}){
const dw=ctx.canvas.width;
const dh=ctx.canvas.height;
const sw=image.width;
const sh=image.height;
ctx.save();
ctx.filter='none';
ctx.globalAlpha=1;
if(fit==='blur'){
const cover=fitRect(sw,sh,dw,dh,'cover');
const bleed=0.12;
ctx.filter=`blur(${Math.max(8, Math.round(Math.min(dw, dh) * 0.04))}px)`;
ctx.drawImage(
image,
cover.x-cover.w*bleed,
cover.y-cover.h*bleed,
cover.w*(1+bleed*2),
cover.h*(1+bleed*2),
);
ctx.filter='none';
}else{
ctx.fillStyle=background;
ctx.fillRect(0,0,dw,dh);
}
const target=fitRect(sw,sh,dw,dh,fit==='blur'?'contain':fit);
ctx.drawImage(image,target.x,target.y,target.w,target.h);
ctx.restore();
}
export function toEvenSize(width,height){
return{
width:Math.max(2,Math.floor(width/2)*2),
height:Math.max(2,Math.floor(height/2)*2),
};
}
const MAX_DIMENSION=7680;
const MAX_BLOCKS=36_864;
const blocksIn=({width,height})=>Math.ceil(width/16)*Math.ceil(height/16);
function capped(width,height){
let scale=Math.min(1,MAX_DIMENSION/Math.max(width,height));
let size=toEvenSize(width*scale,height*scale);
if(blocksIn(size)<=MAX_BLOCKS)return size;
scale=Math.min(scale,Math.sqrt(MAX_BLOCKS*256/(width*height)));
do{
size=toEvenSize(width*scale,height*scale);
scale*=0.998;
}while(blocksIn(size)>MAX_BLOCKS);
return size;
}
export function resolveOutputSize(preset,items,custom){
const{width,height}=askedSize(preset,items,custom);
return capped(width,height);
}
export function isReduced(preset,items,custom){
const asked=askedSize(preset,items,custom);
return capped(asked.width,asked.height).width<toEvenSize(asked.width,asked.height).width;
}
function askedSize(preset,items,custom){
if(preset==='custom'){
return{
width:Number(custom?.width)>0?Number(custom.width):1920,
height:Number(custom?.height)>0?Number(custom.height):1080,
};
}
if(preset!=='auto'){
const[width,height]=preset.split('x').map(Number);
return{width,height};
}
if(!items.length)return{width:1920,height:1080};
let width=0;
let height=0;
for(const item of items){
width=Math.max(width,item.width);
height=Math.max(height,item.height);
}
return{width,height};
}

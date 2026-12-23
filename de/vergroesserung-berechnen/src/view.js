/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{arcminPerUnit}from'./subjects.js?v=04f7b4f06d';
import{drawSky}from'./scene-sky.js?v=04f7b4f06d';
import{drawLand}from'./scene-land.js?v=04f7b4f06d';
import{drawSlide}from'./scene-slide.js?v=04f7b4f06d';
import{drawNear}from'./scene-near.js?v=04f7b4f06d';
import{TAU}from'./kit.js?v=04f7b4f06d';
const SCENES={sky:drawSky,land:drawLand,slide:drawSlide,near:drawNear};
export const FRAME_DEGREES=72;
export const frameFor=shownField=>Math.max(FRAME_DEGREES,shownField+4);
export const CLOSE_PX_PER_ARCMIN=0.5;
export function softening(blurPixels){
return blurPixels<1.25?1:Math.min(blurPixels,48);
}
export function geometry(spec,w,h,ratio){
const perUnit=arcminPerUnit(spec.subject)*spec.power;
const k=perUnit*spec.pxPerArcmin;
const soft=spec.blurArcmin/perUnit;
const shrink=softening(spec.blurArcmin*spec.pxPerArcmin*ratio);
const px=ratio/shrink;
return{w,h,cx:w/2,cy:h/2,k,soft,shrink,px,fine:Math.max(soft/3,0.35/(k*px))};
}
export function render(ctx,w,h,ratio,spec,layerFor){
const g={
...geometry(spec,w,h,ratio),
id:spec.id,
power:spec.power,
dusk:Boolean(spec.subject.dusk),
backdrop:spec.backdrop,
lit:Boolean(spec.lit),
faintest:spec.faintest,
words:spec.words,
face:spec.face
};
const scene=SCENES[spec.subject.kind];
if(g.shrink===1){
ctx.setTransform(ratio,0,0,ratio,0,0);
scene(ctx,g);
}else{
let layer=layerFor(Math.max(2,Math.ceil(w*g.px)),Math.max(2,Math.ceil(h*g.px)));
const pen=layer.getContext('2d');
pen.setTransform(layer.width/w,0,0,layer.height/h,0,0);
scene(pen,g);
while(layer.width*2<w*ratio){
const next=layerFor(layer.width*2,layer.height*2);
const brush=next.getContext('2d');
brush.setTransform(1,0,0,1,0,0);
brush.imageSmoothingEnabled=true;
brush.imageSmoothingQuality='high';
brush.drawImage(layer,0,0,next.width,next.height);
layer=next;
}
ctx.setTransform(1,0,0,1,0,0);
ctx.imageSmoothingEnabled=true;
ctx.imageSmoothingQuality='high';
ctx.drawImage(layer,0,0,Math.round(w*ratio),Math.round(h*ratio));
ctx.setTransform(ratio,0,0,ratio,0,0);
}
if(spec.brightness<1){
ctx.fillStyle=`rgba(0,0,0,${1 - spec.brightness})`;
ctx.fillRect(0,0,w,h);
}
if(spec.shownField){
const radius=spec.shownField*30*spec.pxPerArcmin;
ctx.fillStyle='#000000';
ctx.beginPath();
ctx.rect(0,0,w,h);
ctx.moveTo(w/2+radius,h/2);
ctx.arc(w/2,h/2,radius,0,TAU);
ctx.fill('evenodd');
ctx.strokeStyle='rgba(150,160,180,0.3)';
ctx.lineWidth=1;
ctx.beginPath();
ctx.arc(w/2,h/2,Math.max(0,radius-0.5),0,TAU);
ctx.stroke();
}
return g;
}
export function paint(canvas,spec,layerFor){
const box=canvas.getBoundingClientRect();
if(!box.width||!box.height)return false;
const ratio=Math.min(3,Math.max(1,globalThis.devicePixelRatio||1));
const wide=Math.round(box.width*ratio);
const tall=Math.round(box.height*ratio);
if(canvas.width!==wide||canvas.height!==tall){
canvas.width=wide;
canvas.height=tall;
}
render(canvas.getContext('2d'),box.width,box.height,ratio,spec,layerFor);
return true;
}

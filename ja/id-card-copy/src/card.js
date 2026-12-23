/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{CORNER_RADIUS}from'./layout.js?v=4d4b218ccc';
export const INKS={
grey:'#3d3d3d',
red:'#c42121',
blue:'#1b46b4',
black:'#000000',
};
const FONT_STACK='system-ui, "Segoe UI", "Helvetica Neue", Arial, "PingFang SC", '
+'"Hiragino Sans", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export function finishCard(flat,options){
if(options.grey)toGrey(flat.data);
const canvas=document.createElement('canvas');
canvas.width=flat.width;
canvas.height=flat.height;
const context=canvas.getContext('2d');
context.putImageData(new ImageData(flat.data,flat.width,flat.height),0,0);
const text=String(options.text??'').trim();
if(text)drawWords(context,flat.width,flat.height,text,options);
const radius=options.round?CORNER_RADIUS*options.pxPerMm:0;
if(radius>0){
context.save();
context.globalCompositeOperation='destination-in';
cardPath(context,0,0,flat.width,flat.height,radius);
context.fill();
context.globalCompositeOperation='destination-over';
context.fillStyle='#ffffff';
context.fillRect(0,0,flat.width,flat.height);
context.restore();
}
if(options.outline){
const line=Math.max(1,0.25*options.pxPerMm);
context.save();
context.lineWidth=line;
context.strokeStyle='#8c8c8c';
cardPath(context,line/2,line/2,flat.width-line,flat.height-line,
Math.max(0,radius-line/2));
context.stroke();
context.restore();
}
return canvas;
}
export function toGrey(data){
for(let i=0;i<data.length;i+=4){
const y=0.299*data[i]+0.587*data[i+1]+0.114*data[i+2];
data[i]=y;
data[i+1]=y;
data[i+2]=y;
}
}
function cardPath(context,x,y,width,height,radius){
const r=Math.min(radius,width/2,height/2);
context.beginPath();
context.moveTo(x+r,y);
context.arcTo(x+width,y,x+width,y+height,r);
context.arcTo(x+width,y+height,x,y+height,r);
context.arcTo(x,y+height,x,y,r);
context.arcTo(x,y,x+width,y,r);
context.closePath();
}
function drawWords(context,width,height,text,{ink,strength}){
const size=Math.max(9,height*0.1);
context.save();
context.font=`600 ${size}px ${FONT_STACK}`;
context.fillStyle=INKS[ink]??INKS.grey;
context.globalAlpha=Math.min(1,Math.max(0.05,strength));
context.textBaseline='middle';
const spacing=size*1.6;
const step=context.measureText(text).width+spacing;
const rowHeight=size*2.5;
const reach=Math.hypot(width,height);
context.translate(width/2,height/2);
context.rotate(-24*(Math.PI/180));
let row=0;
for(let y=-reach/2;y<=reach/2;y+=rowHeight){
const offset=(row%2)*(step/2);
for(let x=-reach/2-step+offset;x<=reach/2;x+=step){
context.fillText(text,x,y);
}
row+=1;
}
context.restore();
}
export function drawSheet(plan,cards,dpi){
const scale=dpi/25.4;
const canvas=document.createElement('canvas');
canvas.width=Math.max(1,Math.round(plan.width*scale));
canvas.height=Math.max(1,Math.round(plan.height*scale));
const context=canvas.getContext('2d');
context.fillStyle='#ffffff';
context.fillRect(0,0,canvas.width,canvas.height);
context.imageSmoothingEnabled=true;
context.imageSmoothingQuality='high';
plan.rects.forEach((rect,index)=>{
const card=cards[index];
if(!card)return;
context.drawImage(card,Math.round(rect.x*scale),Math.round(rect.y*scale),
Math.round(rect.width*scale),Math.round(rect.height*scale));
});
return canvas;
}

/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{eachCell,frameOf,hash}from'./kit.js?v=04f7b4f06d';
const EVERYWHERE={left:-1e6,right:1e6,top:-1e6,bottom:1e6};
function fibres(ctx,g){
const frame=frameOf(g,EVERYWHERE);
for(const[pitch,long,wide,alpha]of[[0.35,0.8,0.02,0.16],[0.05,0.07,0.003,0.2]]){
if(wide*g.k<0.6)continue;
ctx.strokeStyle=`rgba(150,138,116,${alpha})`;
ctx.lineWidth=wide*g.k;
eachCell(frame,pitch,6000,(i,j)=>{
const x=g.cx+(i+hash(i,j,91))*pitch*g.k;
const y=g.cy+(j+hash(i,j,92))*pitch*g.k;
const turn=hash(i,j,93)*Math.PI;
const reach=long*g.k*(0.5+hash(i,j,94));
ctx.beginPath();
ctx.moveTo(x,y);
ctx.quadraticCurveTo(x+Math.cos(turn)*reach*0.5+reach*0.2,y+Math.sin(turn)*reach*0.5,x+Math.cos(turn)*reach,y+Math.sin(turn)*reach);
ctx.stroke();
});
}
}
const ROWS=[
[-3.1,2.82,0],[0.7,2.82,1],[4.5,2.82,2],[8.3,1.76,0],[10.7,1.76,1],[13.1,1.76,2],
[15.7,0.25,3],[16.15,0.25,3],[16.6,0.25,3]
];
const MARGIN=-12;
function print(ctx,g){
ctx.fillStyle='#1c1b19';
ctx.textAlign='left';
ctx.textBaseline='alphabetic';
for(const[baseline,body,which]of ROWS){
const tall=body*g.k;
const y=g.cy+baseline*g.k;
if(y<-tall||y-tall>g.h)continue;
const words=g.words[which]||'';
const x=g.cx+MARGIN*g.k;
const line=which===3?`${words} ${words} ${words}`:words;
if(tall<1.5){
ctx.font=`10px ${g.face}`;
const long=ctx.measureText(line).width*tall/10;
ctx.globalAlpha=Math.min(0.55,0.2+tall*0.25);
ctx.fillRect(x,y-tall*0.5,long,Math.max(0.6,tall*0.5));
ctx.globalAlpha=1;
continue;
}
ctx.font=`${tall}px ${g.face}`;
ctx.fillText(line,x,y);
}
}
function ruler(ctx,g){
const edge=-1.6;
ctx.fillStyle='#dcc993';
ctx.fillRect(0,g.cy+edge*g.k,g.w,28*g.k);
ctx.fillStyle='rgba(90,72,40,0.7)';
ctx.fillRect(0,g.cy+edge*g.k,g.w,Math.max(0.7,0.1*g.k));
const frame=frameOf(g,EVERYWHERE);
const halves=0.5*g.k>=3;
const step=halves?0.5:1;
ctx.fillStyle='#231d12';
for(let at=Math.floor(frame.left/step)*step,n=0;at<=frame.right&&n<1200;at+=step,n++){
const whole=Math.abs(at-Math.round(at))<1e-6;
const mark=Math.round(at);
const long=!whole?1.8:mark%10===0?7:mark%5===0?5:3.2;
const wide=Math.max(0.6,(whole?0.14:0.1)*g.k);
ctx.fillRect(g.cx+at*g.k-wide/2,g.cy+edge*g.k,wide,long*g.k);
if(whole&&mark%10===0&&mark>=-20&&3*g.k>=5){
ctx.font=`${3 * g.k}px ${g.face}`;
ctx.textAlign='center';
ctx.textBaseline='top';
ctx.fillText(String(mark/10+2),g.cx+at*g.k,g.cy+(edge+7.8)*g.k);
}
}
}
export function drawNear(ctx,g){
ctx.fillStyle='#f4f1e8';
ctx.fillRect(0,0,g.w,g.h);
fibres(ctx,g);
if(g.id==='ruler')ruler(ctx,g);
else print(ctx,g);
}

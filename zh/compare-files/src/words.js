/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{cornersOf,endOf}from'./shared/pdf-text.js?v=36d3e658c0';
const GAP=0.25;
const ALONE=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\u3000-\u303f\uff00-\uffef]/u;
export function placer({x,y,width,height},rotate=0){
const turn=((rotate%360)+360)%360;
const sideways=turn===90||turn===270;
return{
width:sideways?height:width,
height:sideways?width:height,
at(px,py){
const across=px-x;
const up=py-y;
if(turn===90)return[up,across];
if(turn===180)return[width-across,up];
if(turn===270)return[height-up,width-across];
return[across,height-up];
},
};
}
function boxOf(points,place){
const seen=points.map((point)=>place.at(point.x,point.y));
const across=seen.map((each)=>each[0]);
const down=seen.map((each)=>each[1]);
return{x0:Math.min(...across),y0:Math.min(...down),x1:Math.max(...across),y1:Math.max(...down)};
}
const grow=(box,more)=>{
box.x0=Math.min(box.x0,more.x0);box.y0=Math.min(box.y0,more.y0);
box.x1=Math.max(box.x1,more.x1);box.y1=Math.max(box.y1,more.y1);
};
export function pageWords(page,rotate=0){
const place=placer(page.box,rotate);
const words=[];
let open=null;
let last=null;
for(const glyph of page.glyphs){
if(!glyph.text||/^\s+$/.test(glyph.text)){open=null;last=glyph;continue;}
const size=Math.max(glyph.height,1);
const end=last&&endOf(last);
const apart=!end||Math.hypot(glyph.origin.x-end.x,glyph.origin.y-end.y)>size*GAP;
const box=boxOf(cornersOf(glyph),place);
if(!open||apart||ALONE.test(glyph.text)||ALONE.test(open.text)){
open={text:'',size,...box};
words.push(open);
}
open.text+=glyph.text.replace(/[\u2f00-\u2fdf]/g,(radical)=>radical.normalize('NFKC'));
grow(open,box);
last=glyph;
if(/\s$/.test(glyph.text)){open.text=open.text.trimEnd();open=null;}
}
return{
width:place.width,
height:place.height,
words,
pictures:page.images.map(({ctm,dict})=>{
const corner=(x,y)=>({x:ctm[0]*x+ctm[2]*y+ctm[4],y:ctm[1]*x+ctm[3]*y+ctm[5]});
const number=(name)=>Number(dict?.get(name))||0;
return{
...boxOf([corner(0,0),corner(1,0),corner(0,1),corner(1,1)],place),
is:dict?`${number('Width')}x${number('Height')}:${number('Length')}`:'inline',
};
}),
};
}

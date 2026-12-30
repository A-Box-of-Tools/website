/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{diffSequences}from'./shared/diff.js?v=36d3e658c0';
const CELL=8;
export function alignRows(a,b){
if(a.width!==b.width)return null;
const rows=({data,width,height})=>{
const words=new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4);
return Array.from({length:height},(_,y)=>{
let hash=0x811c9dc5;
for(let at=y*width;at<(y+1)*width;at+=1)hash=Math.imul(hash^words[at],0x01000193)^(hash>>>15);
return hash;
});
};
const ops=diffSequences(rows(a),rows(b));
const same=ops.reduce((sum,op)=>sum+(op.type==='equal'?op.count:0),0);
if(same<Math.min(a.height,b.height)/4)return null;
const left=[];
const right=[];
for(let at=0;at<ops.length;at+=1){
const op=ops[at];
if(op.type==='equal'){
for(let i=0;i<op.count;i+=1){left.push(op.aStart+i);right.push(op.bStart+i);}
continue;
}
const removed=[];
const added=[];
for(;at<ops.length&&ops[at].type!=='equal';at+=1){
const{type,aStart,bStart,count}=ops[at];
for(let i=0;i<count;i+=1)(type==='delete'?removed:added).push((type==='delete'?aStart:bStart)+i);
}
at-=1;
for(let i=0;i<Math.max(removed.length,added.length);i+=1){
left.push(removed[i]??-1);
right.push(added[i]??-1);
}
}
return left.every((row,at)=>row===right[at])?null:{a:Int32Array.from(left),b:Int32Array.from(right)};
}
export function placeRows({data,width},rows){
const out=new Uint8ClampedArray(rows.length*width*4);
rows.forEach((row,at)=>{
if(row>=0)out.set(data.subarray(row*width*4,(row+1)*width*4),at*width*4);
});
return{data:out,width,height:rows.length};
}
export function findBoxes(a,b,tolerance){
const width=Math.max(a.width,b.width);
const height=Math.max(a.height,b.height);
const mask=new Uint8Array(width*height);
const across=Math.ceil(width/CELL);
const cells=new Uint32Array(across*Math.ceil(height/CELL));
let changed=0;
for(let y=0;y<height;y+=1){
for(let x=0;x<width;x+=1){
const inA=x<a.width&&y<a.height;
const inB=x<b.width&&y<b.height;
let far=inA!==inB;
if(inA&&inB){
const i=(y*a.width+x)*4;
const j=(y*b.width+x)*4;
const over=a.data[i+3]/255;
const under=b.data[j+3]/255;
far=Math.abs(a.data[i+3]-b.data[j+3])>tolerance
||Math.abs(a.data[i]*over-b.data[j]*under)>tolerance
||Math.abs(a.data[i+1]*over-b.data[j+1]*under)>tolerance
||Math.abs(a.data[i+2]*over-b.data[j+2]*under)>tolerance;
}
if(!far)continue;
mask[y*width+x]=1;
changed+=1;
cells[Math.floor(y/CELL)*across+Math.floor(x/CELL)]+=1;
}
}
return{width,height,mask,changed,boxes:boxesIn(cells,across,width,height)};
}
function boxesIn(cells,across,width,height){
const down=cells.length/across;
const seen=new Uint8Array(cells.length);
const boxes=[];
for(let start=0;start<cells.length;start+=1){
if(!cells[start]||seen[start])continue;
seen[start]=1;
const todo=[start];
let[x0,y0,x1,y1,changed]=[across,down,0,0,0];
while(todo.length){
const cell=todo.pop();
const x=cell%across;
const y=Math.floor(cell/across);
changed+=cells[cell];
x0=Math.min(x0,x);x1=Math.max(x1,x);
y0=Math.min(y0,y);y1=Math.max(y1,y);
for(let ny=Math.max(0,y-2);ny<=Math.min(down-1,y+2);ny+=1){
for(let nx=Math.max(0,x-2);nx<=Math.min(across-1,x+2);nx+=1){
const next=ny*across+nx;
if(cells[next]&&!seen[next]){seen[next]=1;todo.push(next);}
}
}
}
boxes.push({
x:x0*CELL,y:y0*CELL,
width:Math.min(width,(x1+1)*CELL)-x0*CELL,
height:Math.min(height,(y1+1)*CELL)-y0*CELL,
changed,
});
}
return boxes.sort((a,b)=>b.changed-a.changed);
}

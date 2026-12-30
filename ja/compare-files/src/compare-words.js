/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{diffSequences}from'./shared/diff.js?v=36d3e658c0';
const RUN=4;
export const plain=(text)=>text.normalize('NFKC')
.replace(/[\u2018\u2019\u201b]/g,"'").replace(/[\u201c\u201d]/g,'"')
.replace(/[\u2010\u2011]/g,'-').replace(/\u00ad/g,'');
function anchors(a,b){
const once=(list)=>{
const at=new Map();
for(let i=0;i+RUN<=list.length;i+=1){
const key=list.slice(i,i+RUN).join(' ');
at.set(key,at.has(key)?-1:i);
}
return at;
};
const inB=once(b);
const pairs=[];
for(const[key,i]of once(a)){
const j=inB.get(key);
if(i>=0&&j>=0&&j!==undefined)pairs.push([i,j]);
}
const tails=[];
const before=new Array(pairs.length).fill(-1);
pairs.forEach(([,j],at)=>{
let low=0;
let high=tails.length;
while(low<high){
const middle=(low+high)>>1;
if(pairs[tails[middle]][1]<j)low=middle+1;else high=middle;
}
if(low)before[at]=tails[low-1];
tails[low]=at;
});
const kept=[];
for(let at=tails.length?tails.at(-1):-1;at>=0;at=before[at])kept.push(pairs[at]);
return kept.reverse();
}
export function wordOps(a,b){
const ops=[];
let i=0;
let j=0;
const upTo=(toA,toB)=>{
for(const op of diffSequences(a.slice(i,toA),b.slice(j,toB))){
ops.push({...op,aStart:op.aStart+i,bStart:op.bStart+j});
}
i=toA;
j=toB;
};
for(const[atA,atB]of anchors(a,b)){
if(atA<i||atB<j)continue;
upTo(atA,atB);
ops.push({type:'equal',aStart:atA,bStart:atB,count:1});
i=atA+1;
j=atB+1;
}
upTo(a.length,b.length);
return ops;
}
export function findChanges(aWords,bWords){
const a=aWords.map(plain);
const b=bWords.map(plain);
const changes=[];
let open=null;
for(const op of wordOps(a,b)){
if(op.type==='equal'){open=open&&{...open,kept:open.kept+op.count};continue;}
const removed=op.type==='delete'?op.count:0;
const added=op.type==='insert'?op.count:0;
if(open&&(open.kept===0||(open.kept<=2&&open.size+removed+added>=6&&open.kept*2<open.size))){
const change=changes.at(-1);
change.a[1]=op.aStart+removed;
change.b[1]=op.bStart+added;
open={size:open.size+removed+added,kept:0};
continue;
}
changes.push({a:[op.aStart,op.aStart+removed],b:[op.bStart,op.bStart+added]});
open={size:removed+added,kept:0};
}
for(const change of changes){
const removed=change.a[1]-change.a[0];
const added=change.b[1]-change.b[0];
change.kind=removed&&added?'changed':removed?'removed':'added';
}
return joinMoves(changes,a,b);
}
const MOVED=6;
function joinMoves(changes,a,b){
const starts=new Map();
for(const added of changes){
if(added.kind!=='added')continue;
for(let j=added.b[0];j+MOVED<=added.b[1];j+=1){
const key=b.slice(j,j+MOVED).join(' ');
if(!starts.has(key))starts.set(key,{j,end:added.b[1]});
}
}
const taken=[];
const out=[];
for(const change of changes){
if(change.kind!=='removed'){out.push(change);continue;}
let best=null;
for(let i=change.a[0];i+MOVED<=change.a[1];i+=1){
const found=starts.get(a.slice(i,i+MOVED).join(' '));
if(!found)continue;
let size=MOVED;
while(i+size<change.a[1]&&found.j+size<found.end&&a[i+size]===b[found.j+size])size+=1;
const free=taken.every(([from,to])=>found.j>=to||found.j+size<=from);
if(free&&(!best||size>best.size))best={i,j:found.j,size};
i+=size-1;
}
if(!best){out.push(change);continue;}
const{i,j,size}=best;
taken.push([j,j+size]);
if(i>change.a[0])out.push({...change,a:[change.a[0],i]});
out.push({kind:'moved',a:[i,i+size],b:[j,j+size]});
if(i+size<change.a[1])out.push({...change,a:[i+size,change.a[1]]});
}
return out.flatMap((change)=>{
if(change.kind!=='added')return[change];
const parts=[];
let from=change.b[0];
for(const[x,y]of taken.filter(([x])=>x>=change.b[0]&&x<change.b[1]).sort((p,q)=>p[0]-q[0])){
if(x>from)parts.push({...change,b:[from,x]});
from=y;
}
if(from<change.b[1])parts.push({...change,b:[from,change.b[1]]});
return parts;
});
}

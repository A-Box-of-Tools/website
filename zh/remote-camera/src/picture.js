/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export function pictureWatch({patienceMs=5000,gapMs=3000}={}){
let count=null;
let since=0;
let at=null;
let stalled=false;
return{
read(frames,now){
const late=at!==null&&(now-at>gapMs||now<at);
at=now;
if(count===null||frames<count){
count=frames;
since=now;
return null;
}
if(frames>count){
count=frames;
since=now;
if(!stalled)return null;
stalled=false;
return'moving';
}
if(late)since=now;
if(stalled||count===0||now-since<patienceMs)return null;
stalled=true;
return'stalled';
},
reset(){
count=null;
at=null;
stalled=false;
},
};
}

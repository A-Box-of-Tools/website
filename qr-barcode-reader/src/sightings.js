/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export function sightings({awayMs=2000,swapMs=800,most=20}={}){
const last=new Map();
let named=null;
return{
note(key,now){
const before=last.get(key);
last.delete(key);
last.set(key,now);
for(const oldest of last.keys()){
if(last.size<=most)break;
last.delete(oldest);
}
let what='still';
if(before===undefined)what='first';
else if(now-before>=(key===named?awayMs:swapMs))what='back';
if(what!=='still')named=key;
return what;
},
forget(){
last.clear();
named=null;
},
};
}

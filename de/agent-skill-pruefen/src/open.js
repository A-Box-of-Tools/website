/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{placeOf}from'./shared/file-picker.js?v=438e52fca1';
import{isZip,readZip}from'./shared/zip-read.js?v=438e52fca1';
import{TEXT_LIMIT}from'./check.js?v=438e52fca1';
export const MAX_FILES=3000;
const PER_FILE=32*1024*1024;
const SKIPPED=/(?:^|\/)(?:\.git|node_modules|__MACOSX|__pycache__)\//;
export async function openFiles(picked){
const files=[];
let skipped=0;
const take=async(path,size,read)=>{
if(SKIPPED.test(path)||files.length>=MAX_FILES){skipped+=1;return;}
let bytes=null;
if(size<=PER_FILE)try{bytes=await read();}catch{}
files.push({path,size,bytes:bytes&&bytes.length>TEXT_LIMIT?bytes.slice(0,TEXT_LIMIT+1):bytes});
};
for(const file of picked){
const path=placeOf(file).replace(/^\/+/,'');
const bytesOf=async()=>new Uint8Array(await file.arrayBuffer());
if(picked.length===1&&file.size<=128*1024*1024){
const bytes=await bytesOf();
if(isZip(bytes)){
for(const entry of readZip(bytes))await take(entry.name,entry.size,entry.read);
continue;
}
await take(path,file.size,async()=>bytes);
continue;
}
await take(path,file.size,bytesOf);
}
return{files,skipped};
}

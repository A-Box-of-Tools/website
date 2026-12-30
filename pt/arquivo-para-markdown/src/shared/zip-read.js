/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const END=0x06054b50;
const ENTRY=0x02014b50;
const LOCAL=0x04034b50;
const WHOLE_LIMIT=256*1024*1024;
export function isZip(bytes){
return bytes.length>=22&&bytes[0]===0x50&&bytes[1]===0x4b
&&((bytes[2]===3&&bytes[3]===4)||(bytes[2]===5&&bytes[3]===6));
}
export function readZip(bytes,{maxFiles=20000,maxBytes=WHOLE_LIMIT}={}){
const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
const end=findEnd(view);
const count=view.getUint16(end+10,true);
const start=view.getUint32(end+16,true);
if(count===0xffff||start===0xffffffff||count>maxFiles)throw new Error('zip.big');
const entries=[];
let total=0;
let at=start;
for(let index=0;index<count;index+=1){
if(at+46>bytes.length||view.getUint32(at,true)!==ENTRY)throw new Error('zip.bad');
const flags=view.getUint16(at+8,true);
const method=view.getUint16(at+10,true);
const packed=view.getUint32(at+20,true);
const size=view.getUint32(at+24,true);
const nameLength=view.getUint16(at+28,true);
const local=view.getUint32(at+42,true);
const nameEnd=at+46+nameLength;
if(nameEnd>bytes.length)throw new Error('zip.bad');
const name=nameOf(bytes.subarray(at+46,nameEnd),flags).replaceAll('\\','/');
at=nameEnd+view.getUint16(at+30,true)+view.getUint16(at+32,true);
if(name.endsWith('/'))continue;
total+=size;
if(total>maxBytes)throw new Error('zip.big');
const locked=(flags&1)!==0;
entries.push({name,size,locked,read:()=>expand(bytes,view,{method,packed,size,local,locked})});
}
return entries;
}
function findEnd(view){
const first=Math.max(0,view.byteLength-22-0xffff);
for(let at=view.byteLength-22;at>=first;at-=1){
if(view.getUint32(at,true)===END&&at+22+view.getUint16(at+20,true)<=view.byteLength)return at;
}
throw new Error('zip.bad');
}
function nameOf(raw,flags){
try{
return new TextDecoder('utf-8',{fatal:true}).decode(raw);
}catch{
return new TextDecoder(flags&0x800?'utf-8':'gb18030').decode(raw);
}
}
async function expand(bytes,view,{method,packed,size,local,locked}){
if(locked)throw new Error('zip.locked');
if(local+30>bytes.length||view.getUint32(local,true)!==LOCAL)throw new Error('zip.bad');
const from=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
if(from+packed>bytes.length)throw new Error('zip.bad');
const body=bytes.subarray(from,from+packed);
if(method===0){
if(packed!==size)throw new Error('zip.bad');
return body.slice();
}
if(method!==8)throw new Error('zip.method');
const out=new Uint8Array(size);
let at=0;
const reader=new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
try{
for(;;){
const{done,value}=await reader.read();
if(done)break;
if(at+value.length>size)throw new Error('zip.bad');
out.set(value,at);
at+=value.length;
}
}catch{
reader.cancel().catch(()=>{});
throw new Error('zip.bad');
}
if(at!==size)throw new Error('zip.bad');
return out;
}

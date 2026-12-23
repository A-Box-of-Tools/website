/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{validPath}from'./paths.js?v=04074c208a';
export const MAX_FILES=50000;
export const PART_BYTES=32*1024;
const encoder=new TextEncoder();
const MAX_TIME=8.64e15;
export function splitParts(rows,limit=PART_BYTES){
const parts=[];
let part=[],bytes=2;
for(const row of rows){
const size=encoder.encode(JSON.stringify(row)).length+1;
if(part.length&&bytes+size>limit){
parts.push(part);
part=[];
bytes=2;
}
part.push(row);
bytes+=size;
}
parts.push(part);
return parts;
}
export function listRows(entries){
return[...entries.values()].map((entry)=>[entry.key,entry.size,entry.mtime]);
}
const size=(value)=>Number.isSafeInteger(value)&&value>=0;
const time=(value)=>Number.isSafeInteger(value)&&value>=0&&value<=MAX_TIME;
export function readListRows(part,into,limit=MAX_FILES){
if(!Array.isArray(part))return false;
for(const row of part){
if(!Array.isArray(row)||row.length!==3||!validPath(row[0])||!size(row[1])||!time(row[2]))return false;
if(into.has(row[0])||into.size>=limit)return false;
into.set(row[0],{key:row[0],path:row[0],size:row[1],mtime:row[2]});
}
return true;
}
export function readKeyRows(part,into,limit=MAX_FILES){
if(!Array.isArray(part))return false;
for(const key of part){
if(!validPath(key)||into.has(key)||into.size>=limit)return false;
into.add(key);
}
return true;
}
export function readHashRows(part,into,limit=MAX_FILES){
if(!Array.isArray(part))return false;
for(const row of part){
if(!Array.isArray(row)||row.length!==2||!validPath(row[0])
||!(row[1]===null||(typeof row[1]==='string'&&/^[a-f0-9]{64}$/.test(row[1]))))return false;
if(into.has(row[0])||into.size>=limit)return false;
into.set(row[0],row[1]);
}
return true;
}
export function readActionRows(part,into,limit=MAX_FILES){
if(!Array.isArray(part))return false;
for(const row of part){
if(!Array.isArray(row)||row.length!==2||!validPath(row[0])||(row[1]!=='host'&&row[1]!=='guest'))return false;
if(into.has(row[0])||into.size>=limit)return false;
into.set(row[0],row[1]);
}
return true;
}

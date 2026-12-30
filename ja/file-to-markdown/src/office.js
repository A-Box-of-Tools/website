/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{parseXml,unescapeXml}from'./shared/parse-xml.js?v=4fd63da130';
import{readZip}from'./shared/zip-read.js?v=4fd63da130';
const PART_LIMIT=96*1024*1024;
const local=(name)=>name.slice(name.indexOf(':')+1);
export const childrenOf=(node,name)=>(node?.children??[]).filter((child)=>child.t==='element'&&(!name||local(child.name)===name));
export const childOf=(node,...path)=>path.reduce((at,name)=>childrenOf(at,name)[0],node);
export const nameOf=(node)=>local(node.name);
export function attribute(node,name){
const found=node?.attrs.find((attr)=>attr.name===name)??node?.attrs.find((attr)=>local(attr.name)===name);
return found?unescapeXml(found.value??''):undefined;
}
export const textIn=(node)=>(node?.children??[])
.map((child)=>(child.t==='text'?unescapeXml(child.text):child.t==='cdata'?child.text:'')).join('');
export function*deep(node,name){
for(const child of childrenOf(node)){
if(nameOf(child)===name)yield child;
yield*deep(child,name);
}
}
export function openOffice(bytes){
const parts=new Map(readZip(bytes,{maxBytes:1024*1024*1024}).map((entry)=>[entry.name.replace(/^\/+/,'').toLowerCase(),entry]));
return{
has:(path)=>parts.has(path.toLowerCase()),
async xml(path){
const entry=parts.get(path.toLowerCase());
if(!entry)return null;
if(entry.size>PART_LIMIT)throw new Error('read.big');
const raw=await entry.read();
const wide=(raw[0]===0xff&&raw[1]===0xfe)?'utf-16le':(raw[0]===0xfe&&raw[1]===0xff)?'utf-16be':'utf-8';
return parseXml(new TextDecoder(wide).decode(raw)).find((node)=>node.t==='element')??null;
},
};
}
export async function relations(office,part){
const at=part.lastIndexOf('/')+1;
const root=await office.xml(`${part.slice(0, at)}_rels/${part.slice(at)}.rels`);
return new Map(childrenOf(root,'Relationship').map((each)=>{
const target=attribute(each,'Target')??'';
const outside=attribute(each,'TargetMode')==='External';
return[attribute(each,'Id'),{target,outside,path:outside?null:resolve(part.slice(0,at),target),type:(attribute(each,'Type')??'').split('/').at(-1)}];
}));
}
function resolve(folder,target){
if(target.startsWith('/'))return target.slice(1);
const steps=folder.split('/').filter(Boolean);
for(const step of target.split('/')){
if(step==='..')steps.pop();
else if(step&&step!=='.')steps.push(step);
}
return steps.join('/');
}

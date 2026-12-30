/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const PARTS=new URL('../vendor/on-demand/',import.meta.url);
const part=(name)=>import(new URL(name,PARTS).href);
let loading=null;
async function load(){
const[library,binary,lists]=await Promise.all([
part('c2pa.js'),part('c2pa-wasm.js'),part('trust-lists.js'),
]);
const packed=Uint8Array.from(atob(binary.default),(letter)=>letter.charCodeAt(0));
const unpacked=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
await library.default({module_or_path:await new Response(unpacked).arrayBuffer()});
return{library,settings:settingsFor(lists),listed:lists.listed};
}
export function settingsFor({signers,clocks}){
return JSON.stringify({
verify:{
verify_trust:true,
verify_timestamp_trust:true,
remote_manifest_fetch:false,
ocsp_fetch:false,
},
trust:{
anchors:[
{trust_anchors:signers,trust_uri:'c2pa',trust_kind:'manifest'},
{trust_anchors:clocks,trust_uri:'c2pa-tsa',trust_kind:'tsa'},
],
},
});
}
export async function verify(bytes,kind){
loading??=load();
let engine;
try{
engine=await loading;
}catch(cause){
loading=null;
throw new Error('verify.load',{cause});
}
const{library,settings,listed}=engine;
let reader;
try{
reader=await library.WasmReader.fromBytes(kind,bytes,settings);
return{store:JSON.parse(reader.json()),listed};
}catch(cause){
if(/JumbfNotFound/.test(String(cause)))return{store:null,listed};
throw new Error('verify.unreadable',{cause});
}finally{
reader?.free();
}
}

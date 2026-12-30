/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{PdfDocument}from'./shared/pdf-reader.js?v=36d3e658c0';
import{readPages}from'./shared/pdf-pages.js?v=36d3e658c0';
import{readPage}from'./shared/pdf-text.js?v=36d3e658c0';
import{pageWords}from'./words.js?v=36d3e658c0';
const pause=()=>new Promise((done)=>setTimeout(done,0));
export async function readPdf(file,{signal,onProgress=()=>{}}={}){
const doc=await PdfDocument.open(new Uint8Array(await file.arrayBuffer()));
const list=readPages(doc);
if(!list.length)throw new Error('read.nopages');
const pages=[];
let unreadable=0;
let deadline=performance.now()+24;
for(const[at,{dict,rotate}]of list.entries()){
signal?.throwIfAborted();
const page=await readPage(doc,dict,at+1);
unreadable+=page.unreadable;
pages.push(pageWords(page,rotate));
if(performance.now()>deadline){
onProgress(at+1,list.length);
await pause();
deadline=performance.now()+24;
}
}
return{pages,unreadable};
}

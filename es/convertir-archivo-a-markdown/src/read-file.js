/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{isZip,readZip}from'./shared/zip-read.js?v=4fd63da130';
import{fromExcel}from'./from-excel.js?v=4fd63da130';
import{fromPdf}from'./from-pdf.js?v=4fd63da130';
import{fromWord}from'./from-word.js?v=4fd63da130';
const starts=(bytes,...mark)=>mark.every((byte,at)=>bytes[at]===byte);
export async function convert(file,options={}){
const bytes=new Uint8Array(await file.arrayBuffer());
options.signal?.throwIfAborted();
const head=new TextDecoder('latin1').decode(bytes.subarray(0,1024));
if(head.includes('%PDF-'))return{kind:'pdf',...await fromPdf(bytes,options)};
if(starts(bytes,0xd0,0xcf,0x11,0xe0))throw new Error('read.old');
if(!isZip(bytes))throw new Error('read.kind');
const names=readZip(bytes,{maxBytes:1024*1024*1024}).map((entry)=>entry.name.toLowerCase());
const has=(folder)=>names.some((name)=>name.replace(/^\//,'').startsWith(folder));
if(has('word/'))return{kind:'word',...await fromWord(bytes)};
if(names.some((name)=>name.endsWith('workbook.bin')))throw new Error('read.kind');
if(has('xl/'))return{kind:'excel',...await fromExcel(bytes)};
throw new Error('read.kind');
}

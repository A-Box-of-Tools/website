/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export const MAX_NAME=255;
export const MAX_PATH=1024;
export const MAX_DEPTH=32;
const RESERVED=/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\..*)?$/i;
const REFUSED=/[\x00-\x1f\x7f"*:<>?\\|/]/;
const SYSTEM_FILES=new Set(['.ds_store','thumbs.db','ehthumbs.db','ehthumbs_vista.db','desktop.ini','.localized','.directory']);
const SYSTEM_FOLDERS=new Set(['$recycle.bin','system volume information','.trashes','.trash','.spotlight-v100',
'.fseventsd','.temporaryitems','.documentrevisions-v100','@eadir']);
const TEMPORARY=/\.crswap$|^~\$|^\.~lock\..*#$/i;
export function portableName(name){
return typeof name==='string'&&name.length>0&&name.length<=MAX_NAME
&&name!=='.'&&name!=='..'&&!REFUSED.test(name)
&&!/[. ]$/.test(name)&&!RESERVED.test(name);
}
export function leftOut(name,folder=false){
const lower=name.toLowerCase();
if((folder?SYSTEM_FOLDERS:SYSTEM_FILES).has(lower))return'system';
if(!folder&&lower.startsWith('._'))return'system';
if(!folder&&TEMPORARY.test(name))return'temporary';
if(!portableName(name.normalize('NFC')))return'name';
return null;
}
export function joinPath(parent,name){
return parent?`${parent}/${name}`:name;
}
export function validPath(path){
if(typeof path!=='string'||path.length===0||path.length>MAX_PATH||path!==path.normalize('NFC'))return false;
const names=path.split('/');
return names.length<=MAX_DEPTH&&names.every(portableName);
}
export function foldPath(path){
return path.toLowerCase();
}

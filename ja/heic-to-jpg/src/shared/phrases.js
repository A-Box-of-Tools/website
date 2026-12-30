/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export function ltr(text){
return`\u2066${text}\u2069`;
}
export function phrase(key,values={}){
const found=document.querySelector(`#phrases [data-phrase="${key}"]`)
??document.querySelector(`#frame-phrases [data-phrase="${key}"]`);
const text=(found?.textContent??key).replace(/\s+/g,' ').trim();
return text.replace(/\{(\w+)\}/g,(whole,name)=>(
name in values?String(values[name]):whole));
}
export function fill(values={}){
return Object.fromEntries(Object.entries(values)
.map(([name,value])=>[name,value?.key?phrase(value.key,value.values):value]));
}
export function sentences(parts){
return parts.filter(Boolean).reduce((text,part)=>(
`${text}${/[\u3000-\u303f\uff00-\uffef]$/.test(text) ? '' : ' '}${part}`),'').trim();
}

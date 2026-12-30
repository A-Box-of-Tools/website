/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const FENCED=/(^|\n)( {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?\n {0,3}\3[`~]*[ \t]*(?=\n|$)/g;
const INLINE=/(`+)(?!`)[^\n]*?[^`\n]\1(?!`)/g;
const disarm=(text)=>text
.replace(/<(?=[A-Za-z/!?])/g,'&lt;')
.replace(/!\[/g,'!\\[');
function outside(text,pattern,change){
let out='';
let at=0;
for(const match of text.matchAll(pattern)){
out+=change(text.slice(at,match.index))+match[0];
at=match.index+match[0].length;
}
return out+change(text.slice(at));
}
export function safeMarkdown(text){
const rest=text.replace(FENCED,'');
if(/(?:^|\n) {0,3}(?:`{3,}|~{3,})/.test(rest))return fence(text);
return outside(text,FENCED,(part)=>outside(part,INLINE,disarm));
}
export function fence(text){
const longest=Math.max(2,...Array.from(text.matchAll(/`+/g),(run)=>run[0].length));
const marks='`'.repeat(longest+1);
return`${marks}text\n${text}\n${marks}`;
}
export function toMarkdown(items,words){
const parts=[`# ${words.title}`];
for(const item of items){
parts.push(`## ${item.heading.replace(/[\r\n]+/g, ' ').replace(/[<`]/g, '')}`);
if(item.time)parts.push(`*${item.time.replace(/[^\w:.+ -]/g, '')}*`);
if(item.kind==='picture')parts.push(`*${words.picture}*`);
else parts.push(item.kind==='text'?safeMarkdown(item.text):fence(item.text));
}
return`${parts.join('\n\n')}\n`;
}
const escape=(text)=>String(text).replace(/[&<>"']/g,(letter)=>`&#${letter.charCodeAt(0)};`);
const STYLE=`:root{color-scheme:light dark}
body{font:16px/1.6 system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem}
article{border-top:1px solid #8885;padding:.8rem 0}
h1{font-size:1.4rem}h2{font-size:.95rem;margin:0 0 .4rem}
time{color:#888;font-weight:400;margin-inline-start:.6rem}
.t{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:.84rem/1.5 ui-monospace,Consolas,monospace;background:#8882;padding:.7rem;border-radius:6px;margin:0}`
;
export function toHtml(items,words){
const body=items.map((item)=>{
const time=item.time?`<time>${escape(item.time)}</time>`:'';
const text=item.kind==='picture'?`<p class="t"><em>${escape(words.picture)}</em></p>`
:item.kind==='text'?`<p class="t">${escape(item.text)}</p>`:`<pre>${escape(item.text)}</pre>`;
return`<article><h2>${escape(item.heading)}${time}</h2>${text}</article>`;
}).join('\n');
return`<!doctype html>
<html lang="${escape(words.lang)}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(words.title)}</title><style>${STYLE}</style></head>
<body><h1>${escape(words.title)}</h1>
${body}
</body></html>
`
;
}

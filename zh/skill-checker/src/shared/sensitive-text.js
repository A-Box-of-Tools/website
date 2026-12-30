/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{chinaId,luhn,mod97}from'./check-digits.js?v=438e52fca1';
export const KINDS=[
'key','token','password','id','card','account',
'email','phone','address','name','user','ip',
];
const LABELS={
key:'PRIVATE_KEY',
token:'SECRET',
password:'PASSWORD',
id:'ID',
card:'CARD',
account:'ACCOUNT',
email:'EMAIL',
phone:'PHONE',
address:'ADDRESS',
name:'NAME',
user:'USER',
ip:'IP',
term:'PRIVATE',
};
const TOKENS=[
'sk-ant-[\\w-]{20,}',
'sk-(?:proj-|svcacct-|admin-|or-v1-)?[\\w-]{20,}',
'gh[pousr]_[A-Za-z0-9]{20,}',
'github_pat_\\w{20,}',
'gl(?:pat|dt|rt|ptt)-[\\w-]{16,}',
'xox[abeprs]-[A-Za-z0-9-]{10,}',
'xapp-[A-Za-z0-9-]{20,}',
'(?:AKIA|ASIA)[A-Z0-9]{16}\\b',
'AIza[\\w-]{35}',
'ya29\\.[\\w-]{20,}',
'(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}',
'whsec_[A-Za-z0-9+/=]{20,}',
'npm_[A-Za-z0-9]{30,}',
'pypi-[\\w-]{40,}',
'hf_[A-Za-z0-9]{30,}',
'gsk_[A-Za-z0-9]{40,}',
'xai-[A-Za-z0-9]{40,}',
'SG\\.[\\w-]{16,}\\.[\\w-]{16,}',
'dop_v1_[a-f0-9]{40,}',
'\\d{8,10}:AA[\\w-]{32,}',
'AGE-SECRET-KEY-1[A-Z0-9]{50,}',
'eyJ[\\w-]{8,}\\.eyJ[\\w-]{8,}\\.[\\w-]{8,}',
'https:\\/\\/hooks\\.slack\\.com\\/(?:services|workflows)\\/[\\w/-]{20,}',
'https:\\/\\/discord(?:app)?\\.com\\/api\\/webhooks\\/\\d+\\/[\\w-]{20,}',
].join('|');
const SECRET_WORD='pass(?:word|wd|phrase)?|pwd|secret|token|api[_-]?key|access[_-]?key'
+'|secret[_-]?key|client[_-]?secret|private[_-]?key|account[_-]?key'
+'|密码|口令|密钥|秘钥';
const PASSWORD_WORD=/pass|pwd|密码|口令/i;
const NOT_A_SECRET=/^(?:[$%{[(<*]|\.{2,}|process\.|os\.|env\b|self\.|this\.|null|undefined|none\b|true|false|your|example|x{3,}|changeme|redacted|placeholder|string|required|optional)/i;
const IDENTIFIER=/^[A-Za-z_$][A-Za-z_$]*(?:[.:/-][A-Za-z_$]+)*$/;
const SURNAME='(?:欧阳|司马|上官|诸葛|东方|皇甫|尉迟|公孙|慕容|司徒|令狐|夏侯'
+'|[王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈'
+'姚卢姜崔钟谭陆汪范金石廖贾夏韦付傅方白邹孟熊秦邱江尹薛闫阎段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤])';
const CJK='[\\u4e00-\\u9fff]';
const AFTER_NAME=`(?=[^\\u4e00-\\u9fff]|$|电话|手机|联系|身份|先生|女士|小姐|老师|经理|住|的|在|于|和|与|是|已|将|向|请)`;
const TITLE='(?:先生|女士|小姐|老师|经理|总监|律师|医生|教授|主任|同学|师傅)';
const ENGLISH_NAME="\\p{Lu}[\\p{L}'’-]+(?:[ \\t]+\\p{Lu}[\\p{L}'’-]*\\.?){0,2}";
const COURTESY='Mr|Mrs|Ms|Miss|Dr|Prof';
const STREET='Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Court|Ct|Way|Place|Pl|Square|Sq|Terrace|Close|Crescent|Highway|Hwy';
const FILE_ENDING=/\.(?:png|jpe?g|gif|webp|svg|avif|css|js|mjs|ts|tsx|json|html?|md|map|lock)$/i;
const NOBODY=/^(?:shared|public|default|all|runner|user|username|users|me|you|name|root|node|app|ubuntu|vscode|codespace|vercel|circleci|<.*|\$.*|%.*|\.+)$/i;
const FINDERS=[
{
kind:'key',
pattern:/-----BEGIN [A-Z ]{0,30}PRIVATE KEY(?: BLOCK)?-----(?:[\w+/=\s\\:,.-]{40,12000}?-----END [A-Z ]{0,30}PRIVATE KEY(?: BLOCK)?-----|(?:[\s\\nr]*[A-Za-z0-9+/=]{40,})+)/g,
},
{kind:'token',pattern:new RegExp(`(?<![A-Za-z0-9])(?:${TOKENS})`,'g'),confirm:(value)=>/\d/.test(value)},
{
kind:'token',
pattern:/(\b(?:Bearer|Basic)\s+)([A-Za-z0-9._~+/-]{16,}={0,2})/g,
confirm:(value)=>/\d/.test(value)||/[A-Z].*[a-z].*[A-Z]/.test(value),
},
{
kind:'password',
pattern:/([a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/"'\\]{0,80}:)([^\s@/"'\\]{3,200})(?=@)/gi,
confirm:(value)=>!NOT_A_SECRET.test(value),
},
{
kind:'password',
pattern:new RegExp(`((?:${SECRET_WORD})["'\\\\]{0,4}\\s{0,3}(?:[:=：]|是|为)\\s{0,3}["'\\\\]{0,4})([^\\s"'\`\\\\,;，。；、)}\\]<>]{6,200})`,'gi'),
confirm:(value,lead)=>{
if(NOT_A_SECRET.test(value)||/[({]/.test(value))return false;
if(PASSWORD_WORD.test(lead))return true;
return!IDENTIFIER.test(value)&&!/^[\d.]+$/.test(value);
},
sure:(value)=>!IDENTIFIER.test(value),
},
{kind:'id',pattern:/(?<![\dA-Za-z])\d{17}[\dXx](?![\dA-Za-z])/g,confirm:chinaId},
{
kind:'id',
pattern:/(?<![\dA-Za-z-])(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?![\dA-Za-z-])/g,
},
{
kind:'id',
pattern:/\b[A-CEGHJ-PR-TW-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/g,
},
{
kind:'card',
pattern:/(?<![\d.-])[2-6](?:[ -]?\d){12,18}(?![\d-]|\.\d)/g,
confirm:(value)=>luhn(value.replace(/\D/g,'')),
},
{
kind:'account',
pattern:/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g,
confirm:(value)=>mod97(value.replace(/\s/g,'')),
},
{
kind:'account',
pattern:/((?:账号|帐号|账户|卡号|account(?: number| no\.?)?)\s*[:：#]?\s*)(\d[\d -]{5,30}\d)(?!\d)/gi,
},
{
kind:'email',
pattern:/[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}.-]{1,190}\.\p{L}{2,}/gu,
confirm:(value)=>!FILE_ENDING.test(value)&&!/^git@|^noreply@anthropic\.com$/i.test(value),
},
{
kind:'phone',
pattern:/(?<![\d.A-Za-z_-])(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?![\dA-Za-z_-]|\.\d)/g,
},
{
kind:'phone',
pattern:/(?<![\w+])\+[1-9]\d{0,2}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d{2,5}(?:[ .-]?\d{2,5}){1,4}(?!\d)/g,
confirm:(value)=>{
const digits=value.replace(/\D/g,'').length;
return digits>=9&&digits<=15;
},
},
{
kind:'phone',
pattern:/(?<![\w.+-])(?:\(\d{3}\) ?|\d{3}[ .-])\d{3}[.-]\d{4}(?![\w-]|\.\d)|(?<![\w.+-])0\d{2,3}-\d{7,8}(?![\w-])|(?<![\w.+-])0\d{2,4} \d{3,4} \d{3,4}(?![\w-])/g,
sure:false,
},
{
kind:'address',
pattern:new RegExp(`${CJK}{2,24}(?:路|街|大道|巷|弄|胡同|村|小区|花园|公寓|大厦|苑)${CJK}{0,8}[0-9０-９]{1,5}(?:[-－][0-9]{1,4})?(?:号楼|号|弄|栋|幢|座|室)(?:[0-9A-Za-z一二三四五六七八九十-]{1,5}(?:号楼|栋|幢|座|单元|层|楼|室|号|房)){0,4}`,'g'),
trim:(value)=>value.match(/^.*?(?:住在|住址是?|地址是?为?|位于|寄到|寄往|送到|送至|来自)/)?.[0].length??0,
sure:false,
},
{
kind:'address',
pattern:new RegExp(`(?<![\\w.])\\d{1,5}[A-Za-z]?[ \\t]+(?:\\p{Lu}[\\p{L}'.-]*[ \\t]+){1,4}(?:${STREET})\\b\\.?(?:,?[ \\t]+(?:Apt|Suite|Unit|Flat|#)\\.?[ \\t]*\\w{1,6})?`,'gu'),
sure:false,
},
{
kind:'name',
pattern:new RegExp(`((?:姓名|联系人|收件人|收货人|甲方|乙方|代表人|户名|我叫|患者|客户|申请人|经办人|承租人|出租人)(?:是|为)?\\s*[:：]?\\s*)(${SURNAME}${CJK}{1,2}?)${AFTER_NAME}`,'g'),
sure:false,
},
{kind:'name',pattern:new RegExp(`${SURNAME}${CJK}{0,2}?(?=${TITLE})`,'g'),sure:false},
{
kind:'name',
pattern:new RegExp(`(\\b(?:${COURTESY})\\b\\.?[ \\t]+)(${ENGLISH_NAME})`,'gu'),
sure:false,
},
{
kind:'name',
pattern:new RegExp(`((?:\\b(?:(?:[Ff]ull |[Ff]irst |[Ll]ast )?[Nn]ame|Contact|Attn|Patient|Customer|Client|Tenant|Landlord|Employee|Signed(?: by)?)[ \\t]*:[ \\t]*|\\b(?:Dear|[Mm]y name is|I am|I'm)[ \\t]+|\\b(?:[Rr]egards|Sincerely|Thanks|Best|Cheers),\\s{1,4})(?:(?:${COURTESY})\\b\\.?[ \\t]+)?)(${ENGLISH_NAME})`,'gu'),
confirm:(value)=>!/^(?:Sir|Madam|All|Team|Customer|Claude|Hiring|Sirs|The|Not|Using|Ready|Sure|Sorry)\b/.test(value),
sure:false,
},
{
kind:'user',
raw:true,
contextual:true,
pattern:/((?:\/(?:Users|home)\/|\b[A-Za-z]:(?:\\+|\/)Users(?:\\+|\/)|\/(?:mnt\/)?[a-z]\/Users\/))([^\\/\s"'`:*?<>|,;)\]]{1,40})/gi,
confirm:(value)=>!NOBODY.test(value),
},
{
kind:'user',
raw:true,
contextual:true,
pattern:/((?:^|[\\/\s"'`]|\b[A-Za-z]-)-(?:Users|home)-)([A-Za-z0-9_.]{1,40})(?=-)/g,
confirm:(value)=>!NOBODY.test(value),
},
{
kind:'ip',
pattern:/(?<![\w.-])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w-]|\.\d)/g,
confirm:(value)=>!/^(?:0\.|127\.|255\.)/.test(value)&&!/^(?:1\.1\.1\.1|8\.8\.[48]\.[48])$/.test(value),
sure:(value)=>!/^(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.|^\d\.\d\.\d\.\d$/.test(value),
},
];
function readable(text){
return text
.replace(/\\(?:\\|[nrt])/g,(pair)=>(pair==='\\\\'?pair:'  '))
.replace(/[A-Za-z0-9+/=]{1024,}/g,(run)=>' '.repeat(run.length));
}
const rank=(kind)=>{
const at=KINDS.indexOf(kind);
return at<0?-1:at;
};
export function findSensitive(text,{kinds=KINDS}={}){
const wanted=new Set(kinds);
const shown=readable(text);
const found=[];
for(const finder of FINDERS){
if(!wanted.has(finder.kind))continue;
for(const match of(finder.raw?text:shown).matchAll(finder.pattern)){
const lead=match[2]===undefined?'':match[1];
let value=match[2]??match[0];
let from=match.index+lead.length;
const cut=finder.trim?.(value)??0;
from+=cut;
value=value.slice(cut).replace(/[\s.,;:]+$/,'');
if(!value)continue;
if(finder.confirm&&!finder.confirm(value,lead))continue;
const sure=typeof finder.sure==='function'?finder.sure(value):finder.sure!==false;
found.push({
from,
to:from+value.length,
kind:finder.kind,
value:text.slice(from,from+value.length),
sure,
contextual:finder.contextual===true,
});
}
}
return settle(found);
}
export function settle(hits){
const ordered=[...hits].sort((a,b)=>rank(a.kind)-rank(b.kind)
||(b.to-b.from)-(a.to-a.from)||a.from-b.from);
const kept=[];
for(const hit of ordered){
let low=0;
let high=kept.length;
while(low<high){
const middle=(low+high)>>1;
if(kept[middle].from<hit.from)low=middle+1;
else high=middle;
}
if(low>0&&kept[low-1].to>hit.from)continue;
if(low<kept.length&&kept[low].from<hit.to)continue;
kept.splice(low,0,hit);
}
return kept;
}
const escapeRegExp=(text)=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const WORDISH=/[A-Za-z0-9_]/;
function spellings(value){
const escaped=JSON.stringify(value).slice(1,-1);
const ascii=escaped.replace(/[\u0080-\uffff]/g,
(letter)=>`\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);
return[...new Set([value,escaped,ascii])];
}
export function valueFinder(values){
const owner=new Map();
for(const entry of values){
for(const spelling of spellings(entry.value)){
if(spelling&&!owner.has(spelling))owner.set(spelling,entry);
}
}
if(!owner.size)return()=>[];
const search=new RegExp([...owner.keys()]
.sort((a,b)=>b.length-a.length)
.map((value)=>`${WORDISH.test(value[0]) ? '(?<![A-Za-z0-9])' : ''}${escapeRegExp(value)}${
      WORDISH.test(value[value.length - 1]) ? '(?![A-Za-z0-9])' : ''}`
)
.join('|'),'g');
return(text)=>Array.from(text.matchAll(search),(match)=>({
from:match.index,
to:match.index+match[0].length,
kind:owner.get(match[0]).kind,
value:owner.get(match[0]).value,
sure:true,
contextual:false,
}));
}
export function placeholders(){
const given=new Map();
const counts=new Map();
return{
for(kind,value){
const id=`${kind}\n${value}`;
if(!given.has(id)){
const next=(counts.get(kind)??0)+1;
counts.set(kind,next);
given.set(id,{placeholder:`[${LABELS[kind] ?? LABELS.term}_${next}]`,kind,value});
}
return given.get(id).placeholder;
},
list:()=>[...given.values()],
};
}
export function replaceHits(text,hits,write){
let out='';
let at=0;
for(const hit of hits){
out+=text.slice(at,hit.from)+write(hit);
at=hit.to;
}
return out+text.slice(at);
}

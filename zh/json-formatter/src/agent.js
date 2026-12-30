/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{offerToAgents,MOST_TEXT}from'./shared/agent-tools.js?v=ad5e3fcd26';
import{LANGUAGES,detectLanguage,formatText,languageById}from'./format.js?v=ad5e3fcd26';
import{CONVERSIONS}from'./convert.js?v=ad5e3fcd26';
export function formatForAgent({text,from,to,minify=false,indent=2,sort_keys:sortKeys=false}){
const source=from??detectLanguage(text);
if(!source)throw new Error('detect.unknown');
const spaces=' '.repeat(indent);
if(!to||to===source){
const{minifies,sorts}=languageById(source);
return{
language:source,
text:formatText(text,{language:source,minify:minify&&minifies,indent:spaces,sortKeys:sortKeys&&sorts}),
};
}
const conversion=CONVERSIONS.find((each)=>each.id===[source,to].join('-'));
if(!conversion)throw new Error('agent.noconversion');
const ready=sortKeys&&languageById(source).sorts
?formatText(text,{language:source,sortKeys}):text;
let lossy=false;
const out=conversion.run(ready,{indent:spaces,spaces:indent,sortKeys,onDiagnostic:()=>{lossy=true;}});
return{language:to,text:out,changed_values:lossy};
}
export const offer=(explain)=>offerToAgents({
name:'format_or_convert_data',
properties:{
text:{type:'string',maxLength:MOST_TEXT},
from:{type:'string',enum:LANGUAGES.map((each)=>each.id)},
to:{type:'string',enum:LANGUAGES.map((each)=>each.id)},
minify:{type:'boolean',default:false},
indent:{type:'integer',minimum:1,maximum:8,default:2},
sort_keys:{type:'boolean',default:false},
},
required:['text'],
run:formatForAgent,
explain,
});

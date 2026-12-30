/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{phrase}from'./phrases.js?v=90f1d47161';
export const MOST_TEXT=500000;
export function wrongArgument(input,schema){
if(!input||typeof input!=='object'||Array.isArray(input))return'input';
const missing=(schema.required??[]).find((name)=>!Object.hasOwn(input,name));
if(missing)return missing;
for(const[name,value]of Object.entries(input)){
const rule=Object.hasOwn(schema.properties,name)?schema.properties[name]:null;
if(!rule)return name;
if(rule.type==='integer'?!Number.isInteger(value):typeof value!==rule.type)return name;
if(rule.enum&&!rule.enum.includes(value))return name;
if(rule.minLength!==undefined&&value.length<rule.minLength)return name;
if(rule.maxLength!==undefined&&value.length>rule.maxLength)return name;
if(rule.minimum!==undefined&&value<rule.minimum)return name;
if(rule.maximum!==undefined&&value>rule.maximum)return name;
}
return null;
}
export function offerToAgents({name,properties,required,run,explain},scope=globalThis){
const inputSchema={type:'object',properties,required,additionalProperties:false};
const title=phrase('agent.title');
const description=phrase('agent.description');
const execute=async(input)=>{
const wrong=wrongArgument(input,inputSchema);
if(wrong)return{ok:false,code:'invalid_arguments',argument:wrong};
try{
return{ok:true,...await run(input)};
}catch(error){
return{ok:false,code:'failed',message:explain?explain(error):String(error?.message??error)};
}
};
const shapes=[
[scope.toolManager,{
name,
naturalLanguageProperties:{
title,description,inputSchema,
annotations:{effectHint:'none',outputTrustHint:'untrusted'},
},
execute,
}],
...[scope.document?.modelContext,scope.navigator?.modelContext].map((context)=>[context,{
name,title,description,inputSchema,execute,
annotations:{readOnlyHint:true,consequentialHint:false,untrustedContentHint:true},
}]),
];
for(const[context,tool]of shapes){
if(typeof context?.registerTool!=='function')continue;
try{
Promise.resolve(context.registerTool(tool)).catch(()=>{});
return true;
}catch{
}
}
return false;
}

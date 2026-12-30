/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{offerToAgents}from'./shared/agent-tools.js?v=90f1d47161';
import{phrase}from'./shared/phrases.js?v=90f1d47161';
import{makeQr}from'./shared/qr.js?v=90f1d47161';
import{qrSvg}from'./render.js?v=90f1d47161';
export function qrForAgent({text,error_correction:level='M',pixels_per_module:scale=8},t=phrase){
const qr=makeQr(text,{level},t);
return{svg:qrSvg(qr,{scale,quiet:4,foreground:'#000000',background:'#ffffff'}),version:qr.version};
}
export const offer=()=>offerToAgents({
name:'make_qr_code',
properties:{
text:{type:'string',minLength:1,maxLength:4296},
error_correction:{type:'string',enum:['L','M','Q','H'],default:'M'},
pixels_per_module:{type:'integer',minimum:1,maximum:40,default:8},
},
required:['text'],
run:(input)=>qrForAgent(input),
});

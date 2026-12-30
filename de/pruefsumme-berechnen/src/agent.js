/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{offerToAgents,MOST_TEXT}from'./shared/agent-tools.js?v=96b670c5be';
import{ORDER,hashFile}from'./hash.js?v=96b670c5be';
export async function hashForAgent({text,algorithm='sha256'}){
const digests=await hashFile(new Blob([text]),[algorithm]);
return{algorithm,checksum:digests[algorithm]};
}
export const offer=()=>offerToAgents({
name:'checksum_of_text',
properties:{
text:{type:'string',maxLength:MOST_TEXT},
algorithm:{type:'string',enum:ORDER,default:'sha256'},
},
required:['text'],
run:hashForAgent,
});

// Local, aggregate-only qualification diagnostic. No external calls or writes.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {evaluate} from './qualification-v1.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export const digestPlan=plan=>sha(JSON.stringify({schema:plan.schema,frozenAt:plan.frozenAt,windows:plan.windows}));
const MAX=8*1024*1024;
async function input(path){const s=await stat(path);if(!s.isFile()||s.size<1||s.size>MAX)throw Error('TAILLE');const b=await readFile(path);if(b.length!==s.size||b.length>MAX)throw Error('TAILLE');return {data:JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b)),sha:sha(b)}}
export async function audit(paths){
 if(paths.length!==3)throw Error('ARGUMENTS');
 const [p,r,c]=await Promise.all(paths.map(input));if(p.data.digest!==digestPlan(p.data))throw Error('EMPREINTE-PLAN');
 return {...evaluate(p.data,r.data,c.data),planDigestChecked:true,inputDigests:{plan:p.sha,reference:r.sha,candidate:c.sha}};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{console.log(JSON.stringify(await audit(process.argv.slice(2)),null,2))}catch(e){console.error('Qualification non effectuée : '+(['TAILLE','ARGUMENTS','EMPREINTE-PLAN','PROVENANCE','SOURCE','PLAN','FENETRE','RECOUVREMENT','ASSOCIATION','ALIGNEMENT','REVISION','AVEUGLE','INDEPENDANCE','REFERENCE'].includes(e.message)?e.message:'ENTREE-INVALIDE'));process.exitCode=1}
}

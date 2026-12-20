// Reuse existing authenticated container. No new cryptographic format.
// A local readback is not proof of persistence in Downloads/Drive.
import {seal,unseal} from '../../supplement/container.mjs';
const BLOCK=1024**2,ck=(v,m)=>{if(!v)throw Error(m)};
export function confirmSecret(password,confirmation){
 ck(typeof password==='string'&&[...password].length>=12&&password.length<=256,'MOT-DE-PASSE');
 ck(typeof confirmation==='string'&&password===confirmation,'CONFIRMATION-MOT-DE-PASSE');return true;
}
export async function assertExactBlob(expected,actual,{active=()=>true,progress=()=>{}}={}){
 ck(expected instanceof Blob&&actual instanceof Blob&&expected.size===actual.size,'RELECTURE-TAILLE');
 for(let p=0;p<expected.size;p+=BLOCK){
  ck(active(),'INTERROMPU');const [a,b]=await Promise.all([expected.slice(p,p+BLOCK).arrayBuffer(),actual.slice(p,p+BLOCK).arrayBuffer()]);
  const x=new Uint8Array(a),y=new Uint8Array(b);ck(x.length===y.length&&x.every((v,i)=>v===y[i]),'RELECTURE-OCTETS');progress(Math.min(p+BLOCK,expected.size),expected.size,'comparaison');
 }
 ck(active(),'INTERROMPU');return true;
}
export async function verifySealed(expected,encrypted,password,{active=()=>true,progress=()=>{}}={}){
 ck(active(),'INTERROMPU');const decoded=await unseal(encrypted,password,{active,progress:(n,t)=>progress(n,t,'dechiffrement')});
 await assertExactBlob(expected,decoded,{active,progress});return {localReadbackVerified:true,comparedBytes:expected.size,downloadVerified:false,externalBackupVerified:false};
}
export async function sealReadback(plain,password,{active=()=>true,progress=()=>{}}={}){
 ck(active(),'INTERROMPU');const file=await seal(plain,password,{active,progress:(n,t)=>progress(n,t,'chiffrement')});
 const proof=await verifySealed(plain,file,password,{active,progress});
 ck(active(),'INTERROMPU');return {file,proof};
}

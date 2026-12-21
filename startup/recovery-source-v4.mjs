// Same admitted-marker gate as R30E, extended read allowlist for snapshot V4.
// No new marker schema, admission or live restore is authorized.
import {readRecoveryMarker,RECOVERY_JOURNAL_DB} from './recovery-gate-v1.mjs';
import {DATABASES} from '../origin-backup/inventory-v4.mjs';
const names=new Set(DATABASES.map(d=>d.name)),ck=(b,m)=>{if(!b)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),active=s=>!s?.aborted;
export async function recoveryAwareSourceIdbV4({explicit=false,idb=globalThis.indexedDB,signal}={}){
 ck(explicit===true&&active(signal),'CONSENTEMENT');
 const marker=await readRecoveryMarker({explicit:true,idb,signal});ck(active(signal)&&(marker===null||marker.state==='ADMITTED'),'RECOVERY-SOURCE-BLOQUEE');
 return Object.freeze({
  async databases(){ck(active(signal)&&same(await readRecoveryMarker({explicit:true,idb,signal}),marker),'RECOVERY-JOURNAL-MODIFIE');const all=await idb.databases();ck(active(signal)&&same(await readRecoveryMarker({explicit:true,idb,signal}),marker)&&all.filter(d=>d.name===RECOVERY_JOURNAL_DB).length===(marker===null?0:1),'RECOVERY-JOURNAL-MODIFIE');return all.filter(d=>d.name!==RECOVERY_JOURNAL_DB)},
  open(name){ck(active(signal)&&names.has(name),'RECOVERY-SOURCE-NON-RECENSEE');return idb.open(name)},
  cmp(a,b){return idb.cmp(a,b)}
 })
}

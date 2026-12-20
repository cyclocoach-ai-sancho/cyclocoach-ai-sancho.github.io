// Test-only writer, limited to a deliberately isolated loopback fixture.
// Never import in production or a user profile. No operational restore writer.
import {RECOVERY_JOURNAL_DB as DB,RECOVERY_JOURNAL_STORE as STORE,RECOVERY_JOURNAL_KEY as KEY,validateRecoveryMarker,readRecoveryMarker,verifyPendingRecovery} from '../startup/recovery-gate-v1.mjs';
import {withRestoreLease} from '../origin-backup/recovery-lock-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
export async function admitFixtureRecovery(id,{explicit=false,fixtureOnly=false,idleConfirmed=false,confirmation,signal}={}){
 ck(explicit===true&&fixtureOnly===true&&idleConfirmed===true&&id===confirmation&&location.hostname==='127.0.0.1'&&location.protocol==='http:','FIXTURE-ADMISSION-INTERDITE');
 return withRestoreLease(async()=>{
  const prior=await readRecoveryMarker({explicit:true,signal});ck(prior?.id===id&&prior.state==='VERIFIED_PENDING_ADMISSION','FIXTURE-ADMISSION-ETAT');
  await verifyPendingRecovery({explicit:true,idleConfirmed:true,confirmation,signal});
  await verifyPendingRecovery({explicit:true,idleConfirmed:true,confirmation,signal});
  const next=validateRecoveryMarker({...prior,state:'ADMITTED',verified:true,admitted:true});
  const db=await new Promise((ok,no)=>{const r=indexedDB.open(DB);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('FIXTURE-ADMISSION-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('FIXTURE-ADMISSION-OCCUPEE'))};r.onerror=()=>no(r.error);r.onsuccess=()=>{if(failed||r.result.version!==1){r.result.close();no(Error('FIXTURE-ADMISSION-VERSION'));return}ok(r.result)}});
  try{await new Promise((ok,no)=>{const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE),r=s.get(KEY),c=s.count();tx.oncomplete=ok;tx.onabort=()=>no(Error('FIXTURE-ADMISSION-CONFLIT'));c.onsuccess=()=>{if(signal?.aborted||c.result!==1||JSON.stringify(r.result)!==JSON.stringify(prior)||s.keyPath!==null||s.autoIncrement||s.indexNames.length)tx.abort();else s.put(next,KEY)}})}finally{db.close()}
  const read=await readRecoveryMarker({explicit:true,signal});ck(JSON.stringify(read)===JSON.stringify(next),'FIXTURE-ADMISSION-RELECTURE');
  return {fixtureAdmissionCompleted:true,activationAuthorized:false,navigationAuthorized:false};
 },{signal})
}

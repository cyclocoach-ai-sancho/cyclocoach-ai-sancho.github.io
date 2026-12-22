// Explicit read-only review at rest, while holding the same common lease.
// UI must supply its field bank; this module does not open a write database.
import {replayJournalNavigation} from './navigation-replay.mjs';
import {loadPrepared} from '../../coach-route-forecast/session/r32j/source.mjs';
import {recoveryAwareSourceIdbV6} from '../../startup/recovery-source-v6.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const active=(signal,visible)=>ck(!signal?.aborted&&visible(),'ACTION-A-L-ARRET');
async function load(ref,signal){
 // Ordinary R29A5 is read only after the existing admitted-marker gate;
 // do not hide unknown sources or open other databases.
 const guard=await recoveryAwareSourceIdbV6({explicit:true,signal});await guard.databases();
 const loaded=await loadPrepared(ref,{explicit:true});await guard.databases();return loaded
}
export async function reviewRecordedFieldNavigation(bank,id,{explicit=false,atRest=false,idleConfirmed=false,preparedRef=null,signal,visible=()=>!globalThis.document?.hidden,readPrepared=load}={}){
 ck(explicit===true&&atRest===true&&idleConfirmed===true&&bank?.deviceBankOnly===true&&typeof bank.acquire==='function'&&typeof bank.context==='function'&&typeof bank.store?.read==='function','CONSENTEMENT-REVUE-TERRAIN');active(signal,visible);
 const release=await bank.acquire();
 try{
  active(signal,visible);const journal=await bank.store.read(id);ck(journal.verified&&journal.header.id===id&&journal.header.status==='STOPPED','ACTIVITE-NON-ARRETEE');
  const context=await bank.context(id,{signal});active(signal,visible);
  let prepared=null;if(context!==null&&preparedRef){prepared=await readPrepared(preparedRef,signal);active(signal,visible)}
  const result=await replayJournalNavigation({header:journal.header,rows:journal.rows,context,prepared,explicit:true,signal});active(signal,visible);
  const final=await bank.store.read(id),again=await bank.context(id,{signal});active(signal,visible);
  ck(final.verified&&final.header.id===id&&final.header.status==='STOPPED'&&final.header.head===journal.header.head&&again?.binding?.contextDigest===context?.binding?.contextDigest&&again?.sourceHead===context?.sourceHead,'JOURNAL-MODIFIE');
  return {...result,sourceRechecked:true,sourceWritten:false}
 }finally{release()}
}

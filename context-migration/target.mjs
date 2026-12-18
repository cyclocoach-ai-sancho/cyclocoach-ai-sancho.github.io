import {validatePayload,fingerprint,counts} from './bundle.mjs';
export const NAME='cyclocoach-r22g-context-isolated-v1';
function open(create=false){return new Promise((ok,no)=>{const r=indexedDB.open(NAME,1);let failed=false;
 r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('context');else{failed=true;r.transaction.abort();no(Error('ABSENT'))}};
 r.onerror=()=>no(Error('DB'));r.onblocked=()=>{failed=true;no(Error('DB'))};r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}});
}
function retrieve(db){return new Promise((ok,no)=>{const t=db.transaction('context','readonly'),s=t.objectStore('context'),r=s.get('candidate'),c=s.count();t.oncomplete=()=>{if(c.result!==(r.result?1:0))no(Error('DB'));else ok(r.result??null)};t.onabort=()=>no(Error('DB'))})}
export async function inspectContext(){
 let db;try{db=await open();const r=await retrieve(db);db.close();db=null;if(!r)return {status:'ABSENT'};
 if(r.schema!=='R22G-stage-v1'||await fingerprint(r.payload)!==r.digest)throw Error('DB');return {status:'VERIFIED',...counts(r.payload),activationAuthorized:false};
 }catch(e){return {status:e.message==='ABSENT'?'ABSENT':'REVIEW'}}finally{db?.close()}
}
export async function stageContext(p){
 let db,committed=false;
 try{validatePayload(p);const record={schema:'R22G-stage-v1',payload:p,digest:await fingerprint(p)};db=await open(true);
 await new Promise((ok,no)=>{const t=db.transaction('context','readwrite'),s=t.objectStore('context'),r=s.count();let reason='DB';r.onsuccess=()=>{if(r.result!==0){reason='OCCUPIED';t.abort();return}s.add(record,'candidate')};t.oncomplete=()=>ok();t.onabort=()=>no(Error(reason))});
 committed=true;db.close();db=null;const r=await inspectContext();return r.status==='VERIFIED'?{...r,committed:true}:{status:'COMMITTED_REVIEW',committed:true};
 }catch(e){return {status:committed?'COMMITTED_REVIEW':e.message==='OCCUPIED'?'OCCUPIED':'REVIEW',committed}}finally{db?.close()}
}

// R22H: return authenticated-by-local-fingerprint payload to the local review only.
export async function readContextForReview(){
 let db;try{
  db=await open();const r=await retrieve(db);db.close();db=null;
  if(!r)throw Error('ABSENT');
  if(r.schema!=='R22G-stage-v1'||await fingerprint(r.payload)!==r.digest)throw Error('DB');
  return validatePayload(r.payload);
 }finally{db?.close()}
}

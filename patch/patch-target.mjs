import {serialize,digest} from './patch-bundle.mjs';
import {reviewPatch} from './history-reader-k.mjs';
const NAME='cyclocoach-r22k-delta-isolated-v1';
async function open(create=false){return new Promise((ok,no)=>{const r=indexedDB.open(NAME,1);let failed=false;r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('delta');else{failed=true;r.transaction.abort();no(Error('ABSENT'))}};r.onerror=()=>no(Error('DB'));r.onblocked=()=>{failed=true;no(Error('DB'))};r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}})}
async function get(db){return new Promise((ok,no)=>{const t=db.transaction('delta','readonly'),s=t.objectStore('delta'),r=s.get('candidate'),c=s.count();t.oncomplete=()=>{if(c.result!==(r.result?1:0))no(Error('DB'));else ok(r.result??null)};t.onabort=()=>no(Error('DB'))})}
const date=()=>new Date().toISOString().slice(0,10);
export async function inspectPatch(){let db;try{db=await open();const r=await get(db);db.close();db=null;if(!r)return {status:'ABSENT'};if(r.schema!=='R22K-staged-v1'||await digest(serialize(r.payload))!==r.digest)throw Error('REVIEW');return {status:'VERIFIED',...await reviewPatch(r.payload,date())}}catch(e){return {status:e.message==='ABSENT'?'ABSENT':'REVIEW'}}finally{db?.close()}}
export async function stagePatch(p){let db,committed=false;try{
 await reviewPatch(p,date());const r={schema:'R22K-staged-v1',payload:p,digest:await digest(serialize(p))};db=await open(true);
 await new Promise((ok,no)=>{const t=db.transaction('delta','readwrite'),s=t.objectStore('delta'),c=s.count();let reason='DB';c.onsuccess=()=>{if(c.result){reason='OCCUPIED';t.abort()}else s.add(r,'candidate')};t.oncomplete=()=>ok();t.onabort=()=>no(Error(reason))});
 committed=true;db.close();db=null;const after=await inspectPatch();return after.status==='VERIFIED'?{...after,committed:true}:{status:'COMMITTED_REVIEW',committed:true};
 }catch(e){return {status:committed?'COMMITTED_REVIEW':e.message==='OCCUPIED'?'OCCUPIED':'REVIEW',committed}}finally{db?.close()}}

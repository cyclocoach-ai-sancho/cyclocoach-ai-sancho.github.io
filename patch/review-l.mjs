import {serialize,digest,settingStatus} from './patch-bundle.mjs';
import {rebuildCandidate} from './candidate-reader-l.mjs';
import {readContextForReview} from '../context-migration/context-reader-v3.mjs';
import {reviewRestored} from '../context-migration/reconcile.mjs';
import {localDay} from '../context-migration/legacy/banc-r10h-local-calendar/local.mjs';
const check=(x,m='REVIEW')=>{if(!x)throw Error(m)};
async function readDelta(){
 let db;
 try{
 db=await new Promise((ok,no)=>{const r=indexedDB.open('cyclocoach-r22k-delta-isolated-v1',1);let failed=false;
 r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('ABSENT'))};
 r.onblocked=()=>{failed=true;no(Error('DB'))};r.onerror=()=>no(Error('DB'));r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)}});
 check(db.objectStoreNames.length===1&&db.objectStoreNames[0]==='delta');
 const r=await new Promise((ok,no)=>{const t=db.transaction('delta','readonly'),s=t.objectStore('delta'),a=s.get('candidate'),c=s.count();t.oncomplete=()=>{if(c.result!==1||!a.result)no(Error('ABSENT'));else ok(a.result)};t.onabort=()=>no(Error('DB'))});
 check(r.schema==='R22K-staged-v1'&&await digest(serialize(r.payload))===r.digest);
 return r.payload;
 }finally{db?.close()}
}
export function legacyOverlap(p,context){
 const status=settingStatus(p),av=p.changes[0].after?.value,well=p.changes[1].after?.value;
 const modernAv=new Map((context.availability.value?.days??[]).map(r=>[r.date,r.available]));
 const modernWell=new Set((context.wellbeing.value?.records??[]).map(r=>r.date));
 const a=status[0]==='1'?Object.entries(av??{}):null;
 const w=status[1]==='1'?[...new Set((well?.journal??[]).map(r=>r.date))]:null;
 return {availability:a===null?null:{shared:a.filter(([d])=>modernAv.has(d)).length,legacyOnly:a.filter(([d])=>!modernAv.has(d)).length,positiveVsUnavailable:a.filter(([d,m])=>m>0&&modernAv.get(d)===false).length},wellbeing:w===null?null:{shared:w.filter(d=>modernWell.has(d)).length,legacyOnly:w.filter(d=>!modernWell.has(d)).length,goals:well?.goals?.length??0},legacyApplied:false};
}
export async function reviewAll(now=Date.now(),progress=()=>{}){
 progress('DELTA');const p=await readDelta();
 progress('CATALOGUE');const candidate=await rebuildCandidate(p,localDay(now));
 progress('CONTEXTE');const context=await readContextForReview();
 progress('RAPPROCHEMENT');const r=reviewRestored(candidate.catalog,context,now);
 check(r.activities===candidate.activities&&candidate.added===1);
 const legacy=legacyOverlap(p,context);
 return {...r,legacy,legacySettings:candidate.settings,activationAuthorized:false};
}

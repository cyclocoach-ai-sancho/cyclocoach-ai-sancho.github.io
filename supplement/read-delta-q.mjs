import {serialize,digest} from '../patch/patch-bundle.mjs';
const check=(x,m='REVIEW')=>{if(!x)throw Error(m)};
export async function readDelta(){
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

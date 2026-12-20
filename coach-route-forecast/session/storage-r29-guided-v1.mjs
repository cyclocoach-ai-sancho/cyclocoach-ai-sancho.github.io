import {verifyPackage} from './package-r29-guided-v1.mjs';
export const DB='cyclocoach-session-r29-v2';
const ck=(b,m)=>{if(!b)throw Error(m)},limit=6;
function open(create){
 return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);let absent=false;r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('sessions',{keyPath:'id'});else{absent=true;r.transaction.abort()}};r.onerror=()=>absent?ok(null):no(Error('BASE'));r.onblocked=()=>no(Error('OCCUPE'));r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>d.close();if(d.objectStoreNames.length!==1||!d.objectStoreNames.contains('sessions')){d.close();no(Error('BASE'))}else ok(d)}})
}
export async function read(id,revision){
 ck(/^[a-f0-9]{64}$/.test(id),'IDENTITE');const d=await open(false);if(!d)return null;
 try{const r=await new Promise((ok,no)=>{const t=d.transaction('sessions','readonly'),q=t.objectStore('sessions').get(id);t.oncomplete=()=>ok(q.result??null);t.onabort=t.onerror=()=>no(Error('LECTURE'))});return r?verifyPackage(r,revision):null}finally{d.close()}
}
export async function save(record,revision,{explicit=false}={}){
 ck(explicit===true,'CONSENTEMENT');const checked=await verifyPackage(record,revision),d=await open(true);
 try{await new Promise((ok,no)=>{const t=d.transaction('sessions','readwrite'),s=t.objectStore('sessions'),q=s.get(checked.id),n=s.count();let a=0;
 function ready(){if(++a!==2)return;try{if(q.result)return;ck(n.result<limit,'LIMITE');s.add(checked)}catch{t.abort()}}
 q.onsuccess=n.onsuccess=ready;t.oncomplete=ok;t.onabort=t.onerror=()=>no(Error('ECRITURE'))})}finally{d.close()}
 // A corrupted same-key copy is never overwritten or silently accepted.
 const after=await read(checked.id,revision);ck(after?.id===checked.id,'RELECTURE');return after.id;
}

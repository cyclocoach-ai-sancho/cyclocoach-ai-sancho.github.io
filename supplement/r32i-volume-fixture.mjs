// Test-only deterministic values (no real FIT or personal data).
import {DATABASES,LOCAL_KEYS} from '../origin-backup/inventory-v3.mjs';
const M=2**20;
export function fixtureRows(multiplier){
 if(![1,2,4].includes(multiplier))throw Error('FIXTURE-SCALE');
 return DATABASES.slice(0,7).flatMap((d,i)=>d.stores.flatMap((store,j)=>j?[]:Array.from({length:(i===0?3:1)*multiplier},(_,k)=>{
  const unit=Math.floor(k/(i===0?3:1)),slot=i===0?k%3:i+2;
  return {database:d.name,store,key:'key-'+String(k).padStart(4,'0'),unit,slot};
 })));
}
export function fixtureValue({unit,slot}){
 const value={synthetic:true,ordinal:9*unit+slot};
 if(slot===1)value.archive=new Blob([new Uint8Array(32*M).fill(17+unit)],{type:'application/zip'});
 if(slot===3)value.file=new File([new Uint8Array(71.75*M).fill(33+unit)],'fiction-'+unit+'.fit',{lastModified:12345+unit,type:'application/octet-stream'});
 if(slot===4)value.buffer=new Uint8Array(16*M).fill(9+unit).buffer;
 return value;
}
export async function installFixture(multiplier){
 const rows=fixtureRows(multiplier);
 for(const d of DATABASES.slice(0,7)){
  const db=await new Promise((ok,no)=>{const r=indexedDB.open(d.name,1);r.onupgradeneeded=()=>{for(const s of d.stores)r.result.createObjectStore(s)};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  try{for(const r of rows.filter(x=>x.database===d.name)){
   await new Promise((ok,no)=>{const tx=db.transaction(r.store,'readwrite',{durability:'strict'});tx.objectStore(r.store).add(fixtureValue(r),r.key);tx.oncomplete=ok;tx.onabort=()=>no(tx.error)});
  }}finally{db.close()}
 }
 localStorage.setItem(LOCAL_KEYS[0],'synthetic-settings-v1');
 return {rows:rows.length,databases:7};
}

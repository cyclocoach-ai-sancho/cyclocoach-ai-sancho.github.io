import {DB,readPilot} from '../coach-availability/storage.mjs';
import {review} from './bundle.mjs';
const ck=(v,m)=>{if(!v)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function openExplicit(){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(DB,1);let failed=false;
  r.onupgradeneeded=()=>r.result.createObjectStore('pilot');
  r.onblocked=()=>{failed=true;no(Error('OCCUPE'))};r.onerror=()=>no(Error('DB'));
  r.onsuccess=()=>{const db=r.result;if(failed){db.close();return}db.onversionchange=()=>db.close();if(db.objectStoreNames.length!==1||db.objectStoreNames[0]!=='pilot'){db.close();no(Error('DB'))}else ok(db)};
 })
}
export async function restoreEmpty(seed,candidate,{explicit=false,now=()=>Date.now()}={}){
 ck(explicit===true,'CONFIRMATION');
 const first=review(await readPilot(seed,now()),candidate,seed,now());
 if(first.status==='IDENTICAL')return first;
 ck(first.status==='EMPTY','OCCUPE');
 const db=await openExplicit();
 try{
  var written=await new Promise((ok,no)=>{
   const tx=db.transaction('pilot','readwrite'),s=tx.objectStore('pilot'),r=s.get('head'),c=s.count();let count=0,changed=false;
   tx.oncomplete=()=>ok(changed);tx.onabort=tx.onerror=()=>no(Error('TRANSACTION'));
   function ready(){if(++count!==2)return;try{
    ck(c.result===(r.result?1:0),'DB');
    const status=review(r.result??seed,candidate,seed,now()).status;
    ck(status!=='OCCUPIED','OCCUPE');
    if(status==='EMPTY'){s.put(candidate,'head');changed=true}
   }catch{tx.abort()}}
   r.onsuccess=ready;c.onsuccess=ready;
  });
 }finally{db.close()}
 const after=await readPilot(seed,now());ck(same(after,candidate),'RELECTURE');
 return {...first,status:written?'RESTORED':'IDENTICAL'};
}

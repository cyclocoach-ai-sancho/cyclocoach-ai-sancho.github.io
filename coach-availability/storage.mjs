import {checkState,applyWeek} from './state.mjs';
export const DB='cyclocoach-r27a-availability-pilot-v1';
async function open(create){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(DB,1);let absent=false,failed=false;
  r.onupgradeneeded=()=>{if(create)r.result.createObjectStore('pilot');else{absent=true;r.transaction.abort()}};
  r.onblocked=()=>{failed=true;no(Error('OCCUPE'))};r.onerror=()=>absent?ok(null):no(Error('DB'));
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>db.close();if(failed)db.close();else if(db.objectStoreNames.length!==1||db.objectStoreNames[0]!=='pilot'){db.close();no(Error('DB'))}else ok(db)};
 })
}
const read=db=>new Promise((ok,no)=>{const t=db.transaction('pilot','readonly'),s=t.objectStore('pilot'),r=s.get('head'),c=s.count();t.oncomplete=()=>c.result!==(r.result?1:0)?no(Error('DB')):ok(r.result??null);t.onabort=t.onerror=()=>no(Error('DB'))});
export async function readPilot(seed,now){const db=await open(false);if(!db)return seed;try{return checkState(await read(db)??seed,seed,now)}finally{db.close()}}
export async function savePilot(seed,c,now){
 if(c?.explicit!==true)throw Error('COMMANDE');
 // Refuse an invalid or stale selection before creating a database.
 const pre=await readPilot(seed,now),candidate=applyWeek(pre,seed,c,now);if(candidate===pre)return pre;
 const db=await open(true);
 try{
  return await new Promise((ok,no)=>{const t=db.transaction('pilot','readwrite'),s=t.objectStore('pilot'),r=s.get('head'),n=s.count();let a,ready=0;t.oncomplete=()=>ok(a);t.onabort=t.onerror=()=>no(Error('TRANSACTION'));
   function run(){if(++ready!==2)return;try{if(n.result!==(r.result?1:0))throw Error();const old=r.result??seed;a=applyWeek(old,seed,c,Date.now());if(a!==old)s.put(a,'head')}catch{t.abort()}}
   r.onsuccess=n.onsuccess=run;
  })
 }finally{db.close()}
}

// Separate non-active pilot. No creation on read; only explicit save creates this one database.
import {checkState,perform} from './state.mjs';
export const DB='cyclocoach-r25c-context-pilot-v1';
async function open(create){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(DB,1);let absent=false,failed=false;
  r.onupgradeneeded=()=>{if(!create){absent=true;r.transaction.abort()}else r.result.createObjectStore('pilot')};
  r.onblocked=()=>{failed=true;no(Error('OCCUPE'))};r.onerror=()=>absent?ok(null):no(Error('DB'));
  r.onsuccess=()=>{if(failed){r.result.close();return}const db=r.result;db.onversionchange=()=>db.close();if(db.objectStoreNames.length!==1||db.objectStoreNames[0]!=='pilot'){db.close();no(Error('DB'))}else ok(db)};
 })
}
function head(db){return new Promise((ok,no)=>{const tx=db.transaction('pilot','readonly'),s=tx.objectStore('pilot'),r=s.get('head'),c=s.count();tx.oncomplete=()=>c.result!==(r.result?1:0)?no(Error('DB')):ok(r.result??null);tx.onabort=tx.onerror=()=>no(Error('DB'))})}
export async function readPilot(seed,now){
 const db=await open(false);if(!db)return seed;
 try{const state=await head(db);return checkState(state??seed,seed,now)}finally{db.close()}
}
export async function savePilot(seed,inventory,command,{now=()=>Date.now(),active=()=>true,abortForTest=false}={}){
 if(!active()||command?.explicit!==true)throw Error('COMMANDE');
 const db=await open(true);
 try{
  return await new Promise((ok,no)=>{
   const tx=db.transaction('pilot','readwrite'),s=tx.objectStore('pilot'),r=s.get('head'),c=s.count();let next,done=0;
   tx.oncomplete=()=>ok(next);tx.onabort=tx.onerror=()=>no(Error('TRANSACTION'));
   function ready(){if(++done!==2)return;try{
    if(!active()||c.result!==(r.result?1:0))throw Error();
    const old=r.result??seed;next=perform(old,seed,inventory,command,now());
    if(abortForTest)throw Error();
    if(next!==old)s.put(next,'head');
   }catch{tx.abort()}}
   r.onsuccess=ready;c.onsuccess=ready;
  })
 }finally{db.close()}
}

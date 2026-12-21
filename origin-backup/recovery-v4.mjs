// The recovery list never opens a source DB, never promotes an incomplete candidate,
// and does not expose private record values. Only explicit targeted deletion is allowed.
import {STAGING} from './inventory-v4.mjs';
import {validateManifest,SNAPSHOT_SCHEMA} from './snapshot-v4.mjs';
import {withRestoreLease} from './recovery-lock-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)};
const uuid=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
async function existing(idb){
 ck(typeof idb?.databases==='function','INVENTAIRE-INDISPONIBLE');
 const entries=await idb.databases(),found=entries.find(x=>x.name===STAGING);
 if(!found)return null;ck(found.version===1,'RESTAURATION-VERSION');
 return new Promise((ok,no)=>{const r=idb.open(STAGING);let failed=false;r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('RESTAURATION-DISPARUE'))};r.onblocked=()=>{failed=true;no(Error('RESTAURATION-OCCUPEE'))};r.onerror=()=>no(Error('RESTAURATION-BASE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1||[...db.objectStoreNames].join(',')!=='candidates,rows'){db.close();no(Error('RESTAURATION-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)}});
}
const range=id=>IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER]);
function candidateShape(id,c){
 ck(uuid(id)&&c?.schema===SNAPSHOT_SCHEMA&&['INCOMPLETE','VERIFIED'].includes(c.status)&&c.activationAuthorized===false&&c.liveRestorePerformed===false,'CANDIDAT-INCONNU');return validateManifest(c.manifest);
}
export async function listRecoveryCandidates({explicit=false,idb=globalThis.indexedDB}={}){
 ck(explicit===true,'CONSENTEMENT');const db=await existing(idb);if(!db)return [];
 try{return await new Promise((ok,no)=>{
  const tx=db.transaction(['candidates','rows'],'readonly'),store=tx.objectStore('candidates'),rows=tx.objectStore('rows'),result=[],r=store.openCursor();let failure=null;
  tx.oncomplete=()=>ok(result);tx.onabort=()=>no(failure??Error('RESTAURATION-TRANSACTION'));
  r.onsuccess=()=>{const c=r.result;if(!c)return;
   try{const id=c.primaryKey,m=candidateShape(id,c.value),status=c.value.status,n=rows.count(range(id));n.onsuccess=()=>{const count=n.result;
    result.push({id,status:count>m.rowCount||status==='VERIFIED'&&count!==m.rowCount?'REVIEW':status,expectedRows:m.rowCount,storedRows:count,activationAuthorized:false,liveRestorePerformed:false});c.continue()
   }}catch(e){failure=e;tx.abort()}
  };
 })}finally{db.close()}
}
export async function discardIncompleteCandidate(id,{explicit=false,confirmation,idb=globalThis.indexedDB,locks=globalThis.navigator?.locks,signal}={}){
 ck(explicit===true&&uuid(id)&&confirmation===id,'CONFIRMATION-SUPPRESSION');
 return withRestoreLease(async()=>{
  const db=await existing(idb);ck(db,'CANDIDAT-ABSENT');
  try{
   return await new Promise((ok,no)=>{
    const tx=db.transaction(['candidates','rows'],'readwrite',{durability:'strict'}),store=tx.objectStore('candidates'),rows=tx.objectStore('rows'),r=store.get(id);let failure=null,removedRows=0;
    tx.oncomplete=()=>ok({id,removedRows,removed:true,activationAuthorized:false});tx.onabort=()=>no(failure??Error('SUPPRESSION-TRANSACTION'));
    r.onsuccess=()=>{try{ck(!signal?.aborted,'INTERROMPU');candidateShape(id,r.result);ck(r.result.status==='INCOMPLETE','CANDIDAT-VERIFIE-PROTEGE');
     const c=rows.openCursor(range(id));c.onsuccess=()=>{if(signal?.aborted){failure=Error('INTERROMPU');tx.abort();return}const row=c.result;if(row){row.delete();removedRows++;row.continue()}else store.delete(id)};
    }catch(e){failure=e;tx.abort()}};
   });
  }finally{db.close()}
 },{locks,signal});
}

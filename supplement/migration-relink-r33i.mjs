// R33I — recover the unique isolated candidate reference without a ticket.
// Never enumerate or open live databases, write a candidate, or create a new
// staging DB. The portable R33F receipt and same encrypted archive remain
// mandatory. Discovery is not membership/authenticity proof: R33E rechecks all.
import {STAGING} from '../origin-backup/inventory-v6.mjs';
import {validateMigrationReceipt,rereadMigrationCopy} from './migration-v6-r33e.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>!s?.aborted;
const uuid=s=>typeof s==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(s);
function guard(o){ck(o.explicit===true&&o.atRest===true&&o.idleConfirmed===true&&o.newPhoneDeclared===true&&o.sourceBackupPreserved===true&&active(o.signal),'NOUVEAU-TELEPHONE-ET-SAUVEGARDE-PRESERVEE')}
async function stagingOnly(o){
 const idb=o.idb??globalThis.indexedDB,local=o.local??globalThis.localStorage;
 ck(active(o.signal)&&typeof idb?.databases==='function'&&local,'INVENTAIRE-CIBLE-INDISPONIBLE');
 const dbs=await idb.databases();ck(Array.isArray(dbs)&&dbs.length===1&&dbs[0].name===STAGING&&dbs[0].version===1&&local.length===0,'CIBLE-AVEC-DONNEES-EN-SERVICE-OU-COPIE-ABSENTE');
 ck(active(o.signal),'INTERROMPU');
}
function openExisting(idb){
 return new Promise((ok,no)=>{const r=idb.open(STAGING);let failed=false;
  r.onupgradeneeded=()=>{failed=true;r.transaction.abort();no(Error('CANDIDAT-DISPARU'))};
  r.onblocked=()=>{failed=true;no(Error('BASE-OCCUPEE'))};r.onerror=()=>no(Error('BASE-LECTURE'));
  r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1||[...db.objectStoreNames].join(',')!=='candidates,rows'){db.close();no(Error('CANDIDAT-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)};
 });
}
function uniqueKey(db){
 return new Promise((ok,no)=>{
  const t=db.transaction('candidates','readonly'),s=t.objectStore('candidates'),n=s.count(),k=s.getAllKeys(undefined,2);
  t.oncomplete=()=>{try{ck(n.result===1&&k.result?.length===1&&uuid(k.result[0]),'CANDIDAT-NON-UNIQUE-OU-INCONNU');ok(k.result[0])}catch(e){no(e)}};
  t.onabort=()=>no(t.error??Error('BASE-LECTURE'));
 });
}
async function discover(o){
 guard(o);const locks=o.locks??globalThis.navigator?.locks,idb=o.idb??globalThis.indexedDB;
 ck(typeof locks?.request==='function','VERROU-MIGRATION');
 return locks.request('cyclocoach-r33e-migration-copy-v1',{mode:'exclusive',ifAvailable:true},async lock=>{
  ck(lock,'MIGRATION-OCCUPEE');await stagingOnly(o);const db=await openExisting(idb);
  try{const id=await uniqueKey(db);await stagingOnly(o);ck(active(o.signal),'INTERROMPU');return id}finally{db.close()}
 });
}
// Do not expose the unverified ID. Releasing discovery's lease before
// R33E's own lease is deliberate; R33E requires the same unique candidate
// and verifies its authenticated metadata and all rows against the archive.
export async function relinkMigrationCopy(files,password,portable,o={}){
 guard(o);const p=validateMigrationReceipt(portable);
 ck(Array.isArray(files)&&files.length>=2&&files.every(f=>f instanceof Blob&&f.size>0),'VOLUMES');
 const set=files.slice(),id=await discover(o);ck(active(o.signal),'INTERROMPU');
 const r=await rereadMigrationCopy(set,password,p,id,o);
 ck(r.allRowsVerified===p.rows&&r.manifestVerified===true&&r.temporaryRemoved===true&&r.liveRestorePerformed===false&&r.operationalDataRestored===false&&r.activationAuthorized===false,'RELECTURE-COPIE');
 ck(active(o.signal),'INTERROMPU');
 return Object.freeze({status:'COPIE-RELIEE-ET-RELUE',ticketRequired:false,portableReceiptRequired:true,allRowsVerified:r.allRowsVerified,manifestVerified:true,temporaryRemoved:true,restartDeclared:r.restartDeclared===true,restartIndependentlyProven:false,separatePhoneIndependentlyProven:false,candidateCreated:false,liveRestorePerformed:false,operationalDataRestored:false,activationAuthorized:false,navigationAuthorized:false});
}

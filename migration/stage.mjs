// R22C — isolated, immutable staging. No activation and no old database access.
import {validateMigration} from './validate.mjs';
import {hash} from './legacy/banc-r8f2-stockage/storage.mjs';
import {readBackup} from './legacy/banc-r9n-backup/backup.mjs';
export const DB_NAME='cyclocoach-r22c-migration-staging-v1',FIXTURE_PREFIX=DB_NAME+'-fixture-';
const STORE='backup',KEY='candidate',CHUNK=4*1024*1024;
const check=(x,m)=>{if(!x)throw Error(m)};
const fixtureName=n=>typeof n==='string'&&n.startsWith(FIXTURE_PREFIX)&&n.length>FIXTURE_PREFIX.length;
const permitted=n=>n===DB_NAME||fixtureName(n);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
async function fingerprint(blob,active){
 check(blob instanceof Blob&&blob.size>=13&&blob.size<=1024**3,'INVALID');
 const chunks=[];
 for(let i=0;i<blob.size;i+=CHUNK){check(active(),'INTERRUPTED');chunks.push(await hash(await blob.slice(i,i+CHUNK).arrayBuffer()))}
 check(active(),'INTERRUPTED');
 return hash(new TextEncoder().encode(JSON.stringify({version:1,size:blob.size,chunks})));
}
function open(name,{create=false}={}){
 check(permitted(name),'DB');
 return new Promise((ok,no)=>{
  const r=indexedDB.open(name,1);let failed=false;
  r.onupgradeneeded=()=>{if(create)r.result.createObjectStore(STORE);else{failed=true;r.transaction.abort();no(Error('ABSENT'))}};
  r.onerror=()=>no(Error('DB'));r.onblocked=()=>{failed=true;no(Error('BLOCKED'))};
  r.onsuccess=()=>{if(failed){r.result.close();return}r.result.onversionchange=()=>r.result.close();ok(r.result)};
 });
}
function read(db){
 return new Promise((ok,no)=>{
  const tx=db.transaction(STORE,'readonly'),s=tx.objectStore(STORE),r=s.get(KEY),c=s.count();
  tx.oncomplete=()=>{if(c.result!==(r.result?1:0))no(Error('DB'));else ok(r.result??null)};
  tx.onabort=()=>no(Error('DB'));
 });
}
function write(db,record,active,abortForTest){
 return new Promise((ok,no)=>{
  const tx=db.transaction(STORE,'readwrite'),s=tx.objectStore(STORE),count=s.count();let reason='WRITE';
  const abort=m=>{reason=m;try{tx.abort()}catch{}};
  const timer=setInterval(()=>{if(!active())abort('INTERRUPTED')},25);
  tx.oncomplete=()=>{clearInterval(timer);ok()};
  tx.onabort=()=>{clearInterval(timer);no(Error(reason))};
  count.onsuccess=()=>{if(!active())return abort('INTERRUPTED');if(count.result!==0)return abort('OCCUPIED');
   const r=s.add(record,KEY);r.onsuccess=()=>{if(abortForTest||!active())abort('INTERRUPTED')};
  };
 });
}
function proof(r){return {activities:r.activities,independentFITs:r.independentFITs,originals:r.originals}}
const status=(s,committed=false,extra={})=>({status:s,committed,activationAuthorized:false,...extra});
export async function inspectStage(asOf,{name=DB_NAME,active=()=>true,includeCoach=false,progress=()=>{}}={}){
 let db;try{
  check(active(),'INTERRUPTED');db=await open(name);const record=await read(db);db.close();db=null;
  if(!record)return status('ABSENT');
  check(record.schema==='R22C-staged-backup-v1'&&record.blob instanceof Blob&&record.size===record.blob.size,'INVALID');
  check(await fingerprint(record.blob,active)===record.fingerprint,'INVALID');
  const r=await validateMigration(record.blob,asOf,{active,includeCoach,progress});
  check(active(),'INTERRUPTED');check(r.status==='VALIDATED'&&same(proof(r),record.proof),'INVALID');
  return status('VERIFIED',false,{reopened:true,...proof(r),...(includeCoach?{coach:r.coach}:{})});
 }catch(e){return status(['ABSENT','INTERRUPTED','BLOCKED'].includes(e.message)?e.message:'REVIEW')}finally{db?.close()}
}
export async function stageBackup(blob,asOf,{name=DB_NAME,active=()=>true,abortForTest=false}={}){
 let db,committed=false;try{
  check(permitted(name)&&(!abortForTest||fixtureName(name)),'INVALID');
  const r=await validateMigration(blob,asOf,{active});
  if(r.status!=='VALIDATED')return status(r.status);
  const record={schema:'R22C-staged-backup-v1',blob,size:blob.size,fingerprint:await fingerprint(blob,active),proof:proof(r)};
  check(active(),'INTERRUPTED');db=await open(name,{create:true});check(active(),'INTERRUPTED');
  await write(db,record,active,abortForTest);committed=true;db.close();db=null;
  const after=await inspectStage(asOf,{name,active});
  if(after.status!=='VERIFIED')return status('COMMITTED_REVIEW',true);
  return status('STAGED',true,{reopened:true,...proof(after)});
 }catch(e){return status(committed?'COMMITTED_REVIEW':['INTERRUPTED','OCCUPIED','BLOCKED'].includes(e.message)?e.message:'REVIEW',committed)}finally{db?.close()}
}

// R22H: read-only catalogue of the exact archived record. Internal local consumer only.
export async function readStageCatalogue({name=DB_NAME,active=()=>true}={}){
 let db;try{
  check(active(),'INTERRUPTED');db=await open(name);const record=await read(db);db.close();db=null;
  check(record,'ABSENT');check(record.schema==='R22C-staged-backup-v1'&&record.blob instanceof Blob&&record.size===record.blob.size,'STAGE-STRUCTURE');
  check(await fingerprint(record.blob,active)===record.fingerprint,'STAGE-INTEGRITE');
  const {collection}=await readBackup(record.blob,{active});
  check(active(),'INTERRUPTED');
  check(same(proof({activities:collection.catalog.manifest.activities.length,independentFITs:collection.files.length,originals:collection.files.length+3}),record.proof),'STAGE-PREUVE');
  return collection.catalog;
 }finally{db?.close()}
}

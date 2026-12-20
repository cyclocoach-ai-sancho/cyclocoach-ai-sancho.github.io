// Disposable loopback fixture lifecycle only. No application startup imports
// this module. The gate never authorizes activation or a real user's restore.
import {prepareEmptyOriginRestore,inspectEmptyRecoveryTarget,recoverySnapshotDigest} from '../origin-backup/empty-origin-preflight-v1.mjs';
import {materializeEmptyLoopbackFixture} from './r30c-empty-origin-fixture.mjs';
import {cleanupVolumeSpool} from '../coach-route-forecast/long-distance/volume-spool-v1.mjs';
import {DATABASES,LOCAL_KEYS} from '../origin-backup/inventory-v3.mjs';
import {encodeRecord} from '../origin-backup/record-v3.mjs';
import * as v1 from '../origin-backup/snapshot-v1.mjs';import * as v2 from '../origin-backup/snapshot-v2.mjs';import * as v3 from '../origin-backup/snapshot-v3.mjs';
const DB='cc-origin-r21q-r30d-journal-v1',LOCK='ccai-r30d-fixture-lifecycle-v1',schema='CCAI-r30d-fixture-journal-v1',formats=new Map([v1,v2,v3].map(v=>[v.SNAPSHOT_SCHEMA,v]));
const known=new Set(DATABASES.map(d=>d.name)),localKnown=new Set(LOCAL_KEYS),ck=(b,m)=>{if(!b)throw Error(m)},active=signal=>!signal?.aborted,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uuidText='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}',uuid=new RegExp('^'+uuidText+'$'),fixturePattern=new RegExp('^(?:cc-origin-r21q-r30a-('+uuidText+')-(?:[0-9]+|local)|cyclocoach-(?:map-catalog|route-choice-memory)-v4-v1-fixture-r30a-('+uuidText+'))$');
function fixtureScope(names,targets){
 ck(Array.isArray(names)&&new Set(names).size===names.length&&(names.length===0||names.length===targets.length+1),'JOURNAL-FIXTURES');
 if(names.length){const ids=names.map(n=>{const m=fixturePattern.exec(n);ck(m,'JOURNAL-FIXTURE-NOM');return m[1]??m[2]});ck(new Set(ids).size===1,'JOURNAL-FIXTURE-GROUPE')}
}
function check(j){
 ck(j?.schema===schema&&uuid.test(j.id)&&['BUILDING','ROLLBACK','ROLLED_BACK','VERIFIED'].includes(j.state)&&formats.has(j.format)&&hex(j.snapshotDigest)&&Number.isSafeInteger(j.rows)&&j.rows>=0,'JOURNAL-INCONNU');
 ck(Array.isArray(j.targetDatabaseNames)&&new Set(j.targetDatabaseNames).size===j.targetDatabaseNames.length&&j.targetDatabaseNames.every(n=>known.has(n)),'JOURNAL-CIBLES');
 ck(Array.isArray(j.targetLocalKeys)&&new Set(j.targetLocalKeys).size===j.targetLocalKeys.length&&j.targetLocalKeys.every(k=>localKnown.has(k)),'JOURNAL-CLES');
 fixtureScope(j.fixtureNames,j.targetDatabaseNames);
 ck(Array.isArray(j.targetIntents)&&j.targetIntents.every(n=>j.targetDatabaseNames.includes(n))&&new Set(j.targetIntents).size===j.targetIntents.length,'JOURNAL-INTENTION-BASE');
 ck(Array.isArray(j.localIntents)&&j.localIntents.every(x=>j.targetLocalKeys.includes(x.key)&&hex(x.digest))&&new Set(j.localIntents.map(x=>x.key)).size===j.localIntents.length,'JOURNAL-INTENTIONS');return j
}
function scope(){ck(globalThis.location?.protocol==='http:'&&globalThis.location?.hostname==='127.0.0.1','FIXTURE-LOOPBACK-REQUIS')}
function consent(options){scope();ck(options.explicit===true&&options.fixtureOnly===true&&options.exclusiveFixtureConfirmed===true&&active(options.signal),'CONSENTEMENT-FIXTURE')}
async function withLock(options,work){ck(typeof navigator.locks?.request==='function','JOURNAL-VERROU');return navigator.locks.request(LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{ck(lock&&active(options.signal),'JOURNAL-OCCUPE');return work()})}
async function open(create=false){
 const exists=(await indexedDB.databases()).find(x=>x.name===DB);if(!exists&&!create)return null;if(exists)ck(exists.version===1,'JOURNAL-VERSION');
 return new Promise((ok,no)=>{const r=indexedDB.open(DB,1);let failed=false;r.onupgradeneeded=e=>{if(failed||exists||!create||e.oldVersion!==0){failed=true;r.transaction.abort();return}r.result.createObjectStore('runs')};r.onblocked=()=>{failed=true;no(Error('JOURNAL-OCCUPE'))};r.onerror=()=>no(Error('JOURNAL-BASE'));r.onsuccess=()=>{const db=r.result;if(failed||db.version!==1||[...db.objectStoreNames].join(',')!=='runs'){db.close();no(Error('JOURNAL-SCHEMA'));return}db.onversionchange=()=>db.close();ok(db)}})
}
async function readJournal(){
 const db=await open();if(!db)return null;try{const j=await new Promise((ok,no)=>{const t=db.transaction('runs','readonly'),r=t.objectStore('runs').get('current');t.oncomplete=()=>ok(r.result??null);t.onabort=()=>no(Error('JOURNAL-LECTURE'))});return j===null?null:check(j)}finally{db.close()}
}
async function saveJournal(next,previous){
 check(next);const db=await open(true);
 try{await new Promise((ok,no)=>{const t=db.transaction('runs','readwrite',{durability:'strict'}),s=t.objectStore('runs'),r=s.get('current');let conflict=false;t.oncomplete=ok;t.onabort=()=>no(Error(conflict?'JOURNAL-CONFLIT':'JOURNAL-ECRITURE'));r.onsuccess=()=>{if(!same(r.result??null,previous)){conflict=true;t.abort();return}s.put(next,'current')}})}finally{db.close()}
 ck(same(await readJournal(),next),'JOURNAL-RELECTURE');
}
const summary=j=>({id:j.id,state:j.state,format:j.format,rows:j.rows,plannedDatabases:j.targetDatabaseNames.length,plannedLocalKeys:j.targetLocalKeys.length,plannedFixtures:j.fixtureNames.length});
const limited=(state,extra={})=>({status:state,mayOpenFixtureData:false,operationalRestoreAuthorized:false,activationAuthorized:false,navigationAuthorized:false,...extra});
export async function inspectFixtureRecoveryGate({explicit=false,signal}={}){
 scope();ck(explicit===true&&active(signal),'CONSENTEMENT');
 try{
  const j=await readJournal();if(!j)return limited('NO-JOURNAL');
  if(j.state!=='VERIFIED')return limited(j.state==='ROLLED_BACK'?'READY-RETRY':'BLOCKED',{journal:summary(j)});
  // A VERIFIED marker alone does not suffice in this test: compare the full
  // snapshot again on reopening. No data-reading app is started here.
  const snapshot=await formats.get(j.format).captureSnapshot({explicit:true,idleConfirmed:true,signal});
  if(await recoverySnapshotDigest(snapshot.blob,signal)!==j.snapshotDigest)return limited('REVIEW',{journal:summary(j)});
  ck(active(signal),'INTERROMPU');return limited('FIXTURE-VERIFIED',{journal:summary(j),mayOpenFixtureData:true,exactReopen:true})
 }catch(e){return limited('REVIEW',{reason:String(e.message).slice(0,100)})}
}
export async function beginJournaledFixtureRestore(files,password,options={}){
 consent(options);const {signal,progress=()=>{}}=options;
 return withLock(options,async()=>{
  const previous=await readJournal();ck(previous===null||previous.state==='ROLLED_BACK','JOURNAL-BLOQUE');
  const plan=await prepareEmptyOriginRestore(files,password,{explicit:true,signal,progress});ck(plan.eligibleForEmptyTargetTest,'GENERATEUR-A-QUALIFIER');
  if(previous)ck(previous.snapshotDigest===plan.snapshotDigest&&previous.format===plan.format,'REPRISE-ARCHIVE-DIFFERENTE');
  let j={schema,id:crypto.randomUUID(),state:'BUILDING',format:plan.format,snapshotDigest:plan.snapshotDigest,rows:plan.rows,
   targetDatabaseNames:plan.targetDatabaseNames,targetLocalKeys:plan.targetLocalKeys,fixtureNames:[],targetIntents:[],localIntents:[]};
  // Durable intent before any target or reconstruction fixture creation.
  await saveJournal(j,previous);progress(0,plan.databases,'journal-persistant');
  async function update(fields){const next={...j,...fields};await saveJournal(next,j);j=next}
  const proof=await materializeEmptyLoopbackFixture(files,password,{explicit:true,fixtureOnly:true,exclusiveFixtureConfirmed:true,signal,progress,
   beforeFixtureCreation:async names=>{ck(j.fixtureNames.length===0,'JOURNAL-FIXTURES');fixtureScope(names,j.targetDatabaseNames);await update({fixtureNames:[...names]})},
   beforeTargetCreation:async name=>{ck(j.targetDatabaseNames.includes(name)&&!j.targetIntents.includes(name),'JOURNAL-INTENTION-BASE');await update({targetIntents:[...j.targetIntents,name]})},
   beforeLocalWrite:async(key,value)=>{ck(j.targetLocalKeys.includes(key)&&!j.localIntents.some(x=>x.key===key),'JOURNAL-INTENTION');await update({localIntents:[...j.localIntents,{key,digest:await recoverySnapshotDigest(encodeRecord(value),signal)}]})}});
  ck(proof.exactTargetSnapshot&&proof.temporaryRemoved&&j.localIntents.length===j.targetLocalKeys.length&&j.targetIntents.length===j.targetDatabaseNames.length,'JOURNAL-PREUVE');
  const remaining=new Set((await indexedDB.databases()).map(x=>x.name));ck(j.fixtureNames.every(n=>!remaining.has(n)),'JOURNAL-FIXTURES-RESIDUELLES');
  // Deterministic crash point: complete data is NOT yet validated by the gate.
  progress(plan.rows,plan.rows,'avant-validation-journal');ck(active(signal),'INTERROMPU');
  const final=await formats.get(j.format).captureSnapshot({explicit:true,idleConfirmed:true,signal});ck(await recoverySnapshotDigest(final.blob,signal)===j.snapshotDigest,'JOURNAL-COMPARAISON');
  await update({state:'VERIFIED'});return {...proof,journalId:j.id,journalVerified:true,mayOpenFixtureData:true,activationAuthorized:false};
 })
}
function remove(name){return new Promise((ok,no)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=ok;r.onerror=()=>no(Error('JOURNAL-NETTOYAGE'));r.onblocked=()=>no(Error('JOURNAL-NETTOYAGE-OCCUPE'))})}
export async function rollbackInterruptedFixture(id,options={}){
 consent(options);const {signal,progress=()=>{},confirmation}=options;ck(uuid.test(id)&&confirmation===id,'CONFIRMATION-ROLLBACK');
 return withLock(options,async()=>{
  let j=await readJournal();ck(j?.id===id&&['BUILDING','ROLLBACK'].includes(j.state),'JOURNAL-ROLLBACK-INTERDIT');
  // Detect unexpected values before deleting anything. Never remove a value
  // that differs from the intended write in this exclusive test profile.
  async function checkLocal(key){const value=localStorage.getItem(key);if(value===null)return false;const intent=j.localIntents.find(x=>x.key===key);ck(intent&&await recoverySnapshotDigest(encodeRecord(value),signal)===intent.digest,'JOURNAL-CLE-CONFLIT');return true}
  for(const key of j.targetLocalKeys)await checkLocal(key);
  const currentNames=new Set((await indexedDB.databases()).map(x=>x.name));ck(j.targetDatabaseNames.every(n=>!currentNames.has(n)||j.targetIntents.includes(n)),'JOURNAL-CIBLE-CONFLIT');
  if(j.state!=='ROLLBACK'){const next={...j,state:'ROLLBACK'};await saveJournal(next,j);j=next}
  let removed=0;const planned=[...j.targetIntents,...j.fixtureNames];
  for(const n of planned){ck(active(signal),'INTERROMPU');if((await indexedDB.databases()).some(x=>x.name===n)){await remove(n);progress(++removed,planned.length,'rollback-fixture')}}
  for(const key of j.targetLocalKeys){ck(active(signal),'INTERROMPU');if(await checkLocal(key))localStorage.removeItem(key)}
  await cleanupVolumeSpool({explicit:true,signal});const names=new Set((await indexedDB.databases()).map(x=>x.name));ck(planned.every(n=>!names.has(n))&&(await inspectEmptyRecoveryTarget({explicit:true,signal})).empty,'JOURNAL-ROLLBACK-INCOMPLET');
  const next={...j,state:'ROLLED_BACK'};await saveJournal(next,j);return limited('READY-RETRY',{journal:summary(next),removedDatabases:removed,temporaryRemoved:true});
 })
}

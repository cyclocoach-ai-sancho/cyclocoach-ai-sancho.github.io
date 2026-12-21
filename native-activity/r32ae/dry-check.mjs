import {assertDryScope} from './dry-scope.mjs';
import {createDryNamespace,emptyLocalStorage} from './dry-namespace.mjs';
import {dryFixtures} from './dry-fixtures.mjs';
import {captureSnapshot, SNAPSHOT_SCHEMA} from '../../origin-backup/snapshot-v6.mjs';
import {exportWithReceipt,verifySavedOriginVolumes} from '../../origin-backup/saved-copy-v6.mjs';
import {restoreSelectedOriginVolumes,listAllRecoveryCandidates} from '../../origin-backup/selected-restore-v6.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING} from '../../origin-backup/inventory-v6.mjs';
import {validateRouteContextRows,ROUTE_STORES} from '../../origin-backup/route-context-validation-v1.mjs';
import {validateCoachReportRows,REPORT_STORES} from '../../origin-backup/coach-report-validation-v1.mjs';
import {ACTIVITY_STORES} from '../../origin-backup/native-activity-validation-v1.mjs';
import {assertExactBlob} from '../../coach-route-forecast/long-distance/verified-seal-v1.mjs';
const ck=(b,m)=>{if(!b)throw Error(m)},active=s=>ck(!s?.aborted,'INTERROMPU'),req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error??Error('IDB'));r.onblocked=()=>no(Error('BANQUE-OCCUPEE'))});
async function seed(idb,{name,schemas,stores}){
 const r=idb.open(name,1);r.onupgradeneeded=()=>{for(const s of schemas){const t=r.result.createObjectStore(s.name);for(const i of s.indexes)t.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};
 const db=await req(r);try{await new Promise((ok,no)=>{const t=db.transaction(schemas.map(s=>s.name),'readwrite',{durability:'strict'});t.oncomplete=ok;t.onabort=()=>no(t.error??Error('IDB-ABORT'));try{for(const s of stores)for(const [k,v] of s.rows)t.objectStore(s.name).add(v,k)}catch(e){t.abort();no(e)}})}finally{db.close()}
}
export async function runDryCheck({explicit=false,signal,progress=()=>{}}={}){
 assertDryScope();ck(explicit===true&&globalThis.navigator?.onLine===false,'HORS-LIGNE-REQUIS');active(signal);
 const ns=await createDryNamespace({explicit:true});let result;
 try{
  const fixtures=await dryFixtures({signal});active(signal);for(const f of fixtures){await seed(ns.idb,f);active(signal)}
  progress(1,4,'Quatre configurations préparées');
  const capture={explicit:true,idleConfirmed:true,idb:ns.idb,storage:emptyLocalStorage,signal},initial=await captureSnapshot(capture),files=[];let receipt=null;
  const pass='R32AE-fabricated-'+crypto.randomUUID();
  for await(const v of exportWithReceipt(pass,pass,{...capture,volumeBytes:262144})){active(signal);files.push(v.file);if(v.final)receipt=v.receipt}
  ck(receipt?.format===SNAPSHOT_SCHEMA&&files.length>=2,'BANQUE-CLOTURE');progress(2,4,'Chiffrement relu');
  const isolated={explicit:true,idb:ns.idb,storage:ns.storage,locks:ns.locks,signal};
  const verified=await verifySavedOriginVolumes(files.slice().reverse(),pass,{...isolated,receipt});ck(verified.exactGeneratedSetVerified&&verified.rows===initial.manifest.rowCount,'BANQUE-RECU');progress(3,4,'Jeu exact vérifié');
  const copy=await restoreSelectedOriginVolumes(files.slice().reverse(),pass,{...isolated,isolatedConfirmed:true});ck(copy.format===SNAPSHOT_SCHEMA&&copy.status==='VERIFIED'&&copy.verifiedAfterTemporaryRemoval&&copy.rows===initial.manifest.rowCount,'BANQUE-COPIE');
  const listed=await listAllRecoveryCandidates({explicit:true,idb:{...ns.idb,async databases(){return ns.idb.databases()}}});ck(listed.length===1&&listed[0].id===copy.id,'BANQUE-CANDIDAT');
  const db=await req(ns.idb.open(STAGING));let rows;
  try{rows=await req(db.transaction('rows').objectStore('rows').getAll(IDBKeyRange.bound([copy.id,0],[copy.id,Number.MAX_SAFE_INTEGER])))}finally{db.close()}
  const stores=(name,names)=>names.map(s=>({name:s,rows:rows.filter(r=>r.database===name&&r.store===s).map(r=>[r.key,r.value])}));
  const n=stores(ACTIVITY_DB,ACTIVITY_STORES),c=stores(ROUTE_DB,ROUTE_STORES),r=stores(REPORT_DB,REPORT_STORES);
  const routes=await validateRouteContextRows(n,c,{signal}),coach=await validateCoachReportRows(n,r,{signal});
  ck(routes.summary.activities===4&&routes.summary.linkedStopped===3&&routes.summary.unboundActivities===1&&routes.summary.pendingReservations===1&&routes.summary.terrainSets===1&&coach.summary.reports===4&&coach.summary.associatedFits===1&&coach.summary.pendingFits===1,'BANQUE-SEMANTIQUE');
  await assertExactBlob(initial.blob,(await captureSnapshot(capture)).blob,{active:()=>!signal?.aborted});
  progress(4,4,'Copie isolée relue');result={status:'BANC-OK',configurations:4,rows:copy.rows,volumes:files.length,syntheticOnly:true,sourceUnchanged:true,actualActivityCreated:false,liveRestorePerformed:false,activationAuthorized:false};
 }finally{const clean=await ns.cleanup();if(result)Object.assign(result,clean)}
 active(signal);return result
}

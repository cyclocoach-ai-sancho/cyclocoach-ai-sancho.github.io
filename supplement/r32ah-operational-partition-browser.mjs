// Fabricated ordinary and terrain datasets with deliberately overlapping
// activity identifier. Verify ordinary V6 archive exact identity before and
// after field storage exists; verify the field archive independently.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),path='/native-activity/banc-r32af/index.html',outside=[];let base,browser,ctx;
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,base),p=resolve(root,u.pathname.slice(1));if(u.search||relative(root,p).startsWith('..'))throw Error();
 if(u.pathname===path){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R32AH loopback fixture</title>');return}
 if(!p.endsWith('.mjs'))throw Error();const b=await readFile(p);res.writeHead(200,{'Content-Type':'text/javascript'});res.end(b)
 }catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});ctx=await browser.newContext({viewport:{width:360,height:740}});ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 const p=await ctx.newPage();await p.goto(base+path);
 const proof=await p.evaluate(async()=>{
  const {createPartitionedOperationalBackup,FIELD_SEPARATE_CONFIRMATION}=await import('/native-activity/r32ah/operational-backup.mjs'),{createFieldNamespace,FIELD_PREFIX}=await import('/native-activity/r32af/field-namespace.mjs'),{createFieldArchiveBank}=await import('/native-activity/r32ag/field-archive.mjs'),{FIELD_COPY_DB}=await import('/native-activity/r32ag/field-inventory.mjs');
  const {ACTIVITY_DB,LOCAL_KEYS,classifyNames}=await import('/origin-backup/inventory-v6.mjs'),{RECOVERY_JOURNAL_DB,RECOVERY_JOURNAL_SCHEMA}=await import('/startup/recovery-gate-v1.mjs'),{recoveryAwareSourceIdbV6}=await import('/startup/recovery-source-v6.mjs'),{captureSnapshot,SNAPSHOT_SCHEMA}=await import('/origin-backup/snapshot-v6.mjs'),{SNAPSHOT_SCHEMA:V3_SCHEMA}=await import('/origin-backup/snapshot-v3.mjs'),{verifySavedOriginVolumes}=await import('/origin-backup/saved-copy-v6.mjs'),{restoreSelectedOriginVolumes}=await import('/origin-backup/selected-restore-v6.mjs');
  const {readBackupVolumes,orderBackupVolumes}=await import('/coach-route-forecast/long-distance/backup-volumes-v1.mjs'),{assertExactBlob}=await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs'),{dryFixtures}=await import('/native-activity/r32ae/dry-fixtures.mjs'),{createNativeActivityDeviceBank}=await import('/native-activity/r32u/device-store-bank.mjs'),{ID,START,sampleEvents}=await import('/native-activity/r32x/fixtures.mjs');
  const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),barrier=()=>navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>{});
  const names=[],seed=async(name,setup)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>setup(r.result);(await req(r)).close()};
  await seed('CycloCoach',db=>{db.createObjectStore('rides').add({private:'ordinary',bytes:new Uint8Array(90000).fill(17)},'ordinary-only');db.createObjectStore('settings').add({private:'profile'},'profile')});
  localStorage.setItem(LOCAL_KEYS[0],'ordinary-setting');
  const marker={schema:RECOVERY_JOURNAL_SCHEMA,id:crypto.randomUUID(),format:V3_SCHEMA,snapshotDigest:'a'.repeat(64),state:'ADMITTED',databases:1,localKeys:1,rows:2,verified:true,admitted:true};
  await seed(RECOVERY_JOURNAL_DB,db=>db.createObjectStore('state').add(marker,'current'));
  const updateMarker=async value=>{const d=await req(indexedDB.open(RECOVERY_JOURNAL_DB));try{await new Promise((ok,no)=>{const t=d.transaction('state','readwrite');t.oncomplete=ok;t.onabort=()=>no(t.error);t.objectStore('state').put(value,'current')})}finally{d.close()}};
  const normal=createNativeActivityDeviceBank({explicit:true}),start=START-86400000,initial=await normal.start({id:ID,at:start}),wr=await normal.append(ID,{expectedHead:initial.header.head,events:sampleEvents({start,n:3,grade:0,hr:100})}),ordinary=await normal.finish(ID,{at:start+4000,expectedHead:wr.header.head});
  const cap=()=>recoveryAwareSourceIdbV6({explicit:true}).then(idb=>captureSnapshot({explicit:true,idleConfirmed:true,idb})),baseline=await cap();
  const bank=createPartitionedOperationalBackup({explicit:true}),pass='R32AH-fabricated-'+crypto.randomUUID(),opt={explicit:true,atRest:true,idleConfirmed:true,volumeBytes:65536},confirmed={...opt,fieldConfirmation:FIELD_SEPARATE_CONFIRMATION};
  const ordinaryPayload=async files=>{const ordered=await orderBackupVolumes(files,pass,{explicit:true}),parts=[];const end=await readBackupVolumes(ordered.files,pass,{explicit:true,onPart:b=>parts.push(b)});ck(end.meta.schema===SNAPSHOT_SCHEMA,'ORDINARY-FORMAT');return new Blob(parts)};
  const collect=async(review,opts)=>{const files=[];let final;for await(const v of bank.exportOrdinary(review,pass,pass,opts)){files.push(v.file);if(v.final)final=v}await barrier();ck(final?.receipt.format===SNAPSHOT_SCHEMA,'STANDARD-RECEIPT');return {files,final}};
  const noField=await bank.review(opt);await barrier();ck(noField.status==='REVIEW-READY'&&!noField.fieldBackupSeparateRequired,'NO-FIELD-REVIEW');
  const before=await collect(noField,opt);await assertExactBlob(baseline.blob,await ordinaryPayload(before.files));
  const ns=createFieldNamespace({explicit:true}),terrain=createFieldArchiveBank({explicit:true});
  for(const f of await dryFixtures()){
   const r=ns.idb.open(f.name,1);r.onupgradeneeded=()=>{for(const s of f.schemas){const k=r.result.createObjectStore(s.name);for(const i of s.indexes)k.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};const db=await req(r);
   try{await new Promise((ok,no)=>{const t=db.transaction(f.schemas.map(s=>s.name),'readwrite',{durability:'strict'});t.oncomplete=ok;t.onabort=()=>no(t.error);for(const s of f.stores)for(const[k,v]of s.rows)t.objectStore(s.name).add(v,k)})}finally{db.close()}
  }
  const fieldCap={explicit:true,idleConfirmed:true,idb:ns.idb,storage:ns.settings},fieldBaseline=await captureSnapshot(fieldCap);
  const fieldFiles=[];let fieldReceipt;for await(const v of terrain.exportArchive(pass,pass,{...opt,volumeBytes:262144})){fieldFiles.push(v.file);if(v.final)fieldReceipt=v.receipt}await barrier();
  const fieldCopy=await terrain.restoreCopy(fieldFiles,pass,{...opt,receipt:fieldReceipt,isolatedConfirmed:true});await barrier();ck(fieldCopy.rows===267&&fieldCopy.status==='VERIFIED','FIELD-COPY');
  const fieldNative=createNativeActivityDeviceBank({explicit:true,idb:ns.idb}),fieldHead=(await fieldNative.read(ID)).header.head;ck(fieldHead!==ordinary.header.head,'OVERLAPPING-ID-DISTINCT');
  const rawOpen=IDBFactory.prototype.open,opens=[];IDBFactory.prototype.open=function(n,...args){opens.push(n);return rawOpen.call(this,n,...args)};
  const reject=async(action,label,pattern)=>{try{await action()}catch(e){ck(pattern.test(e.message),'WRONG-REFUSAL-'+label+'-'+e.message);await barrier();return label}throw Error('ACCEPTED-'+label)};
  const failures=[];
  failures.push(await reject(()=>cap(),'legacy-refuses-field',/SOURCES-NON-QUALIFIEES/));
  let review=await bank.review(opt);await barrier();ck(review.status==='REVIEW-READY'&&review.fieldDatabaseCount===4&&review.fieldBackupSeparateRequired&&!review.fieldBackupCurrentVerified,'FIELD-REVIEW');
  failures.push(await reject(()=>bank.exportOrdinary(review,pass,pass,opt).next(),'no-field-confirmation',/CONFIRMATION-SAUVEGARDE-TERRAIN-SEPAREE/));
  failures.push(await reject(()=>bank.exportOrdinary({...review},pass,pass,confirmed).next(),'forged-review',/REVUE-ABSENTE/));
  // Known field name added between the two explicit user actions.
  const transient=FIELD_PREFIX+'recovery-marker';await seed(transient,db=>db.createObjectStore('fixture').add('test','key'));
  failures.push(await reject(()=>bank.exportOrdinary(review,pass,pass,confirmed).next(),'stale-field-inventory',/REVUE-INVENTAIRE-MODIFIEE/));await req(indexedDB.deleteDatabase(transient));
  failures.push(await reject(()=>bank.exportOrdinary(review,pass,pass,confirmed).next(),'consumed-review',/CONSOMMEE/));
  const unknown=FIELD_PREFIX+'unrecognized';await seed(unknown,db=>db.createObjectStore('fixture'));
  failures.push(await reject(()=>bank.review(opt),'unknown-field-name',/TERRAIN-INVENTAIRE-NOM-INCONNU/));await req(indexedDB.deleteDatabase(unknown));
  await seed('ccai-unknown-operational',db=>db.createObjectStore('fixture'));const blocked=await bank.review(opt);await barrier();ck(blocked.status==='REVIEW-BLOCKED'&&blocked.unknownOperationalDatabases===1,'UNKNOWN-ORDINARY');await req(indexedDB.deleteDatabase('ccai-unknown-operational'));
  await updateMarker({...marker,state:'VERIFIED_PENDING_ADMISSION',admitted:false});
  failures.push(await reject(()=>bank.review(opt),'recovery-marker-blocked',/RECOVERY-SOURCE-BLOQUEE/));await updateMarker(marker);
  let release;const held=new Promise(ok=>{void navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>new Promise(r=>{release=r;ok()}))});await held;
  try{try{await bank.review(opt);throw Error('ACCEPTED-CONCURRENT')}catch(e){ck(/AUTRE-SESSION/.test(e.message),'MUTEX');failures.push('common-recorder-lease-busy')}}finally{release();await barrier()}
  review=await bank.review(opt);await barrier();const interrupted=bank.exportOrdinary(review,pass,pass,confirmed),first=await interrupted.next();ck(!first.done&&!first.value.final,'FIRST-STAGED');
  localStorage.setItem('test-unrelated-key','change');
  try{failures.push(await reject(()=>interrupted.next(),'inventory-changed-mid-export',/REVUE-INVENTAIRE-MODIFIEE|REVUE-REGLAGES-MODIFIEE/))}finally{await interrupted.return();localStorage.removeItem('test-unrelated-key');await barrier()}
  // Scope audit ONLY around the successful ordinary export; no field source
  // open, and no user data outside the ordinary allowlist.
  opens.length=0;review=await bank.review(opt);await barrier();const after=await collect(review,confirmed),ordinaryOpens=opens.slice();
  ck(after.final.fieldRowsIncluded===false&&after.final.fieldBackupSeparateRequired&&after.final.fieldBackupCurrentVerified===false&&after.final.fieldDatabaseCount===4,'DISCLOSURE');
  ck(ordinaryOpens.length>0&&ordinaryOpens.every(n=>['CycloCoach',ACTIVITY_DB,RECOVERY_JOURNAL_DB].includes(n)),'ORDINARY-OPEN-ALLOWLIST');
  await assertExactBlob(baseline.blob,await ordinaryPayload(after.files));
  const result=await verifySavedOriginVolumes(after.files.slice().reverse(),pass,{explicit:true,receipt:after.final.receipt});ck(result.exactGeneratedSetVerified&&result.rows===baseline.manifest.rowCount,'ORDINARY-VERIFY');
  const copy=await restoreSelectedOriginVolumes(after.files,pass,{explicit:true,isolatedConfirmed:true});ck(copy.rows===baseline.manifest.rowCount&&copy.status==='VERIFIED'&&copy.liveRestorePerformed===false,'ORDINARY-COPY');
  const fieldProof=await terrain.verify(fieldFiles,pass,{...opt,receipt:fieldReceipt});await barrier();ck(fieldProof.rows===267&&fieldProof.exactGeneratedSetVerified,'FIELD-VERIFY-AFTER');
  await assertExactBlob(fieldBaseline.blob,(await captureSnapshot(fieldCap)).blob);ck((await normal.read(ID)).header.head===ordinary.header.head&&(await fieldNative.read(ID)).header.head===fieldHead,'BOTH-HEADS');
  ck(localStorage.getItem(LOCAL_KEYS[0])==='ordinary-setting','SETTING');ck(classifyNames(await indexedDB.databases(),[]).unknownDatabases.includes(FIELD_COPY_DB),'HISTORICAL-FAIL-CLOSED');
  return {ordinaryRows:baseline.manifest.rowCount,ordinaryVolumes:after.files.length,terrainRows:fieldProof.rows,terrainVolumes:fieldFiles.length,fieldDatabaseCount:review.fieldDatabaseCount,ordinaryOpens,failures,unknownOrdinaryBlocked:true,ordinaryExact:true,terrainExact:true,overlappingIdentitySeparated:true,ordinaryCopy:copy.status,fieldCopy:fieldCopy.status}
 });
 assert.equal(proof.ordinaryRows,9);assert.equal(proof.terrainRows,267);assert.equal(proof.fieldDatabaseCount,4);assert.equal(proof.failures.length,9);assert.ok(proof.unknownOrdinaryBlocked);assert.deepEqual(outside,[]);
 console.log(JSON.stringify({status:'R32AH-PARTITION-OK',...proof,ordinaryOpens:undefined,fieldOpenedDuringOrdinaryExport:0,externalRequests:outside.length,publicAccessAuthorized:false,activationAuthorized:false}));
}finally{await ctx?.close();await browser?.close();await new Promise(r=>server.close(r))}

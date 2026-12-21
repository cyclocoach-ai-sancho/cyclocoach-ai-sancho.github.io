// Fabricated four-mode field data in isolated loopback. Existing accepted V6
// archive transport stays unchanged; verify domain rejection both directions.
import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,relative} from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=process.env.CYCLOCOACH_PLAYWRIGHT?require(resolve(process.env.CYCLOCOACH_PLAYWRIGHT,'node_modules/playwright')):require('playwright');
const root=resolve('.'),path='/native-activity/banc-r32af/index.html',outside=[];let base,browser,ctx;
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,base),p=resolve(root,u.pathname.slice(1));if(u.search||relative(root,p).startsWith('..'))throw Error();
 if(u.pathname===path){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>R32AG loopback fixture</title>');return}
 if(!p.endsWith('.mjs'))throw Error();const b=await readFile(p);res.writeHead(200,{'Content-Type':'text/javascript'});res.end(b)
 }catch{res.writeHead(404);res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});ctx=await browser.newContext({viewport:{width:360,height:740}});ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 const p=await ctx.newPage();await p.goto(base+path);
 const proof=await p.evaluate(async()=>{
  const {createFieldNamespace,FIELD_PREFIX}=await import('/native-activity/r32af/field-namespace.mjs'),{createFieldArchiveBank}=await import('/native-activity/r32ag/field-archive.mjs'),{FIELD_COPY_DB,partitionFieldInventory}=await import('/native-activity/r32ag/field-inventory.mjs'),{FIELD_ARCHIVE_SCHEMA,makeFieldClosing,wrapFieldPayload}=await import('/native-activity/r32ag/field-archive-format.mjs');
  const {ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING,LOCAL_KEYS,classifyNames}=await import('/origin-backup/inventory-v6.mjs'),{RECOVERY_JOURNAL_DB}=await import('/startup/recovery-gate-v1.mjs'),{dryFixtures}=await import('/native-activity/r32ae/dry-fixtures.mjs');
  const {captureSnapshot,SNAPSHOT_SCHEMA}=await import('/origin-backup/snapshot-v6.mjs'),{exportWithReceipt,verifySavedOriginVolumes}=await import('/origin-backup/saved-copy-v6.mjs'),{restoreSelectedOriginVolumes,listAllRecoveryCandidates}=await import('/origin-backup/selected-restore-v6.mjs'),{assertExactBlob}=await import('/coach-route-forecast/long-distance/verified-seal-v1.mjs'),{createVerifiedBackupVolumes}=await import('/coach-route-forecast/long-distance/backup-volumes-verified-v1.mjs');
  const ck=(b,m)=>{if(!b)throw Error(m)},req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}),barrier=()=>navigator.locks.request('cyclocoach-terrain-ble-owner-v1',{mode:'exclusive'},()=>{});
  const sentinels=[ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING,RECOVERY_JOURNAL_DB];
  for(const name of sentinels){const r=indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('sentinel').add({private:'unchanged'},'key');(await req(r)).close()}
  localStorage.setItem(LOCAL_KEYS[0],'private-setting');
  const opfs=await navigator.storage.getDirectory(),live=await opfs.getDirectoryHandle('cyclocoach-volume-spool-v1',{create:true}),handle=await live.getFileHandle('stage-00000000000000000000000000000000.tmp',{create:true}),writer=await handle.createWritable();await writer.write('private-spool');await writer.close();
  const rawOpen=IDBFactory.prototype.open,opens=[];IDBFactory.prototype.open=function(n,...args){opens.push(n);return rawOpen.call(this,n,...args)};
  const ns=createFieldNamespace({explicit:true}),bank=createFieldArchiveBank({explicit:true});
  for(const f of await dryFixtures()){
   const r=ns.idb.open(f.name,1);r.onupgradeneeded=()=>{for(const s of f.schemas){const k=r.result.createObjectStore(s.name);for(const i of s.indexes)k.createIndex(i.name,i.keyPath,{unique:i.unique,multiEntry:i.multiEntry})}};const db=await req(r);
   try{await new Promise((ok,no)=>{const t=db.transaction(f.schemas.map(s=>s.name),'readwrite',{durability:'strict'});t.oncomplete=ok;t.onabort=()=>no(t.error);for(const s of f.stores)for(const[k,v]of s.rows)t.objectStore(s.name).add(v,k)})}finally{db.close()}
  }
  const cap={explicit:true,idleConfirmed:true,idb:ns.idb,storage:ns.settings},before=await captureSnapshot(cap),secret='R32AG-fabricated-'+crypto.randomUUID(),opts={explicit:true,atRest:true,idleConfirmed:true,volumeBytes:262144},files=[];let receipt=null,finals=0;
  for await(const v of bank.exportArchive(secret,secret,opts)){ck(v.name.startsWith('CycloCoach-TERRAIN-')&&v.name.endsWith('.ccft')&&v.format===FIELD_ARCHIVE_SCHEMA,'FILENAME');files.push(v.file);if(v.final){finals++;receipt=v.receipt}}
  await barrier();ck(finals===1&&receipt.format===FIELD_ARCHIVE_SCHEMA&&files.length>=2,'FIELD-EXPORT');
  const reversed=files.slice().reverse().map((f,i)=>new File([f],'ordinary-'+i+'.ccav')),good=await bank.verify(reversed,secret,{...opts,receipt});await barrier();ck(good.exactGeneratedSetVerified&&good.rows===before.manifest.rowCount&&good.candidateCreated===false,'VERIFY');
  const reject=async(action,label,pattern)=>{try{await action()}catch(e){ck(!pattern||pattern.test(e.message),'WRONG-REFUSAL-'+label+'-'+e.message);await barrier();return label}throw Error('ACCEPTED-'+label)};
  const rejected=[];
  rejected.push(await reject(()=>bank.verify(files,'wrong-password-for-test',opts),'wrong-secret'));
  rejected.push(await reject(()=>bank.verify(files.slice(1),secret,opts),'missing-volume',/INCOMPLET|CHAINE/));
  rejected.push(await reject(()=>bank.verify(files,secret,{...opts,receipt:{...receipt,closingFingerprint:'0'.repeat(64)}}),'wrong-receipt',/RECU-DIFFERENT/));
  const ordinary=[];for await(const v of exportWithReceipt(secret,secret,{...cap,volumeBytes:262144}))ordinary.push(v.file);
  const oldOpts={explicit:true,isolatedConfirmed:true,idb:ns.idb,storage:ns.storage,locks:ns.backupLocks};
  rejected.push(await reject(()=>verifySavedOriginVolumes(files,secret,oldOpts),'field-to-ordinary-verify',/ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE/));
  rejected.push(await reject(()=>restoreSelectedOriginVolumes(files,secret,oldOpts),'field-to-ordinary-restore',/ARCHIVE-FORMAT-NON-PRIS-EN-CHARGE/));
  rejected.push(await reject(()=>bank.restoreCopy(ordinary,secret,{...opts,isolatedConfirmed:true}),'ordinary-to-field',/TERRAIN-ARCHIVE-DOMAINE/));
  rejected.push(await reject(()=>bank.verify([ordinary[0],...files.slice(1)],secret,opts),'mixed-volume-set',/VOLUME-ENSEMBLE-OU-DOUBLON/));
  const mismarked=[],meta={schema:SNAPSHOT_SCHEMA,rows:before.manifest.rowCount,databases:before.manifest.databases.filter(d=>d.version!==null).length,sourceByteComparison:true,atomicAcrossDatabases:false};
  for await(const v of createVerifiedBackupVolumes(wrapFieldPayload(before.blob),secret,secret,{explicit:true,volumeBytes:262144,beforeFinish:()=>meta}))mismarked.push(v.file);
  rejected.push(await reject(()=>verifySavedOriginVolumes(mismarked,secret,oldOpts),'mislabeled-field-payload',/ARCHIVE-FORMAT/));
  const forged=[];for await(const v of createVerifiedBackupVolumes(before.blob,secret,secret,{explicit:true,volumeBytes:262144,beforeFinish:()=>makeFieldClosing(before.manifest)}))forged.push(v.file);
  rejected.push(await reject(()=>bank.restoreCopy(forged,secret,{...opts,isolatedConfirmed:true}),'mislabeled-ordinary-payload',/TERRAIN-ARCHIVE-MAGIC/));
  ck(!(await indexedDB.databases()).some(x=>x.name===FIELD_COPY_DB),'COPY-BEFORE-CONSENT-OR-REJECTION');
  const copy=await bank.restoreCopy(reversed,secret,{...opts,isolatedConfirmed:true,receipt});await barrier();ck(copy.status==='VERIFIED'&&copy.verifiedAfterTemporaryRemoval&&copy.exactGeneratedSetVerified&&copy.rows===before.manifest.rowCount,'COPY');
  const list=await bank.listCopies(opts);await barrier();ck(list.length===1&&list[0].id===copy.id&&list[0].status==='VERIFIED','COPY-LIST');
  ck((await listAllRecoveryCandidates({explicit:true,idb:ns.idb})).length===0,'STANDARD-COPY-LEAK');
  await assertExactBlob(before.blob,(await captureSnapshot(cap)).blob);
  const dbList=await indexedDB.databases(),partition=partitionFieldInventory(dbList,[LOCAL_KEYS[0]]);ck(partition.fieldDatabaseCount===4&&partition.fieldBackupSeparateRequired&&partition.operationalExportAuthorized===false,'PARTITION');
  ck(classifyNames(dbList,[LOCAL_KEYS[0]]).unknownDatabases.includes(FIELD_COPY_DB),'OLD-INVENTORY-SAFETY');
  let unchanged=0;for(const name of sentinels){const db=await req(rawOpen.call(indexedDB,name));try{const r=await req(db.transaction('sentinel').objectStore('sentinel').get('key'));if(r.private==='unchanged')unchanged++}finally{db.close()}}
  ck(localStorage.getItem(LOCAL_KEYS[0])==='private-setting','LOCAL');ck(await(await handle.getFile()).text()==='private-spool','SPOOL');
  const fieldRoot=await ns.storage.getDirectory(),spool=await fieldRoot.getDirectoryHandle('cyclocoach-volume-spool-v1');for await(const _ of spool.entries())throw Error('SPOOL-REMAINS');
  return {rows:copy.rows,volumes:files.length,candidate:copy.id,opens,unchanged,rejected,fieldDatabaseCount:partition.fieldDatabaseCount,allowedOpens:opens.every(x=>x.startsWith(FIELD_PREFIX)||x===FIELD_COPY_DB)}
 });
 assert.equal(proof.rows,267);assert.equal(proof.unchanged,5);assert.equal(proof.rejected.length,9);assert.ok(proof.allowedOpens);assert.deepEqual(outside,[]);
 await p.reload();const reopen=await p.evaluate(async id=>{const{createFieldArchiveBank}=await import('/native-activity/r32ag/field-archive.mjs');const bank=createFieldArchiveBank({explicit:true});const list=await bank.listCopies({explicit:true,atRest:true});return list.length===1&&list[0].id===id&&list[0].status==='VERIFIED'&&list[0].rows===267&&list[0].metadataListingOnly===true},proof.candidate);
 assert.equal(reopen,true);console.log(JSON.stringify({status:'R32AG-FIELD-ARCHIVE-OK',simulatedConfigurations:4,rows:proof.rows,volumes:proof.volumes,copyCandidates:1,copyMetadataAfterReload:reopen,domainRefusals:proof.rejected,productionSentinelsUnchanged:proof.unchanged,productionDatabaseOpens:0,externalRequests:outside.length,fieldDatabaseCount:proof.fieldDatabaseCount,publicAccessAuthorized:false,activationAuthorized:false}));
}finally{await ctx?.close();await browser?.close();await new Promise(r=>server.close(r))}

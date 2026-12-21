import test from 'node:test';import assert from 'node:assert/strict';
import {assertFieldScope,FIELD_PATH} from './field-scope.mjs';
import {createFieldNamespace,FIELD_PREFIX,FIELD_DIRECTORY} from './field-namespace.mjs';
import {ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING,classifyNames} from '../../origin-backup/inventory-v6.mjs';
import {RECOVERY_JOURNAL_DB} from '../../startup/recovery-gate-v1.mjs';
const valid={hostname:'127.0.0.1',pathname:FIELD_PATH,search:''};
test('field scope stays secure loopback exact top level without parameters',()=>{
 assert.doesNotThrow(()=>assertFieldScope(valid,true,true));
 for(const loc of [{...valid,hostname:'cyclocoach-ai-sancho.github.io'},{...valid,pathname:'/index.html'},{...valid,search:'?utm_source=chatgpt.com'}])assert.throws(()=>assertFieldScope(loc,true,true),/LOCAL/);
 assert.throws(()=>assertFieldScope(valid,false,true),/LOCAL/);assert.throws(()=>assertFieldScope(valid,true,false),/LOCAL/);
 assert.throws(()=>createFieldNamespace({explicit:true}),/LOCAL/);
});
test('stable mapped journal, reports, routes and isolated copy; no source opens or deletion',async()=>{
 const saved=new Map(['location','isSecureContext','window'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 Object.defineProperty(globalThis,'location',{configurable:true,value:valid});Object.defineProperty(globalThis,'isSecureContext',{configurable:true,value:true});
 const w={};w.top=w.self=w;Object.defineProperty(globalThis,'window',{configurable:true,value:w});
 try{
  const log=[],physical=[{name:ACTIVITY_DB,version:1},{name:REPORT_DB,version:1},{name:FIELD_PREFIX+'journal',version:1}];
  const idb={databases:async()=>physical,open:(...a)=>{log.push(['open',...a]);return {}},cmp:(a,b)=>a-b};
  const storage={getDirectory:async()=>({getDirectoryHandle:(...a)=>{log.push(['dir',...a]);return {name:a[0]}}})},locks={request:(...a)=>{log.push(['lock',a[0]]);return a[2]({})}};
  assert.throws(()=>createFieldNamespace({idb,storage,locks}),/CONSENTEMENT/);
  const a=createFieldNamespace({explicit:true,idb,storage,locks}),b=createFieldNamespace({explicit:true,idb,storage,locks});
  assert.deepEqual(await a.idb.databases(),[{name:ACTIVITY_DB,version:1}]);assert.deepEqual(await b.idb.databases(),await a.idb.databases());assert.deepEqual(log,[]);
  for(const name of [ACTIVITY_DB,REPORT_DB,ROUTE_DB,STAGING,RECOVERY_JOURNAL_DB])a.idb.open(name,1);
  assert.deepEqual(log.map(r=>r[1]),['journal','rapports','parcours','copie','recovery-marker'].map(s=>FIELD_PREFIX+s));
  assert.throws(()=>a.idb.open(ACTIVITY_DB,2),/REFUSEE/);assert.throws(()=>a.idb.open(FIELD_PREFIX+'journal'),/REFUSEE/);assert.throws(()=>a.idb.open('unrelated'),/REFUSEE/);
  assert.equal(a.idb.deleteDatabase,undefined);assert.equal(a.cleanup,undefined);assert.equal(a.settings.getItem('private'),null);assert.equal(a.settings.length,0);
  assert.equal((await a.storage.getDirectory()).name,FIELD_DIRECTORY);assert.equal(a.backupLocks.request('cyclocoach-origin-restore-v1',{},()=>true),true);
  assert.throws(()=>a.backupLocks.request('cyclocoach-terrain-ble-owner-v1',{},()=>true),/REFUSE/);
  const inventory=classifyNames(physical,[]);assert.ok(inventory.unknownDatabases.includes(FIELD_PREFIX+'journal'));assert.equal(inventory.excludedFixtureCount,0);
  physical.push({name:FIELD_PREFIX+'unexpected',version:1});await assert.rejects(a.idb.databases(),/NOM-INCONNU/);physical.pop();
  physical[2].version=2;await assert.rejects(a.idb.databases(),/VERSION/);
 }finally{for(const[k,d]of saved){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}}
});

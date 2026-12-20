import test from 'node:test';import assert from 'node:assert/strict';
import {DATABASES as OLD_DATABASES,STAGING as OLD_STAGING,classifyNames as oldClassify} from './inventory-v1.mjs';
import {DATABASES,LOCAL_KEYS,STAGING,MAP_DB,MEMORY_DB,classifyNames,inspectOrigin,validateExtendedStoreSchemas} from './inventory-v2.mjs';
import {validateManifest as oldManifest,SNAPSHOT_SCHEMA as oldSchema} from './snapshot-v1.mjs';
import {validateManifest,SNAPSHOT_SCHEMA} from './snapshot-v2.mjs';
import {encodeRecord as oldEncode,decodeRecord as oldDecode} from './record-v1.mjs';
import {encodeRecord,decodeRecord} from './record-v2.mjs';
import {assertExactBlob} from '../coach-route-forecast/long-distance/verified-seal-v1.mjs';
import {validateV4DatabaseRows} from './v4-backup-validation.mjs';
import {makePackV4,verifyPackV4,digestText} from '../coach-route-choice/policy-v4/pack-v4.mjs';
import {revisionKeyV4} from '../coach-route-choice/policy-v4/map-catalog-v4.mjs';
import {footprintIdV4} from '../coach-route-choice/policy-v4/route-footprint-v4.mjs';
import {newPresentedProposalV4,updateProposalV4} from '../coach-route-choice/policy-v4/route-choice-memory-v4.mjs';
const dataset='osm-'+'a'.repeat(64),snapshot='2026-12-01T00:00:00Z',profile='road-exclusion-v4';
test('31 inventoried bases while preserving the original 29-base manifest and fixture exclusion',async()=>{
 const names=[{name:MAP_DB,version:1},{name:MEMORY_DB,version:1},{name:STAGING,version:1},{name:OLD_STAGING,version:1},{name:MAP_DB+'-fixture-test',version:1},{name:'cyclocoach-unknown',version:1}];
 const r=classifyNames(names,[]);assert.equal(r.databases.length,31);assert.equal(r.databases.filter(d=>d.version!==null).length,2);assert.equal(r.excludedFixtureCount,1);assert.deepEqual(r.unknownDatabases,['cyclocoach-unknown']);assert.equal(OLD_DATABASES.length,29);assert.ok(oldClassify(names,[]).unknownDatabases.includes(MAP_DB));
 const make=(schema,dbs)=>({schema,databases:dbs.map(d=>({name:d.name,version:null,stores:[]})),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:0});
 assert.equal(oldManifest(make(oldSchema,OLD_DATABASES)).schema,oldSchema);assert.equal(validateManifest(make(SNAPSHOT_SCHEMA,DATABASES)).schema,SNAPSHOT_SCHEMA);assert.throws(()=>validateManifest(make(oldSchema,OLD_DATABASES)),/MANIFESTE/);
 await assert.rejects(inspectOrigin(),/CONSENTEMENT/);assert.throws(()=>validateExtendedStoreSchemas(MEMORY_DB,[{name:'footprints',keyPath:null,autoIncrement:false,indexes:[]},{name:'proposals',keyPath:null,autoIncrement:false,indexes:[]},{name:'events',keyPath:null,autoIncrement:false,indexes:[]}]),/SCHEMA/)
});
test('large string exceeding previous metadata limit preserves exact UTF-16 including unpaired surrogates, old decoder remains valid',async()=>{
 const v='x'.repeat(17*1024*1024)+'\ud800é😀\udc00';assert.throws(()=>oldEncode(v),/META-BUDGET/);
 const raw=encodeRecord({raw:v,small:'é',blob:new Blob(['<gpx/>']),bytes:new Uint8Array([0,255]).buffer}),out=await decodeRecord(raw);assert.equal(out.raw,v);assert.equal(out.small,'é');assert.deepEqual([...new Uint8Array(out.bytes)],[0,255]);assert.equal(await out.blob.text(),'<gpx/>');await assertExactBlob(raw,encodeRecord(out));await assert.rejects(decodeRecord(raw.slice(0,raw.size-1)));assert.equal(await oldDecode(oldEncode('ancienne archive')),'ancienne archive');await assert.rejects(oldDecode(raw))
});
test('map catalog semantic validation checks exact raw payload, manifest revision and counters',async()=>{
 const nodes=[{type:'node',id:1,lat:49,lon:.1,tags:{}},{type:'node',id:2,lat:49,lon:.11,tags:{}}],ways=[{type:'way',id:10,nodes:[1,2],tags:{highway:'tertiary'}}],box=[48.98,.08,49.03,.13];
 const raw=await makePackV4({dataset,snapshot,boxes:[box],nodes,ways,relations:[]},box,{id:'zone',source:'synthetic'}),{meta}=await verifyPackV4(raw),revision=await revisionKeyV4(meta),m={schema:'CCAI-map-catalog-pack-v4-v1',revision,pack:meta,rawSha256:await digestText(raw)},r={schema:'CCAI-map-catalog-revision-v4-v1',key:revision,descriptor:[meta.dataset,meta.snapshot,meta.source,meta.profile],generation:1,packCount:1,encodedBytes:meta.bytes};
 const stores=[{name:'revisions',rows:[[revision,r]]},{name:'metadata',rows:[[[revision,meta.id],m]]},{name:'payloads',rows:[[[revision,meta.id],raw]]}];
 await validateV4DatabaseRows(MAP_DB,stores);await assert.rejects(validateV4DatabaseRows(MAP_DB,[...stores.slice(0,2),{name:'payloads',rows:[[[revision,meta.id],raw+' ']]}]),/RAW/);await assert.rejects(validateV4DatabaseRows(MAP_DB,[{name:'revisions',rows:[[revision,{...r,packCount:2}]]},...stores.slice(1)]),/COUNT/)
});
test('proposal memory replay checks stored footprint, choice and FIT association without promoting proposal to ride',async()=>{
 const f={schema:'CCAI-route-footprint-v4-v1',dataset,snapshot,profile,segments:[{from:1,to:2,wayId:3,lengthM:100,intervals:[[0,1]]}],uniqueM:100},coverageId=await footprintIdV4(f),proposalId='p1',routeKm=.1;
 const presented=newPresentedProposalV4({proposalId,coverageId,routeKm,atMs:10,displayed:true}),selected=updateProposalV4(presented,{kind:'SELECTED',atMs:11,explicit:true}).state,link={kind:'FIT-ASSOCIATED',fitDigest:'b'.repeat(64),atMs:12,overlapKm:.05,routeKm},state=updateProposalV4(selected,{...link,explicit:true}).state;
 const event=(kind,atMs,detail={})=>({proposalId,coverageId,kind,atMs,...detail}),stores=[{name:'footprints',rows:[[coverageId,f]]},{name:'proposals',rows:[[proposalId,state]]},{name:'events',rows:[[1,event('PRESENTED',10)],[2,event('SELECTED',11)],[3,event('FIT-ASSOCIATED',12,link)]]}];
 await validateV4DatabaseRows(MEMORY_DB,stores);await assert.rejects(validateV4DatabaseRows(MEMORY_DB,[...stores.slice(0,2),{name:'events',rows:stores[2].rows.slice(0,2)}]),/REPLAY/);await assert.rejects(validateV4DatabaseRows(MEMORY_DB,[{name:'footprints',rows:[[coverageId,{...f,uniqueM:200}]]},...stores.slice(1)]),/LENGTH/)
});

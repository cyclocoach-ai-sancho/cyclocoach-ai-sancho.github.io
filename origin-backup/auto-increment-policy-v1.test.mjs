import test from 'node:test';import assert from 'node:assert/strict';
import {assessAutoIncrementManifest,assessSelectedArchiveAutoIncrement} from './auto-increment-policy-v1.mjs';
import {DATABASES,LOCAL_KEYS,MEMORY_DB} from './inventory-v3.mjs';
import {SNAPSHOT_SCHEMA} from './snapshot-v3.mjs';
import {footprintIdV4} from '../coach-route-choice/policy-v4/route-footprint-v4.mjs';
import {newPresentedProposalV4,updateProposalV4} from '../coach-route-choice/policy-v4/route-choice-memory-v4.mjs';
const store=(name,count,autoIncrement=false)=>({name,keyPath:null,autoIncrement,indexes:[],count});
const manifest=(present=[])=>({schema:SNAPSHOT_SCHEMA,databases:DATABASES.map(d=>present.find(x=>x.name===d.name)??{name:d.name,version:null,stores:[]}),local:LOCAL_KEYS.map(key=>({key,present:false,value:null})),rowCount:present.reduce((n,d)=>n+d.stores.reduce((a,s)=>a+s.count,0),0)});
test('no generator to qualify; unknown legacy autoIncrement remains review',async()=>{
 const q=await assessAutoIncrementManifest(manifest());assert.equal(q.logicalAppendOrderQualified,true);assert.equal(q.historicGeneratorPositionProven,false);
 const unknown=await assessAutoIncrementManifest(manifest([{name:'CycloCoach',version:1,stores:[store('rides',0,true),store('settings',0)]}]));
 assert.equal(unknown.logicalAppendOrderQualified,false);assert.equal(unknown.stores[0].reason,'AUTO-INCREMENT-NON-QUALIFIE');assert.equal(unknown.operationalRestoreAuthorized,false);
});
test('recognized journal must be replayed and contiguous, not merely increasing',async()=>{
 const f={schema:'CCAI-route-footprint-v4-v1',dataset:'osm-'+'a'.repeat(64),snapshot:'2026-12-01T00:00:00Z',profile:'road-exclusion-v4',segments:[{from:1,to:2,wayId:3,lengthM:100,intervals:[[0,1]]}],uniqueM:100},coverageId=await footprintIdV4(f),proposalId='p';
 const p=newPresentedProposalV4({proposalId,coverageId,routeKm:.1,atMs:10,displayed:true}),final=updateProposalV4(p,{kind:'SELECTED',atMs:11,explicit:true}).state;
 const m=manifest([{name:MEMORY_DB,version:1,stores:[store('footprints',1),store('proposals',1),store('events',2,true)]}]);
 const rows=[[1,{proposalId,coverageId,kind:'PRESENTED',atMs:10}],[2,{proposalId,coverageId,kind:'SELECTED',atMs:11}]];
 const memoryStores=[{name:'footprints',rows:[[coverageId,f]]},{name:'proposals',rows:[[proposalId,final]]},{name:'events',rows}];
 assert.equal((await assessAutoIncrementManifest(m)).stores[0].reason,'JOURNAL-NON-RELUE');
 const valid=await assessAutoIncrementManifest(m,{memoryStores});assert.equal(valid.logicalAppendOrderQualified,true);assert.equal(valid.semanticMemoryReplayVerified,true);assert.equal(valid.historicGeneratorPositionProven,false);
 const gapped=await assessAutoIncrementManifest(m,{memoryStores:[...memoryStores.slice(0,2),{name:'events',rows:[rows[0],[5,rows[1][1]]]}]});assert.equal(gapped.logicalAppendOrderQualified,false);assert.equal(gapped.stores[0].reason,'JOURNAL-SEQUENCE-NON-CONTIGUE');
 await assert.rejects(assessAutoIncrementManifest(m,{memoryStores:[...memoryStores.slice(0,2),{name:'events',rows:[rows[0]]}]}));
});
test('preflight requires express selection consent and never implicitly opens origin',async()=>{
 await assert.rejects(assessSelectedArchiveAutoIncrement([], 'fixture secret'),/CONSENTEMENT/);
});

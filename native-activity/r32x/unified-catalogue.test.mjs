import test from 'node:test';import assert from 'node:assert/strict';
import {projectUnifiedCatalogue} from './unified-catalogue.mjs';
import {fixture,historyCatalog,ID,OTHER,THIRD,START,fitFixture} from './fixtures.mjs';
import {inspectFitOriginal} from '../r32w/fit-reconciliation.mjs';
test('exact archived FIT primary or alternate shares one logical entry, pending alternative never new count',async()=>{
 const x=await fixture();
 for(const catalog of [historyCatalog(x.f),historyCatalog(x.g,{alternate:x.f})]){
  const r=await projectUnifiedCatalogue(catalog,x.native,x.reports,{explicit:true});assert.equal(r.summary.historicalCount,1);assert.equal(r.summary.linkedHistoricalCount,1);assert.equal(r.summary.additionalNativeCount,1);assert.equal(r.summary.logicalActivityCount,2);assert.equal(r.summary.heldNativeCount,1);
  assert.ok(r.counted.some(c=>c.nativeId===ID&&c.historyId&&c.association.fitSha===x.f.sha256));assert.ok(r.counted.some(c=>c.nativeId===OTHER&&c.analysisPending));assert.ok(r.held.some(c=>c.nativeId===THIRD));assert.equal(r.pendingFits.length,1);assert.equal(r.pendingFits[0].countedAsNewActivity,false);assert.equal(r.aggregateDistance,null);assert.equal(r.archiveCompletenessKnown,false)
 }
});
test('temporal overlap without exact associated FIT held, other date on same route distinct',async()=>{
 const x=await fixture(),r=await projectUnifiedCatalogue(historyCatalog(x.g),x.native,x.reports,{explicit:true});
 assert.equal(r.summary.linkedHistoricalCount,0);assert.ok(r.held.some(c=>c.nativeId===ID&&c.reason==='RECOUVREMENT-HISTORIQUE-SANS-FIT-EXACT'));assert.equal(r.summary.logicalActivityCount,2);assert.equal(r.pendingFits[0].status,'ALREADY-REPRESENTED-IN-HISTORY');
 const d=await inspectFitOriginal(fitFixture({start:START-86400000}),{explicit:true}),z=await projectUnifiedCatalogue(historyCatalog(d),x.native,x.reports,{explicit:true});assert.equal(z.summary.logicalActivityCount,3);assert.equal(z.summary.additionalNativeCount,2);
});
test('overlapping native journals without FIT and inconsistent exact archive metadata cannot inflate count',async()=>{
 const {makeDeviceJournal}=await import('./fixtures.mjs'),{emptyReportStores}=await import('../../origin-backup/coach-report-validation-v1.mjs');
 const a=await makeDeviceJournal({id:ID,n:10}),b=await makeDeviceJournal({id:OTHER,n:10}),native=[{name:'analyses',rows:[]},{name:'events',rows:[a,b].flatMap(x=>x.rows.map(r=>[[r.id,r.seq],r]))},{name:'sessions',rows:[a,b].map(x=>[x.header.id,x.header])}];
 const held=await projectUnifiedCatalogue(null,native,emptyReportStores(),{explicit:true});assert.equal(held.summary.logicalActivityCount,0);assert.equal(held.held.length,2);assert.ok(held.held.every(x=>x.reason==='JOURNAUX-NATIFS-SUPERPOSES'));
 const x=await fixture(),c=historyCatalog(x.f),k=JSON.parse(c.manifest.activities[0].reviewKey);k[0]++;c.manifest.activities[0].reviewKey=JSON.stringify(k);
 const r=await projectUnifiedCatalogue(c,x.native,x.reports,{explicit:true});assert.ok(r.held.some(y=>y.nativeId===ID&&y.reason==='LIEN-HISTORIQUE-A-REVOIR'));assert.equal(r.summary.linkedHistoricalCount,0)
});

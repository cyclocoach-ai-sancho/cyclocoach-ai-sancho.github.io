import test from 'node:test';import assert from 'node:assert/strict';
import {inspectFitOriginal,evaluateFitMatch,reviewFitAgainstStore,fitSportProfile} from './fit-reconciliation.mjs';
import {analyzeSavedCoachReport,RUBRICS} from './report.mjs';
import {fitFixture,makeJournal,memoryStore,ID,OTHER,THIRD,START} from './fixtures.mjs';
const inspect=raw=>inspectFitOriginal(raw,{explicit:true}),section=(r,i)=>r.rubrics[i].data;
test('real binary FIT CRC, UTC, identity, raw bytes and concurrent spatial evidence',async()=>{
 const raw=fitFixture(),copy=raw.slice(),f=await inspect(raw),j=await makeJournal(),e=await evaluateFitMatch(j,f);
 assert.equal(f.startMs,START);assert.equal(f.kind,'road');assert.equal(f.timingMode,'strict');assert.equal(e.status,'CONCORDANCE-CANDIDATE');assert.ok(e.spatial.pairedRecords>=170);assert.ok(e.spatial.matchedNativeRollingDistanceM>1000);assert.equal(e.spatial.heart.meanFitMinusNative,0);assert.equal(e.automaticMerge,false);assert.deepEqual(raw,copy);
 const p=fitSportProfile(f);assert.equal(p.observations.heart.mean,130);assert.ok(p.slopes.groups[3].vam>0);raw[20]^=1;await assert.rejects(inspect(raw),/CRC/);
 await assert.rejects(evaluateFitMatch(j,{...f}),/NON-VERIFIE/);
});
test('same route another day is distinct; same time geographically different or reverse is held',async()=>{
 const j=await makeJournal(),s=memoryStore(j);
 const later=await reviewFitAgainstStore(s,await inspect(fitFixture({start:START+86400000})),{explicit:true});assert.equal(later.status,'DISTINCT-TIME');assert.equal(later.countAsAdditionalActivity,true);
 for(const options of [{offset:.1},{reverse:true},{sub:6},{events:false},{edit:p=>({...p,lat:null,lon:null})},{edit:p=>({...p,t:p.i===2?p.t-1:p.t})}]){
  const r=await reviewFitAgainstStore(s,await inspect(fitFixture(options)),{explicit:true});assert.equal(r.status,'HOLD-REVIEW');assert.equal(r.countAsAdditionalActivity,false)
 }
});
test('multiple overlapping journals or unfinished journal block association; corrupted source fails',async()=>{
 const j=await makeJournal(),b=await makeJournal({id:OTHER}),f=await inspect(fitFixture());
 const r=await reviewFitAgainstStore(memoryStore(j,b),f,{explicit:true});assert.equal(r.status,'HOLD-REVIEW');assert.equal(r.matches.length,2);
 const c=await makeJournal({id:THIRD,stop:false});assert.equal((await reviewFitAgainstStore(memoryStore(j,c),f,{explicit:true})).status,'HOLD-REVIEW');
 j.rows[20].event.gps.altitudeM=999;await assert.rejects(evaluateFitMatch(j,f),/JOURNAL-DIGEST/);
});
test('12 rubrics for no GPX, no workout, no FIT and missing sensor data',async()=>{
 const j=await makeJournal({missingAltitude:true,hr:null,cadence:null}),r=await analyzeSavedCoachReport(memoryStore(j),ID,{explicit:true});
 assert.deepEqual(r.rubrics.map(x=>x.id),RUBRICS);assert.equal(r.structureComplete,true);assert.equal(r.analysisComplete,false);assert.equal(r.logicalActivityCount,1);assert.equal(section(r,1).scoreOutOf10,null);assert.equal(section(r,2).respectPercent,null);assert.equal(section(r,3).native.mean,null);assert.equal(section(r,4).nativeCoverage,0);assert.equal(section(r,5).native,null);assert.equal(section(r,7).absoluteRecord,null);assert.equal(section(r,10).trainingRecommendation,null);assert.equal(r.gradeQualified,false);
});
test('FIT confirmation uses exact evidence and one logical count, originals preserved, no forced choice',async()=>{
 const j=await makeJournal(),s=memoryStore(j),raw=fitFixture(),f=await inspect(raw);
 const candidate=await analyzeSavedCoachReport(s,ID,{explicit:true,fitBytes:raw});assert.equal(candidate.fitReview.status,'UNIQUE-CANDIDATE');assert.equal(candidate.fitAssociation,null);assert.equal(candidate.sportReference,'GPS-NATIVE-PARTIEL');
 const r=await analyzeSavedCoachReport(s,ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256});assert.equal(r.sportReference,'FIT-ORIGINAL-REFERENCE-NATIVE-COMPLEMENT');assert.equal(r.logicalActivityCount,1);assert.equal(r.fitAssociation.fitCountedSeparately,false);assert.equal(section(r,0).native.totalDistanceM,null);assert.equal(section(r,0).fit.distanceM,1080);assert.ok(section(r,5).fit[3].value>0);assert.equal(section(r,5).native,null);
 await assert.rejects(analyzeSavedCoachReport(s,ID,{explicit:true,fitBytes:raw,confirmFitSha:'0'.repeat(64)}),/REFUSEE/);
});
test('compare slope observations across different routes, FIT history descriptive, partial subset only',async()=>{
 const j=await makeJournal(),p=await makeJournal({id:OTHER,start:START-86400000,offset:.1}),s=memoryStore(j,p),raw=fitFixture(),old=fitFixture({start:START-172800000,offset:.2});
 const r=await analyzeSavedCoachReport(s,ID,{explicit:true,historyIds:[OTHER],historicalFitBytes:[old]});const comps=section(r,6).comparisons;
 assert.ok(comps.some(c=>c.source==='GPS-RECORDED-ALTITUDE'&&c.status==='APPROXIMATIVE'&&!c.identityOfRouteRequired));assert.ok(comps.some(c=>c.source==='GPS-NATIVE-VS-FIT'&&c.status==='DESCRIPTIVE-ONLY'&&!c.methodsEquivalent));assert.equal(section(r,11).native.connectGaps,false);
 const f=await inspect(raw),z=await analyzeSavedCoachReport(s,ID,{explicit:true,fitBytes:raw,confirmFitSha:f.sha256,historicalFitBytes:[old]});assert.equal(section(z,7).fitSubsetRecords.sourceSubsetCount,2);assert.equal(section(z,7).fitSubsetRecords.allTimeRecord,false);
 await assert.rejects(analyzeSavedCoachReport(s,ID,{explicit:true,historicalFitBytes:[fitFixture({start:START-86400000})]}),/A-RAPPROCHER/);
 await assert.rejects(analyzeSavedCoachReport(s,ID,{explicit:true,historicalFitBytes:[old,old]}),/DOUBLON/);
});

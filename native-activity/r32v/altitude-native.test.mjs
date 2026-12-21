import test from 'node:test';import assert from 'node:assert/strict';
import {beginJournal,appendJournal,normalizeSample,verifyJournal} from '../r32r/journal.mjs';
import {analyzeNativeAltitude} from './altitude-native.mjs';
import {analyzeSavedNativeRelief} from './analysis-relief.mjs';
const id='12345678-1234-1234-1234-123456789abc',t=1760000000000,lon=m=>m*180/(Math.PI*6371000),near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
function sample(i,m,z,{at=t+1000+i*1000,speed=5,accuracy=.02,altAccuracy=.02,fixAt=at,heart=130,cadence=90}={}){
 return normalizeSample({at,position:{timestamp:fixAt,coords:{latitude:0,longitude:lon(m),accuracy,altitude:z,altitudeAccuracy:altAccuracy,speed}},heart:{linked:true,valid:true,timestamp:at,value:heart},cadence:{linked:true,valid:true,timestamp:at,value:cadence}})
}
async function journal(samples,{stop=true}={}){
 const x=await beginJournal(id,t,{provenance:'FIXTURE'});let header=x.header;const rows=[x.row],all=[...samples,...(stop?[{kind:'STOP',at:samples.at(-1).at+1000}]:[])];
 for(let i=0;i<all.length;i+=60){const y=await appendJournal(header,all.slice(i,i+60));header=y.header;rows.push(...y.rows)}return {header,rows}
}
const slope=(g,n=20)=>Array.from({length:n+1},(_,i)=>sample(i,i*5,100+i*5*g/100));
test('signed +1/-1 and true 0 vs quasi-plat, all eight classes on exact 100m blocks',async()=>{
 for(const [g,band,kind] of [[-1,0,'DESCENTE'],[-.5,1,'QUASI-PLAT-NEGATIF'],[0,1,'PLAT-0'],[.5,1,'QUASI-PLAT-POSITIF'],[1,2,'MONTEE'],[3,3,'MONTEE'],[5,4,'MONTEE'],[7,5,'MONTEE'],[9,6,'MONTEE'],[11,7,'MONTEE']]){
  const j=await journal(slope(g)),r=await analyzeNativeAltitude(j.header,j.rows);near(r.observedRollingDistanceM,100);assert.equal(r.windows.length,1);near(r.windows[0].rawGrade,g);assert.equal(r.windows[0].kind,kind);assert.equal(r.windows[0].band,band);near(r.groups[band].candidateDistanceM,100);assert.equal(r.gradeQualified,false);assert.equal(r.totalAscentM,null);assert.equal(r.cadenceTarget,null)
 }
});
test('accuracy indicator cannot promote exact boundary or missing altitude precision to stable grade',async()=>{
 let j=await journal(slope(1));let r=await analyzeNativeAltitude(j.header,j.rows);assert.equal(r.windows[0].band,2);assert.equal(r.windows[0].indicativeInterval.stableBand,null);assert.equal(r.indicativeStableDistanceM,0);
 j=await journal(slope(1.5));r=await analyzeNativeAltitude(j.header,j.rows);assert.equal(r.windows[0].indicativeInterval.stableBand,2);near(r.indicativeStableDistanceM,100);assert.equal(r.windows[0].indicativeInterval.certifiedBounds,false);
 j=await journal(Array.from({length:21},(_,i)=>sample(i,i*5,100+1.5*i*5/100,{altAccuracy:null})));r=await analyzeNativeAltitude(j.header,j.rows);assert.equal(r.windows[0].band,2);assert.equal(r.windows[0].indicativeInterval,null);assert.equal(r.rawAccuracyPoints,0);assert.equal(r.indicativeStableDistanceM,0)
});
test('no altitude never becomes flat; short windows, stationary and missing samples stay unclassified',async()=>{
 const j=await journal(Array.from({length:21},(_,i)=>sample(i,i*5,null))),r=await analyzeNativeAltitude(j.header,j.rows);near(r.observedRollingDistanceM,100);assert.equal(r.rawAltitudePoints,0);assert.equal(r.candidateSlopeDistanceM,0);near(r.unknownCandidateDistanceM,100);assert.equal(r.observedCoarseAscentM,null);assert.equal(r.groups[1].candidateDistanceM,0);
 const short=await journal(slope(0,4)),s=await analyzeNativeAltitude(short.header,short.rows);near(s.shortBlockDistanceM,20);assert.equal(s.windows.length,0);
 const still=await journal([sample(0,0,100,{speed:0}),sample(1,0,110,{speed:0})]),v=await analyzeNativeAltitude(still.header,still.rows);assert.equal(v.observedRollingDistanceM,null);assert.equal(v.candidateSlopeCoverage,null);assert.equal(v.observedCoarseAscentM,null)
});
test('missing altitude, implausible jump, pause and duplicate fix do not bridge a window',async()=>{
 let samples=[];for(let i=0;i<=24;i++)samples.push(sample(i,i*5,i===5?null:i===12?150:100));
 let j=await journal(samples),r=await analyzeNativeAltitude(j.header,j.rows);assert.ok(r.rejectedJumpDistanceM>=9.9);assert.ok(r.altitudePairDistanceM<r.observedRollingDistanceM);assert.ok(r.candidateSlopeDistanceM<r.observedRollingDistanceM);
 const a=sample(0,0,100),b=sample(1,5,100,{fixAt:a.at}),c=sample(2,10,100);
 j=await journal([a,b,{kind:'PAUSE',at:b.at+100},{kind:'RESUME',at:b.at+300},c]);r=await analyzeNativeAltitude(j.header,j.rows);assert.equal(r.observedRollingDistanceM,null);assert.equal(r.windows.length,0)
});
test('duration and course grouping are descriptive, positive cadence separated, no VAM or ratio',async()=>{
 const j=await journal(slope(3,80)),r=await analyzeNativeAltitude(j.header,j.rows),g=r.groups[3];assert.equal(g.candidateBlocks,4);assert.equal(g.candidateMs,80000);near(g.candidateDistanceM,400);near(g.speedCandidateKmh,18);assert.equal(g.heart.mean,130);assert.equal(g.cadence.mean,90);assert.equal(g.positiveCadence.mean,90);assert.equal(g.vam,null);assert.equal(g.vamPerHeart,null);near(r.observedCoarseAscentM,12)
});
test('requires STOP, intact journal and explicit read-only saved source',async()=>{
 let j=await journal(slope(1),{stop:false});await assert.rejects(analyzeNativeAltitude(j.header,j.rows),/ACTIVITY-NOT-SAVED/);j=await journal(slope(1));const original=structuredClone(j);const store={read:async()=>verifyJournal(j.header,j.rows)};
 await assert.rejects(analyzeSavedNativeRelief(store,id),/CONSENTEMENT/);const r=await analyzeSavedNativeRelief(store,id,{explicit:true});assert.equal(r.initialAnalysisRetained,true);assert.equal(r.analysisStored,false);assert.equal(r.native.windows[0].band,2);assert.deepEqual(j,original);
 j.rows[1].event.gps.altitudeM=999;await assert.rejects(analyzeNativeAltitude(j.header,j.rows),/JOURNAL-DIGEST/)
});
test('150 km synthetic rolling native journal without product distance cap',async()=>{
 const n=10000,samples=Array.from({length:n+1},(_,i)=>sample(i,i*15,100+15*i*.01,{at:t+1000+i*3000,speed:5,accuracy:.02,altAccuracy:.02}));
 const j=await journal(samples),r=await analyzeNativeAltitude(j.header,j.rows);near(r.observedRollingDistanceM,150000,.001);near(r.groups[2].candidateDistanceM,150000,.001);near(r.observedCoarseAscentM,1500,.0001);assert.equal(r.totalDistanceM,null);assert.equal(r.totalAscentM,null)
});

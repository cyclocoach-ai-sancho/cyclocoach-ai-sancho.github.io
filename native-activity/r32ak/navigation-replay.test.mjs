import test from 'node:test';import assert from 'node:assert/strict';
import {forward,inverse} from '../../coach-altitude-evidence/legacy/banc-r20e-axes-routiers/lambert93.mjs';
import {buildIndex} from '../../coach-route-road-review/view.mjs';
import {beginJournal,appendJournal,normalizeSample} from '../r32r/journal.mjs';
import {replayJournalNavigation} from './navigation-replay.mjs';
const base=forward(48,2),loc=(m,y=0,z=100+Math.max(0,Math.min(600,m-200))*.05)=>({...inverse(base[0]+m,base[1]+y),ele:z});
const id='10000000-0000-4000-8000-000000000033',start=1800000000000;
function map(){const pts=Array.from({length:15},(_,i)=>loc(i*100)),nodes=new Map([...pts,loc(300,100),loc(700,100)].map((p,i)=>[i+1,p])),edges=pts.slice(1).map((_,i)=>({from:i+1,to:i+2,wayId:1}));edges.push({from:4,to:16,wayId:2},{from:8,to:17,wayId:3});const trace={type:'trace',segments:[pts]};return {trace,index:buildIndex({nodes,edges,routingAuthorized:false,routeGuidanceActive:false}),source:'imported',sourceRevision:'R29A5',verified:true,navigationAuthorized:false}}
function sample(at,m,{gpsAt=at,accuracy=3,absent=false}={}){const p=loc(m);return normalizeSample({at,position:absent?null:{timestamp:gpsAt,coords:{latitude:p.lat,longitude:p.lon,accuracy,altitude:p.ele,altitudeAccuracy:3,speed:10}}})}
async function fixture(events,prepared=map()){
 const startRow=await beginJournal(id,start,{provenance:'DEVICE'});let header=startRow.header,rows=[startRow.row];for(let i=0;i<events.length;i+=60){const r=await appendJournal(header,events.slice(i,i+60));header=r.header;rows.push(...r.rows)}
 const binding={activityId:id,startAt:start,expectedStartDigest:rows[0].digest,contextDigest:'a'.repeat(64)};
 const context={actualActivityCreated:true,status:header.status,selectionReplayed:true,sourceHead:header.head,binding,selectedGeometry:structuredClone(prepared.trace)};
 return {header,rows,context,prepared,explicit:true}
}
const ride=()=>[...Array.from({length:111},(_,i)=>sample(start+(i+1)*1000,i*10)),{kind:'STOP',at:start+112000}];
test('one verified STOP journal replays same exact route; projects navigation and ascent without directions, voice or extra activity',async()=>{
 const x=await fixture(ride());const before=JSON.stringify(x.rows),r=await replayJournalNavigation(x);
 assert.equal(r.status,'REJOUE');assert.equal(r.stats.distinctUsableFixes,111);assert.ok(r.stats.projectedFixes>80);assert.equal(r.navigation.candidates,2);assert.ok(r.navigation.projectedPassages>=1);assert.equal(r.altitude.entries,1);
 assert.equal(r.activationAuthorized,false);assert.equal(r.gradeQualified,false);assert.equal(r.activityCountIncrement,0);assert.equal(r.physicalScreenObserved,false);assert.equal(r.soundObserved,false);assert.equal(r.cadenceTarget,null);assert.equal(r.stats.projectedRemainingM,null);assert.equal(JSON.stringify(x.rows),before);
 assert.equal(JSON.stringify(r).includes('latitude'),false);assert.equal(JSON.stringify(r).includes('longitude'),false);assert.equal(JSON.stringify(r).includes('"lat"'),false);
});
test('repeated fixes, missing GPS and pause/resume never fabricate observations or bridge control gaps',async()=>{
 const events=[sample(start+1000,0),sample(start+2000,0,{gpsAt:start+1000}),sample(start+3000,10),sample(start+4000,20,{absent:true}),{kind:'PAUSE',at:start+5000},{kind:'RESUME',at:start+20000},sample(start+21000,30),sample(start+22000,40,{accuracy:20}),sample(start+23000,40),{kind:'STOP',at:start+24000}];const r=await replayJournalNavigation(await fixture(events));
 assert.equal(r.stats.samples,7);assert.equal(r.stats.repeatedFixSamples,1);assert.equal(r.stats.unusableFixSamples,2);assert.equal(r.stats.distinctUsableFixes,4);assert.equal(r.stats.controlBreaks,2);assert.ok(r.stats.continuityResets>=4);assert.equal(r.navigation.projectedPassages,0);assert.equal(r.altitude.entries,0);
});
test('free GPS stays non-applicable and absent or different prepared route remains unobserved, never substituted',async()=>{
 const x=await fixture(ride());let r=await replayJournalNavigation({...x,context:null});assert.equal(r.status,'NON-APPLICABLE');r=await replayJournalNavigation({...x,prepared:null});assert.equal(r.reason,'CARTE-PREPAREE-ABSENTE');
 const changed=map();changed.trace.segments[0][3].ele+=1;r=await replayJournalNavigation({...x,prepared:changed});assert.equal(r.status,'NON-OBSERVE');assert.equal(r.reason,'TRACE-DIFFERENTE-OU-NON-COMPARABLE');assert.equal(r.navigation,undefined);
});
test('no elevation remains unknown; generated route never receives invented profile',async()=>{
 const prepared=map();prepared.source='generated';for(const p of prepared.trace.segments[0])p.ele=null;const r=await replayJournalNavigation(await fixture(ride(),prepared));assert.equal(r.altitude.status,'NO-SOURCE');assert.equal(r.altitude.entries,0);assert.equal(r.altitude.candidateClimbs,0);
});
test('reject corrupt journal, unclosed activity, wrong context, unverified map, absent consent and abort',async()=>{
 const x=await fixture(ride());await assert.rejects(replayJournalNavigation({...x,explicit:false}),/CONSENTEMENT/);await assert.rejects(replayJournalNavigation({...x,signal:AbortSignal.abort()}),/INTERROMPU/);
 const broken=structuredClone(x.rows);broken[4].event.gps.lat+=.000001;await assert.rejects(replayJournalNavigation({...x,rows:broken}),/DIGEST/);
 await assert.rejects(replayJournalNavigation({...x,context:{...x.context,sourceHead:'b'.repeat(64)}}),/CONTEXTE-JOURNAL-DIFFERENT/);
 await assert.rejects(replayJournalNavigation({...x,prepared:{...x.prepared,verified:false}}),/SOURCE-PREPAREE-NON-VERIFIEE/);
 await assert.rejects(replayJournalNavigation(await fixture(ride().slice(0,-1))),/ACTIVITE-NON-ARRETEE/);
});

test('read-only review holds common lease, loads only the selected prepared source, and rereads the same STOP',async()=>{
 const {reviewRecordedFieldNavigation}=await import('./read-only-review.mjs'),x=await fixture(ride());let held=false,reads=0,loads=0,releases=0;const journal={verified:true,header:x.header,rows:x.rows};
 const bank={deviceBankOnly:true,acquire:async()=>{assert.equal(held,false);held=true;return()=>{held=false;releases++}},store:{read:async i=>{assert.equal(i,id);assert.ok(held);reads++;return journal}},context:async()=>{assert.ok(held);return x.context}};
 const opts={explicit:true,atRest:true,idleConfirmed:true,preparedRef:{id:'b'.repeat(64),revision:'cyclocoach-session-r29-v4-'+'a'.repeat(16)},readPrepared:async ref=>{assert.ok(held);assert.equal(ref.id,'b'.repeat(64));loads++;return x.prepared}};
 const r=await reviewRecordedFieldNavigation(bank,id,opts);assert.equal(r.status,'REJOUE');assert.equal(r.sourceRechecked,true);assert.equal(r.sourceWritten,false);assert.equal(reads,2);assert.equal(loads,1);assert.equal(releases,1);
 await assert.rejects(reviewRecordedFieldNavigation(bank,id,{...opts,idleConfirmed:false}),/CONSENTEMENT/);assert.equal(releases,1);
 const modified={...bank,store:{read:async()=>{assert.ok(held);return ++reads%2===0?{...journal,header:{...journal.header,head:'c'.repeat(64)}}:journal}}};
 await assert.rejects(reviewRecordedFieldNavigation(modified,id,opts),/JOURNAL-MODIFIE/);assert.equal(releases,2);assert.equal(held,false);
});
test('free GPS review never opens prepared route, even when a reference was supplied',async()=>{
 const {reviewRecordedFieldNavigation}=await import('./read-only-review.mjs'),x=await fixture(ride());let reads=0;
 const bank={deviceBankOnly:true,acquire:async()=>()=>{},store:{read:async()=>({verified:true,header:x.header,rows:x.rows})},context:async()=>null};
 const r=await reviewRecordedFieldNavigation(bank,id,{explicit:true,atRest:true,idleConfirmed:true,preparedRef:{id:'unused'},readPrepared:async()=>{reads++;throw Error('UNRELATED')}});
 assert.equal(r.status,'NON-APPLICABLE');assert.equal(reads,0);
});

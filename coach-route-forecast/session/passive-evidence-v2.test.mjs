import test from 'node:test';
import assert from 'node:assert/strict';
import {createEvidence,compareConditions,recoveryInfo,storageSnapshot} from './passive-evidence-v2.mjs';
import {protocolDigest,fieldCriteria} from './field-protocol-v2.mjs';
import {criteria,protocolDigest as expected} from '../../coach-altitude-evidence/r29/qualification-v1.mjs';
const m='SCREEN-HIDDEN-DECLARED',v='SCREEN-VISIBLE-DIMMED-DECLARED';
const sample=(hidden=true)=>({gps:true,heartLinked:true,heartValid:true,cadenceLinked:true,cadenceValid:true,hidden,online:false});
test('field thresholds exact frozen protocol, no backfilling after suspended process',()=>{
 assert.equal(protocolDigest,expected);assert.deepEqual(fieldCriteria,criteria.field);
 const e=createEvidence(0,{mode:m});e.tick(1000,sample());e.tick(2000,sample());e.tick(62000,sample());e.tick(63000,sample());let r=e.snapshot();
 assert.equal(r.elapsedMs,63000);assert.equal(r.observedMs,2000);assert.equal(r.unobservedMs,61000);assert.equal(r.counts.gps,2000);assert.equal(r.longestGpsUnavailableOrUnobservedMs,60000);assert.equal(r.processTerminationCount,null);assert.equal(r.screenPhysicalStateVerified,false);assert.equal(r.pilot.status,'REVIEW')
});
test('BLE losses, link and first valid reconnection measured separately, unresolved remains visible',()=>{
 const e=createEvidence(0,{mode:m});e.ble('heart','Notifications actives',100);e.ble('heart','Première mesure valide',1000);e.ble('heart','Perte GATT',3000);e.ble('heart','Notifications actives',9000);e.ble('heart','Première mesure valide',10000);
 let r=e.snapshot();assert.equal(r.ble.heart.losses,1);assert.equal(r.ble.heart.maxLinkReconnectMs,6000);assert.equal(r.ble.heart.maxValidReconnectMs,7000);assert.equal(r.ble.heart.reconnections,1);assert.equal(r.ble.heart.unresolvedLoss,false);
 e.ble('heart','Perte GATT',11000);assert.equal(e.snapshot().ble.heart.unresolvedLoss,true)
});
test('two 90min trials, privacy, battery and condition-specific visibility, missing data always review',()=>{
 function run(mode,hidden,batteryEnd=75){const e=createEvidence(0,{mode,battery:90,initialVisibility:hidden?'hidden':'visible'});for(const k of ['heart','cadence']){e.ble(k,'Notifications actives',100);e.ble(k,'Première mesure valide',1000)}for(let i=1;i<=5400;i++)e.tick(i*1000,sample(hidden));return e.snapshot({reason:'arret-volontaire',batteryEnd,noChargingConfirmed:true,packets:{heart:1,cadence:1}})}
 const a=run(m,true),b=run(v,false);assert.equal(a.pilot.status,'PILOT-CRITERIA-OK');assert.equal(b.pilot.status,'PILOT-CRITERIA-OK');assert.equal(a.batteryPercentagePointsPerHour,10);const q=compareConditions([a,b]);assert.equal(q.status,'PILOT-CRITERIA-OK');assert.equal(q.totalMinutes,180);assert.equal(q.activationAuthorized,false);assert.equal(q.navigationAuthorized,false);assert.equal(compareConditions([a,run(v,true)]).status,'REVIEW');assert.equal(compareConditions([a,run(v,false,null)]).status,'REVIEW');assert.equal(compareConditions([a]).status,'REVIEW');
});
test('unknown cadence is not zero, missing battery/quota not guaranteed, reload not process kill proof',()=>{
 const e=createEvidence(0,{mode:m,battery:80});const p={...sample(),cadenceValid:false};e.tick(1000,p);e.tick(2000,p);const r=e.snapshot({batteryEnd:90});assert.equal(r.cadenceUnknownMs,2000);assert.equal(r.batteryPercentagePointsPerHour,null);assert.deepEqual(recoveryInfo(r,'reload'),{checkpointIncomplete:true,reloadObserved:true,observedReloadsLowerBound:1,processTerminationConfirmed:false,processTerminationCount:null});assert.equal(storageSnapshot({persisted:false,usage:1,quota:100}).warning,'SPACE-LOW');assert.equal(storageSnapshot({persisted:true,usage:100,quota:50}).warning,'QUOTA-UNKNOWN');assert.equal(storageSnapshot({persisted:true,usage:0,quota:1e10}).storageGuaranteed,false)
});

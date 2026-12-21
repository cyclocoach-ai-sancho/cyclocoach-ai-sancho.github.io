import test from 'node:test';import assert from 'node:assert/strict';
import {criteria,createIntegratedEvidence,readiness,timeMarkers,durations} from './protocol.mjs';
const good={offline:true,visible:true,soundConfirmed:true,heart:{linked:true,valid:true},cadence:{linked:true,valid:false},gpsFresh:true,anchored:true,wakeStatus:'ACQUIRED'};
test('only actual heart measurement, link, fresh anchored position, confirmed sound and wake allow start; cadence zero not invented',()=>{
 assert.deepEqual(readiness(good),{ready:true,missing:[],cadenceMeasurementConfirmed:false});
 for(const k of ['offline','visible','soundConfirmed','gpsFresh','anchored'])assert.equal(readiness({...good,[k]:false}).ready,false,k);
 assert.equal(readiness({...good,heart:{linked:true,valid:false}}).ready,false);assert.equal(readiness({...good,cadence:{linked:false,valid:true}}).ready,false);assert.equal(readiness({...good,wakeStatus:'REFUSED'}).ready,false);
});
test('duration markers are predeclared, 30 to 180 minutes, no two-condition substitution',()=>{
 for(const n of durations)assert.deepEqual(timeMarkers(n),[1,2,3,4].map(x=>n*60000*x/4));assert.throws(()=>timeMarkers(20));
 assert.ok(criteria.gps===.95);
});
const v={gps:true,heartLinked:true,heartValid:true,cadenceLinked:true,cadenceValid:true,hidden:false,online:false};
function complete(minutes){
 const start=1000000,e=createIntegratedEvidence(start,{minutes,battery:90,routeDeclared:true,context:{android:'15',chrome:'141.0.7390.37'}});
 for(const k of ['heart','cadence']){e.ble(k,'Notifications actives',start);e.ble(k,'Première mesure valide',start)}
 let marks=[];for(let t=1000;t<=minutes*60000;t+=1000){const m=e.tick(start+t,v);if(m)marks.push(m)}
 return {e,marks,r:e.snapshot({reason:'arret-volontaire',batteryEnd:70,noChargingConfirmed:true,wakeLockStatus:'ACQUIRED',followedSameRoute:true})};
}
test('three-hour screen-on synthetic evidence separate from old 2-phase and never activation',()=>{
 const {r,marks}=complete(180);assert.deepEqual(marks,[1,2,3,4]);assert.equal(r.integrated.observations.status,'CRITERES-OBSERVATION-OK');assert.equal(r.integrated.threeHourScreenOnObserved,true);assert.equal(r.integrated.legacyTwoConditionsQualified,false);assert.equal(r.pilot.status,'REVIEW');assert.equal(r.navigationAuthorized,false);assert.equal(r.cadenceTarget,null);assert.equal(r.processTerminationCount,null);
});
test('90-minute success does not claim three hours; recharge leaves rate unknown',()=>{
 const {r,e}=complete(90);assert.equal(r.integrated.threeHourScreenOnObserved,false);assert.equal(e.snapshot({batteryEnd:90,noChargingConfirmed:false}).batteryPercentagePointsPerHour,null);
});
test('partial, unavailable cadence, GPS gap and wake loss reported; no raw values retained',()=>{
 const e=createIntegratedEvidence(1000,{minutes:30,battery:80,routeDeclared:true,context:{android:'not a version',chrome:'141.0.1'}});
 e.tick(2000,{...v,cadenceValid:false});e.fix({timestamp:2000,coords:{latitude:48,longitude:2,accuracy:3}},2000,true,{mode:'SUR-TRACE',progressM:25},1);
 e.wakeLoss();e.wakeReacquired();e.hidden();e.tick(65000,{...v,gps:false,cadenceValid:false,hidden:true});
 const r=e.snapshot({reason:'page-masquee',wakeLockStatus:'ACQUIRED'});assert.equal(r.integrated.context.android,'UNKNOWN');assert.equal(r.integrated.context.chrome,'141.0.1');assert.equal(r.integrated.cadenceMeasurementObserved,false);for(const code of ['DUREE-PARTIELLE','FIN-NON-CONFIRMEE','GPS-COUPURE','MAINTIEN-ECRAN','CAPTEURS-SIMULTANES','PARCOURS-NON-CONFIRME'])assert.ok(r.integrated.observations.reasons.includes(code),code);
 assert.equal(r.integrated.maxProjectedProgressM,25);assert.equal(r.rawDataRetained,false);assert.ok(!JSON.stringify(r).includes('latitude'));assert.equal(r.integrated.wakeLosses,1);
});

test('map evidence stores counts only and rejects arbitrary position or cap fields',()=>{const {e}=complete(30);const r=e.snapshot({cartography:{nativeFixes:8,estimatedFixes:4,unconfirmedFixes:-1,zoomChanges:2,recentres:1,viewWidth:600,fullscreenObserved:true,lat:48,lon:2,cap:75}});assert.equal(r.integrated.cartography.nativeFixes,8);assert.equal(r.integrated.cartography.unconfirmedFixes,null);for(const k of ['lat','lon','cap'])assert.ok(!(k in r.integrated.cartography));assert.equal(r.integrated.cartography.terrainValidated,false);});

test('hydration evidence only whitelisted counts and distinct audible user declaration, no false verified voice',()=>{const {e}=complete(30);let r=e.snapshot({hydration:{rollingMs:610000,slots:1,requests:1,ended:1,voiceStatus:'VERIFIED',voiceSource:'R22Q',voiceTestCompleted:true,voiceConfirmed:true,heard:'all',lat:49,clip:'secret'}});assert.equal(r.integrated.hydration.rollingMs,610000);assert.equal(r.integrated.hydration.voiceConfirmed,true);assert.equal(r.integrated.hydration.physicalAudibilityProven,false);assert.ok(!('clip' in r.integrated.hydration));assert.ok(!('lat' in r.integrated.hydration));r=e.snapshot({hydration:{voiceStatus:'REVIEW',voiceConfirmed:true,voiceTestCompleted:true}});assert.equal(r.integrated.hydration.voiceConfirmed,false)});
